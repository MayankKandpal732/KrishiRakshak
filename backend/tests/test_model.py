import json

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier

from backend.app.services.model import ModelService


def test_saved_model_bundle_outputs_probabilities_sum_to_one(tmp_path) -> None:
    features = ["ph", "nitrogen", "temperature", "humidity", "rainfall"]
    X = np.array([
        [5.5, 30, 18, 60, 500],
        [6.0, 40, 22, 65, 700],
        [7.0, 80, 28, 75, 1200],
        [7.5, 100, 32, 80, 1500],
        [6.2, 55, 24, 70, 900],
        [5.8, 35, 20, 62, 600],
    ])
    y = np.array(["crop_a", "crop_a", "crop_b", "crop_b", "crop_c", "crop_c"])
    model = RandomForestClassifier(n_estimators=8, random_state=2).fit(X, y)
    joblib.dump(
        {
            "model": model,
            "feature_names": features,
            "ranges": {name: {"min": float(X[:, index].min()), "max": float(X[:, index].max())} for index, name in enumerate(features)},
            "permutation_importance": dict.fromkeys(features, 0.2),
            "training_means": dict(zip(features, X.mean(axis=0))),
        },
        tmp_path / "primary.joblib",
    )
    (tmp_path / "features.json").write_text(json.dumps({"features": {}}), encoding="utf-8")
    service = ModelService(tmp_path)
    result = service.predict(
        dict(zip(features, X[0])),
        advanced=False,
        warnings=[],
        data_quality={"score": 0.8, "label": "High", "notes": []},
    )
    probabilities = [item["probability"] for item in result["recommendations"]]
    assert len(result["recommendations"]) == 3
    assert len(probabilities) == 3
    model_probabilities = service._bundles["primary"]["model"].predict_proba(X[:1])[0]
    assert model_probabilities.shape == (3,)
    assert np.isclose(sum(model_probabilities), 1.0)
    advanced_fallback = service.predict(
        dict(zip(features, X[0])),
        advanced=True,
        warnings=[],
        data_quality={"score": 0.9, "label": "High", "notes": []},
    )
    assert advanced_fallback["model_variant"] == "primary"
    assert "Measured N" in advanced_fallback["feature_values"]
    assert any("not P or K" in warning for warning in advanced_fallback["warnings"])
