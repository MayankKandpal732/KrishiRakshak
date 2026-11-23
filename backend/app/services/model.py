from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from backend.app.settings import MODEL_DIR

logger = logging.getLogger(__name__)
FEATURE_LABELS = {
    "ph": ("Soil pH", "pH"),
    "nitrogen": ("Nitrogen proxy", "kg/ha"),
    "temperature": ("Temperature", "°C"),
    "humidity": ("Humidity", "%"),
    "rainfall": ("Annual rainfall", "mm"),
    "p": ("Measured P", "kg/ha"),
    "k": ("Measured K", "kg/ha"),
}


class ModelService:
    def __init__(self, model_dir: Path = MODEL_DIR) -> None:
        self.model_dir = model_dir
        self._bundles: dict[str, dict[str, Any]] = {}
        self._metadata: dict[str, Any] | None = None
        self.reload()

    def reload(self) -> None:
        self._bundles = {}
        metadata_path = self.model_dir / "features.json"
        if not metadata_path.exists():
            return
        try:
            self._metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
            for variant in ("primary", "advanced"):
                artifact_path = self.model_dir / f"{variant}.joblib"
                if artifact_path.exists():
                    self._bundles[variant] = joblib.load(artifact_path)
        except (OSError, ValueError, KeyError) as error:
            logger.exception("Could not load crop model artifacts: %s", error)
            self._bundles = {}
            self._metadata = None

    @property
    def ready(self) -> bool:
        return "primary" in self._bundles

    def predict(
        self,
        features: dict[str, float],
        advanced: bool,
        warnings: list[str],
        data_quality: dict[str, Any],
    ) -> dict[str, Any]:
        variant = "advanced" if advanced and "advanced" in self._bundles else "primary"
        if advanced and variant == "primary":
            warnings.append("The advanced N-P-K model is not trained; the primary model will use measured N only, not P or K.")
            data_quality["score"] = round(max(0.1, data_quality["score"] - 0.1), 2)
            data_quality["label"] = (
                "High" if data_quality["score"] >= 0.8 else "Medium" if data_quality["score"] >= 0.55 else "Low"
            )
            data_quality["notes"].append("Measured P and K were not used because the advanced model is unavailable.")
        if variant not in self._bundles:
            raise RuntimeError("Crop model is not trained. Run `python -m ml.download_data` and `python -m ml.train`.")
        bundle = self._bundles[variant]
        feature_names: list[str] = bundle["feature_names"]
        missing = [name for name in feature_names if name not in features]
        if missing:
            raise ValueError(f"Missing features required by the {variant} model: {', '.join(missing)}.")
        feature_values = {name: float(features[name]) for name in feature_names}
        ranges = bundle.get("ranges", {})
        for name, value in feature_values.items():
            feature_range = ranges.get(name, {})
            minimum, maximum = feature_range.get("min"), feature_range.get("max")
            if minimum is not None and maximum is not None and not minimum <= value <= maximum:
                feature_label = "Measured N" if advanced and name == "nitrogen" else FEATURE_LABELS.get(name, (name, ""))[0]
                warnings.append(
                    f"{feature_label} ({value:.2f}) is outside the training range "
                    f"({minimum:.2f}–{maximum:.2f}). Treat this prediction cautiously."
                )
        vector = pd.DataFrame([feature_values], columns=feature_names, dtype=float)
        probabilities = bundle["model"].predict_proba(vector)[0]
        classes = bundle["model"].classes_
        label_encoder = bundle.get("label_encoder")
        class_labels = label_encoder.inverse_transform(classes.astype(int)) if label_encoder is not None else classes
        importance = bundle.get("permutation_importance", {})
        class_profiles = bundle.get("class_profiles", {})
        recommendations: list[dict[str, Any]] = []
        for index in np.argsort(probabilities)[::-1][:5]:
            crop = str(class_labels[index])
            crop_profile = class_profiles.get(crop, {})
            factors = []
            for name in sorted(feature_names, key=lambda item: importance.get(item, 0.0), reverse=True)[:3]:
                label, unit = FEATURE_LABELS.get(name, (name, ""))
                if advanced and name == "nitrogen":
                    label = "Measured N"
                value = feature_values[name]
                profile = crop_profile.get(name, {})
                reference = profile.get("mean", bundle.get("training_means", {}).get(name, value))
                spread = profile.get("std", 0.0)
                difference = value - reference
                if spread > 0 and abs(difference) <= spread:
                    direction = "near this crop's average"
                else:
                    direction = "above this crop's average" if difference >= 0 else "below this crop's average"
                factors.append({
                    "feature": label,
                    "value": round(value, 3),
                    "unit": unit,
                    "importance": round(float(importance.get(name, 0.0)), 4),
                    "direction": direction,
                    "reference_value": round(float(reference), 3),
                })
            recommendations.append({"crop": crop, "probability": float(probabilities[index]), "factors": factors})
        return {
            "recommendations": recommendations,
            "feature_values": {
                ("Measured N" if advanced and name == "nitrogen" else FEATURE_LABELS.get(name, (name, ""))[0]):
                    {"value": value, "unit": FEATURE_LABELS.get(name, (name, ""))[1]}
                for name, value in feature_values.items()
            },
            "warnings": list(dict.fromkeys(warnings)),
            "data_quality": data_quality,
            "model_variant": variant,
        }


model_service = ModelService()
