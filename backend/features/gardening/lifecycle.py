from datetime import date, datetime
from typing import Any, Dict, List, Optional

from .recommender import GardenRecommender

class PlantLifecycleService:
    def __init__(self, recommender: Optional[GardenRecommender] = None):
        self.recommender = recommender or GardenRecommender()

    def get_lifecycle_guide(
        self,
        plant_id: str,
        planted_date_str: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        plant = self.recommender.get_plant_by_id(plant_id)
        if not plant:
            return None

        stages: List[Dict[str, Any]] = plant.get("lifecycle_stages", [])
        total_days = plant.get("days_to_harvest", 70)

        # Base response structure
        guide: Dict[str, Any] = {
            "plant_id": plant.get("id"),
            "name": plant.get("name"),
            "hindi_name": plant.get("hindi_name"),
            "category": plant.get("category"),
            "days_to_harvest": total_days,
            "growing_medium": plant.get("growing_medium"),
            "companion_plants": plant.get("companion_plants", []),
            "common_pests": plant.get("common_pests", []),
            "organic_remedies": plant.get("organic_remedies", []),
            "stages": stages,
            "planted_date": planted_date_str,
            "days_alive": 0,
            "current_stage": None,
            "progress_percent": 0,
            "days_until_harvest": total_days,
            "next_task": "Sow seeds or plant sapling in recommended potting mix.",
        }

        if not planted_date_str:
            # Return static lifecycle stages if not actively planted
            annotated_stages = []
            for idx, st in enumerate(stages):
                annotated_stages.append({
                    **st,
                    "index": idx,
                    "status": "upcoming" if idx > 0 else "initial",
                })
            guide["stages"] = annotated_stages
            return guide

        # Parse planting date
        try:
            p_date = datetime.strptime(planted_date_str[:10], "%Y-%m-%d").date()
        except ValueError:
            p_date = date.today()

        today = date.today()
        days_alive = max(0, (today - p_date).days)
        guide["days_alive"] = days_alive

        # Compute progress percentage
        progress = min(100, int((days_alive / max(1, total_days)) * 100))
        guide["progress_percent"] = progress
        guide["days_until_harvest"] = max(0, total_days - days_alive)

        # Determine current active stage
        current_stage = stages[0] if stages else None
        current_stage_idx = 0
        annotated_stages = []

        for idx, st in enumerate(stages):
            d_start, d_end = st.get("days_range", [1, total_days])
            if days_alive < d_start:
                st_status = "upcoming"
            elif d_start <= days_alive <= d_end:
                st_status = "active"
                current_stage = st
                current_stage_idx = idx
            else:
                st_status = "completed"

            annotated_stages.append({
                **st,
                "index": idx,
                "status": st_status,
                "is_current": st_status == "active",
            })

        # If past the last stage range, mark last stage as active/harvesting
        if days_alive > total_days and stages:
            current_stage = stages[-1]
            current_stage_idx = len(stages) - 1
            if annotated_stages:
                annotated_stages[-1]["status"] = "active"
                annotated_stages[-1]["is_current"] = True

        guide["stages"] = annotated_stages
        guide["current_stage"] = current_stage
        guide["current_stage_index"] = current_stage_idx

        # Generate contextual next task
        if current_stage:
            stage_name = current_stage.get("stage_name", "")
            fert = current_stage.get("fertilizer_schedule", "")
            water = current_stage.get("watering_frequency", "")
            guide["next_task"] = f"{stage_name}: {water} {fert}".strip()

        return guide
