import json
import logging
import time
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import APIRouter

logger = logging.getLogger(__name__)

router = APIRouter()

DATA_DIR = Path(__file__).parent / "data"

# In-memory cache for RSS news (30 minutes TTL)
_NEWS_CACHE: Dict[str, Any] = {"timestamp": 0, "articles": []}
CACHE_TTL_SECONDS = 1800

FALLBACK_NEWS: List[Dict[str, str]] = [
    {
        "title": "Cabinet Approves Minimum Support Prices (MSP) for Kharif & Rabi Crops for 2024-25 Season",
        "description": "Government assures remunerative prices to farmers with at least 50% margin over the all-India weighted average cost of production.",
        "link": "https://pib.gov.in",
        "pubDate": "Mon, 20 May 2024 10:00:00 GMT",
        "source": "PIB Agriculture"
    },
    {
        "title": "IMD Issues Monsoon Outlook: Favorable Rainfall Distribution Expected Across Major Agricultural Belts",
        "description": "Above-normal monsoon showers predicted across central and southern peninsular India, boosting Kharif sowing.",
        "link": "https://mausam.imd.gov.in",
        "pubDate": "Tue, 28 May 2024 08:30:00 GMT",
        "source": "IMD Weather Desk"
    },
    {
        "title": "Pradhan Mantri Fasal Bima Yojana Enrolment Opens for Kharif Season With Simplified Claim Process",
        "description": "Farmers encouraged to enroll before the cut-off date to protect against weather anomalies and pest outbreaks.",
        "link": "https://pmfby.gov.in",
        "pubDate": "Fri, 07 Jun 2024 14:15:00 GMT",
        "source": "Ministry of Agriculture"
    },
    {
        "title": "ICAR Recommends Climate-Resilient Varieties for Water-Stressed Pulses and Oilseeds Regions",
        "description": "Short-duration drought-tolerant varieties of Arhar, Moong, and Mustard introduced for enhanced yield stability.",
        "link": "https://icar.org.in",
        "pubDate": "Wed, 12 Jun 2024 11:45:00 GMT",
        "source": "ICAR Advisory"
    },
    {
        "title": "Digital Agriculture Mission: High-Resolution Soil Maps and e-Kisan Advisory Integrated Across Mandis",
        "description": "Real-time crop diagnostic services and soil health recommendations made available through localized Kisan call centers.",
        "link": "https://agricoop.nic.in",
        "pubDate": "Sun, 16 Jun 2024 09:00:00 GMT",
        "source": "AgriTech India"
    }
]

def load_msp_data() -> List[Dict[str, Any]]:
    msp_file = DATA_DIR / "msp.json"
    if msp_file.exists():
        with open(msp_file, "r", encoding="utf-8") as f:
            raw = json.load(f)
            normalized = []
            for item in raw:
                crop = item.get("crop") or item.get("crop_name", "")
                msp_val = item.get("msp_2024_25") or item.get("msp_inr_per_quintal", 0)
                increase = item.get("increase_over_prev") or item.get("increase_over_prev_year", 0)
                d = dict(item)
                d["crop"] = crop
                d["crop_name"] = crop
                d["msp_2024_25"] = msp_val
                d["msp_inr_per_quintal"] = msp_val
                d["increase_over_prev"] = increase
                d.setdefault("variety", "")
                normalized.append(d)
            return normalized
    return []

def load_schemes_data() -> List[Dict[str, Any]]:
    schemes_file = DATA_DIR / "schemes.json"
    if schemes_file.exists():
        with open(schemes_file, "r", encoding="utf-8") as f:
            return json.load(f)
    return []

@router.get("/msp")
def get_msp(season: Optional[str] = None, q: Optional[str] = None) -> List[Dict[str, Any]]:
    items = load_msp_data()
    if season and season.strip():
        s = season.strip().lower()
        items = [i for i in items if i.get("season", "").lower() == s]
    if q and q.strip():
        search_term = q.strip().lower()
        items = [i for i in items if search_term in i.get("crop", "").lower() or search_term in i.get("variety", "").lower()]
    return items

@router.get("/schemes")
def get_schemes(category: Optional[str] = None) -> List[Dict[str, Any]]:
    items = load_schemes_data()
    if category and category.strip():
        cat = category.strip().lower()
        items = [i for i in items if i.get("category", "").lower() == cat]
    return items

@router.get("/news")
def get_news() -> List[Dict[str, str]]:
    current_time = time.time()
    if _NEWS_CACHE["articles"] and (current_time - _NEWS_CACHE["timestamp"] < CACHE_TTL_SECONDS):
        return _NEWS_CACHE["articles"]

    # Try fetching public RSS with strict timeout
    feed_url = "https://pib.gov.in/RssMain.aspx?ModId=6"
    articles: List[Dict[str, str]] = []
    try:
        req = urllib.request.Request(feed_url, headers={"User-Agent": "KrishiRakshak/2.0"})
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            content = resp.read()
            root = ET.fromstring(content)
            for item in root.findall(".//item")[:10]:
                title = item.findtext("title", "").strip()
                desc = item.findtext("description", "").strip()
                link = item.findtext("link", "").strip()
                pub_date = item.findtext("pubDate", "").strip()
                if title:
                    articles.append({
                        "title": title,
                        "description": desc,
                        "link": link or "https://pib.gov.in",
                        "pubDate": pub_date,
                        "source": "PIB National Agriculture"
                    })
    except Exception as e:
        logger.debug("Live RSS fetch bypassed or timed out: %s. Using curated fallback news.", e)

    if not articles:
        articles = list(FALLBACK_NEWS)

    _NEWS_CACHE["articles"] = articles
    _NEWS_CACHE["timestamp"] = current_time
    return articles
