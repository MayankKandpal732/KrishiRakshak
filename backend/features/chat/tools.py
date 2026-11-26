"""Chat tools reading directly from KrishiRakshak's actual data stores."""
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

# DATA_DIR points to backend/features/
DATA_DIR = Path(__file__).resolve().parent.parent

def _load_json(relative_path: str) -> Any:
    target = DATA_DIR / relative_path
    if not target.exists():
        logger.warning(f"File not found: {target}")
        return None
    try:
        with open(target, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Error loading {target}: {e}")
        return None


def lookup_msp(crop_name: str) -> Dict[str, Any]:
    """Look up Minimum Support Price (MSP) in INR per quintal for Indian crops.
    Searches agri_info/data/msp.json.
    """
    if not crop_name:
        return {"found": False, "message": "Please specify a crop name to check MSP."}
    
    crops_data = _load_json("agri_info/data/msp.json")
    if not crops_data:
        return {"found": False, "message": "MSP database unavailable."}

    crops = crops_data if isinstance(crops_data, list) else crops_data.get("crops", [])
    query = crop_name.strip().lower()
    matches = []
    
    for crop in crops:
        name = crop.get("crop_name", crop.get("crop", "")).lower()
        aliases = [a.lower() for a in crop.get("aliases", [])]
        category = crop.get("season", crop.get("category", "")).lower()
        
        if query in name or any(query in a for a in aliases) or any(a in query for a in aliases) or name in query:
            matches.append({
                "crop": crop.get("crop_name", crop.get("crop", "")),
                "season": crop.get("season"),
                "msp_inr_quintal": crop.get("msp_inr_per_quintal", crop.get("msp_inr_quintal")),
                "marketing_season": crop.get("marketing_season", "2024-25"),
                "increase": crop.get("increase_over_prev_year", 0),
            })
            
    if not matches:
        return {
            "found": False,
            "message": f"No MSP record found matching '{crop_name}'. MSP is notified for 23 major crops (e.g. Wheat, Paddy, Gram, Mustard, Cotton, Sugarcane FRP)."
        }
    
    return {
        "found": True,
        "query": crop_name,
        "results": matches[:4],
        "effective_year": matches[0].get("marketing_season", "2024-25")
    }


def lookup_schemes(query: str) -> Dict[str, Any]:
    """Look up Indian central and state government agricultural schemes, subsidies, and eligibility.
    Searches agri_info/data/schemes.json.
    """
    if not query:
        return {"found": False, "message": "Please specify a search topic or scheme name."}
        
    schemes_data = _load_json("agri_info/data/schemes.json")
    if not schemes_data:
        return {"found": False, "message": "Government schemes database unavailable."}
        
    schemes = schemes_data if isinstance(schemes_data, list) else schemes_data.get("schemes", [])
    q = query.strip().lower()
    matches = []
    
    for s in schemes:
        name = s.get("name", s.get("title", "")).lower()
        category = s.get("category", "").lower()
        benefit = s.get("benefit", s.get("summary", "")).lower()
        eligibility = s.get("eligibility", "").lower()
        
        tokens = [t for t in q.split() if len(t) > 2]
        matched = False
        if q in name or q in benefit or q in category or q in eligibility:
            matched = True
        elif any(t in name or t in category or t in benefit for t in tokens):
            matched = True
            
        if matched:
            matches.append({
                "title": s.get("name", s.get("title")),
                "category": s.get("category"),
                "benefits": s.get("benefit", s.get("summary")),
                "eligibility": s.get("eligibility"),
                "apply_link": s.get("portal_url", s.get("link"))
            })
            
    if not matches:
        popular = [
            {"title": s.get("name", s.get("title")), "category": s.get("category"), "summary": s.get("benefit", s.get("summary"))}
            for s in schemes[:3]
        ]
        return {
            "found": False,
            "message": f"No specific scheme matched '{query}'. Showing top government programs:",
            "popular_schemes": popular
        }
        
    return {
        "found": True,
        "query": query,
        "count": len(matches),
        "results": matches[:3]
    }


def lookup_mandi_prices(state: str, district: str, commodity: str) -> Dict[str, Any]:
    """Look up live Mandi/APMC market arrival prices for a commodity in a district.
    Integrates with core/data.py:fetch_mandi_prices.
    """
    try:
        from core.data import fetch_mandi_prices
        result = fetch_mandi_prices(state=state, district=district, crop=commodity)
        return result
    except Exception as e:
        logger.warning(f"Error fetching mandi prices via core.data: {e}")
        return {
            "available": False,
            "message": f"Could not fetch live mandi rates for {commodity} in {district}, {state}. Reason: {str(e)}"
        }


def lookup_garden_plant(plant_name: str) -> Dict[str, Any]:
    """Look up home gardening guides, sunlight, watering, soil, and sowing season.
    Searches gardening/data/plants_india_45.json.
    """
    if not plant_name:
        return {"found": False, "message": "Please specify a plant or vegetable name."}
        
    plants_data = _load_json("gardening/data/plants_india_45.json")
    if not plants_data:
        return {"found": False, "message": "Gardening plant database unavailable."}
        
    plants = plants_data if isinstance(plants_data, list) else plants_data.get("plants", [])
    q = plant_name.strip().lower()
    matches = []
    
    for p in plants:
        name = p.get("name", "").lower()
        hindi_name = p.get("hindi_name", "").lower() if "hindi_name" in p else ""
        category = p.get("category", "").lower()
        difficulty = p.get("difficulty", "").lower()
        
        if q in name or (hindi_name and q in hindi_name) or name in q:
            matches.append({
                "name": p.get("name"),
                "hindi_name": p.get("hindi_name"),
                "category": p.get("category"),
                "difficulty": p.get("difficulty"),
                "sunlight": p.get("sunlight_requirement", p.get("sunlight")),
                "watering": p.get("water_need", p.get("watering")),
                "ideal_temp": f"{p.get('temp_min_c', 15)}-{p.get('temp_max_c', 35)}°C",
                "days_to_harvest": p.get("days_to_harvest"),
                "pot_size": f"{p.get('container_size_inches', 12)} inches",
                "seasons": p.get("seasons", [])
            })
            
    if not matches:
        return {
            "found": False,
            "message": f"No plant guide found matching '{plant_name}'. Try common plants like Tomato, Coriander, Chili, Tulsi, Spinach, or Mint."
        }
        
    return {
        "found": True,
        "query": plant_name,
        "results": matches[:2]
    }


def lookup_shop_products(query: str) -> Dict[str, Any]:
    """Look up certified farming seeds, bio-fertilizers, organic pesticides, and gardening tools.
    Searches shop/data/products.json.
    """
    if not query:
        return {"found": False, "message": "Please specify what product or equipment you need."}
        
    products_data = _load_json("shop/data/products.json")
    if not products_data:
        return {"found": False, "message": "Shop inventory unavailable."}
        
    products = products_data if isinstance(products_data, list) else products_data.get("products", [])
    q = query.strip().lower()
    tokens = [t for t in q.split() if len(t) > 2]
    matches = []
    
    for item in products:
        name = item.get("name", "").lower()
        category = item.get("category", "").lower()
        desc = item.get("short_description", item.get("description", "")).lower()
        
        matched = False
        if q in name or q in category or q in desc:
            matched = True
        elif any(t in name or t in category or t in desc for t in tokens):
            matched = True
            
        if matched:
            variants = item.get("variants", [])
            price_display = f"₹{variants[0].get('price_inr')}" if variants else f"₹{item.get('price', 0)}"
            matches.append({
                "id": item.get("id"),
                "name": item.get("name"),
                "category": item.get("category"),
                "price": price_display,
                "rating": item.get("rating", 4.8),
                "in_stock": True
            })
            
    if not matches:
        return {
            "found": False,
            "message": f"No products matching '{query}'. KrishiRakshak store has seeds, bio-fertilizers, neem oil, coco peat, and sprayer tools."
        }
        
    return {
        "found": True,
        "query": query,
        "count": len(matches),
        "results": matches[:4]
    }
