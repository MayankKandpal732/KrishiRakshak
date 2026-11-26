from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from .lifecycle import PlantLifecycleService
from .recommender import GardenRecommender
from .tracker import GardenTrackerService

router = APIRouter()

recommender = GardenRecommender()
lifecycle_service = PlantLifecycleService(recommender)
tracker_service = GardenTrackerService()

# ----------------- Request Models -----------------
class GardenRecommendPayload(BaseModel):
    space_type: str = Field("balcony", description="balcony, terrace, backyard, window_sill, any")
    sunlight: str = Field("full_sun", description="full_sun, partial_sun, shade, any")
    category: str = Field("all", description="all, vegetable, fruit, flower, herb")
    experience: str = Field("any", description="beginner, intermediate, any")
    season: Optional[str] = Field(None, description="kharif, rabi, zaid, all_season")
    lat: Optional[float] = None
    lon: Optional[float] = None
    top_k: int = Field(8, ge=1, le=45)

class AddGardenPlantPayload(BaseModel):
    plant_id: str
    nickname: Optional[str] = None
    planted_date: Optional[str] = None
    location_type: str = "balcony"
    notes: str = ""

class UpdateGardenPlantPayload(BaseModel):
    nickname: Optional[str] = None
    notes: Optional[str] = None
    location_type: Optional[str] = None

class GardenActivityLogPayload(BaseModel):
    activity_type: str = Field(..., description="watered, fertilized, pruned, harvested, note")
    notes: str = ""
    log_date: Optional[str] = None

# ----------------- Endpoints -----------------

@router.get("/plants")
def list_plants(
    category: Optional[str] = None,
    difficulty: Optional[str] = None,
    search: Optional[str] = None,
) -> Dict[str, Any]:
    """Retrieve catalog of Indian household plants with optional filters."""
    # Sanitize in case called with Query object or string
    cat_val = category if isinstance(category, str) else None
    diff_val = difficulty if isinstance(difficulty, str) else None
    srch_val = search if isinstance(search, str) else None

    plants = recommender.get_all_plants(category=cat_val, difficulty=diff_val, search=srch_val)
    return {
        "status": "success",
        "count": len(plants),
        "plants": plants,
    }

@router.get("/plants/{plant_id}")
def get_plant(plant_id: str) -> Dict[str, Any]:
    """Retrieve detailed plant agronomic profile."""
    plant = recommender.get_plant_by_id(plant_id)
    if not plant:
        raise HTTPException(status_code=404, detail=f"Plant '{plant_id}' not found.")
    return {"status": "success", "plant": plant}

@router.post("/recommend")
def recommend_plants(p: GardenRecommendPayload) -> Dict[str, Any]:
    """Recommend home-gardening plants tailored to space, sun, and season."""
    results = recommender.recommend(
        space_type=p.space_type,
        sunlight=p.sunlight,
        category=p.category,
        experience=p.experience,
        season=p.season,
        lat=p.lat,
        lon=p.lon,
        top_k=p.top_k,
    )
    return {
        "status": "success",
        "params": {
            "space_type": p.space_type,
            "sunlight": p.sunlight,
            "category": p.category,
            "experience": p.experience,
            "season": p.season,
        },
        "count": len(results),
        "recommendations": results,
    }

@router.get("/lifecycle/{plant_id}")
def get_lifecycle(
    plant_id: str,
    planted_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Get stage-by-stage lifecycle progression and care timetable."""
    p_date = planted_date if isinstance(planted_date, str) else None
    guide = lifecycle_service.get_lifecycle_guide(plant_id, p_date)
    if not guide:
        raise HTTPException(status_code=404, detail=f"Plant '{plant_id}' not found.")
    return {"status": "success", "guide": guide}

# ----------------- My Garden Tracker Endpoints -----------------

@router.get("/my-garden")
def get_my_garden() -> Dict[str, Any]:
    """List all tracked home plants with calculated lifecycle progress."""
    records = tracker_service.get_garden_plants()
    return {
        "status": "success",
        "count": len(records),
        "garden": records,
    }

@router.post("/my-garden")
def add_to_my_garden(p: AddGardenPlantPayload) -> Dict[str, Any]:
    """Track a new plant in user's home garden."""
    try:
        record = tracker_service.add_plant(
            plant_id=p.plant_id,
            nickname=p.nickname,
            planted_date_str=p.planted_date,
            location_type=p.location_type,
            notes=p.notes,
        )
        return {"status": "success", "record": record}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/my-garden/{record_id}")
def update_garden_plant(record_id: int, p: UpdateGardenPlantPayload) -> Dict[str, Any]:
    """Update nickname, location, or notes for a tracked plant."""
    updated = tracker_service.update_plant(
        record_id=record_id,
        nickname=p.nickname,
        notes=p.notes,
        location_type=p.location_type,
    )
    if not updated:
        raise HTTPException(status_code=404, detail=f"Garden record {record_id} not found.")
    return {"status": "success", "record": updated}

@router.delete("/my-garden/{record_id}")
def delete_from_my_garden(record_id: int) -> Dict[str, Any]:
    """Remove a plant from user's garden."""
    ok = tracker_service.delete_plant(record_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Garden record {record_id} not found.")
    return {"status": "success", "deleted_id": record_id}

@router.post("/my-garden/{record_id}/log")
def log_garden_activity(record_id: int, p: GardenActivityLogPayload) -> Dict[str, Any]:
    """Log care activity (watered, fertilized, pruned, etc.)."""
    plant = tracker_service.get_plant_by_record_id(record_id)
    if not plant:
        raise HTTPException(status_code=404, detail=f"Garden record {record_id} not found.")

    log_entry = tracker_service.log_activity(
        record_id=record_id,
        activity_type=p.activity_type,
        notes=p.notes,
        log_date_str=p.log_date,
    )
    return {"status": "success", "log": log_entry}
