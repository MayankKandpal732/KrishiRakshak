# KrishiRakshak (कृषिरक्षक)

> **Modern Field-Utility Agronomic Platform for Indian Agriculture & Residential Cultivation**  
> Hyperlocal crop planning grounded in 240,000+ official Indian harvest observations, live weather telemetry, physical soil baselines, and certified household agronomy.

---

## 1. Project Overview & Problem Statement

### The Problem
- **Blind AI Recommendations:** Generic crop recommendation models rely on simplistic 22-crop UCI datasets that predict crops without acknowledging regional Indian realities—recommending apples in coastal plains or water-guzzling sugarcane in drought-prone rainfed belts.
- **Fragmented Agronomic Data:** Farmers must consult multiple disconnected sources for weather forecasts, soil reports, CACP Minimum Support Prices (MSP), and government subsidies.
- **Neglected Urban Agriculture:** Millions of Indian urban households cultivating balconies, terraces, and kitchen gardens lack evidence-based container agronomy guidance suited to tropical microclimates.

### The Solution: KrishiRakshak
KrishiRakshak bridges institutional agronomy and grassroots cultivation through a unified, high-performance web platform built on a crisp **Modern Field-Utility / Swiss-Grid** aesthetic:
1. **District-Grounded Advisory:** Recommends optimal crops across **33 States and 652 Indian Districts** based on **246,000+ historical harvest records** (1997–2015), physical soil layers, and live 44-day weather telemetry.
2. **Residential Container Agronomy:** Offers a dedicated 45-variety Indian household gardening engine with microclimate matching, stage-by-stage lifecycle timetables, and organic pest remedies.
3. **Institutional Economic Backing:** Integrates official **CACP MSP floor rates (2024-25)** and Central/State welfare schemes directly alongside crop recommendations.
4. **Certified Marketplace:** Connects growers with verified bio-fertilizers, forged tools, and drip kits via a lightweight cash-on-delivery checkout system.

---

## 2. Key Features Summary

- **Hyperlocal Crop Advisory (`/recommend`):**
  - Interactive zero-key GIS map with Esri Hybrid Satellite imagery, OSM Nominatim search autocomplete, and one-click browser GPS pinpointing.
  - Multi-pillar scoring engine blending LightGBM yield models ($R^2 = 0.8946$), district historical cultivation shares, live rainfall/soil physics, and water-stress penalties.
  - Monospace telemetry readout of mean temperature, 44-day accumulated rainfall, soil pH, and texture.
- **Household Gardening & Lifecycle Tracker (`/gardening`):**
  - Microclimate recommender matching 45 Indian container varieties to balcony, terrace, window sill, or backyard parameters.
  - 4-stage sequential growth guide with organic nutrient schedules, watering regimes, and ICAR pest remedies.
  - "My Garden" interactive tracker with stage progress bars, harvest countdown timers, and quick activity logging.
- **Agricultural Marketplace (`/shop`):**
  - Curated catalog of farm and home supplies (neem cake, cocopeat, vermicompost, forged secateurs, drip kits).
  - Multi-pack variant selectors, free delivery progress bar, and slide-over checkout drawer.
- **Government MSP & Schemes (`/schemes`):**
  - High-density data table displaying official 2024-25 CACP floor rates, cost of production ($A2+FL$), return percentages, and year-over-year increases.
  - Searchable catalog of welfare schemes (PM-KISAN, PMFBY, KCC, AIF) with eligibility criteria, required documents, and direct `.gov.in` portal links.
- **National Agricultural News (`/news`):**
  - Curated bulletin feed of verified policy announcements, monsoon forecasts, and ICAR advisories.
- **Context-Grounded Agri & App Assistant Chatbot:**
  - Floating bottom-right AI assistant powered by Google Gemini (`google-genai` SDK) with direct function calling bound to live platform data.
  - Strict domain guardrails: answers questions on Indian agriculture, soil, weather, MSP, schemes, and home gardening while refusing off-topic queries in 1 polite sentence.
  - Zero-crash local keyword fallback ensuring answers for MSP, schemes, and urban gardening even without an external API key.
  - Native multi-language understanding mirroring 7 regional Indian languages (Hindi, Marathi, Punjabi, Tamil, Telugu, Bengali, English, and Hinglish).
- **Global Dark Mode & Multi-Language i18n:**
  - Zero-flash Dark Mode using centralized CSS tokens (`--bg`, `--surface`, `--border`, `--accent`).
  - Seamless localized switching across **7 Indian languages**: English, Hindi (हिन्दी), Marathi (मराठी), Punjabi (ਪੰਜਾਬੀ), Tamil (தமிழ்), Telugu (తెలుగు), and Bengali (বাংলা).

---

## 3. System Architecture & Tech Stack

```
                              CLIENT TIER (React 18 + Vite SPA)
 ┌────────────────────────────────────────────────────────────────────────────────────────┐
 │  • Fixed Command Header (h-16): Segmented Nav, Language Switcher, Dark Mode, Cart      │
 │  • Split-Pane Control & Results Canvas: RecommendPage & PlantRecommender               │
 │  • Typography Stack: Outfit (Headings) + IBM Plex Sans (Body) + IBM Plex Mono (Data)   │
 │  • Mapping Engine: Leaflet.js with Esri Hybrid Satellite & CartoDB Tile Stack          │
 └───────────────────────────────────────────┬────────────────────────────────────────────┘
                                             │ HTTP REST / JSON
                                             ▼
                             BACKEND API TIER (FastAPI on Uvicorn)
 ┌────────────────────────────────────────────────────────────────────────────────────────┐
 │  app.py: REST Endpoints + Feature Routers + Production SPA Static File Serving         │
 │  ├── /api/health           • System readiness & active season auto-detection           │
 │  ├── /api/regions          • Clean hierarchy of 33 States and 652 Districts            │
 │  ├── /api/geocode/*        • Forward & Reverse geocoding via Nominatim & cache         │
 │  ├── /api/recommend        • Hybrid agro-climatic crop suitability scoring             │
 │  ├── /api/gardening/*      • 45-variety matching, 4-stage lifecycles, garden logs      │
 │  ├── /api/shop/*           • Catalog inventory, variant pricing, order placement       │
 │  └── /api/agri-info/*      • Official CACP MSP, welfare schemes, Agmarknet, news       │
 └────────────────────┬───────────────────────────────────────────────┬───────────────────┘
                      │                                               │
                      ▼                                               ▼
           CORE DATA & ML SERVICES                         EMBEDDED PERSISTENCE
 ┌──────────────────────────────────────────┐   ┌─────────────────────────────────────────┐
 │ • core/data.py:                          │   │ • SQLite Databases:                     │
 │   - Open-Meteo 44-day climate monitoring │   │   - garden_records.db (Pots & logs)     │
 │   - ISRIC SoilGrids 2.0 WCS (pH/texture) │   │   - shop_orders.db (Customer orders)    │
 │ • core/recommender.py:                   │   │ • Serialized Models (models/):          │
 │   - LightGBM Yield Regressor (R²=0.8946) │   │   - yield_model.joblib                  │
 │   - 4-Feature Climate RF (95.68% acc)    │   │   - climate_rf.joblib                   │
 │   - District historical production digest│   │   - region_crops.json                   │
 └──────────────────────────────────────────┘   └─────────────────────────────────────────┘
```

### Exact Technology Stack

| Layer | Technologies & Libraries | Key Responsibilities |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, Vite 6, TailwindCSS 3 | High-performance SPA with Swiss-Grid layout, CSS variables |
| **Typography** | Outfit, IBM Plex Sans, IBM Plex Mono | Geometric display headers, readable UI, monospace tabular numerals |
| **Mapping & GIS** | Leaflet 1.9, Esri World Imagery, OpenStreetMap | Satellite imagery, roads, labels, coordinate pinpointing |
| **Icons & Style** | Lucide React | Minimalist monochrome iconography (zero emojis or AI slop) |
| **Backend API** | FastAPI, Starlette, Pydantic v2 | High-throughput async REST endpoints and static file mounts |
| **Server Engine** | Uvicorn ASGI Server | Production-grade async HTTP server on port 8000 |
| **Machine Learning**| LightGBM, Scikit-Learn, Joblib, NumPy | Yield regression, agro-climatic classification, statistical digest |
| **Databases** | SQLite 3 (Python built-in standard) | Zero-configuration persistence for garden tracking and store orders |
| **Public Telemetry**| Open-Meteo, ISRIC SoilGrids 2.0, OSM Nominatim | Free live weather, soil physics, and geocoding (zero API keys) |

---

## 4. Machine Learning & Environmental Pipelines

### Why Hybrid District-Season + Live Telemetry?
Standard machine learning models trained solely on soil N-P-K and temperature datasets hallucinate impossible crops because they ignore **district-level historical agricultural reality** and **seasonal cultivation windows**. KrishiRakshak employs a 3-pillar scoring architecture:

1. **Pillar 1: District Cultivation History (60% Weight):**
   - Filters candidate crops by historical cultivation records in that specific `(State, District, Season)`.
   - Uses a precomputed statistical digest (`models/region_crops.json`) derived from 246,000+ government district harvest records.
2. **Pillar 2: Live Weather & Soil Physics (30% Weight):**
   - Fetches live 44-day temperature, rainfall, and root-zone moisture from **Open-Meteo**.
   - Queries **ISRIC SoilGrids 2.0 WCS** for topsoil pH and USDA texture classification.
   - Evaluates crop agronomic boundaries (optimal pH, temperature windows, and water tolerance).
   - Applies severe water-stress penalties to thirsty crops (Rice, Sugarcane) under rainfed conditions when rainfall $< 120\text{ mm}$.
3. **Pillar 3: Climate Random Forest Probability (10% Weight):**
   - Blends probability predictions from a 4-feature Random Forest classifier (`models/climate_rf.joblib`) trained on environmental ranges.

### ML Model Benchmarks
- **LightGBM Yield Regressor:** Trained on 229,000+ cleaned observations. Metric: **$R^2 = 0.8946$**, **$\text{MAE} = 9.4081\text{ t/ha}$**.
- **Climate Random Forest Classifier:** 4-feature classifier (`temperature`, `humidity`, `ph`, `rainfall`). Metric: **$95.68\%$ validation accuracy**.

---

## 5. Complete File-by-File Code Map

### Backend & Core Services

| File Path | Description & Implemented Logic |
| :--- | :--- |
| `app.py` | FastAPI application root; registers REST endpoints, includes feature routers, and serves the compiled React SPA. |
| `train.py` | Self-contained ML pipeline; cleans raw district harvest data, trains LightGBM and Random Forest models, and serializes artifacts. |
| `pytest.ini` | Test configuration ensuring root `.` is in `pythonpath` for direct test discovery. |
| `core/__init__.py` | Package initialization exporting data and recommender interfaces. |
| `core/data.py` | Live environmental client querying Open-Meteo (weather), ISRIC SoilGrids (soil), and Nominatim (geocoding) with TTL caches. |
| `core/recommender.py` | Multi-pillar scoring service ranking crops by historical yield, live soil/weather match, and water availability. |
| `backend/__init__.py` | Backend package definition. |
| `backend/features/gardening/router.py` | REST router for home gardening: variety listings, recommendation, lifecycle timelines, and garden logs. |
| `backend/features/gardening/recommender.py` | Recommendation algorithm scoring 45 Indian varieties by container size, space type, sunlight, and skill level. |
| `backend/features/gardening/lifecycle.py` | Timetable provider delivering 4 developmental stages, ICAR organic remedies, and companion plants. |
| `backend/features/gardening/tracker.py` | SQLite state manager (`garden_records.db`) tracking potted plants, growth progress, and care logs. |
| `backend/features/gardening/data/plants_india_45.json` | Dataset of 45 Indian container varieties with botanical metadata, sunlight requirements, and days to harvest. |
| `backend/features/shop/router.py` | REST router for agri-marketplace: product listing, category filtering, and order creation. |
| `backend/features/shop/data/products.json` | Curated product catalog containing tools, bio-fertilizers, seeds, grow bags, and drip kits. |
| `backend/features/agri_info/router.py` | REST router for agricultural intelligence: CACP MSP data, welfare schemes, Agmarknet mandi prices, and news RSS. |
| `backend/features/agri_info/data/msp.json` | Official CACP MSP dataset for 2024-25 including crop varieties, production costs, and returns over cost. |
| `backend/features/agri_info/data/schemes.json` | Comprehensive registry of government farmer welfare initiatives with benefits, eligibility, and portal URLs. |
| `backend/features/chat/tools.py` | Real-time domain tools querying MSP (`msp.json`), schemes (`schemes.json`), urban plants (`plants_india_45.json`), products (`products.json`), and live APMC mandi rates (`core/data.py`). |
| `backend/features/chat/service.py` | Assistant orchestrator integrating Google Gemini tool-calling, strict 1-sentence refusal guardrails, Indian language mirroring, and local keyword heuristic fallback. |
| `backend/features/chat/router.py` | REST endpoint (`POST /api/chat`) accepting message history, context, and language, returning grounded responses with in-app route navigation links. |
| `tests/test_smoke.py` | Automated test suite verifying health, geocoding, ML advisory, gardening, shop, and scheme endpoints. |
| `tests/test_chat.py` | Unit test suite verifying chat lookup tools, refusal guardrails, keyword fallbacks, and the `/api/chat` router. |

### Frontend Application (`frontend/`)

| File Path | Description & Implemented Logic |
| :--- | :--- |
| `frontend/index.html` | HTML template loading Google Fonts (Outfit, IBM Plex Sans, IBM Plex Mono) and inline anti-flash theme script. |
| `frontend/vite.config.js` | Vite bundler configuration setting up dev server and `/api` backend proxy to port 8000. |
| `frontend/tailwind.config.js` | Tailwind design system configuration mapping CSS variables, typography tokens, and dark mode class strategy. |
| `frontend/src/index.css` | Global stylesheet defining CSS variable tokens for Light/Dark modes, Leaflet controls, and scrollbars. |
| `frontend/src/main.jsx` | React DOM root wrapping the app in ThemeProvider, LanguageProvider, CartProvider, and BrowserRouter. |
| `frontend/src/App.jsx` | Client router configuring paths (`/`, `/recommend`, `/gardening`, `/shop`, `/schemes`, `/news`) inside `AppShell`. |
| `frontend/src/components/layout/AppShell.jsx` | Top command header (`h-16`) layout with segmented navigation, language selector, dark mode toggle, and cart drawer. |
| `frontend/src/context/ThemeContext.jsx` | Theme state provider managing light/dark mode toggling, `localStorage` persistence, and DOM class synchronization. |
| `frontend/src/context/LanguageContext.jsx` | Internationalization context providing real-time language switching across 7 Indian regional languages. |
| `frontend/src/context/CartContext.jsx` | Shared shopping cart context managing product items, quantities, subtotal calculation, and drawer visibility. |
| `frontend/src/i18n/translations.js` | Localized translation dictionaries for English, Hindi, Marathi, Punjabi, Tamil, Telugu, and Bengali. |
| `frontend/src/services/api.js` | Centralized API client encapsulating all backend endpoints with graceful fallbacks. |
| `frontend/src/pages/LandingPage.jsx` | Strictly single-screen (`h-screen overflow-hidden`) hero landing page with bold left typography and farm photography. |
| `frontend/src/features/crop-recommend/RecommendPage.jsx` | Split-pane page coordinator coupling sticky left parameter panel with scrollable right results canvas. |
| `frontend/src/features/crop-recommend/RegionPicker.jsx` | Interactive Leaflet component with Esri Hybrid Satellite imagery, OSM Nominatim autocomplete, and season selectors. |
| `frontend/src/features/crop-recommend/CropResults.jsx` | Results view presenting live microclimate telemetry and ranked crop suitability cards with MSP badges. |
| `frontend/src/features/gardening/GardeningPage.jsx` | Residential gardening hub organizing Recommender, Lifecycle Guide, and My Garden into segmented views. |
| `frontend/src/features/gardening/PlantRecommender.jsx` | Split-pane urban gardening tool filtering 45 Indian varieties by space, sunlight, category, and skill level. |
| `frontend/src/features/gardening/LifecycleGuide.jsx` | Growth timetable component displaying 4 developmental stages, organic feeding intervals, and ICAR pest remedies. |
| `frontend/src/features/gardening/MyGarden.jsx` | Interactive dashboard displaying tracked pots, stage progress bars, harvest countdowns, and quick logging buttons. |
| `frontend/src/features/shop/ShopPage.jsx` | Agronomic marketplace catalog with audience filters, category pills, search bar, and cart triggers. |
| `frontend/src/features/shop/ProductCard.jsx` | Supply product card featuring image frame, multi-pack variant selector, price/MRP comparison, and add-to-cart action. |
| `frontend/src/features/shop/CartDrawer.jsx` | Slide-over checkout drawer managing item quantities, free shipping progress, delivery address, and COD order placement. |
| `frontend/src/features/agri-info/SchemesPage.jsx` | Policy portal presenting a data-dense MSP floor price comparison table (2024-25) and searchable welfare scheme cards. |
| `frontend/src/features/agri-info/NewsPage.jsx` | Aggregated agricultural bulletin feed displaying verified PIB and ICAR policy advisories with external links. |
| `frontend/src/features/chat/ChatWidget.jsx` | Floating assistant modal launcher with forest green & lime accent, starter chips, interactive in-app route pills, and dark mode compliance. |

---

## 6. Environment Variables & Setup Guide

### Environment Variables (`.env`)
Create a `.env` file in the project root if you wish to configure external API keys (all core features run 100% free without keys):

```env
# Optional: Google Gemini API key for Assistant Chatbot (Google AI Studio free tier)
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-2.5-flash"

# Optional: Government Agmarknet live mandi prices API key (falls back to cached sample if omitted)
DATA_GOV_API_KEY=""

# Optional: Frontend API base URL (defaults to same-origin /api)
VITE_API_BASE_URL=""
```

### Local Setup & Execution Steps

#### 1. Python Backend Setup
```bash
# Clone the repository
git clone https://github.com/your-username/KrishiRakshak.git
cd KrishiRakshak

# Install backend dependencies
pip install -r requirements.txt
```

#### 2. Model Training (Optional, Pre-trained models included)
```bash
# Re-train LightGBM regressor and Climate RF classifier
python train.py
```

#### 3. Frontend Compilation
```bash
# Navigate to frontend and build the production React bundle
cd frontend
npm install
npm run build
cd ..
```

#### 4. Launch Application Server
Start the unified application from the root directory:
```bash
# Start FastAPI server on port 8000
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```
Open your browser at **[http://127.0.0.1:8000](http://127.0.0.1:8000)**.

#### 5. Run Automated Verification Tests
```bash
# Run backend test suite
pytest
```
*Expected result: 14 passed tests in ~10 seconds.*

---