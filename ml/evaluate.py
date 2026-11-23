from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

from ml.train import DATA_PATH, REPORT_DIR, _prepare_dataset

MODEL_DIR = Path(__file__).resolve().parent / "models"


def evaluate() -> dict[str, dict[str, float]]:
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATA_PATH}. Run `python -m ml.download_data` first.")
    data = _prepare_dataset(pd.read_csv(DATA_PATH))
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    summaries = {}
    for variant in ("primary", "advanced"):
        path = MODEL_DIR / f"{variant}.joblib"
        if not path.exists():
            raise FileNotFoundError(f"Model artifact missing: {path}. Run `python -m ml.train` first.")
        bundle = joblib.load(path)
        features = bundle["feature_names"]
        label_encoder = bundle.get("label_encoder", LabelEncoder().fit(data["label"].astype(str)))
        y = label_encoder.transform(data["label"].astype(str))
        _, X_test, _, y_test = train_test_split(
            data[features], y, test_size=0.2, random_state=42, stratify=y
        )
        model = bundle["model"]
        probabilities = model.predict_proba(X_test)
        predicted = model.classes_[np.argmax(probabilities, axis=1)]
        report = {
            "accuracy": float(accuracy_score(y_test, predicted)),
            "macro_f1": float(f1_score(y_test, predicted, average="macro")),
            "classification_report": classification_report(
                y_test, predicted, labels=np.arange(len(label_encoder.classes_)),
                target_names=label_encoder.classes_.tolist(), output_dict=True, zero_division=0,
            ),
            "confusion_matrix": confusion_matrix(
                y_test, predicted, labels=np.arange(len(label_encoder.classes_))
            ).tolist(),
            "labels": label_encoder.classes_.tolist(),
            "test_samples": len(y_test),
            "calibrated": True,
        }
        (REPORT_DIR / f"{variant}_evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        summaries[variant] = {key: report[key] for key in ("accuracy", "macro_f1")}
    print(json.dumps(summaries, indent=2))
    return summaries


def main() -> None:
    evaluate()


if __name__ == "__main__":
    main()
