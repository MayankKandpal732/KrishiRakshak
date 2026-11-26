"""
KrishiRakshak ML Training Pipeline (train.py)

1. Preprocesses India Crop Production dataset (data/india_crop_production.csv).
   - Drops null/zero Area and Production.
   - Computes Yield = Production / Area.
   - Cleans text and normalizes Season (kharif, rabi, zaid, whole year).
   - Filters aggregate summary rows.
   - Clips 99th percentile yield outliers per crop.
2. Trains LightGBM / Gradient Boosting Yield Regressor:
   - Target: Yield (t/ha)
   - Features: State_Name, District_Name, Season, Crop, Crop_Year
   - Evaluates with 80/20 train/val split (R2, MAE).
   - Saves to models/yield_model.joblib.
3. Computes historical crop statistics per (State, District, Season) and State fallback:
   - median_yield, mean_yield, yield_stability, log_area_share, area_share, sample_count.
   - Exports compact models/region_crops.json.
4. Trains 4-feature Climate Random Forest Classifier on data/crop_recommendation.csv:
   - Features: ['temperature', 'humidity', 'ph', 'rainfall'] (NPK dropped).
   - Evaluates accuracy on held-out test split.
   - Saves to models/climate_rf.joblib.
"""

from __future__ import annotations

import json
import logging
import os
import sys
import time
from pathlib import Path

# Silence Windows localized loky multiprocessing warning if needed
os.environ["LOKY_MAX_CPU_COUNT"] = "4"

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OrdinalEncoder

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("train")

DATA_DIR = Path("data")
MODELS_DIR = Path("models")
MODELS_DIR.mkdir(parents=True, exist_ok=True)

SEASON_NORM_MAP = {
    "kharif": "kharif",
    "autumn": "kharif",
    "rabi": "rabi",
    "winter": "rabi",
    "summer": "zaid",
    "zaid": "zaid",
    "whole year": "whole year",
    "whole-year": "whole year",
}

AGGREGATE_CROPS = {
    "total foodgrain",
    "pulses total",
    "oilseeds total",
    "other fibres",
    "other misc. pulses",
    "other oilseeds",
    "other  rabi pulses",
    "other kharif pulses",
    "other cereals & millets",
    "other fresh fruits",
    "other vegetables",
    "other citrus fruit",
    "other dry fruit",
    "cond-spcs other",
}


def find_crop_production_file() -> Path:
    candidates = [
        DATA_DIR / "india_crop_production.csv",
        DATA_DIR / "crop_production.csv",
        Path("crop_production.csv"),
    ]
    for p in candidates:
        if p.exists():
            return p
    raise FileNotFoundError("Could not find crop production CSV in data/ directory.")


def find_crop_recommendation_file() -> Path | None:
    candidates = [
        DATA_DIR / "crop_recommendation.csv",
        DATA_DIR / "Crop_recommendation.csv",
        Path("Crop_recommendation.csv"),
    ]
    for p in candidates:
        if p.exists():
            return p
    return None


def clean_production_data(df: pd.DataFrame) -> pd.DataFrame:
    logger.info("Raw crop production rows: %d", len(df))
    df = df.dropna(subset=["Area", "Production", "State_Name", "District_Name", "Season", "Crop"]).copy()
    df["Area"] = pd.to_numeric(df["Area"], errors="coerce")
    df["Production"] = pd.to_numeric(df["Production"], errors="coerce")
    df = df.dropna(subset=["Area", "Production"])
    df = df[(df["Area"] > 0) & (df["Production"] > 0)].copy()

    df["State_Name"] = df["State_Name"].astype(str).str.strip().str.title()
    df["District_Name"] = df["District_Name"].astype(str).str.strip().str.upper()
    df["Crop"] = df["Crop"].astype(str).str.strip()
    df["Season_Raw"] = df["Season"].astype(str).str.strip().str.lower()
    df["Season"] = df["Season_Raw"].map(SEASON_NORM_MAP).fillna("whole year")

    # Exclude aggregate category rows
    df = df[~df["Crop"].str.lower().isin(AGGREGATE_CROPS)].copy()

    # Calculate Yield in metric tons per hectare (t/ha)
    df["Yield"] = df["Production"] / df["Area"]

    # Clip 99th percentile yield outliers per crop to eliminate recording errors
    q99 = df.groupby("Crop")["Yield"].transform(lambda s: s.quantile(0.99))
    df["Yield"] = df["Yield"].clip(upper=q99)

    logger.info("Cleaned and valid crop production rows: %d across %d crops", len(df), df["Crop"].nunique())
    return df


def train_yield_regressor(df: pd.DataFrame) -> tuple[dict, float, float]:
    logger.info("Training Yield Regressor (LightGBM)...")
    feature_cols = ["State_Name", "District_Name", "Season", "Crop", "Crop_Year"]
    cat_cols = ["State_Name", "District_Name", "Season", "Crop"]

    encoder = OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)
    X_cat = encoder.fit_transform(df[cat_cols])
    X = np.column_stack([X_cat, df["Crop_Year"].values.astype(float)])
    y = df["Yield"].values.astype(float)

    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.15, random_state=42)

    model = lgb.LGBMRegressor(
        n_estimators=180,
        learning_rate=0.08,
        num_leaves=63,
        min_child_samples=20,
        random_state=42,
        verbose=-1,
        n_jobs=-1,
    )
    model.fit(X_train, y_train, categorical_feature=[0, 1, 2, 3])

    val_preds = model.predict(X_val)
    val_preds = np.clip(val_preds, 0, None)
    val_r2 = float(r2_score(y_val, val_preds))
    val_mae = float(mean_absolute_error(y_val, val_preds))

    logger.info(">>> Yield Model Validation Metrics: R² = %.4f | MAE = %.4f t/ha", val_r2, val_mae)

    bundle = {
        "model": model,
        "encoder": encoder,
        "cat_cols": cat_cols,
        "feature_cols": feature_cols,
        "metrics": {"r2": val_r2, "mae": val_mae},
    }
    joblib.dump(bundle, MODELS_DIR / "yield_model.joblib", compress=3)
    logger.info("Saved yield model bundle to %s", MODELS_DIR / "yield_model.joblib")
    return bundle, val_r2, val_mae


def build_region_crops_stats(df: pd.DataFrame) -> dict:
    logger.info("Building historical region crops statistics...")

    # Build State -> sorted Districts mapping
    states_dict: dict[str, list[str]] = {}
    for state, sub in df.groupby("State_Name"):
        states_dict[state] = sorted(sub["District_Name"].unique().tolist())

    dist_season_totals = df.groupby(["State_Name", "District_Name", "Season"])["Area"].sum().to_dict()
    state_season_totals = df.groupby(["State_Name", "Season"])["Area"].sum().to_dict()

    # Per district-season stats
    district_records: dict[str, dict[str, list[dict]]] = {}
    for (state, dist, season, crop), grp in df.groupby(["State_Name", "District_Name", "Season", "Crop"]):
        key = f"{state.lower()}||{dist.lower()}"
        if key not in district_records:
            district_records[key] = {}
        if season not in district_records[key]:
            district_records[key][season] = []

        y = grp["Yield"].values
        mean_y = float(np.mean(y))
        std_y = float(np.std(y)) if len(y) > 1 else 0.0
        cv = (std_y / mean_y) if mean_y > 0 else 1.0
        stability = round(float(1.0 / (1.0 + cv)), 3)

        tot_area = float(grp["Area"].sum())
        d_tot = dist_season_totals.get((state, dist, season), tot_area)
        share = float(tot_area / d_tot) if d_tot > 0 else 0.0
        log_share = round(float(np.log1p(share * 100.0)), 3)

        district_records[key][season].append({
            "crop": crop,
            "median_yield": round(float(np.median(y)), 2),
            "mean_yield": round(mean_y, 2),
            "yield_stability": stability,
            "log_area_share": log_share,
            "area_share": round(share, 4),
            "sample_count": int(len(grp)),
        })

    # Sort and retain top 25 candidate crops per district-season
    for key in district_records:
        for season in district_records[key]:
            district_records[key][season].sort(
                key=lambda x: (x["log_area_share"] * 0.7 + x["yield_stability"] * 0.3),
                reverse=True,
            )
            district_records[key][season] = district_records[key][season][:25]

    # State-level fallback
    state_records: dict[str, dict[str, list[dict]]] = {}
    for (state, season, crop), grp in df.groupby(["State_Name", "Season", "Crop"]):
        skey = state.lower()
        if skey not in state_records:
            state_records[skey] = {}
        if season not in state_records[skey]:
            state_records[skey][season] = []

        y = grp["Yield"].values
        mean_y = float(np.mean(y))
        std_y = float(np.std(y)) if len(y) > 1 else 0.0
        cv = (std_y / mean_y) if mean_y > 0 else 1.0
        stability = round(float(1.0 / (1.0 + cv)), 3)

        tot_area = float(grp["Area"].sum())
        s_tot = state_season_totals.get((state, season), tot_area)
        share = float(tot_area / s_tot) if s_tot > 0 else 0.0
        log_share = round(float(np.log1p(share * 100.0)), 3)

        state_records[skey][season].append({
            "crop": crop,
            "median_yield": round(float(np.median(y)), 2),
            "mean_yield": round(mean_y, 2),
            "yield_stability": stability,
            "log_area_share": log_share,
            "area_share": round(share, 4),
            "sample_count": int(len(grp)),
        })

    for skey in state_records:
        for season in state_records[skey]:
            state_records[skey][season].sort(
                key=lambda x: (x["log_area_share"] * 0.7 + x["yield_stability"] * 0.3),
                reverse=True,
            )
            state_records[skey][season] = state_records[skey][season][:30]

    # Global crop percentiles (95th percentile yield for normalization)
    crop_caps = {}
    for crop, grp in df.groupby("Crop"):
        p95 = float(grp["Yield"].quantile(0.95))
        p50 = float(grp["Yield"].median())
        crop_caps[crop] = {
            "p95": round(max(p95, 0.1), 2),
            "median": round(max(p50, 0.05), 2),
            "total_records": int(len(grp)),
        }

    region_crops_data = {
        "states": states_dict,
        "district_season": district_records,
        "state_season": state_records,
        "crop_caps": crop_caps,
        "all_crops": sorted(list(crop_caps.keys())),
    }

    out_file = MODELS_DIR / "region_crops.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(region_crops_data, f, separators=(",", ":"))
    logger.info("Saved compact region crops data to %s (size: %.2f MB)", out_file, out_file.stat().st_size / 1024 / 1024)
    return region_crops_data


def train_climate_rf() -> tuple[dict | None, float | None]:
    p = find_crop_recommendation_file()
    if not p:
        logger.warning("data/crop_recommendation.csv not found; skipping secondary climate model.")
        return None, None

    logger.info("Training 4-feature Climate Random Forest on %s...", p)
    df = pd.read_csv(p)
    feature_cols = ["temperature", "humidity", "ph", "rainfall"]
    for col in feature_cols + ["label"]:
        if col not in df.columns:
            logger.error("Missing column %s in %s; skipping climate RF.", col, p)
            return None, None

    X = df[feature_cols].copy()
    y = df["label"].astype(str).str.lower().str.strip()

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    rf = RandomForestClassifier(n_estimators=100, max_depth=16, random_state=42, n_jobs=-1)
    rf.fit(X_train, y_train)

    test_preds = rf.predict(X_test)
    acc = float(accuracy_score(y_test, test_preds))
    logger.info(">>> Climate RF Model Validation Accuracy: %.4f (%.2f%%)", acc, acc * 100)

    bundle = {
        "model": rf,
        "feature_cols": feature_cols,
        "classes": list(rf.classes_),
        "metrics": {"accuracy": acc},
    }
    joblib.dump(bundle, MODELS_DIR / "climate_rf.joblib", compress=3)
    logger.info("Saved climate RF bundle to %s", MODELS_DIR / "climate_rf.joblib")
    return bundle, acc


def main() -> int:
    t_start = time.time()
    print("=" * 65)
    print("KrishiRakshak Upgrade: Region-Based ML Training Pipeline")
    print("=" * 65)

    prod_file = find_crop_production_file()
    logger.info("Loading crop production dataset from: %s", prod_file)
    df_raw = pd.read_csv(prod_file)
    df_clean = clean_production_data(df_raw)

    yield_bundle, r2, mae = train_yield_regressor(df_clean)
    region_stats = build_region_crops_stats(df_clean)
    climate_bundle, acc = train_climate_rf()

    meta = {
        "trained_at": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
        "total_records_trained": len(df_clean),
        "total_states": len(region_stats["states"]),
        "total_crops": len(region_stats["all_crops"]),
        "yield_model": {
            "algorithm": "LightGBM Regressor",
            "features": yield_bundle["feature_cols"],
            "r2": r2,
            "mae_t_ha": mae,
        },
        "climate_model": {
            "algorithm": "RandomForestClassifier",
            "features": ["temperature", "humidity", "ph", "rainfall"],
            "accuracy": acc,
        } if acc is not None else None,
    }

    with open(MODELS_DIR / "model_meta.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    total_time = time.time() - t_start
    print("=" * 65)
    print("Training Completed Successfully in {:.2f}s!".format(total_time))
    print(f"Yield Model R2: {r2:.4f} | MAE: {mae:.4f} t/ha")
    if acc is not None:
        print(f"Climate RF Model Accuracy: {acc * 100:.2f}%")
    print(f"Generated Models: {MODELS_DIR / 'yield_model.joblib'}, {MODELS_DIR / 'region_crops.json'}, {MODELS_DIR / 'climate_rf.joblib'}")
    print("=" * 65)
    return 0


if __name__ == "__main__":
    sys.exit(main())
