from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = ROOT / "ml" / "models"
SOILGRID_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query"
OPENLANDMAP_URL = "https://api.openlandmap.org/query/point"
OPEN_METEO_URL = "https://archive-api.open-meteo.com/v1/archive"
NASA_POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
SOIL_DEPTHS = ("0-5cm", "5-15cm", "15-30cm")
SOIL_PROPERTIES = ("phh2o", "nitrogen", "soc", "clay", "sand", "silt", "cec", "bdod")
SOIL_CONVERSIONS = {
    "phh2o": (10, "pH"),
    "nitrogen": (100, "g/kg"),
    "soc": (10, "g/kg"),
    "clay": (10, "g/kg"),
    "sand": (10, "g/kg"),
    "silt": (10, "g/kg"),
    "cec": (10, "cmol(c)/kg"),
    "bdod": (100, "g/cm3"),
}
