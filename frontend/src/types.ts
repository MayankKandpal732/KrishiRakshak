export type PolygonGeometry = {
  type: "Polygon";
  coordinates: number[][][];
};

export type SoilProperty = {
  value: number | null;
  unit: string;
};

export type SoilDepth = {
  depth: string;
  properties: Record<string, SoilProperty>;
};

export type SoilResponse = {
  depths: SoilDepth[];
  samples_used: number;
  sources: string[];
  warnings: string[];
};

export type ClimateResponse = {
  temperature_c: number | null;
  annual_rainfall_mm: number | null;
  mean_humidity_percent: number | null;
  seasonal_rainfall_mm: Record<string, number | null>;
  days_available: number;
  source: "Open-Meteo" | "NASA POWER" | "Unavailable";
  warnings: string[];
};

export type Recommendation = {
  crop: string;
  probability: number;
  factors: Array<{ feature: string; value: number; unit: string; importance: number; direction: string; reference_value: number }>;
};

export type RecommendationResponse = {
  recommendations: Recommendation[];
  feature_values: Record<string, { value: number; unit: string }>;
  warnings: string[];
  data_quality: { score: number; label: string; notes: string[] };
  model_variant: "primary" | "advanced";
};
