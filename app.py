from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from core.data import (
    fetch_live_weather,
    fetch_soil_baseline,
    forward_geocode,
    get_current_season,
    reverse_geocode,
)
from core.recommender import RecommenderService

app = FastAPI(title="KrishiRakshak", version="2.2.0", docs_url=None, redoc_url=None)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

rec = RecommenderService()

class ReverseGeocodePayload(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)

class ForwardGeocodePayload(BaseModel):
    state: str
    district: str

class RecommendationPayload(BaseModel):
    state: str
    district: str
    season: str = "kharif"
    irrigation: str = "irrigated"
    lat: float | None = None
    lon: float | None = None

@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "ready": rec.ready, "current_season": get_current_season()}

@app.get("/api/regions")
def get_regions() -> dict[str, Any]:
    return {"status": "success", "current_season": get_current_season(), "states": rec.get_states()}

@app.post("/api/geocode/reverse")
def api_reverse_geocode(p: ReverseGeocodePayload) -> dict[str, Any]:
    res = reverse_geocode(p.lat, p.lon, rec.get_states())
    return {"status": "success", "data": res}

@app.post("/api/geocode/forward")
def api_forward_geocode(p: ForwardGeocodePayload) -> dict[str, Any]:
    lat, lon = forward_geocode(p.state, p.district, rec.get_states())
    return {"status": "success", "lat": lat, "lon": lon}

@app.post("/api/recommend")
def api_recommend(p: RecommendationPayload) -> dict[str, Any]:
    states = rec.get_states()
    if not states:
        raise HTTPException(status_code=503, detail="Service not ready")

    lat, lon = p.lat, p.lon
    if lat is None or lon is None:
        lat, lon = forward_geocode(p.state, p.district, states)

    weather = fetch_live_weather(lat, lon, p.season)
    soil = fetch_soil_baseline(lat, lon)
    crops = rec.recommend(p.state, p.district, p.season, p.irrigation, weather, soil, top_k=5)

    return {
        "status": "success",
        "region": {"state": p.state, "district": p.district, "season": p.season, "irrigation": p.irrigation, "lat": lat, "lon": lon},
        "weather": weather,
        "soil": soil,
        "recommendations": crops,
    }

from backend.features.gardening.router import router as gardening_router
app.include_router(gardening_router, prefix="/api/gardening", tags=["gardening"])

from backend.features.shop.router import router as shop_router
app.include_router(shop_router, prefix="/api/shop", tags=["shop"])

from backend.features.agri_info.router import router as agri_info_router
app.include_router(agri_info_router, prefix="/api/agri-info", tags=["agri-info"])

from backend.features.chat.router import router as chat_router
app.include_router(chat_router, prefix="/api/chat", tags=["chat"])

dist_dir = Path("frontend/dist")
static_dir = Path("static")

if dist_dir.exists() and (dist_dir / "assets").exists():
    app.mount("/assets", StaticFiles(directory=dist_dir / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend_spa(full_path: str):
        file_path = dist_dir / full_path
        if full_path and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(dist_dir / "index.html")
elif static_dir.exists():
    app.mount("/static", StaticFiles(directory="static"), name="static")

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(static_dir / "index.html")
