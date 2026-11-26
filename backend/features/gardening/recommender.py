import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from core.data import fetch_live_weather, get_current_season

DATA_PATH = Path(__file__).parent / "data" / "plants_india_45.json"

class GardenRecommender:
    def __init__(self, data_path: Optional[Path] = None):
        self.data_path = data_path or DATA_PATH
        self._plants: List[Dict[str, Any]] = []
        self._load_plants()

    def _load_plants(self) -> None:
        if self.data_path.exists():
            with open(self.data_path, "r", encoding="utf-8") as f:
                self._plants = json.load(f)
        else:
            self._plants = []

    def get_all_plants(
        self,
        category: Optional[str] = None,
        difficulty: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        results = self._plants
        if category and category.lower() != "all":
            results = [p for p in results if p.get("category", "").lower() == category.lower()]
        if difficulty and difficulty.lower() != "any":
            results = [p for p in results if p.get("difficulty", "").lower() == difficulty.lower()]
        if search:
            q = search.lower().strip()
            results = [
                p
                for p in results
                if q in p.get("name", "").lower()
                or q in p.get("hindi_name", "").lower()
                or q in p.get("botanical_name", "").lower()
            ]
        return results

    def get_plant_by_id(self, plant_id: str) -> Optional[Dict[str, Any]]:
        for p in self._plants:
            if p.get("id") == plant_id:
                return p
        return None

    def recommend(
        self,
        space_type: str = "balcony",  # balcony, terrace, backyard, window_sill, any
        sunlight: str = "full_sun",    # full_sun, partial_sun, shade, any
        category: str = "all",         # all, vegetable, fruit, flower, herb
        experience: str = "any",       # beginner, intermediate, any
        season: Optional[str] = None,  # kharif, rabi, zaid, all_season, or auto
        lat: Optional[float] = None,
        lon: Optional[float] = None,
        top_k: int = 8,
    ) -> List[Dict[str, Any]]:
        active_season = (season or get_current_season()).lower()
        if active_season not in ["kharif", "rabi", "zaid", "all_season"]:
            active_season = "all_season"

        # Optional live climate context
        weather_info: Optional[Dict[str, Any]] = None
        current_temp: Optional[float] = None
        if lat is not None and lon is not None:
            try:
                weather_info = fetch_live_weather(lat, lon, active_season)
                current_temp = weather_info.get("temperature")
            except Exception:
                weather_info = None

        scored: List[Dict[str, Any]] = []

        for p in self._plants:
            # Category filter
            if category and category != "all" and p.get("category", "").lower() != category.lower():
                continue

            score = 0.0

            # 1. Space Compatibility (Max 30 pts)
            plant_spaces = [s.lower() for s in p.get("space_type", [])]
            pot_size = p.get("container_size_inches", 12)
            if space_type == "any" or space_type.lower() in plant_spaces:
                score += 30.0
            elif space_type == "window_sill":
                # Only compact plants fit window sill
                if pot_size <= 8:
                    score += 25.0
                else:
                    score += 0.0  # Cannot fit 12-20 inch pot on sill
            else:
                # Still manageable with a deep container
                score += 15.0

            # 2. Sunlight Compatibility (Max 30 pts)
            plant_sun = p.get("sunlight_requirement", "full_sun").lower()
            req_sun = sunlight.lower()
            if req_sun == "any" or req_sun == plant_sun:
                score += 30.0
            elif req_sun == "full_sun":
                # Partial sun / shade plants will thrive or need slight shade netting
                score += 22.0
            elif req_sun == "partial_sun":
                # Full sun plants might yield slightly less but still grow
                score += 18.0 if plant_sun == "full_sun" else 25.0
            elif req_sun == "shade":
                # Only shade/partial sun plants do well
                score += 28.0 if plant_sun in ["shade", "partial_sun"] else 8.0

            # 3. Season Compatibility (Max 25 pts)
            plant_seasons = [s.lower() for s in p.get("seasons", [])]
            if "all_season" in plant_seasons or active_season in plant_seasons:
                score += 25.0
            else:
                score += 10.0  # Off-season greenhouse / indoor setup

            # 4. Experience Level (Max 15 pts)
            diff = p.get("difficulty", "easy").lower()
            if experience == "beginner":
                if diff == "easy":
                    score += 15.0
                elif diff == "moderate":
                    score += 8.0
                else:
                    score += 2.0
            else:
                score += 15.0

            # 5. Live Temperature Adjustment (+/- 5 pts)
            if current_temp is not None:
                t_min = p.get("temp_min_c", 15)
                t_max = p.get("temp_max_c", 35)
                if t_min <= current_temp <= t_max:
                    score = min(100.0, score + 5.0)
                elif current_temp < t_min - 4 or current_temp > t_max + 4:
                    score = max(20.0, score - 8.0)

            final_score = int(min(99, max(35, round(score))))

            # Formulate crisp 1-line reason
            reason = self._generate_reason(p, space_type, sunlight, active_season)

            scored.append({
                "plant": p,
                "suitability_score": final_score,
                "reason": reason,
                "container_tip": f"Recommended container: {p.get('container_size_inches', 12)}-inch pot. {p.get('growing_medium', '')}",
                "sunlight_fit": "Optimal match" if req_sun == plant_sun or req_sun == "any" else "Adaptable with care",
            })

        scored.sort(key=lambda x: x["suitability_score"], reverse=True)
        return scored[:top_k]

    def _generate_reason(self, p: Dict[str, Any], space: str, sun: str, season: str) -> str:
        name = p.get("hindi_name", p.get("name"))
        cat = p.get("category", "plant")
        pot = p.get("container_size_inches", 12)
        diff = p.get("difficulty", "easy")
        days = p.get("days_to_harvest", 60)

        if cat == "vegetable":
            return f"Ideal {season} vegetable yielding fresh {name} in {days} days; thrives in {pot}-inch pots with {diff} management."
        elif cat == "fruit":
            return f"Excellent container fruit tree adapted to Indian conditions; flourishes with full sun and regular organic compost."
        elif cat == "flower":
            return f"Prolific flowering staple sacred in Indian households; yields continuous fresh blooms in {pot}-inch balcony planters."
        else:
            return f"Essential Indian kitchen herb; fast-growing and aromatic, producing continuous leaf flushes in just {days} days."
