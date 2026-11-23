# KrishiRakshak

KrishiRakshak is a responsive farm-planning starter platform: draw a field on a Mapbox map, inspect sampled soil and one-year climate summaries, and request model-based crop recommendations.

## Project layout

- `frontend/` — React, Vite, TypeScript, Tailwind CSS, Mapbox GL Draw, an India-filtered Mapbox place search, streets/terrain/satellite map styles, Turf.js, and Recharts.
- `backend/` — FastAPI API, asynchronous SoilGrids/OpenLandMap/Open-Meteo/NASA POWER clients, TTL cache, and model inference.
- `ml/` — public dataset downloader, training/evaluation entry points, model metadata, and generated reports.

## Run locally

1. Install frontend dependencies with `cd frontend; npm install`; copy `frontend/.env.example` to `frontend/.env` and set `VITE_MAPBOX_TOKEN` to a Mapbox public token. Start it with `npm run dev`. The welcome page is at `/`; choose **Explore your farm** to open the dashboard at `/app`.
2. In another terminal, create/activate a Python 3.10+ environment, then install `pip install -r backend/requirements.txt`.
3. Download the Crop Recommendation CSV and train a model (instructions below).
4. Start the API from the project root using `uvicorn backend.app.main:app --reload`. It listens on `http://localhost:8000`; health is at `/api/health`.

The frontend expects the API at `http://localhost:8000`; override it with `VITE_API_URL`. Soil and climate endpoints work without a trained model. Recommendation requests return HTTP 503 with an actionable message until model artifacts have been generated.

The welcome page hero image is a locally bundled Unsplash photo (`frontend/public/images/farm-hero.jpg`), used under the [Unsplash License](https://unsplash.com/license).

## Dataset and ML workflow

The raw dataset is deliberately not checked in. Download it with:

```powershell
python -m ml.download_data --url "<direct CSV download URL>"
```

The script also accepts `CROP_DATA_URL` and defaults to the public Kaggle dataset download endpoint; it extracts the expected CSV from Kaggle's ZIP response. If Kaggle requires authentication, set `KAGGLE_USERNAME` and `KAGGLE_KEY` in the environment. The expected CSV columns are `N,P,K,temperature,humidity,ph,rainfall,label`.

Run `python -m ml.train` to stratify a holdout set, compare Random Forest with XGBoost, search four configurations per estimator with five-fold CV, calibrate the chosen model, and save both inference bundles under `ml/models/`. Training prints each variant/model and cross-validation fit progress, and limits each estimator to one CPU worker to avoid oversubscribing machines with many logical cores. Metrics, classification reports, confusion matrices, and feature ranges are written to `ml/reports/`. Run `python -m ml.evaluate` to evaluate the saved bundles.

The primary model uses pH, nitrogen, temperature, humidity, and rainfall. The dataset's nitrogen is not equivalent to SoilGrids total nitrogen: inference estimates an available-N-like proxy as `total N (g/kg) × bulk density (g/cm³) × 3,000 × 0.02` kg/ha for the top 30 cm. The 2% availability factor is a rough heuristic, not a soil-test result, and can be badly wrong by region or management. The UI flags this lower-quality proxy. The optional advanced model uses measured soil-test N, P, and K together with the same climate/pH fields; it should be preferred when all three lab measurements are available. Recommendation factors combine held-out permutation importance with each crop's training-set averages; they are descriptive model indicators, not causal explanations.

The public dataset has no organic carbon or texture labels, so those SoilGrids properties are shown in the dashboard but are not model inputs. It also does not contain location, cultivar, irrigation, season, or management variables. Probabilities are calibrated on a held-out source dataset, not locally validated agronomic probabilities. Treat every recommendation as a screening aid, not agronomic advice.

## Data sources and conversions

- **Soil:** ISRIC SoilGrids v2.0 is sampled at the polygon centroid and up to five interior grid points. If a point fails or has no usable values, the API tries [OpenLandMap's public point-query service](https://api.openlandmap.org/docs) for pH, organic carbon, and bulk density. The cited [pH](https://developers.google.com/earth-engine/datasets/catalog/OpenLandMap_SOL_SOL_PH-H2O_USDA-4C1A2A_M_v02), [organic carbon](https://developers.google.com/earth-engine/datasets/catalog/OpenLandMap_SOL_SOL_ORGANIC-CARBON_USDA-6A1C_M_v02), and [bulk density](https://developers.google.com/earth-engine/datasets/catalog/OpenLandMap_SOL_SOL_BULKDENS-FINEEARTH_USDA-4A1H_M_v02) layers are CC-BY-SA-4.0 modeled estimates at 250 m resolution from long-term layers (1950–2017), not current field measurements; the nearest nominal layers (0, 10, and 30 cm) are mapped to dashboard intervals (0–5, 5–15, and 15–30 cm). Their published values are converted as pH `/10`, organic carbon `×5` to g/kg, and bulk density `/100` to g/cm³. OpenLandMap does not supply the SoilGrids nitrogen, CEC, or texture properties here, so those remain blank if SoilGrids is unavailable. Successful point results are averaged by depth; failed points are omitted and returned as warnings. SoilGrids conversions are `phh2o` `/10` to pH; `nitrogen` `/100` to g/kg; `soc`, `clay`, `sand`, `silt`, and `cec` `/10` to g/kg, g/kg, g/kg, g/kg, and cmol(c)/kg respectively; `bdod` `/100` to g/cm³. These are source-specific scaled-integer conventions. Check upstream metadata if either service changes its schema.
- **Climate:** Open-Meteo historical archive daily data for the polygon centroid, from the preceding 365 days. If Open-Meteo is unavailable or omits any required climate variable, the API falls back to NASA POWER's daily point API (`T2M`, `RH2M`, `PRECTOTCORR`, Agroclimatology community, UTC). Temperature is mean daily 2 m temperature in °C, annual rainfall is the sum of daily corrected precipitation in mm, and humidity is mean daily relative humidity at 2 m in percent. NASA's `-999` missing-value sentinel is excluded. Seasonal rainfall is grouped by meteorological season. Responses identify their data source and include a fallback warning.
- **Irrigation guidance:** The farm dashboard maps each recommended crop to general crop-stage and water-management guidance, then adds a rainfall signal from the selected field centroid's preceding 365-day climate summary. It is not a location-specific irrigation calendar: the rainfall bands are simple screening thresholds, and guidance does not model forecast rainfall, soil moisture, irrigation infrastructure, crop variety, or exact field soil water-holding capacity. Check the field, crop stage, current forecast, and local agricultural advice before irrigating; the interface deliberately avoids prescribing exact water volumes or intervals.
- **Indian place search:** Mapbox geocoding suggestions and result selection are restricted to India (`country=in`), biased toward the India map center, and include city, district, state, locality, address, and point-of-interest result types.
- **Map styles:** The map style control cycles through streets, terrain, and satellite views. Terrain uses Mapbox's outdoors style with Mapbox Terrain-DEM hillshade/elevation enabled.
- **Languages:** Use the header language menu to switch the interface between English, Hindi, Bengali, Telugu, Marathi, Tamil, Kannada, Malayalam, Gujarati, and Punjabi. Your choice is saved in this browser. Live API warnings, model feature names, and crop names remain in the language supplied by their data source.
- **Schemes and MSP:** The header's “Schemes & MSP” page provides brief summaries and official portal links for seven central agriculture schemes, plus a searchable MSP table with Kharif and Rabi 2026–27 prices in ₹/quintal. MSP entries are a season-labeled snapshot, not live mandi prices; verify current rates, procurement availability, eligibility, and application windows with the linked government portals and local authorities before making decisions. Update the table in `frontend/src/components/SchemesPage.tsx` when new Cabinet MSP announcements are issued.
- **News:** The “News” page shows recent agriculture, India, business, and world headlines from The Hindu and Economic Times RSS feeds. The Google Translate public endpoint machine-translates headline text from English into the selected Indian interface language; original headlines are retained below translated ones, and full articles open at their publisher. Verify important details in the original article because translations may be inaccurate. Search and refresh headlines in the page; the API caches feeds for ten minutes and translations for twelve hours, and shows available headlines with a warning if a feed or translation request is down. Full article text is not copied into this site.
- **Caching/retries:** Soil and climate responses use an in-memory TTL cache keyed by rounded coordinates (soil also includes sampling settings). Transient network errors, timeouts, and HTTP 429/5xx responses receive bounded exponential retries. Partial upstream data is preserved with warnings.

## API

- `GET /api/health` — API and model-artifact status.
- `GET /api/news?category=agriculture` — recent publisher headlines for `all`, `agriculture`, `india`, `business`, or `world`; `refresh=true` bypasses the ten-minute cache. Feed failures are included as warnings when other headlines remain available.
- `POST /api/news/translate` — translates up to 100 English headlines into a supported Indian language (`hi`, `bn`, `te`, `mr`, `ta`, `kn`, `ml`, `gu`, or `pa`); failed batches return original headlines with a warning.
- `POST /api/soil` — a GeoJSON `Polygon`; returns depth averages, units, sample count, and warnings.
- `POST /api/climate` — a GeoJSON `Polygon`; returns annual and seasonal summaries for its centroid.
- `POST /api/recommend` — `{"polygon": <GeoJSON Polygon>, "soil_test": {"n": 70, "p": 40, "k": 50, "ph": 6.5}}`; `soil_test` is optional, all three non-negative kg/ha N-P-K measurements are required together, and measured pH is optional (but required if SoilGrids pH is unavailable). Manual measured values allow the advanced model to run when SoilGrids is temporarily offline. Returns five ranked crops (or fewer if the source dataset has fewer labels), calibrated probabilities, used feature values, per-crop influential factors, model variant, and data-quality/range warnings.

Polygon coordinates are longitude/latitude pairs in WGS84. API input validation rejects malformed or out-of-range geometries. Model range checks are warnings rather than hard failures so users can see when extrapolation is happening.

If SoilGrids is temporarily returning errors, OpenLandMap may still provide modeled pH, organic carbon, and bulk density. The API leaves unavailable values null; only the dashboard preview displays the clearly labeled simulated values described above. Climate data can still appear, and entering measured N-P-K plus pH in the dashboard enables model recommendations without SoilGrids.

When a selected field has no soil measurements from either provider, the dashboard displays clearly labeled **simulated demo values** so the UI can be previewed. These example values are not field data and are never sent to the recommendation API; recommendations continue to use backend results and measured soil-test inputs only.

## Development checks

From the project root, run `pytest backend/tests` for API/service tests and `cd frontend; npm run build` for a frontend type-check and production build. `GET /api/health` reports whether model artifacts are ready.
