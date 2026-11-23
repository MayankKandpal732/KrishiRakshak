from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)
POLYGON = {
    "type": "Polygon",
    "coordinates": [[[77.0, 28.0], [77.1, 28.0], [77.1, 28.1], [77.0, 28.1], [77.0, 28.0]]],
}


def test_health_reports_model_state() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert isinstance(response.json()["model_ready"], bool)


def test_invalid_polygon_is_rejected() -> None:
    response = client.post("/api/soil", json={"type": "Polygon", "coordinates": [[[181, 0], [0, 0], [0, 1], [181, 0]]]})
    assert response.status_code == 422


def test_recommendation_without_trained_model_is_explicit(monkeypatch) -> None:
    monkeypatch.setattr("backend.app.routers.api.model_service._bundles", {})
    response = client.post("/api/recommend", json={"polygon": POLYGON})
    assert response.status_code == 503
    assert "python -m ml.train" in response.json()["detail"]
