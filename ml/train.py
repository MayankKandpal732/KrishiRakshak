from __future__ import annotations

import json
import warnings
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.preprocessing import LabelEncoder

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "ml" / "data" / "Crop_recommendation.csv"
MODEL_DIR = ROOT / "ml" / "models"
REPORT_DIR = ROOT / "ml" / "reports"
PRIMARY_FEATURES = ["ph", "nitrogen", "temperature", "humidity", "rainfall"]
ADVANCED_FEATURES = PRIMARY_FEATURES + ["p", "k"]
UNIT_MAP = {
    "ph": "pH",
    "nitrogen": "kg/ha",
    "temperature": "°C",
    "humidity": "%",
    "rainfall": "mm",
    "p": "kg/ha",
    "k": "kg/ha",
}


def _model_candidates() -> dict[str, Any]:
    candidates: dict[str, Any] = {
        "RandomForest": RandomForestClassifier(random_state=42, class_weight="balanced", n_jobs=1),
    }
    try:
        from xgboost import XGBClassifier

        candidates["XGBoost"] = XGBClassifier(
            random_state=42, eval_metric="mlogloss", n_jobs=1, tree_method="hist"
        )
    except ImportError:
        warnings.warn("xgboost is not installed; comparing Random Forest only.", stacklevel=2)
    return candidates


def _prepare_dataset(data: pd.DataFrame) -> pd.DataFrame:
    required = {"N", "P", "K", "temperature", "humidity", "ph", "rainfall", "label"}
    missing = required - set(data.columns)
    if missing:
        raise ValueError(f"Dataset is missing required columns: {', '.join(sorted(missing))}.")
    cleaned = data[list(required)].copy()
    for column in required - {"label"}:
        cleaned[column] = pd.to_numeric(cleaned[column], errors="coerce")
    cleaned = cleaned.dropna()
    if cleaned.empty:
        raise ValueError("Dataset contains no complete numeric records.")
    cleaned = cleaned.rename(columns={"N": "nitrogen", "P": "p", "K": "k"})
    return cleaned


def _search_space(model_name: str) -> dict[str, list[Any]]:
    if model_name == "XGBoost":
        return {"n_estimators": [100, 160], "max_depth": [3, 5], "learning_rate": [0.1]}
    return {"n_estimators": [100, 200], "max_depth": [None, 16], "min_samples_leaf": [1]}


def train_variant(data: pd.DataFrame, variant: str) -> tuple[dict[str, Any], dict[str, Any]]:
    feature_names = PRIMARY_FEATURES if variant == "primary" else ADVANCED_FEATURES
    X = data[feature_names]
    label_encoder = LabelEncoder().fit(data["label"].astype(str))
    y = label_encoder.transform(data["label"].astype(str))
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    reports = []
    searches: list[tuple[float, str, Any, Any]] = []
    for name, estimator in _model_candidates().items():
        print(f"[{variant}] Searching {name} with five-fold cross-validation...", flush=True)
        search = GridSearchCV(
            estimator,
            _search_space(name),
            scoring="f1_macro",
            cv=folds,
            n_jobs=1,
            refit=True,
            verbose=1,
        )
        search.fit(X_train, y_train)
        candidate = search.best_estimator_
        predictions = candidate.predict(X_test)
        metrics = {
            "model": name,
            "cv_macro_f1": float(search.best_score_),
            "accuracy": float(accuracy_score(y_test, predictions)),
            "macro_f1": float(f1_score(y_test, predictions, average="macro")),
            "best_params": search.best_params_,
        }
        reports.append(metrics)
        searches.append((metrics["cv_macro_f1"], name, candidate, search))
    _, selected_name, best_estimator, search = max(searches, key=lambda item: item[0])

    try:
        calibrated = CalibratedClassifierCV(estimator=best_estimator, method="sigmoid", cv=3)
        calibrated.fit(X_train, y_train)
    except ValueError:
        calibrated = CalibratedClassifierCV(estimator=best_estimator, method="sigmoid", cv=2)
        calibrated.fit(X_train, y_train)
    probabilities = calibrated.predict_proba(X_test)
    predictions = calibrated.classes_[np.argmax(probabilities, axis=1)]
    importance_result = permutation_importance(
        calibrated, X_test, y_test, n_repeats=5, random_state=42, scoring="f1_macro", n_jobs=1
    )
    importance = {
        feature: max(0.0, float(score))
        for feature, score in zip(feature_names, importance_result.importances_mean)
    }
    if not any(importance.values()):
        importance = dict(zip(feature_names, [1 / len(feature_names)] * len(feature_names)))
    ranges = {
        feature: {"min": float(data[feature].min()), "max": float(data[feature].max()), "unit": UNIT_MAP[feature]}
        for feature in feature_names
    }
    bundle = {
        "model": calibrated,
        "label_encoder": label_encoder,
        "feature_names": feature_names,
        "ranges": ranges,
        "permutation_importance": importance,
        "training_means": {feature: float(data[feature].mean()) for feature in feature_names},
        "class_profiles": {
            str(label): {
                feature: {
                    "mean": float(group[feature].mean()),
                    "std": float(group[feature].std()) if len(group) > 1 else 0.0,
                }
                for feature in feature_names
            }
            for label, group in data.assign(label=data["label"].astype(str)).groupby("label")
        },
    }
    report = {
        "variant": variant,
        "selected_model": selected_name,
        "comparison": reports,
        "best_params": search.best_params_,
        "accuracy": float(accuracy_score(y_test, predictions)),
        "macro_f1": float(f1_score(y_test, predictions, average="macro")),
        "classification_report": classification_report(
            y_test, predictions, labels=np.arange(len(label_encoder.classes_)),
            target_names=label_encoder.classes_.tolist(), output_dict=True, zero_division=0,
        ),
        "confusion_matrix": confusion_matrix(
            y_test, predictions, labels=np.arange(len(label_encoder.classes_))
        ).tolist(),
        "labels": label_encoder.classes_.tolist(),
        "permutation_importance": importance,
        "training_samples": int(len(data)),
        "test_samples": int(len(y_test)),
        "features": ranges,
        "calibrated": True,
    }
    return bundle, report


def train(data_path: Path = DATA_PATH) -> dict[str, Any]:
    if not data_path.exists():
        raise FileNotFoundError(f"Dataset not found at {data_path}. Run `python -m ml.download_data` first.")
    data = _prepare_dataset(pd.read_csv(data_path))
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    results = {}
    metadata: dict[str, Any] = {
        "source": "Kaggle Crop Recommendation dataset",
        "primary_features": PRIMARY_FEATURES,
        "advanced_features": ADVANCED_FEATURES,
        "units": UNIT_MAP,
        "features": {},
        "model_selection": "Five-fold stratified CV, small grid search, held-out stratified 20% test set, sigmoid calibration.",
        "explainability": "Held-out permutation importance; factors are model influence indicators, not causal explanations.",
        "limitations": [
            "Dataset nitrogen represents source-dataset N and is not SoilGrids total soil nitrogen.",
            "SoilGrids total N is converted to an available-N-like proxy using an assumed 2% availability fraction.",
            "Source dataset has no organic-carbon or soil-texture features.",
        ],
    }
    for variant in ("primary", "advanced"):
        print(f"Training {variant} crop model ({len(data):,} records)...", flush=True)
        bundle, report = train_variant(data, variant)
        joblib.dump(bundle, MODEL_DIR / f"{variant}.joblib")
        (REPORT_DIR / f"{variant}_metrics.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        results[variant] = report
        metadata["features"][variant] = bundle["ranges"]
    (MODEL_DIR / "features.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(json.dumps({key: {metric: value for metric, value in report.items() if metric in {"selected_model", "accuracy", "macro_f1"}} for key, report in results.items()}, indent=2))
    return results


def main() -> None:
    train()


if __name__ == "__main__":
    main()
