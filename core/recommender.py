import json
from pathlib import Path
from typing import Any
import warnings

warnings.filterwarnings("ignore")
import joblib
import numpy as np

MODELS_DIR = Path("models")

AGRONOMIC_PROFILES: dict[str, dict[str, Any]] = {
    "Wheat": {"name": "Wheat (Gehun)", "seasons": ["rabi"], "t": (14, 24), "ph": (6.0, 7.5), "water": "Medium", "w_min": 30, "m_min": 0.16, "tex": ["Loam", "Clay Loam", "Sandy Loam"], "rf": None, "desc": "Cool-season winter crop; thrives in fertile, well-drained loamy soil."},
    "Rice": {"name": "Rice (Paddy)", "seasons": ["kharif"], "t": (22, 34), "ph": (5.5, 7.5), "water": "Very High", "w_min": 140, "m_min": 0.28, "tex": ["Clay", "Clay Loam", "Loam", "Silty Loam"], "rf": "rice", "desc": "Warm monsoon staple; requires high standing moisture or reliable irrigation."},
    "Sugarcane": {"name": "Sugarcane (Ganna)", "seasons": ["whole year", "kharif", "rabi"], "t": (21, 35), "ph": (6.0, 7.8), "water": "Very High", "w_min": 130, "m_min": 0.26, "tex": ["Loam", "Clay Loam", "Clay"], "rf": None, "desc": "Perennial cash crop requiring fertile soils and continuous irrigation throughout the year."},
    "Cotton(lint)": {"name": "Cotton (Kapas)", "seasons": ["kharif"], "t": (21, 34), "ph": (5.8, 8.0), "water": "Medium", "w_min": 60, "m_min": 0.18, "tex": ["Clay", "Clay Loam", "Loam"], "rf": "cotton", "desc": "Excels in deep black cotton soils with sunny, warm weather."},
    "Soyabean": {"name": "Soybean", "seasons": ["kharif"], "t": (20, 32), "ph": (6.0, 7.5), "water": "Medium", "w_min": 70, "m_min": 0.20, "tex": ["Loam", "Clay Loam"], "rf": None, "desc": "High-protein Kharif legume; thrives in well-aerated fertile soils."},
    "Bajra": {"name": "Bajra (Pearl Millet)", "seasons": ["kharif"], "t": (25, 38), "ph": (6.5, 8.2), "water": "Low", "w_min": 25, "m_min": 0.12, "tex": ["Sandy Loam", "Sandy", "Loam"], "rf": None, "desc": "Drought-hardy millet; ideal for rainfed dryland farming and light sandy soils."},
    "Jowar": {"name": "Jowar (Sorghum)", "seasons": ["kharif", "rabi"], "t": (24, 35), "ph": (6.0, 8.5), "water": "Low", "w_min": 35, "m_min": 0.14, "tex": ["Clay Loam", "Loam", "Clay"], "rf": None, "desc": "Climate-resilient grain with high water efficiency; thrives in semi-arid zones."},
    "Maize": {"name": "Maize (Makka)", "seasons": ["kharif", "rabi"], "t": (18, 32), "ph": (5.8, 7.5), "water": "Medium", "w_min": 60, "m_min": 0.18, "tex": ["Loam", "Sandy Loam", "Clay Loam"], "rf": "maize", "desc": "Versatile cereal crop; performs best in warm, fertile, well-aerated soils."},
    "Gram": {"name": "Gram (Chickpea / Chana)", "seasons": ["rabi"], "t": (15, 26), "ph": (6.0, 8.0), "water": "Low", "w_min": 20, "m_min": 0.14, "tex": ["Sandy Loam", "Clay Loam", "Loam"], "rf": "chickpea", "desc": "Premier pulse; fixes soil nitrogen and requires minimal moisture in cool weather."},
    "Arhar/Tur": {"name": "Arhar / Tur (Pigeon Pea)", "seasons": ["kharif"], "t": (20, 34), "ph": (6.0, 7.6), "water": "Low", "w_min": 45, "m_min": 0.15, "tex": ["Loam", "Clay Loam", "Sandy Loam"], "rf": "pigeonpeas", "desc": "Deep-rooted drought-tolerant legume; improves soil fertility and organic health."},
    "Moong(Green Gram)": {"name": "Moong (Green Gram)", "seasons": ["kharif", "zaid"], "t": (25, 36), "ph": (6.2, 7.5), "water": "Low", "w_min": 30, "m_min": 0.13, "tex": ["Sandy Loam", "Loam"], "rf": "mungbean", "desc": "Short-duration pulse (60-70 days); ideal for summer Zaid and crop rotation."},
    "Urad": {"name": "Urad (Blackgram)", "seasons": ["kharif", "zaid"], "t": (24, 35), "ph": (6.0, 7.5), "water": "Low", "w_min": 35, "m_min": 0.14, "tex": ["Loam", "Clay Loam"], "rf": "blackgram", "desc": "Important Kharif pulse; well-adapted to warm weather and loamy soils."},
    "Groundnut": {"name": "Groundnut (Moongphali)", "seasons": ["kharif", "zaid"], "t": (22, 33), "ph": (6.0, 7.0), "water": "Medium", "w_min": 50, "m_min": 0.16, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Major oilseed; requires loose friable sandy loam for optimal pod development."},
    "Rapeseed &Mustard": {"name": "Mustard (Sarson / Rai)", "seasons": ["rabi"], "t": (12, 25), "ph": (6.0, 7.5), "water": "Low", "w_min": 25, "m_min": 0.14, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Cool-season oilseed; thrives under bright sunny days and cool winter nights."},
    "Barley": {"name": "Barley (Jau)", "seasons": ["rabi"], "t": (12, 24), "ph": (6.5, 8.2), "water": "Low", "w_min": 20, "m_min": 0.13, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Hardy winter cereal with high tolerance to salinity and drought."},
    "Potato": {"name": "Potato (Aloo)", "seasons": ["rabi"], "t": (15, 24), "ph": (5.2, 6.5), "water": "Medium", "w_min": 45, "m_min": 0.18, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "High-value tuber crop requiring cool nights and loose, slightly acidic soils."},
    "Onion": {"name": "Onion (Pyaaz)", "seasons": ["rabi", "kharif"], "t": (15, 30), "ph": (6.0, 7.2), "water": "Medium", "w_min": 40, "m_min": 0.16, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Widely adapted bulb vegetable; requires fertile soil with uniform shallow moisture."},
    "Tomato": {"name": "Tomato", "seasons": ["rabi", "kharif", "zaid"], "t": (18, 30), "ph": (6.0, 7.0), "water": "Medium", "w_min": 40, "m_min": 0.17, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Prolific vegetable cash crop; requires good sunshine and balanced moisture."},
    "Water Melon": {"name": "Watermelon (Tarbooz)", "seasons": ["zaid"], "t": (24, 38), "ph": (6.0, 7.2), "water": "Low", "w_min": 25, "m_min": 0.12, "tex": ["Sandy", "Sandy Loam", "Loam"], "rf": "watermelon", "desc": "Hot-season summer cucurbit; sandy riverbeds and dry sunny weather maximize sweetness."},
    "Cucumber": {"name": "Cucumber (Kheera)", "seasons": ["zaid", "kharif"], "t": (22, 35), "ph": (6.0, 7.2), "water": "Medium", "w_min": 35, "m_min": 0.15, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Quick-growing summer vegetable; responds well to warmth and light irrigation."},
    "Sunflower": {"name": "Sunflower (Soorajmukhi)", "seasons": ["rabi", "kharif", "zaid"], "t": (18, 32), "ph": (6.5, 8.0), "water": "Low", "w_min": 35, "m_min": 0.15, "tex": ["Loam", "Clay Loam"], "rf": None, "desc": "Drought-tolerant oilseed adapted to diverse seasons and soil types."},
    "Sesamum": {"name": "Sesame (Til)", "seasons": ["kharif"], "t": (25, 36), "ph": (5.5, 7.5), "water": "Low", "w_min": 25, "m_min": 0.12, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Traditional rainfed oilseed; highly drought-resistant in warm conditions."},
    "Banana": {"name": "Banana (Kela)", "seasons": ["whole year"], "t": (22, 35), "ph": (6.5, 7.5), "water": "High", "w_min": 110, "m_min": 0.24, "tex": ["Loam", "Clay Loam"], "rf": "banana", "desc": "High-value perennial fruit; requires warm tropical climate and steady irrigation."},
    "Garlic": {"name": "Garlic (Lahsun)", "seasons": ["rabi"], "t": (14, 24), "ph": (6.0, 7.2), "water": "Medium", "w_min": 30, "m_min": 0.16, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Winter spice crop; requires cool vegetative growth followed by warm dry weather for bulb maturity."},
    "Ginger": {"name": "Ginger (Adrak)", "seasons": ["kharif", "whole year"], "t": (20, 32), "ph": (5.5, 6.8), "water": "High", "w_min": 90, "m_min": 0.22, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Commercial spice requiring warm humid climate and humus-rich well-drained soil."},
    "Turmeric": {"name": "Turmeric (Haldi)", "seasons": ["kharif", "whole year"], "t": (20, 34), "ph": (5.5, 7.5), "water": "High", "w_min": 90, "m_min": 0.22, "tex": ["Sandy Loam", "Clay Loam", "Loam"], "rf": None, "desc": "Long-duration cash crop; demands warm conditions and loose, well-drained soils."},
    "Dry chillies": {"name": "Chilli (Mirch)", "seasons": ["kharif", "rabi"], "t": (20, 32), "ph": (6.0, 7.0), "water": "Medium", "w_min": 45, "m_min": 0.16, "tex": ["Loam", "Clay Loam"], "rf": None, "desc": "Commercial cash spice; thrives in warm sunny conditions with good drainage."},
    "Cabbage": {"name": "Cabbage (Patta Gobhi)", "seasons": ["rabi"], "t": (14, 22), "ph": (6.0, 7.5), "water": "Medium", "w_min": 35, "m_min": 0.18, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Cool-season vegetable requiring mild temperatures and uniform moisture."},
    "Cauliflower": {"name": "Cauliflower (Phool Gobhi)", "seasons": ["rabi"], "t": (14, 22), "ph": (6.0, 7.0), "water": "Medium", "w_min": 35, "m_min": 0.18, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Winter vegetable; requires cool climate and fertile, moisture-retentive loams."},
    "Brinjal": {"name": "Brinjal (Baingan)", "seasons": ["kharif", "rabi"], "t": (20, 32), "ph": (5.5, 6.8), "water": "Medium", "w_min": 45, "m_min": 0.17, "tex": ["Loam", "Sandy Loam"], "rf": None, "desc": "Hardy warm-season vegetable with extended harvesting period."},
    "Ragi": {"name": "Ragi (Finger Millet)", "seasons": ["kharif"], "t": (20, 32), "ph": (5.0, 7.5), "water": "Low", "w_min": 30, "m_min": 0.13, "tex": ["Sandy Loam", "Loam", "Clay Loam"], "rf": None, "desc": "Nutritious drought-resistant millet; excels in red and laterite rainfed soils."},
    "Castor seed": {"name": "Castor (Arandi)", "seasons": ["kharif"], "t": (20, 35), "ph": (5.5, 7.5), "water": "Low", "w_min": 35, "m_min": 0.14, "tex": ["Sandy Loam", "Loam"], "rf": None, "desc": "Deep taproot provides high drought tolerance in marginal semi-arid soils."},
    "Linseed": {"name": "Linseed (Alsi)", "seasons": ["rabi"], "t": (12, 24), "ph": (6.0, 7.5), "water": "Low", "w_min": 25, "m_min": 0.14, "tex": ["Clay Loam", "Loam"], "rf": None, "desc": "Rabi oilseed; grows well on moisture-retentive black and alluvial soils."},
    "Masoor": {"name": "Masoor (Lentil)", "seasons": ["rabi"], "t": (12, 24), "ph": (6.0, 7.5), "water": "Low", "w_min": 20, "m_min": 0.13, "tex": ["Loam", "Clay Loam"], "rf": "lentil", "desc": "Hardy winter pulse; tolerates cold and conserved soil moisture."},
    "Jute": {"name": "Jute (Pat)", "seasons": ["kharif"], "t": (24, 36), "ph": (6.0, 7.5), "water": "Very High", "w_min": 150, "m_min": 0.28, "tex": ["Silty Loam", "Clay Loam", "Loam"], "rf": "jute", "desc": "Requires hot humid monsoon climate, fertile alluvial delta soil, and retting water."},
    "Mango": {"name": "Mango (Aam)", "seasons": ["whole year"], "t": (24, 36), "ph": (5.5, 7.5), "water": "Medium", "w_min": 40, "m_min": 0.16, "tex": ["Loam", "Sandy Loam", "Clay Loam"], "rf": "mango", "desc": "Deep-rooted perennial fruit; thrives in well-drained alluvial and red soils."},
    "Papaya": {"name": "Papaya (Papita)", "seasons": ["whole year"], "t": (22, 35), "ph": (6.0, 7.0), "water": "Medium", "w_min": 60, "m_min": 0.18, "tex": ["Sandy Loam", "Loam"], "rf": "papaya", "desc": "Fast-growing fruit; needs warm climate and well-drained soils free of waterlogging."},
    "Apple": {"name": "Apple (Seb)", "seasons": ["whole year"], "t": (10, 22), "ph": (5.5, 6.8), "water": "Medium", "w_min": 50, "m_min": 0.18, "tex": ["Loam", "Clay Loam"], "rf": "apple", "desc": "Temperate orchard crop requiring winter chilling hours and mountain loams."}
}

CROP_ALIASES = {
    "paddy": "Rice", "rice": "Rice", "wheat": "Wheat", "sugarcane": "Sugarcane",
    "cotton": "Cotton(lint)", "cotton(lint)": "Cotton(lint)", "soyabean": "Soyabean",
    "soybean": "Soyabean", "bajra": "Bajra", "pearl millet": "Bajra", "jowar": "Jowar",
    "sorghum": "Jowar", "maize": "Maize", "corn": "Maize", "gram": "Gram", "chickpea": "Gram",
    "chana": "Gram", "arhar/tur": "Arhar/Tur", "tur": "Arhar/Tur", "arhar": "Arhar/Tur",
    "moong": "Moong(Green Gram)", "moong(green gram)": "Moong(Green Gram)", "urad": "Urad",
    "blackgram": "Urad", "groundnut": "Groundnut", "peanut": "Groundnut", "mustard": "Rapeseed &Mustard",
    "rapeseed &mustard": "Rapeseed &Mustard", "barley": "Barley", "potato": "Potato", "onion": "Onion",
    "tomato": "Tomato", "watermelon": "Water Melon", "water melon": "Water Melon", "cucumber": "Cucumber",
    "sunflower": "Sunflower", "sesamum": "Sesamum", "sesame": "Sesamum", "banana": "Banana",
    "garlic": "Garlic", "ginger": "Ginger", "turmeric": "Turmeric", "dry chillies": "Dry chillies",
    "cabbage": "Cabbage", "cauliflower": "Cauliflower", "brinjal": "Brinjal", "ragi": "Ragi",
    "castor seed": "Castor seed", "linseed": "Linseed", "masoor": "Masoor", "lentil": "Masoor",
    "jute": "Jute", "mango": "Mango", "papaya": "Papaya", "apple": "Apple"
}

class RecommenderService:
    def __init__(self, models_dir: Path = MODELS_DIR) -> None:
        self.models_dir = models_dir
        self.yield_bundle: dict[str, Any] | None = None
        self.region_data: dict[str, Any] | None = None
        self.climate_rf_bundle: dict[str, Any] | None = None
        self.load()

    def load(self) -> None:
        rf_file = self.models_dir / "region_crops.json"
        if rf_file.exists():
            with open(rf_file, "r", encoding="utf-8") as f:
                self.region_data = json.load(f)

        yf = self.models_dir / "yield_model.joblib"
        if yf.exists():
            self.yield_bundle = joblib.load(yf)

        cf = self.models_dir / "climate_rf.joblib"
        if cf.exists():
            self.climate_rf_bundle = joblib.load(cf)

    @property
    def ready(self) -> bool:
        return self.region_data is not None and self.yield_bundle is not None

    def get_states(self) -> dict[str, list[str]]:
        return self.region_data.get("states", {}) if self.region_data else {}

    def resolve_crop(self, name: str) -> str:
        return CROP_ALIASES.get(name.strip().lower(), name.strip())

    def _get_candidates(self, state: str, district: str, season: str) -> list[dict[str, Any]]:
        if not self.region_data:
            return []
        d_records = self.region_data.get("district_season", {})
        s_records = self.region_data.get("state_season", {})
        key = f"{state.lower()}||{district.lower()}"
        s_low = season.lower()
        candidates, seen = [], set()

        if key in d_records:
            for item in d_records[key].get(s_low, []):
                cn = self.resolve_crop(item["crop"])
                if cn not in seen:
                    seen.add(cn)
                    candidates.append({**item, "crop": cn})
            if s_low != "whole year":
                for item in d_records[key].get("whole year", []):
                    cn = self.resolve_crop(item["crop"])
                    if cn not in seen:
                        seen.add(cn)
                        candidates.append({**item, "crop": cn})

        if len(candidates) < 6 and state.lower() in s_records:
            for item in s_records[state.lower()].get(s_low, []):
                cn = self.resolve_crop(item["crop"])
                if cn not in seen:
                    seen.add(cn)
                    candidates.append({**item, "crop": cn})
            if s_low != "whole year":
                for item in s_records[state.lower()].get("whole year", []):
                    cn = self.resolve_crop(item["crop"])
                    if cn not in seen:
                        seen.add(cn)
                        candidates.append({**item, "crop": cn})

        if not candidates:
            for cn, p in AGRONOMIC_PROFILES.items():
                if s_low in p["seasons"] or "whole year" in p["seasons"]:
                    candidates.append({"crop": cn, "median_yield": 2.2, "yield_stability": 0.75, "log_area_share": 1.2})

        return candidates

    def _predict_yield(self, state: str, district: str, season: str, crop: str) -> float:
        if not self.yield_bundle:
            return 2.0
        try:
            m, enc = self.yield_bundle["model"], self.yield_bundle["encoder"]
            cat_row = [[state.title(), district.upper(), season.lower(), crop]]
            x_cat = enc.transform(cat_row)
            x_full = np.column_stack([x_cat, np.array([[2024.0]])])
            pred = float(m.predict(x_full)[0])
            return round(max(0.1, pred), 2)
        except Exception:
            return 2.0

    def recommend(self, state: str, district: str, season: str, irrigation: str, weather: dict, soil: dict, top_k: int = 5) -> list[dict[str, Any]]:
        candidates = self._get_candidates(state, district, season)
        crops_caps = self.region_data.get("crop_caps", {}) if self.region_data else {}
        is_rainfed = irrigation.strip().lower() == "rainfed"
        avg_temp = weather.get("avg_temp", 26.0)
        avg_hum = weather.get("avg_humidity", 65.0)
        total_rain = weather.get("total_rain_44d", 60.0)
        moist = weather.get("soil_moisture_0_to_7cm", 0.20)
        ph = soil.get("ph", 6.8)
        texture = soil.get("texture", "Loam")

        results = []
        for cand in candidates:
            crop = cand["crop"]
            prof = AGRONOMIC_PROFILES.get(crop)
            p95 = max(crops_caps.get(crop, {}).get("p95", 4.0), 0.5)

            # 1. Regional ML Score (55%)
            pred_y = self._predict_yield(state, district, season, crop)
            hist_med = cand.get("median_yield", pred_y)
            eff_y = max(pred_y, hist_med * 0.8)
            y_score = min(1.0, max(0.15, eff_y / p95)) * 100.0
            cult_score = (0.55 * cand.get("yield_stability", 0.7) + 0.45 * min(1.0, cand.get("log_area_share", 1.0) / 3.0)) * 100.0
            reg_score = 0.50 * y_score + 0.50 * cult_score

            # 2. Climate & Soil Match (35%)
            if prof:
                t_min, t_max = prof["t"]
                t_fac = 1.0 if t_min <= avg_temp <= t_max else max(0.2, 1.0 - (min(abs(avg_temp - t_min), abs(avg_temp - t_max)) / 10.0))
                ph_min, ph_max = prof["ph"]
                ph_fac = 1.0 if ph_min <= ph <= ph_max else max(0.25, 1.0 - (min(abs(ph - ph_min), abs(ph - ph_max)) * 0.3))

                if not is_rainfed:
                    w_fac = 0.98
                else:
                    if prof["water"] in ("Very High", "High"):
                        w_fac = max(0.20, 0.70 - max((prof["w_min"] - total_rain) / prof["w_min"], (prof["m_min"] - moist) / prof["m_min"]) * 0.55) if (total_rain < prof["w_min"] or moist < prof["m_min"]) else 0.92
                    elif prof["water"] == "Medium":
                        w_fac = 0.65 if (total_rain < prof["w_min"] * 0.7 and moist < prof["m_min"] * 0.8) else 0.95
                    else:
                        w_fac = 1.0

                tex_fac = 1.0 if texture in prof["tex"] else 0.75
                s_fac = 1.0 if (season.lower() in prof["seasons"] or "whole year" in prof["seasons"]) else 0.60
                clim_score = (0.30 * t_fac * 100 + 0.35 * w_fac * 100 + 0.20 * ph_fac * 100 + 0.15 * tex_fac * 100) * s_fac
                display_name = prof["name"]
                water_need = prof["water"]
                explanation = prof["desc"]
            else:
                clim_score = 75.0
                display_name = crop
                water_need = "Medium"
                explanation = f"Locally established crop well suited for {district} soils."

            # 3. Climate RF Boost (10%)
            rf_score = 75.0
            if self.climate_rf_bundle and prof and prof.get("rf"):
                rf_m, classes = self.climate_rf_bundle["model"], self.climate_rf_bundle["classes"]
                lbl = prof["rf"]
                if lbl in classes:
                    try:
                        p_val = float(rf_m.predict_proba([[avg_temp, avg_hum, ph, min(2500.0, max(200.0, total_rain * 8.3))]])[0][classes.index(lbl)])
                        rf_score = min(100.0, 50.0 + p_val * 150.0)
                    except Exception:
                        pass

            final_score = round(float(np.clip(0.55 * reg_score + 0.35 * clim_score + 0.10 * rf_score, 20.0, 98.8)), 1)
            results.append({
                "crop": crop,
                "name": display_name,
                "score": final_score,
                "yield_t_ha": round(pred_y, 2),
                "water_need": water_need,
                "season": season.title(),
                "explanation": explanation
            })

        results.sort(key=lambda x: (x["score"], x["yield_t_ha"]), reverse=True)
        return results[:top_k]
