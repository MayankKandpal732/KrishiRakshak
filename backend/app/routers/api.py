from __future__ import annotations

import asyncio
from typing import Any

from fastapi import APIRouter, HTTPException, Query

from backend.app.models import NewsTranslationRequest, PolygonPayload, RecommendationRequest
from backend.app.services.model import ModelService, model_service
from backend.app.services.news import NewsCategory, NewsUnavailableError, fetch_news
from backend.app.services.translation import translate_headlines
from backend.app.services.upstream import fetch_climate, fetch_soil

router = APIRouter(prefix="/api")


@router.get("/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "model_ready": model_service.ready}


@router.get("/news")
async def news(
    category: NewsCategory = Query(default="all"),
    refresh: bool = Query(default=False),
) -> dict[str, object]:
    try:
        return await fetch_news(category, refresh)
    except NewsUnavailableError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@router.post("/news/translate")
async def translate_news(request: NewsTranslationRequest) -> dict[str, object]:
    result = await translate_headlines(request.titles, request.language)
    return {"language": request.language, **result}


@router.post("/soil")
async def soil_profile(polygon: PolygonPayload) -> dict[str, Any]:
    return await fetch_soil(polygon.exterior)


@router.post("/climate")
async def climate_summary(polygon: PolygonPayload) -> dict[str, Any]:
    return await fetch_climate(polygon.exterior)


def _average_soil(soil: dict[str, Any], property_name: str) -> float | None:
    values = [
        depth["properties"][property_name]["value"]
        for depth in soil["depths"]
        if depth["properties"].get(property_name, {}).get("value") is not None
    ]
    return sum(values) / len(values) if values else None


@router.post("/recommend")
async def recommend(request: RecommendationRequest) -> dict[str, Any]:
    if not model_service.ready:
        raise HTTPException(
            status_code=503,
            detail="Crop model is not trained. Download the public dataset and run `python -m ml.train`.",
        )
    soil, climate = await asyncio.gather(
        fetch_soil(request.polygon.exterior),
        fetch_climate(request.polygon.exterior),
    )
    warnings = soil["warnings"] + climate["warnings"]
    ph = _average_soil(soil, "phh2o")
    total_nitrogen = _average_soil(soil, "nitrogen")
    bulk_density = _average_soil(soil, "bdod")
    quality_notes = []
    quality_score = 1.0
    advanced = request.soil_test is not None
    if ph is None and request.soil_test is not None and request.soil_test.ph is not None:
        ph = request.soil_test.ph
        quality_notes.append("Measured soil-test pH was used because SoilGrids pH was unavailable.")
    if ph is None:
        raise HTTPException(status_code=503, detail="A soil pH value is required for recommendations, but SoilGrids returned no usable value.")
    if advanced:
        nitrogen = request.soil_test.n
        quality_notes.append("Measured N-P-K values were provided for the advanced model.")
    else:
        if total_nitrogen is None or bulk_density is None:
            raise HTTPException(status_code=503, detail="Soil nitrogen data is required for recommendations, but SoilGrids returned no usable value.")
        nitrogen = total_nitrogen * bulk_density * 3_000 * 0.02
        quality_score -= 0.2
        quality_notes.append(
            "Nitrogen is an estimated available-N proxy from total soil N (2% assumed availability), not a lab measurement."
        )
    missing_climate = [name for name in ("temperature_c", "mean_humidity_percent", "annual_rainfall_mm") if climate[name] is None]
    if missing_climate:
        raise HTTPException(
            status_code=503,
            detail=f"Climate data is unavailable for {', '.join(missing_climate)}; recommendations cannot be calculated.",
        )
    features = {
        "ph": ph,
        "nitrogen": nitrogen,
        "temperature": climate["temperature_c"],
        "humidity": climate["mean_humidity_percent"],
        "rainfall": climate["annual_rainfall_mm"],
    }
    if request.soil_test is not None:
        features.update({"nitrogen": request.soil_test.n, "p": request.soil_test.p, "k": request.soil_test.k})
    if soil["samples_used"] < 3:
        quality_score -= 0.1
        quality_notes.append("The soil estimate is based on fewer than three successful locations.")
    data_quality = {
        "score": round(max(0.1, min(1.0, quality_score)), 2),
        "label": "High" if quality_score >= 0.8 else "Medium" if quality_score >= 0.55 else "Low",
        "notes": quality_notes,
    }
    try:
        result = model_service.predict(features, advanced, warnings, data_quality)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return result
