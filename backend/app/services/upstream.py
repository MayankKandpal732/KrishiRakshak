from __future__ import annotations

import asyncio
import logging
from datetime import date, timedelta
from statistics import mean
from typing import Any

import httpx

from backend.app.services.cache import TTLCache
from backend.app.services.geometry import centroid, sample_points
from backend.app.settings import (
    NASA_POWER_URL,
    OPENLANDMAP_URL,
    OPEN_METEO_URL,
    SOIL_CONVERSIONS,
    SOIL_DEPTHS,
    SOIL_PROPERTIES,
    SOILGRID_URL,
)

logger = logging.getLogger(__name__)
soil_cache = TTLCache(ttl_seconds=86_400)
soil_failure_cache = TTLCache(ttl_seconds=180)
climate_cache = TTLCache(ttl_seconds=21_600)


async def _get_json(client: httpx.AsyncClient, url: str, params: list[tuple[str, str]] | dict[str, Any]) -> dict[str, Any]:
    for attempt in range(3):
        try:
            response = await client.get(url, params=params)
            if response.status_code == 429 or response.status_code >= 500:
                if attempt < 2:
                    await asyncio.sleep(0.4 * (2**attempt))
                    continue
            response.raise_for_status()
            return response.json()
        except (httpx.TimeoutException, httpx.NetworkError, httpx.HTTPStatusError) as error:
            status = error.response.status_code if isinstance(error, httpx.HTTPStatusError) else None
            if attempt < 2 and (status is None or status == 429 or status >= 500):
                await asyncio.sleep(0.4 * (2**attempt))
                continue
            raise
    raise RuntimeError("Upstream retry limit reached.")


def _soil_url_params(longitude: float, latitude: float) -> list[tuple[str, str]]:
    params = [("lon", f"{longitude:.5f}"), ("lat", f"{latitude:.5f}"), ("value", "mean")]
    params.extend(("property", property_name) for property_name in SOIL_PROPERTIES)
    params.extend(("depth", depth) for depth in SOIL_DEPTHS)
    return params


def _parse_soil(payload: dict[str, Any]) -> dict[str, dict[str, float | None]]:
    output: dict[str, dict[str, float | None]] = {depth: {} for depth in SOIL_DEPTHS}
    for layer in payload.get("properties", {}).get("layers", []):
        property_name = layer.get("name")
        if property_name not in SOIL_CONVERSIONS:
            continue
        divisor, _ = SOIL_CONVERSIONS[property_name]
        for item in layer.get("depths", []):
            depth_name = item.get("label")
            value = item.get("values", {}).get("mean")
            if depth_name in output and value is not None:
                output[depth_name][property_name] = value / divisor
    return output


def _parse_openlandmap(payload: dict[str, Any]) -> dict[str, dict[str, float | None]]:
    output: dict[str, dict[str, float | None]] = {depth: {} for depth in SOIL_DEPTHS}
    records = payload.get("response", [])
    if isinstance(records, dict):
        records = [records]
    if not isinstance(records, list) or not records or not isinstance(records[0], dict):
        return output
    record = records[0]
    layer_prefixes = {
        "phh2o": (10, "sol_ph.h2o_usda.4c1a2a"),
        "soc": (0.2, "sol_organic.carbon_usda.6a1c"),
        "bdod": (100, "sol_bulkdens.fineearth_usda.4a1h"),
    }
    source_depths = {"0-5cm": (0, 0), "5-15cm": (10, 10), "15-30cm": (30, 30)}
    for depth, (band_depth, label_depth) in source_depths.items():
        for property_name, (multiplier, prefix) in layer_prefixes.items():
            key = (
                f"{prefix}_m_250m_b{band_depth}..{label_depth}cm_"
                "1950..2017_v0.2.tif"
            )
            value = record.get(key)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                output[depth][property_name] = value / multiplier
    return output


def _soil_has_values(soil: dict[str, dict[str, float | None]]) -> bool:
    return any(value is not None for properties in soil.values() for value in properties.values())


def _needs_openlandmap(soil: dict[str, dict[str, float | None]]) -> bool:
    return any(
        soil.get(depth, {}).get(property_name) is None
        for depth in SOIL_DEPTHS
        for property_name in ("phh2o", "soc", "bdod")
    )


def _merge_openlandmap(
    soilgrids: dict[str, dict[str, float | None]],
    openlandmap: dict[str, dict[str, float | None]],
) -> dict[str, dict[str, float | None]]:
    merged = {depth: dict(properties) for depth, properties in soilgrids.items()}
    for depth, properties in openlandmap.items():
        for property_name, value in properties.items():
            if merged[depth].get(property_name) is None:
                merged[depth][property_name] = value
    return merged


async def fetch_soil(ring: list[list[float]]) -> dict[str, Any]:
    samples = sample_points(ring)
    results: list[tuple[dict[str, dict[str, float | None]], list[str]]] = []
    warnings: list[str] = []
    semaphore = asyncio.Semaphore(3)

    async def fetch_one(point: tuple[float, float]) -> tuple[dict[str, dict[str, float | None]], list[str]] | None:
        longitude, latitude = point
        cache_key = f"soil:{longitude:.3f}:{latitude:.3f}:v3"
        cached = await soil_cache.get(cache_key)
        if cached is not None:
            return cached["properties"], cached["sources"]
        if await soil_failure_cache.get(cache_key) is not None:
            return None
        async with semaphore:
            soilgrids_data = {depth: {} for depth in SOIL_DEPTHS}
            sources: list[str] = []
            openlandmap_data = {depth: {} for depth in SOIL_DEPTHS}
            try:
                async with httpx.AsyncClient(timeout=20, headers={"User-Agent": "KrishiRakshak/0.1"}) as client:
                    try:
                        payload = await _get_json(client, SOILGRID_URL, _soil_url_params(longitude, latitude))
                        soilgrids_data = _parse_soil(payload)
                        if _soil_has_values(soilgrids_data):
                            sources.append("SoilGrids")
                    except (httpx.HTTPError, ValueError, RuntimeError) as error:
                        logger.warning("SoilGrids sample failed at %.4f, %.4f: %s", longitude, latitude, error)
                        if isinstance(error, httpx.HTTPStatusError):
                            reason = f"upstream returned HTTP {error.response.status_code}"
                        elif isinstance(error, httpx.TimeoutException):
                            reason = "the upstream request timed out"
                        else:
                            reason = "the upstream request failed"
                        warnings.append(f"A SoilGrids sample could not be loaded because {reason}.")

                    if _needs_openlandmap(soilgrids_data):
                        try:
                            openlandmap_payload = await _get_json(
                                client,
                                OPENLANDMAP_URL,
                                {
                                    "lon": f"{longitude:.5f}",
                                    "lat": f"{latitude:.5f}",
                                    "coll": "predicted250m",
                                    "regex": (
                                        r"sol_(ph\.h2o_usda\.4c1a2a|organic\.carbon_usda\.6a1c|"
                                        r"bulkdens\.fineearth_usda\.4a1h)_m_250m_.*_.*_go_epsg\.4326_v0\.2\.tif"
                                    ),
                                },
                            )
                            openlandmap_data = _parse_openlandmap(openlandmap_payload)
                            if _soil_has_values(openlandmap_data):
                                sources.append("OpenLandMap")
                                warnings.append(
                                    "OpenLandMap supplied modeled pH, organic-carbon, or bulk-density estimates "
                                    "where SoilGrids data was missing. These 250 m estimates represent long-term "
                                    "soil predictions, not current field measurements."
                                )
                            else:
                                warnings.append("OpenLandMap returned no usable estimates for this sample.")
                        except (httpx.HTTPError, ValueError, RuntimeError) as error:
                            logger.warning(
                                "OpenLandMap fallback failed at %.4f, %.4f: %s",
                                longitude,
                                latitude,
                                error,
                            )
                            if isinstance(error, httpx.HTTPStatusError):
                                reason = f"upstream returned HTTP {error.response.status_code}"
                            elif isinstance(error, httpx.TimeoutException):
                                reason = "the upstream request timed out"
                            else:
                                reason = "the upstream request failed"
                            warnings.append(f"OpenLandMap fallback could not be loaded because {reason}.")

                merged = _merge_openlandmap(soilgrids_data, openlandmap_data)
                if _soil_has_values(merged):
                    result = {"properties": merged, "sources": list(dict.fromkeys(sources))}
                    await soil_cache.set(cache_key, result)
                    return merged, result["sources"]
                await soil_failure_cache.set(cache_key, True)
                return None
            except httpx.HTTPError as error:
                logger.warning("Soil sample failed at %.4f, %.4f: %s", longitude, latitude, error)
                await soil_failure_cache.set(cache_key, True)
                warnings.append("A soil-data request could not be completed.")
                return None

    responses = await asyncio.gather(*(fetch_one(point) for point in samples))
    results = [result for result in responses if result is not None]
    if len(results) < len(samples):
        warnings.append(f"Partial soil coverage: {len(results)} of {len(samples)} sample points succeeded.")
    if not results:
        warnings.append("SoilGrids returned no usable samples for this polygon.")

    depths: list[dict[str, Any]] = []
    missing_properties: set[str] = set()
    for depth in SOIL_DEPTHS:
        properties: dict[str, dict[str, Any]] = {}
        for property_name, (_, unit) in SOIL_CONVERSIONS.items():
            values = [
                soil[depth][property_name]
                for soil, _ in results
                if soil.get(depth, {}).get(property_name) is not None
            ]
            properties[property_name] = {"value": mean(values) if values else None, "unit": unit}
            if not values:
                missing_properties.add(property_name)
        depths.append({"depth": depth, "properties": properties})
    if missing_properties:
        warnings.append(f"SoilGrids returned no usable values for: {', '.join(sorted(missing_properties))}.")
    sources = list(dict.fromkeys(source for _, sample_sources in results for source in sample_sources))
    return {
        "depths": depths,
        "samples_used": len(results),
        "sources": sources,
        "warnings": list(dict.fromkeys(warnings)),
    }


def _season(month: int) -> str:
    if month in (12, 1, 2):
        return "Winter"
    if month in (3, 4, 5):
        return "Pre-monsoon"
    if month in (6, 7, 8, 9):
        return "Monsoon"
    return "Post-monsoon"


def _valid_daily_values(values: dict[str, Any]) -> dict[str, float]:
    return {
        day: float(value)
        for day, value in values.items()
        if isinstance(value, (int, float)) and float(value) > -900
    }


def _climate_summary(
    temperatures: dict[str, float],
    rainfall: dict[str, float],
    humidity: dict[str, float],
    source: str,
    warnings: list[str],
) -> dict[str, Any]:
    seasons = {season: 0.0 for season in ("Winter", "Pre-monsoon", "Monsoon", "Post-monsoon")}
    for day, amount in rainfall.items():
        seasons[_season(date.fromisoformat(f"{day[:4]}-{day[4:6]}-{day[6:]}").month)] += amount
    return {
        "temperature_c": mean(temperatures.values()) if temperatures else None,
        "annual_rainfall_mm": sum(rainfall.values()) if rainfall else None,
        "mean_humidity_percent": mean(humidity.values()) if humidity else None,
        "seasonal_rainfall_mm": seasons if rainfall else {season: None for season in seasons},
        "days_available": len(temperatures),
        "source": source,
        "warnings": warnings,
    }


async def fetch_climate(ring: list[list[float]]) -> dict[str, Any]:
    longitude, latitude = centroid(ring)
    cache_key = f"climate:{longitude:.3f}:{latitude:.3f}:365d:v2"
    cached = await climate_cache.get(cache_key)
    if cached is not None:
        return cached
    end = date.today() - timedelta(days=1)
    start = end - timedelta(days=364)
    params = {
        "latitude": round(latitude, 4),
        "longitude": round(longitude, 4),
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "daily": "temperature_2m_mean,precipitation_sum,relative_humidity_2m_mean",
        "timezone": "UTC",
    }
    warnings: list[str] = []
    open_meteo_error: Exception | None = None
    open_meteo_summary: dict[str, Any] | None = None
    try:
        async with httpx.AsyncClient(timeout=30, headers={"User-Agent": "KrishiRakshak/0.1"}) as client:
            payload = await _get_json(client, OPEN_METEO_URL, params)
        daily = payload.get("daily", {})
        dates = daily.get("time", [])

        def dated_values(key: str) -> dict[str, float]:
            return {
                day.replace("-", ""): float(value)
                for day, value in zip(dates, daily.get(key, []))
                if isinstance(value, (int, float))
            }

        open_meteo_summary = _climate_summary(
            dated_values("temperature_2m_mean"),
            dated_values("precipitation_sum"),
            dated_values("relative_humidity_2m_mean"),
            "Open-Meteo",
            [],
        )
    except (httpx.HTTPError, ValueError, RuntimeError) as error:
        logger.warning("Open-Meteo request failed: %s", error)
        open_meteo_error = error

    required_values = ("temperature_c", "annual_rainfall_mm", "mean_humidity_percent")
    if open_meteo_summary and all(open_meteo_summary[key] is not None for key in required_values):
        data = open_meteo_summary
        if data["mean_humidity_percent"] is None:
            data["warnings"].append("Open-Meteo did not return daily relative humidity.")
    else:
        nasa_params = {
            "parameters": "T2M,RH2M,PRECTOTCORR",
            "community": "AG",
            "longitude": round(longitude, 4),
            "latitude": round(latitude, 4),
            "start": start.strftime("%Y%m%d"),
            "end": end.strftime("%Y%m%d"),
            "format": "JSON",
            "time-standard": "UTC",
        }
        try:
            async with httpx.AsyncClient(timeout=45, headers={"User-Agent": "KrishiRakshak/0.1"}) as client:
                nasa_payload = await _get_json(client, NASA_POWER_URL, nasa_params)
            parameters = nasa_payload.get("properties", {}).get("parameter", {})
            nasa_temperatures = _valid_daily_values(parameters.get("T2M", {}))
            nasa_rainfall = _valid_daily_values(parameters.get("PRECTOTCORR", {}))
            nasa_humidity = _valid_daily_values(parameters.get("RH2M", {}))
            warnings.append("NASA POWER data was used as the climate source.")
            if open_meteo_error:
                warnings.append("Open-Meteo was unavailable; NASA POWER fallback was used.")
            else:
                warnings.append("Open-Meteo returned incomplete climate data; NASA POWER fallback was used.")
            data = _climate_summary(nasa_temperatures, nasa_rainfall, nasa_humidity, "NASA POWER", warnings)
            if not all(data[key] is not None for key in required_values):
                raise ValueError("NASA POWER response did not contain all required daily climate variables.")
        except (httpx.HTTPError, ValueError, RuntimeError) as error:
            logger.warning("NASA POWER fallback failed: %s", error)
            if open_meteo_summary:
                data = open_meteo_summary
                data["warnings"].append(
                    f"NASA POWER fallback was unavailable ({type(error).__name__}); showing partial Open-Meteo data."
                )
            else:
                data = _climate_summary(
                    {}, {}, {}, "Unavailable",
                    [
                        f"Open-Meteo is unavailable ({type(open_meteo_error).__name__ if open_meteo_error else 'incomplete data'}).",
                        f"NASA POWER fallback is unavailable ({type(error).__name__}).",
                    ],
                )
    await climate_cache.set(cache_key, data)
    return data
