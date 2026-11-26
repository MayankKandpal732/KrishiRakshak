import json
import pickle
import re
from pathlib import Path

import faiss
import joblib
import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent
FEATURES_DIR = BASE_DIR.parent
MODELS_DIR = FEATURES_DIR.parent / "models" / "chat"
DATASET_FILE = BASE_DIR / "data" / "intent_dataset.json"
E5_MODEL = "intfloat/multilingual-e5-small"

APP_GUIDES = [
    (
        "guide:recommend",
        "Crop Recommendation Engine",
        "/recommend",
        "App Guide - Crop Recommendation (/recommend): Pick your state and district on the interactive map "
        "or via dropdown, select season (Kharif, Rabi, Zaid) and irrigation type (irrigated/rainfed). "
        "KrishiRakshak's local ML models predict top 5 suitable crops with suitability scores and expected yield (t/ha).",
    ),
    (
        "guide:gardening",
        "Home Gardening Planner & My Garden Tracker",
        "/gardening",
        "App Guide - Home Gardening (/gardening): Filter 45 Indian vegetables, fruits, herbs, and flowers by "
        "balcony/terrace/backyard space and sunlight. View 4-stage lifecycle guides and log watering or "
        "fertilizing activities in My Garden.",
    ),
    (
        "guide:schemes",
        "MSP, Live Mandi Rates & Government Schemes",
        "/schemes",
        "App Guide - MSP & Schemes (/schemes): View official Minimum Support Prices (MSP) for 23 Kharif and Rabi crops, "
        "search live APMC Mandi arrival rates by state/district/commodity, and browse central/state schemes like PM-KISAN, PMFBY, KCC.",
    ),
    (
        "guide:shop",
        "KrishiRakshak Agri Store",
        "/shop",
        "App Guide - Agri Store (/shop): Browse certified seeds, organic vermicompost, neem cake, neem oil, "
        "NPK fertilizers, cocopeat, grow bags, and farm sprayers. Add items to the cart drawer and place orders.",
    ),
    (
        "guide:news",
        "Agri News & Weather Alerts",
        "/news",
        "App Guide - Agri News (/news): Read curated Indian agriculture news, monsoon forecasts, "
        "policy updates, and advisory alerts.",
    ),
    (
        "guide:settings",
        "Language & Theme Settings",
        "/",
        "App Guide - Language & Theme: Switch between English, Hindi, Marathi, Punjabi, Tamil, Telugu, and Bengali "
        "from the top navigation bar language selector, and toggle light or dark mode anytime.",
    ),
]

EVAL_SET = [
    ("What is the MSP of wheat?", "msp:wheat"),
    ("Minimum support price for paddy rice", "msp:paddy_common"),
    ("Mustard sarson MSP rate", "msp:mustard"),
    ("Cotton kapas MSP per quintal", "msp:cotton_medium"),
    ("PM-KISAN 6000 rupee scheme eligibility", "scheme:pm-kisan"),
    ("PMFBY crop insurance premium percentage", "scheme:pmfby"),
    ("Kisan Credit Card 4 percent loan interest", "scheme:kcc"),
    ("Soil Health Card free soil testing", "scheme:soil-health-card"),
    ("How to grow tomato in balcony pot", "plant:tomato"),
    ("Tulsi holy basil sunlight and watering", "plant:tulsi"),
    ("Coriander dhaniya pot size and harvest days", "plant:coriander"),
    ("Neem oil spray for aphids on chilli", "plant:chilli"),
    ("Organic vermicompost price 5 kg", "shop:vermicompost"),
    ("Cold pressed neem cake powder", "shop:neem-cake-powder"),
    ("NPK 19 19 19 water soluble fertilizer", "shop:npk-19-19-19"),
    ("Cocopeat block for terrace gardening", "shop:cocopeat-block"),
    ("Where to get crop recommendation by district", "guide:recommend"),
    ("How to log watering in My Garden tracker", "guide:gardening"),
    ("Where to check live mandi rates and schemes", "guide:schemes"),
    ("How to switch app language to Hindi", "guide:settings"),
]


def tokenize(text: str):
    return re.findall(r"[\w\u0900-\u097F]+", text.lower())


def read_json(path: Path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def build_knowledge_chunks():
    chunks = []

    for item in read_json(FEATURES_DIR / "agri_info" / "data" / "msp.json"):
        crop = item.get("crop_name", "")
        aliases = ", ".join(item.get("aliases", []))
        season = item.get("season", "")
        msp = item.get("msp_inr_per_quintal", "")
        mkt = item.get("marketing_season", "2024-25")
        inc = item.get("increase_over_prev_year", 0)
        chunks.append({
            "id": f"msp:{item.get('id', crop.lower())}",
            "source": "msp",
            "route": "/schemes",
            "title": f"MSP: {crop}",
            "text": (
                f"MSP for {crop} (aliases: {aliases}). Season: {season}. "
                f"Official Minimum Support Price ({mkt}): ₹{msp} per quintal "
                f"(increase of ₹{inc} over previous year)."
            ),
            "metadata": item,
        })

    for s in read_json(FEATURES_DIR / "agri_info" / "data" / "schemes.json"):
        name = s.get("name", "")
        chunks.append({
            "id": f"scheme:{s.get('id', name.lower())}",
            "source": "schemes",
            "route": "/schemes",
            "title": name,
            "text": (
                f"Government Scheme: {name} (Category: {s.get('category', '')}). "
                f"Benefit: {s.get('benefit', '')} Eligibility: {s.get('eligibility', '')} "
                f"Documents: {s.get('documents', '')} How to apply: {s.get('how_to_apply', '')} "
                f"Portal: {s.get('portal_url', '')}"
            ),
            "metadata": s,
        })

    for p in read_json(FEATURES_DIR / "gardening" / "data" / "plants_india_45.json"):
        name = p.get("name", "")
        hindi = p.get("hindi_name", "")
        chunks.append({
            "id": f"plant:{p.get('id', name.lower())}",
            "source": "gardening",
            "route": "/gardening",
            "title": f"{name} ({hindi})" if hindi else name,
            "text": (
                f"Home Gardening Guide: {name} ({hindi}), category: {p.get('category', '')}. "
                f"Seasons: {', '.join(p.get('seasons', []))}. Sunlight: {p.get('sunlight_requirement', '')}. "
                f"Container size: {p.get('container_size_inches', 12)} inches. "
                f"Watering: {p.get('water_need', '')}. Days to harvest: {p.get('days_to_harvest', '')}. "
                f"Growing medium: {p.get('growing_medium', '')}. "
                f"Common pests: {', '.join(p.get('common_pests', []))}. "
                f"Organic remedies: {', '.join(p.get('organic_remedies', []))}."
            ),
            "metadata": {
                "id": p.get("id"),
                "name": name,
                "hindi_name": hindi,
                "category": p.get("category", ""),
                "sunlight_requirement": p.get("sunlight_requirement", ""),
                "water_need": p.get("water_need", ""),
                "container_size_inches": p.get("container_size_inches", 12),
                "days_to_harvest": p.get("days_to_harvest", ""),
                "seasons": p.get("seasons", []),
                "growing_medium": p.get("growing_medium", ""),
                "organic_remedies": p.get("organic_remedies", []),
            },
        })

    for prod in read_json(FEATURES_DIR / "shop" / "data" / "products.json"):
        name = prod.get("name", "")
        var_str = "; ".join(f"{v.get('label')}: ₹{v.get('price_inr')}" for v in prod.get("variants", []))
        chunks.append({
            "id": f"shop:{prod.get('id', name.lower())}",
            "source": "shop",
            "route": "/shop",
            "title": name,
            "text": (
                f"KrishiRakshak Shop Product: {name} (Category: {prod.get('category', '')}, For: {prod.get('audience', '')}). "
                f"{prod.get('short_description', '')} Variants & Prices: {var_str}. Usage tip: {prod.get('usage_tip', '')}"
            ),
            "metadata": prod,
        })

    for cid, title, route, text in APP_GUIDES:
        chunks.append({
            "id": cid,
            "source": "app_guide",
            "route": route,
            "title": title,
            "text": text,
            "metadata": {},
        })

    return chunks


def train_intent_classifier():
    rows = read_json(DATASET_FILE)
    texts = [r["text"] for r in rows]
    labels = [r["intent"] for r in rows]

    X_train, X_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.2, stratify=labels, random_state=42
    )

    clf = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
        ("clf", LogisticRegression(max_iter=1000, C=2.0, random_state=42)),
    ])
    clf.fit(X_train, y_train)

    preds = clf.predict(X_test)
    acc = float(accuracy_score(y_test, preds))
    macro_f1 = float(f1_score(y_test, preds, average="macro"))
    report = classification_report(y_test, preds, output_dict=True, zero_division=0)
    per_intent = {
        k: round(float(v["f1-score"]), 4)
        for k, v in report.items()
        if k not in ("accuracy", "macro avg", "weighted avg")
    }

    print(f"Intent Classifier (n={len(rows)}, train={len(X_train)}, test={len(X_test)}):")
    print(f"  Test Accuracy : {acc:.4f}")
    print(f"  Macro F1-Score: {macro_f1:.4f}")
    for intent, score in sorted(per_intent.items()):
        print(f"  {intent:14s}: {score:.4f}")

    return clf, {
        "dataset_size": len(rows),
        "train_size": len(X_train),
        "test_size": len(X_test),
        "test_accuracy": round(acc, 4),
        "macro_f1": round(macro_f1, 4),
        "per_intent_f1": per_intent,
    }


def evaluate_retrieval(chunks, index, bm25, embedder, top_k=3):
    hits = 0
    for query, expected in EVAL_SET:
        q_vec = np.asarray(embedder.encode([f"query: {query}"], normalize_embeddings=True), dtype=np.float32)
        _, dense_ids = index.search(q_vec, 10)
        dense_rank = {int(i): r for r, i in enumerate(dense_ids[0]) if i >= 0}

        bm25_top = np.argsort(bm25.get_scores(tokenize(query)))[::-1][:10]
        bm25_rank = {int(i): r for r, i in enumerate(bm25_top)}

        scores = {}
        for cid in set(dense_rank) | set(bm25_rank):
            scores[cid] = (1.0 / (60 + dense_rank[cid]) if cid in dense_rank else 0.0) + (
                1.0 / (60 + bm25_rank[cid]) if cid in bm25_rank else 0.0
            )

        top_ids = sorted(scores, key=scores.get, reverse=True)[:top_k]
        if any(chunks[i]["id"].startswith(expected) or expected in chunks[i]["id"] for i in top_ids):
            hits += 1

    recall = hits / len(EVAL_SET)
    print(f"Hybrid Retrieval Recall@{top_k}: {recall:.4f} ({hits}/{len(EVAL_SET)})")
    return {"eval_queries": len(EVAL_SET), "recall_at_3": round(recall, 4), "hits_at_3": hits}


def load_embedder():
    try:
        return SentenceTransformer(E5_MODEL, local_files_only=True)
    except Exception:
        return SentenceTransformer(E5_MODEL)


def main():
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    intent_clf, intent_metrics = train_intent_classifier()
    joblib.dump(intent_clf, MODELS_DIR / "intent_model.joblib")

    chunks = build_knowledge_chunks()
    with open(MODELS_DIR / "chunks.json", "w", encoding="utf-8") as f:
        json.dump(chunks, f, ensure_ascii=False, indent=2)

    embedder = load_embedder()
    vecs = np.asarray(
        embedder.encode([f"passage: {c['text']}" for c in chunks], normalize_embeddings=True, show_progress_bar=False),
        dtype=np.float32,
    )
    index = faiss.IndexFlatIP(vecs.shape[1])
    index.add(vecs)
    faiss.write_index(index, str(MODELS_DIR / "faiss.index"))

    bm25 = BM25Okapi([tokenize(c["text"]) for c in chunks])
    with open(MODELS_DIR / "bm25.pkl", "wb") as f:
        pickle.dump(bm25, f)

    ret_metrics = evaluate_retrieval(chunks, index, bm25, embedder, top_k=3)
    with open(MODELS_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump({
            "embedding_model": E5_MODEL,
            "num_chunks": len(chunks),
            "intent_classifier": intent_metrics,
            "retrieval": ret_metrics,
        }, f, indent=2)


if __name__ == "__main__":
    main()
