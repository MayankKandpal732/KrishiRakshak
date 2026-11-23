from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.routers import api

client = TestClient(app)
POLYGON = {
    "type": "Polygon",
    "coordinates": [[[80.2, 13.0], [80.21, 13.0], [80.21, 13.01], [80.2, 13.01], [80.2, 13.0]]],
}


def test_measured_soil_test_allows_recommendations_without_soilgrids(monkeypatch) -> None:
    async def soil_unavailable(_ring):
        return {
            "depths": [
                {
                    "depth": depth,
                    "properties": {
                        "phh2o": {"value": None},
                        "nitrogen": {"value": None},
                        "bdod": {"value": None},
                    },
                }
                for depth in ("0-5cm", "5-15cm", "15-30cm")
            ],
            "samples_used": 0,
            "warnings": ["SoilGrids is temporarily unavailable."],
        }

    async def climate_available(_ring):
        return {
            "temperature_c": 27.0,
            "annual_rainfall_mm": 1_200.0,
            "mean_humidity_percent": 70.0,
            "seasonal_rainfall_mm": {},
            "days_available": 365,
            "warnings": [],
        }

    def fake_predict(features, advanced, warnings, data_quality):
        return {
            "feature_values": features,
            "model_variant": "advanced" if advanced else "primary",
            "warnings": warnings,
            "data_quality": data_quality,
            "recommendations": [],
        }

    monkeypatch.setattr(api, "fetch_soil", soil_unavailable)
    monkeypatch.setattr(api, "fetch_climate", climate_available)
    monkeypatch.setattr(api.model_service, "predict", fake_predict)

    response = client.post(
        "/api/recommend",
        json={"polygon": POLYGON, "soil_test": {"n": 70, "p": 40, "k": 50, "ph": 6.5}},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["feature_values"]["ph"] == 6.5
    assert result["feature_values"]["nitrogen"] == 70
    assert result["model_variant"] == "advanced"
