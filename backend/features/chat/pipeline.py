import json
import logging
import pickle
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import faiss
import joblib
import numpy as np
from rapidfuzz import fuzz, process
from sentence_transformers import SentenceTransformer

from backend.features.chat.tools import (
    lookup_garden_plant,
    lookup_mandi_prices,
    lookup_msp,
    lookup_schemes,
    lookup_shop_products,
)

logger = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).resolve().parent.parent.parent / "models" / "chat"
E5_MODEL = "intfloat/multilingual-e5-small"

OFF_TOPIC_REGEX = [
    re.compile(p) for p in [
        r"\b(write a python|javascript|c\+\+|html|css|sql query|java|react website|code)\b",
        r"\b(who directed|movie|bollywood|hollywood|actor|actress|box office)\b",
        r"\b(president of usa|president of the united states|election candidate)\b",
        r"\b(crypto|bitcoin|ethereum|forex trading|intraday trading|stock prediction|stocks to buy)\b",
        r"\b(video game|playstation|xbox|fortnite|minecraft|gta)\b",
        r"\b(love story|romantic poem|girlfriend|shayari|tell me a joke|chutkula)\b",
        r"\b(flight ticket|world cup|ipl match|quantum entanglement)\b",
    ]
]

ROUTE_MAP = {
    "/schemes": "MSP, Mandi & Schemes",
    "/gardening": "Home Gardening Planner",
    "/shop": "KrishiRakshak Agri Store",
    "/recommend": "Crop Recommendation",
    "/news": "Agri News & Alerts",
}

INTENT_ROUTES = {
    "msp_query": "/schemes",
    "mandi_price": "/schemes",
    "scheme_info": "/schemes",
    "garden_care": "/gardening",
    "shop_search": "/shop",
    "crop_advice": "/recommend",
}


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[\w\u0900-\u097F]+", text.lower())


class LocalChatPipeline:
    def __init__(self, models_dir: Optional[Path] = None) -> None:
        self.models_dir = models_dir or MODELS_DIR
        self._ready = False
        self.intent_model = None
        self.faiss_index = None
        self.bm25 = None
        self.chunks: List[Dict[str, Any]] = []
        self.embedder: Optional[SentenceTransformer] = None
        self.msp_terms: Dict[str, str] = {}
        self.plant_terms: Dict[str, str] = {}
        self.product_terms: Dict[str, str] = {}

    def _load(self) -> None:
        if self._ready:
            return

        required = ["intent_model.joblib", "faiss.index", "bm25.pkl", "chunks.json"]
        if any(not (self.models_dir / name).exists() for name in required):
            raise RuntimeError(
                f"Missing chat index artifacts in {self.models_dir}. "
                "Run `python -m features.chat.build_index` from backend/."
            )

        self.intent_model = joblib.load(self.models_dir / "intent_model.joblib")
        self.faiss_index = faiss.read_index(str(self.models_dir / "faiss.index"))
        with open(self.models_dir / "bm25.pkl", "rb") as f:
            self.bm25 = pickle.load(f)
        with open(self.models_dir / "chunks.json", "r", encoding="utf-8") as f:
            self.chunks = json.load(f)

        try:
            self.embedder = SentenceTransformer(E5_MODEL, local_files_only=True)
        except Exception:
            self.embedder = SentenceTransformer(E5_MODEL)

        self._init_lexicons()
        self._ready = True

    def _init_lexicons(self) -> None:
        self.msp_terms.update({
            "gehu": "wheat", "गेहूं": "wheat",
            "dhan": "paddy", "chawal": "paddy", "धान": "paddy",
            "sarson": "mustard", "सरसों": "mustard",
            "chana": "gram", "चना": "gram",
            "kapas": "cotton", "कपास": "cotton",
            "makka": "maize", "मक्का": "maize",
            "ganna": "sugarcane", "गन्ना": "sugarcane",
            "soyabean": "soybean", "सोयाबीन": "soybean",
        })
        self.plant_terms.update({
            "tamatar": "tomato", "टमाटर": "tomato",
            "dhaniya": "coriander", "धनिया": "coriander",
            "mirch": "chilli", "मिर्च": "chilli", "chili": "chilli",
            "pudina": "mint", "पुदीना": "mint",
            "palak": "spinach", "पालक": "spinach",
            "baingan": "brinjal", "बैंगन": "brinjal",
            "bhindi": "okra", "भिंडी": "okra",
            "gulab": "rose", "तुलसी": "tulsi",
        })

        for c in self.chunks:
            meta = c.get("metadata", {})
            src = c.get("source")
            if src == "msp":
                name = meta.get("crop_name", "")
                if name:
                    self.msp_terms[name.lower()] = name
                for alias in meta.get("aliases", []):
                    self.msp_terms[alias.lower()] = name
            elif src == "gardening":
                name = meta.get("name", "")
                hindi = meta.get("hindi_name", "")
                if name:
                    self.plant_terms[name.lower()] = name
                if hindi:
                    self.plant_terms[hindi.lower()] = name
            elif src == "shop":
                name = meta.get("name", "")
                if name:
                    self.product_terms[name.lower()] = name

    def classify_intent(self, message: str, language: str = "en") -> Dict[str, Any]:
        self._load()
        cleaned = " ".join(message.strip().split())
        q_lower = cleaned.lower()
        lang = "hi" if (language == "hi" or re.search(r"[\u0900-\u097F]", cleaned)) else (language or "en")

        probs = self.intent_model.predict_proba([cleaned])[0]
        idx = int(np.argmax(probs))
        intent = str(self.intent_model.classes_[idx])
        conf = float(probs[idx])

        if any(rx.search(q_lower) for rx in OFF_TOPIC_REGEX):
            intent = "off_topic"
            conf = max(conf, 0.95)

        return {"query": cleaned, "language": lang, "intent": intent, "confidence": round(conf, 4)}

    def _match_entity(self, query: str, lexicon: Dict[str, str], min_score: int = 75) -> Optional[str]:
        if not lexicon:
            return None
        q = query.lower()
        for key in sorted(lexicon, key=len, reverse=True):
            if len(key) >= 3 and re.search(rf"\b{re.escape(key)}\b", q):
                return lexicon[key]
        hit = process.extractOne(q, list(lexicon.keys()), scorer=fuzz.token_set_ratio)
        return lexicon[hit[0]] if hit and hit[1] >= min_score else None

    def run_tools(self, query: str, intent: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        ctx = context or {}
        called: List[str] = []
        result = None
        entity = None

        if intent == "msp_query":
            entity = self._match_entity(query, self.msp_terms, 75)
            term = entity.split("(")[0].split("/")[0].strip() if entity else "wheat"
            result = lookup_msp(term)
            called.append("lookup_msp")
        elif intent == "mandi_price":
            entity = self._match_entity(query, self.msp_terms, 75) or "Wheat"
            commodity = entity.split("(")[0].split("/")[0].strip()
            result = lookup_mandi_prices(
                state=ctx.get("state") or "Uttar Pradesh",
                district=ctx.get("district") or "LUCKNOW",
                commodity=commodity,
            )
            called.append("lookup_mandi_prices")
        elif intent == "scheme_info":
            result = lookup_schemes(query)
            called.append("lookup_schemes")
        elif intent == "garden_care":
            entity = self._match_entity(query, self.plant_terms, 75)
            if entity:
                result = lookup_garden_plant(entity)
                called.append("lookup_garden_plant")
        elif intent == "shop_search":
            entity = self._match_entity(query, self.product_terms, 72)
            result = lookup_shop_products(entity or query)
            called.append("lookup_shop_products")

        return {"entity": entity, "tools_called": called, "tool_result": result}

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        self._load()
        q_vec = np.asarray(self.embedder.encode([f"query: {query}"], normalize_embeddings=True), dtype=np.float32)
        _, dense_ids = self.faiss_index.search(q_vec, 10)
        dense_rank = {int(i): r for r, i in enumerate(dense_ids[0]) if i >= 0}

        bm25_top = np.argsort(self.bm25.get_scores(_tokenize(query)))[::-1][:10]
        bm25_rank = {int(i): r for r, i in enumerate(bm25_top)}

        rrf = {}
        for cid in set(dense_rank) | set(bm25_rank):
            rrf[cid] = (1.0 / (60 + dense_rank[cid]) if cid in dense_rank else 0.0) + (
                1.0 / (60 + bm25_rank[cid]) if cid in bm25_rank else 0.0
            )

        out = []
        for idx in sorted(rrf, key=rrf.get, reverse=True)[:top_k]:
            item = dict(self.chunks[idx])
            item["rrf_score"] = round(rrf[idx], 5)
            out.append(item)
        return out

    def _collect_links(self, intent: str, chunks: List[Dict[str, Any]], tools: List[str]) -> List[Dict[str, str]]:
        candidates = []
        if intent in INTENT_ROUTES:
            candidates.append(INTENT_ROUTES[intent])
        candidates.extend(c.get("route") for c in chunks if c.get("route") and c.get("route") != "/")
        if "lookup_msp" in tools or "lookup_schemes" in tools:
            candidates.append("/schemes")
        if "lookup_garden_plant" in tools:
            candidates.append("/gardening")
        if "lookup_shop_products" in tools:
            candidates.append("/shop")

        links, seen = [], set()
        for r in candidates:
            if r not in seen and r in ROUTE_MAP:
                seen.add(r)
                links.append({"label": ROUTE_MAP[r], "route": r})
        return links[:3]

    def build_reply(
        self,
        s1: Dict[str, Any],
        s2: Dict[str, Any],
        chunks: List[Dict[str, Any]],
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        intent = s1["intent"]
        lang = s1["language"]
        tool_res = s2["tool_result"]
        entity = s2["entity"]
        links = self._collect_links(intent, chunks, s2["tools_called"])

        if intent == "off_topic":
            msg = (
                "मैं कृषिरक्षक का कृषि सहायक हूँ और केवल खेती, बागवानी, फसल सलाह, एमएसपी और सरकारी योजनाओं में आपकी सहायता कर सकता हूँ।"
                if lang == "hi"
                else "I am KrishiRakshak's agricultural assistant and can only assist with farming, gardening, crop advice, MSP, and government schemes."
            )
            return {"reply": msg, "links": [], "intent": intent, "confidence": s1["confidence"]}

        if intent == "msp_query":
            if tool_res and tool_res.get("found") and entity:
                rows = "\n".join(
                    f"• {c['crop']} ({c.get('season', 'Kharif/Rabi')}): ₹{c['msp_inr_quintal']}/quintal"
                    for c in tool_res["results"]
                )
                reply = (
                    f"Official Minimum Support Price (MSP) rates ({tool_res.get('effective_year', '2024-25')}):\n\n"
                    f"{rows}\n\nYou can view all 23 mandated crops on the MSP & Schemes page."
                )
            else:
                hits = [c["text"] for c in chunks if c.get("source") == "msp"] or [c["text"] for c in chunks[:2]]
                reply = "Here are the relevant official MSP details:\n\n" + "\n\n".join(f"• {t}" for t in hits)

        elif intent == "mandi_price":
            ctx = context or {}
            state = ctx.get("state") or "your state"
            district = ctx.get("district") or "your district"
            if tool_res and tool_res.get("available") and tool_res.get("records"):
                rows = "\n".join(
                    f"• {r.get('market', district)}: Modal ₹{r.get('modal_price', 'N/A')}/quintal "
                    f"(Min ₹{r.get('min_price', 'N/A')} - Max ₹{r.get('max_price', 'N/A')})"
                    for r in tool_res["records"][:3]
                )
                reply = f"Latest APMC Mandi rates for {entity or 'Commodity'} ({district}, {state}):\n\n{rows}"
            else:
                reply = (
                    f"Live APMC Mandi arrival rates depend on the Agmarknet feed for {district}, {state}. "
                    "You can check live district-wise commodity prices and compare them against official MSP on the MSP & Schemes page."
                )

        elif intent == "scheme_info":
            if tool_res and tool_res.get("found"):
                rows = "\n\n".join(
                    f"• **{s['title']}** ({s['category']}): {s['benefits']} Eligibility: {s.get('eligibility', 'Refer to portal')}."
                    for s in tool_res["results"]
                )
                reply = f"Relevant Indian government agricultural schemes:\n\n{rows}"
            else:
                reply = "Here is information from KrishiRakshak's schemes database:\n\n" + "\n\n".join(
                    f"• {c['text']}" for c in chunks[:2]
                )

        elif intent == "garden_care":
            if tool_res and tool_res.get("found"):
                p = tool_res["results"][0]
                seasons = ", ".join(p.get("seasons", [])) or "Year-round"
                reply = (
                    f"**Gardening Guide for {p['name']}**:\n"
                    f"• Sunlight: {p.get('sunlight', 'Full sun')}\n"
                    f"• Watering: {p.get('watering', 'Moderate')}\n"
                    f"• Container Size: {p.get('pot_size', '12 inches')}\n"
                    f"• Days to Harvest: {p.get('days_to_harvest', '60-80')} days\n"
                    f"• Sowing Seasons: {seasons}"
                )
            else:
                reply = "Here are relevant home gardening tips:\n\n" + "\n\n".join(
                    f"• {c['text']}" for c in chunks[:2]
                )

        elif intent == "shop_search":
            if tool_res and tool_res.get("found"):
                rows = "\n".join(
                    f"• **{p['name']}** — {p['price']} ({p['category']})"
                    for p in tool_res["results"]
                )
                reply = f"Matching agricultural inputs in the KrishiRakshak Store:\n\n{rows}"
            else:
                reply = "Here are matching items from the KrishiRakshak Agri Store:\n\n" + "\n\n".join(
                    f"• {c['text']}" for c in chunks[:2]
                )

        elif chunks:
            snippets = "\n\n".join(f"• {c['text']}" for c in chunks[:2])
            if intent == "crop_advice":
                header = "कृषिरक्षक फसल सलाह जानकारी:" if lang == "hi" else "Based on KrishiRakshak's agricultural knowledge base:"
            else:
                header = "नमस्ते! कृषिरक्षक सहायता केंद्र:" if lang == "hi" else "Here is how KrishiRakshak can help:"
            reply = f"{header}\n\n{snippets}"
        else:
            reply = "Namaste! Ask me about official MSP rates, Mandi prices, government schemes, home gardening, or certified farm supplies."

        return {"reply": reply, "links": links, "intent": intent, "confidence": s1["confidence"]}

    def run(self, message: str, language: str = "en", context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        s1 = self.classify_intent(message, language=language)
        s2 = self.run_tools(s1["query"], intent=s1["intent"], context=context)
        chunks = [] if s1["intent"] == "off_topic" else self.retrieve(s1["query"], top_k=3)
        return self.build_reply(s1, s2, chunks, context=context)
