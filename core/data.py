import io
import os
import time
from typing import Any
import requests
from PIL import Image

try:
    from rapidfuzz import fuzz, process
    RAPIDFUZZ = True
except ImportError:
    import difflib
    RAPIDFUZZ = False

STATE_CENTROIDS = {
    "Andaman and Nicobar Islands": (11.74, 92.65), "Andhra Pradesh": (15.91, 79.74),
    "Arunachal Pradesh": (28.21, 94.72), "Assam": (26.20, 92.93), "Bihar": (25.09, 85.31),
    "Chandigarh": (30.73, 76.77), "Chhattisgarh": (21.27, 81.86), "Dadra and Nagar Haveli": (20.18, 73.01),
    "Daman and Diu": (20.42, 72.83), "Delhi": (28.70, 77.10), "Goa": (15.29, 74.12),
    "Gujarat": (22.25, 71.19), "Haryana": (29.05, 76.08), "Himachal Pradesh": (31.10, 77.17),
    "Jammu and Kashmir": (33.77, 76.57), "Jharkhand": (23.61, 85.27), "Karnataka": (15.31, 75.71),
    "Kerala": (10.85, 76.27), "Ladakh": (34.15, 77.57), "Madhya Pradesh": (22.97, 78.65),
    "Maharashtra": (19.75, 75.71), "Manipur": (24.66, 93.90), "Meghalaya": (25.46, 91.36),
    "Mizoram": (23.16, 92.93), "Nagaland": (26.15, 94.56), "Odisha": (20.95, 85.09),
    "Puducherry": (11.94, 79.80), "Punjab": (31.14, 75.34), "Rajasthan": (27.02, 74.21),
    "Sikkim": (27.53, 88.51), "Tamil Nadu": (11.12, 78.65), "Telangana": (18.11, 79.01),
    "Tripura": (23.94, 91.98), "Uttar Pradesh": (26.85, 80.95), "Uttarakhand": (30.06, 79.01),
    "West Bengal": (22.98, 87.85)
}

DISTRICT_CENTROIDS = {
    ("Uttar Pradesh", "LUCKNOW"): (26.85, 80.95), ("Uttar Pradesh", "KANPUR NAGAR"): (26.45, 80.33),
    ("Uttar Pradesh", "VARANASI"): (25.32, 82.97), ("Uttar Pradesh", "AGRA"): (27.18, 78.01),
    ("Maharashtra", "NAGPUR"): (21.15, 79.08), ("Maharashtra", "PUNE"): (18.52, 73.86),
    ("Maharashtra", "NASHIK"): (19.99, 73.79), ("Punjab", "LUDHIANA"): (30.90, 75.85),
    ("Punjab", "AMRITSAR"): (31.63, 74.87), ("Andhra Pradesh", "GUNTUR"): (16.30, 80.44),
    ("Rajasthan", "JAIPUR"): (26.91, 75.78), ("Bihar", "PATNA"): (25.60, 85.14),
    ("Gujarat", "AHMEDABAD"): (23.02, 72.57), ("Madhya Pradesh", "BHOPAL"): (23.26, 77.41),
    ("Karnataka", "BANGALORE"): (12.97, 77.59), ("Tamil Nadu", "COIMBATORE"): (11.02, 76.96),
    ("West Bengal", "BURDWAN"): (23.23, 87.86), ("Haryana", "KARNAL"): (29.69, 76.98)
}

_CACHE: dict[str, tuple[float, Any]] = {}
CACHE_TTL = 3600

def _get_cache(key: str) -> Any | None:
    if key in _CACHE:
        ts, data = _CACHE[key]
        if time.time() - ts < CACHE_TTL:
            return data
        del _CACHE[key]
    return None

def _set_cache(key: str, data: Any) -> None:
    _CACHE[key] = (time.time(), data)

def get_current_season() -> str:
    m = time.gmtime().tm_mon
    return "kharif" if 6 <= m <= 10 else ("rabi" if m in (11, 12, 1, 2, 3) else "zaid")

def fuzzy_match(q: str, choices: list[str], threshold: int = 70) -> str | None:
    if not q or not choices:
        return None
    qn = q.strip().lower()
    for c in choices:
        if c.strip().lower() == qn:
            return c
    if RAPIDFUZZ:
        res = process.extractOne(q, choices, scorer=fuzz.token_sort_ratio)
        return res[0] if (res and res[1] >= threshold) else None
    matches = difflib.get_close_matches(q, choices, n=1, cutoff=threshold / 100.0)
    return matches[0] if matches else None

def reverse_geocode(lat: float, lon: float, states_dict: dict[str, list[str]]) -> dict[str, Any]:
    cache_key = f"rev_{round(lat, 2)}_{round(lon, 2)}"
    cached = _get_cache(cache_key)
    if cached:
        return cached

    url = f"https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat={lat}&lon={lon}"
    headers = {"User-Agent": "KrishiRakshak/2.0 (contact: support@krishirakshak.in)"}
    state_name, district_name = None, None

    try:
        r = requests.get(url, headers=headers, timeout=5)
        if r.status_code == 200:
            addr = r.json().get("address", {})
            st = addr.get("state") or addr.get("province")
            dst = addr.get("state_district") or addr.get("county") or addr.get("district") or addr.get("city")
            if st:
                state_name = fuzzy_match(st, list(states_dict.keys()), 70)
            if state_name and dst:
                district_name = fuzzy_match(dst, states_dict.get(state_name, []), 65)
    except Exception:
        pass

    if not state_name or not district_name:
        best_d = min(
            DISTRICT_CENTROIDS.items(),
            key=lambda x: (lat - x[1][0]) ** 2 + (lon - x[1][1]) ** 2
        )
        if (lat - best_d[1][0]) ** 2 + (lon - best_d[1][1]) ** 2 < 4.0:
            state_name, district_name = best_d[0]

    if not state_name:
        state_name = min(
            [s for s in STATE_CENTROIDS if s in states_dict],
            key=lambda s: (lat - STATE_CENTROIDS[s][0]) ** 2 + (lon - STATE_CENTROIDS[s][1]) ** 2
        )

    if not district_name and state_name in states_dict and states_dict[state_name]:
        district_name = states_dict[state_name][0]

    res = {"state": state_name, "district": district_name, "lat": lat, "lon": lon}
    _set_cache(cache_key, res)
    return res

def forward_geocode(state: str, district: str, states_dict: dict[str, list[str]]) -> tuple[float, float]:
    cache_key = f"fwd_{state}_{district}".lower()
    cached = _get_cache(cache_key)
    if cached:
        return cached

    for (s, d), coords in DISTRICT_CENTROIDS.items():
        if s.lower() == state.lower() and d.upper() == district.strip().upper():
            _set_cache(cache_key, coords)
            return coords

    url = f"https://nominatim.openstreetmap.org/search?q={district},{state},India&format=jsonv2&limit=1"
    headers = {"User-Agent": "KrishiRakshak/2.0 (contact: support@krishirakshak.in)"}
    try:
        r = requests.get(url, headers=headers, timeout=4)
        if r.status_code == 200 and r.json():
            coords = (float(r.json()[0]["lat"]), float(r.json()[0]["lon"]))
            _set_cache(cache_key, coords)
            return coords
    except Exception:
        pass

    coords = STATE_CENTROIDS.get(state, (20.5937, 78.9629))
    _set_cache(cache_key, coords)
    return coords

def fetch_live_weather(lat: float, lon: float, season: str = "kharif") -> dict[str, Any]:
    cache_key = f"w_{round(lat, 2)}_{round(lon, 2)}"
    cached = _get_cache(cache_key)
    if cached:
        return cached

    url = (
        f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
        "&past_days=30&forecast_days=14"
        "&daily=temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum"
        "&hourly=soil_moisture_0_to_7cm&timezone=auto"
    )
    try:
        r = requests.get(url, timeout=5)
        if r.status_code == 200:
            d = r.json()
            daily, hourly = d.get("daily", {}), d.get("hourly", {})
            temps = [t for t in daily.get("temperature_2m_mean", []) if t is not None]
            hums = [h for h in daily.get("relative_humidity_2m_mean", []) if h is not None]
            rains = [p for p in daily.get("precipitation_sum", []) if p is not None]
            moist = [m for m in hourly.get("soil_moisture_0_to_7cm", []) if m is not None]

            res = {
                "avg_temp": round(sum(temps) / len(temps), 1) if temps else 26.0,
                "avg_humidity": round(sum(hums) / len(hums), 1) if hums else 65.0,
                "total_rain_44d": round(sum(rains), 1) if rains else 50.0,
                "soil_moisture_0_to_7cm": round(sum(moist[-24:]) / 24.0, 3) if len(moist) >= 24 else 0.22,
                "source": "live"
            }
            _set_cache(cache_key, res)
            return res
    except Exception:
        pass

    fbs = {
        "kharif": {"avg_temp": 29.5, "avg_humidity": 76.0, "total_rain_44d": 195.0, "soil_moisture_0_to_7cm": 0.28},
        "rabi": {"avg_temp": 19.5, "avg_humidity": 55.0, "total_rain_44d": 25.0, "soil_moisture_0_to_7cm": 0.18},
        "zaid": {"avg_temp": 33.0, "avg_humidity": 42.0, "total_rain_44d": 15.0, "soil_moisture_0_to_7cm": 0.12},
        "whole year": {"avg_temp": 25.0, "avg_humidity": 60.0, "total_rain_44d": 80.0, "soil_moisture_0_to_7cm": 0.20}
    }
    res = {**fbs.get(season.lower(), fbs["kharif"]), "source": "fallback"}
    _set_cache(cache_key, res)
    return res

def _get_wcs(coverage: str, map_name: str, lat: float, lon: float) -> float | None:
    url = (
        f"https://maps.isric.org/mapserv?map=/map/{map_name}.map&SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage"
        f"&COVERAGEID={coverage}&SUBSET=long({lon-0.005},{lon+0.005})&SUBSET=lat({lat-0.005},{lat+0.005})&FORMAT=image/tiff"
    )
    try:
        r = requests.get(url, timeout=5)
        if r.status_code == 200 and r.content:
            img = Image.open(io.BytesIO(r.content))
            px = img.getpixel((img.width // 2, img.height // 2))
            if isinstance(px, (int, float)) and px > 0:
                return float(px)
    except Exception:
        pass
    return None

def fetch_soil_baseline(lat: float, lon: float) -> dict[str, Any]:
    cache_key = f"s_{round(lat, 2)}_{round(lon, 2)}"
    cached = _get_cache(cache_key)
    if cached:
        return cached

    ph_raw = _get_wcs("phh2o_0-5cm_mean", "phh2o", lat, lon)
    clay_raw = _get_wcs("clay_0-5cm_mean", "clay", lat, lon)
    sand_raw = _get_wcs("sand_0-5cm_mean", "sand", lat, lon)

    if ph_raw and ph_raw > 0:
        ph = round(ph_raw / 10.0, 1)
        clay = round(clay_raw / 10.0, 1) if clay_raw else 25.0
        sand = round(sand_raw / 10.0, 1) if sand_raw else 40.0
        silt = round(max(0.0, 100.0 - (clay + sand)), 1)
    else:
        ph, clay, sand, silt = 6.8, 25.0, 40.0, 35.0

    texture = "Clay" if clay >= 40 else ("Sandy" if sand >= 70 else ("Clay Loam" if clay >= 27 else ("Sandy Loam" if sand >= 50 else ("Silty Loam" if silt >= 50 else "Loam"))))
    res = {"ph": ph, "clay": clay, "sand": sand, "silt": silt, "texture": texture}
    _set_cache(cache_key, res)
    return res

def fetch_mandi_prices(state: str, district: str, crop: str) -> dict[str, Any]:
    key = os.getenv("AGMARKNET_API_KEY")
    if not key:
        return {"available": False}
    url = f"https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key={key}&format=json&limit=5&filters[state]={state}&filters[district]={district}&filters[commodity]={crop}"
    try:
        r = requests.get(url, timeout=4)
        if r.status_code == 200:
            return {"available": True, "records": r.json().get("records", [])}
    except Exception:
        pass
    return {"available": False}
