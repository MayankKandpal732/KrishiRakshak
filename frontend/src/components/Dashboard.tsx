import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, ChevronRight, CloudRain, Droplets, FlaskConical, Leaf, LoaderCircle, MapPin, Sprout, Thermometer, Wind } from "lucide-react";
import { CartesianGrid, ComposedChart, Bar, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { translate } from "../i18n";
import type { LanguageCode, TranslationKey } from "../i18n";
import type { ClimateResponse, PolygonGeometry, RecommendationResponse, SoilResponse } from "../types";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:8000";
const COLORS = ["#56c5c1", "#ed9d62", "#f1c36d", "#7896c8", "#bd88ba"];
type LoadState<T> = { data: T | null; error: string; loading: boolean };
type SoilTest = { n: string; p: string; k: string; ph: string };
const DEMO_SOIL_DEPTHS: SoilResponse["depths"] = [
  { depth: "0-5cm", properties: { phh2o: { value: 6.4, unit: "pH" }, nitrogen: { value: 1.2, unit: "g/kg" }, soc: { value: 14.5, unit: "g/kg" }, clay: { value: 220, unit: "g/kg" }, sand: { value: 430, unit: "g/kg" }, silt: { value: 350, unit: "g/kg" }, cec: { value: 18, unit: "cmol(c)/kg" }, bdod: { value: 1.28, unit: "g/cm3" } } },
  { depth: "5-15cm", properties: { phh2o: { value: 6.5, unit: "pH" }, nitrogen: { value: 1, unit: "g/kg" }, soc: { value: 12.8, unit: "g/kg" }, clay: { value: 230, unit: "g/kg" }, sand: { value: 420, unit: "g/kg" }, silt: { value: 350, unit: "g/kg" }, cec: { value: 19, unit: "cmol(c)/kg" }, bdod: { value: 1.34, unit: "g/cm3" } } },
  { depth: "15-30cm", properties: { phh2o: { value: 6.6, unit: "pH" }, nitrogen: { value: 0.8, unit: "g/kg" }, soc: { value: 10.2, unit: "g/kg" }, clay: { value: 245, unit: "g/kg" }, sand: { value: 405, unit: "g/kg" }, silt: { value: 350, unit: "g/kg" }, cec: { value: 20, unit: "cmol(c)/kg" }, bdod: { value: 1.39, unit: "g/cm3" } } },
];
type IrrigationProfile = {
  need: TranslationKey;
  advice: TranslationKey;
};

function irrigationProfile(crop: string): IrrigationProfile {
  const name = crop.toLowerCase().replace(/[^a-z]/g, "");
  if (name.includes("rice")) return { need: "irrigationHigh", advice: "irrigationRiceAdvice" };
  if (name.includes("maize")) return { need: "irrigationModerate", advice: "irrigationMaizeAdvice" };
  if (["chickpea", "kidneybean", "pigeonpea", "mothbean", "mungbean", "blackgram", "lentil"].some((part) => name.includes(part))) {
    return { need: "irrigationLowModerate", advice: "irrigationPulseAdvice" };
  }
  if (["banana", "coconut"].some((part) => name.includes(part))) return { need: "irrigationHigh", advice: "irrigationTropicalAdvice" };
  if (["cotton", "jute"].some((part) => name.includes(part))) return { need: "irrigationModerate", advice: "irrigationCottonAdvice" };
  if (["mango", "grape", "apple", "orange", "pomegranate", "papaya", "watermelon", "muskmelon", "coffee"].some((part) => name.includes(part))) {
    return { need: "irrigationModerate", advice: "irrigationFruitAdvice" };
  }
  return { need: "irrigationModerate", advice: "irrigationGeneralAdvice" };
}

function rainfallContext(rainfall: number, monsoonRainfall: number | null, t: (key: TranslationKey, values?: Record<string, string | number>) => string) {
  if (rainfall < 500) return t("irrigationLowRain");
  if (rainfall < 1000) return t("irrigationModerateRain");
  const monsoonShare = monsoonRainfall == null ? null : monsoonRainfall / rainfall;
  return monsoonShare != null && monsoonShare >= 0.6
    ? t("irrigationSeasonalRain")
    : t("irrigationHighRain");
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Could not connect to the API at ${API_URL}. Start the backend and try again.`);
    }
    throw error;
  }
  const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
  if (!response.ok) {
    const detail = payload?.detail;
    const message = typeof detail === "string"
      ? detail
      : Array.isArray(detail)
        ? detail.map((item) => typeof item === "object" && item !== null && "msg" in item ? String(item.msg) : String(item)).join("; ")
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return payload as T;
}

function MetricCard({ label, value, unit, icon, detail, emptyLabel }: { label: string; value: number | null | undefined; unit: string; icon: ReactNode; detail?: string; emptyLabel?: string }) {
  return (
    <div className="metric-card">
      <div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span></div>
      <div className={`metric-value${value == null && emptyLabel ? " is-empty" : ""}`}>{value == null ? emptyLabel ?? "—" : value.toLocaleString(undefined, { maximumFractionDigits: 1 })}<small>{value == null ? "" : unit}</small></div>
      {detail && <div className="metric-detail">{detail}</div>}
    </div>
  );
}

function SectionTitle({ eyebrow, title, trailing }: { eyebrow: string; title: string; trailing?: ReactNode }) {
  return <div className="section-title"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{trailing}</div>;
}

function ErrorNote({ error }: { error: string }) {
  return error ? <div className="error-note" role="alert"><AlertTriangle size={15} />{error}</div> : null;
}

export function Dashboard({ language, polygon, hectares }: { language: LanguageCode; polygon: PolygonGeometry | null; hectares: number }) {
  const t = (key: TranslationKey, values?: Record<string, string | number>) => translate(language, key, values);
  const [soil, setSoil] = useState<LoadState<SoilResponse>>({ data: null, error: "", loading: false });
  const [climate, setClimate] = useState<LoadState<ClimateResponse>>({ data: null, error: "", loading: false });
  const [recommendations, setRecommendations] = useState<LoadState<RecommendationResponse>>({ data: null, error: "", loading: false });
  const [soilTest, setSoilTest] = useState<SoilTest>({ n: "", p: "", k: "", ph: "" });
  const [advancedError, setAdvancedError] = useState("");
  const [requestKey, setRequestKey] = useState(0);
  const [selectedIrrigationCrop, setSelectedIrrigationCrop] = useState("");

  useEffect(() => {
    if (!polygon) {
      setSoil({ data: null, error: "", loading: false });
      setClimate({ data: null, error: "", loading: false });
      setRecommendations({ data: null, error: "", loading: false });
      return;
    }
    let active = true;
    setSoil({ data: null, error: "", loading: true });
    setClimate({ data: null, error: "", loading: true });
    setRecommendations({ data: null, error: "", loading: true });
    const soilTestData = [soilTest.n, soilTest.p, soilTest.k].every((value) => value.trim() !== "")
      ? {
          n: Number(soilTest.n),
          p: Number(soilTest.p),
          k: Number(soilTest.k),
          ...(soilTest.ph.trim() ? { ph: Number(soilTest.ph) } : {}),
        }
      : undefined;
    const soilRequest = postJson<SoilResponse>("/api/soil", polygon)
      .then((data) => {
        if (active) setSoil({ data, error: "", loading: false });
        return data;
      })
      .catch((error: unknown) => {
        if (active) setSoil({ data: null, error: errorMessage(error), loading: false });
        return null;
      });
    const climateRequest = postJson<ClimateResponse>("/api/climate", polygon)
      .then((data) => {
        if (active) setClimate({ data, error: "", loading: false });
        return data;
      })
      .catch((error: unknown) => {
        if (active) setClimate({ data: null, error: errorMessage(error), loading: false });
        return null;
      });
    void Promise.all([soilRequest, climateRequest]).then(async ([soilData, climateData]) => {
      if (!active) return;
      if (!soilData || !climateData) {
        setRecommendations({
          data: null,
          error: "Crop suggestions need both soil and climate data. Check the upstream warnings above and try another field.",
          loading: false,
        });
        return;
      }
      try {
        const data = await postJson<RecommendationResponse>("/api/recommend", { polygon, soil_test: soilTestData });
        if (active) setRecommendations({ data, error: "", loading: false });
      } catch (error) {
        if (active) setRecommendations({ data: null, error: errorMessage(error), loading: false });
      }
    });
    return () => { active = false; };
  }, [polygon, requestKey]);

  function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : "The request could not be completed.";
  }

  function submitSoilTest(event: FormEvent) {
    event.preventDefault();
    setAdvancedError("");
    const nutrientValues = [soilTest.n, soilTest.p, soilTest.k];
    const filled = nutrientValues.filter((value) => value.trim() !== "").length;
    if (filled !== 0 && filled !== nutrientValues.length) {
      setAdvancedError(t("advancedIncomplete"));
      return;
    }
    if (filled === 3 && nutrientValues.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)) {
      setAdvancedError(t("advancedInvalid"));
      return;
    }
    if (soilTest.ph.trim() && (!Number.isFinite(Number(soilTest.ph)) || Number(soilTest.ph) < 0 || Number(soilTest.ph) > 14)) {
      setAdvancedError(t("advancedPhInvalid"));
      return;
    }
    setRequestKey((value) => value + 1);
  }

  const hasRealSoilMeasurements = soil.data?.depths.some((depth) =>
    Object.values(depth.properties).some((item) => item.value != null),
  ) ?? false;
  const showDemoSoil = Boolean(polygon && !soil.loading && !hasRealSoilMeasurements);
  const displaySoilDepths = showDemoSoil ? DEMO_SOIL_DEPTHS : soil.data?.depths ?? [];
  const firstDepth = displaySoilDepths.find((entry) => entry.depth === "0-5cm") ?? displaySoilDepths[0];
  const property = (key: string) => firstDepth?.properties[key]?.value ?? null;
  const chartData = displaySoilDepths.map((depth) => ({
    depth: depth.depth.replace("cm", " cm"),
    pH: depth.properties.phh2o?.value ?? null,
    Nitrogen: depth.properties.nitrogen?.value ?? null,
    "Organic carbon": depth.properties.soc?.value ?? null,
  }));
  const hasSoilMeasurements = hasRealSoilMeasurements || showDemoSoil;
  const recommendedCrops = recommendations.data?.recommendations ?? [];
  const irrigationCrop = recommendedCrops.find(({ crop }) => crop === selectedIrrigationCrop) ?? recommendedCrops[0];
  const irrigation = irrigationCrop ? irrigationProfile(irrigationCrop.crop) : null;
  const rainfall = climate.data?.annual_rainfall_mm;
  const monsoonRainfall = climate.data?.seasonal_rainfall_mm.Monsoon ?? null;

  return (
    <aside className="dashboard">
      <div className="farm-summary">
        <div><span className="eyebrow">{t(polygon ? "fieldOverview" : "farmDashboard")}</span><h1>{t(polygon ? "yourFarmProfile" : "yourFarmDashboard")}</h1></div>
        <div className="area-chip"><span>{t(polygon ? "fieldSize" : "fieldStatus")}</span><strong>{polygon ? <>{hectares.toFixed(2)} <small>ha</small></> : <small>{t("selectArea")}</small>}</strong></div>
      </div>
      {!polygon && <div className="dashboard-start">
        <div className="dashboard-start-icon"><MapPin size={17} /></div>
        <div><strong>{t("chooseField")}</strong><span>{t("chooseFieldHelp")}</span></div>
        <a href="#farm-map" aria-label={t("goToMap")}><ArrowRight size={17} /></a>
      </div>}

      <section className="dashboard-section">
        <SectionTitle eyebrow={t("belowSurface")} title={t("soilProfile")} trailing={soil.loading ? <LoaderCircle className="spin" size={17} /> : showDemoSoil ? <span className="sample-chip demo-chip">{t("demoBadge")}</span> : soil.data && <span className="sample-chip">{soil.data.samples_used} {t("soilSamples")}</span>} />
        <ErrorNote error={soil.error} />
        {soil.data?.warnings.map((warning) => <div className="warning-note" key={warning}><AlertTriangle size={14} />{warning}</div>)}
        {showDemoSoil && <div className="demo-soil-note" role="status"><AlertTriangle size={17} /><span><strong>{t("demoSoilTitle")}</strong> {t("demoSoilHelp")}</span></div>}
        {soil.data && !showDemoSoil && <div className="soil-source">{t("soilSource")}: <strong>{soil.data.sources?.length ? soil.data.sources.join(", ") : t("noSource")}</strong></div>}
        <div className="metric-grid">
          <MetricCard label={t("soilPh")} value={property("phh2o")} unit="pH" icon={<FlaskConical size={16} />} detail={showDemoSoil ? t("demoValue") : t("depth05")} emptyLabel={polygon && !soil.loading ? t("noData") : undefined} />
          <MetricCard label={t("totalNitrogen")} value={property("nitrogen")} unit="g/kg" icon={<Sprout size={16} />} detail={showDemoSoil ? t("demoValue") : t("soilEstimate")} emptyLabel={polygon && !soil.loading ? t("noData") : undefined} />
          <MetricCard label={t("organicCarbon")} value={property("soc")} unit="g/kg" icon={<Leaf size={16} />} detail={showDemoSoil ? t("demoValue") : t("depth05")} emptyLabel={polygon && !soil.loading ? t("noData") : undefined} />
          <MetricCard label="CEC" value={property("cec")} unit="cmol/kg" icon={<Droplets size={16} />} detail={showDemoSoil ? t("demoValue") : t("cationExchange")} emptyLabel={polygon && !soil.loading ? t("noData") : undefined} />
        </div>
        {soil.loading && <div className="loading-line"><LoaderCircle className="spin" size={16} /> {t("samplingSoil")}</div>}
        {soil.data && hasSoilMeasurements && chartData.length > 0 && (
          <div className="chart-card">
            <div className="chart-heading"><div><strong>{t("soilByDepth")}</strong><span>{t("sampledMean")}</span></div><div className="chart-legend"><i />pH <i className="legend-olive" />N <i className="legend-gold" />OC</div></div>
            <ResponsiveContainer width="100%" height={185}>
              <ComposedChart data={chartData} margin={{ top: 8, right: 3, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="#394c60" vertical={false} />
                <XAxis dataKey="depth" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#a4b4c1" }} />
                <YAxis yAxisId="soil" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#a4b4c1" }} />
                <YAxis yAxisId="ph" orientation="right" domain={[0, 14]} hide />
                <Tooltip contentStyle={{ backgroundColor: "#1e2e40", border: "1px solid #40546a", borderRadius: 8 }} itemStyle={{ color: "#edf2f6" }} labelStyle={{ color: "#a4b4c1" }} />
                <Bar yAxisId="soil" dataKey="Nitrogen" fill="#ed9d62" radius={[4, 4, 0, 0]} barSize={18} />
                <Bar yAxisId="soil" dataKey="Organic carbon" fill="#f1c36d" radius={[4, 4, 0, 0]} barSize={18} />
                <Line yAxisId="ph" dataKey="pH" stroke="#56c5c1" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
            <div className="ph-depth-list">{chartData.map((item) => <span key={item.depth}>{item.depth}: <b>pH {item.pH == null ? "—" : item.pH.toFixed(1)}</b></span>)}</div>
          </div>
        )}
        {soil.data && !hasSoilMeasurements && <div className="soil-unavailable" role="status"><AlertTriangle size={17} /><span>{t("soilUnavailableHelp")}</span></div>}
        {!polygon && <div className="dashboard-placeholder"><FlaskConical size={17} /><span>{t("soilPlaceholder")}</span></div>}
        {soil.data && hasSoilMeasurements && <div className="texture-row">
          <span>{t("topsoilTexture")}</span>
          {["clay", "sand", "silt"].map((key) => <span className="texture-value" key={key}>{key} <b>{property(key) == null ? "—" : `${property(key)?.toFixed(0)} g/kg`}</b></span>)}
        </div>}
      </section>

      <section className="dashboard-section climate-section">
        <SectionTitle eyebrow={t("skySeason")} title={t("localClimate")} trailing={climate.loading ? <LoaderCircle className="spin" size={17} /> : climate.data && <span className="climate-source"><span>{climate.data.source}</span><small>{climate.data.days_available} {t("days")}</small></span>} />
        <ErrorNote error={climate.error} />
        {climate.data?.warnings.map((warning) => <div className="warning-note" key={warning}><AlertTriangle size={14} />{warning}</div>)}
        <div className="metric-grid climate-grid">
          <MetricCard label={t("meanTemperature")} value={climate.data?.temperature_c} unit="°C" icon={<Thermometer size={16} />} detail={t("dailyMean")} emptyLabel={polygon && !climate.loading ? t("noData") : undefined} />
          <MetricCard label={t("annualRainfall")} value={climate.data?.annual_rainfall_mm} unit="mm" icon={<CloudRain size={16} />} detail={t("yearlyTotal")} emptyLabel={polygon && !climate.loading ? t("noData") : undefined} />
          <MetricCard label={t("meanHumidity")} value={climate.data?.mean_humidity_percent} unit="%" icon={<Wind size={16} />} detail={t("relativeHumidity")} emptyLabel={polygon && !climate.loading ? t("noData") : undefined} />
        </div>
        {climate.data && <div className="seasonal-card">
          <div className="seasonal-heading"><span>{t("seasonalRainfall")}</span><span>mm</span></div>
          <div className="season-grid">{Object.entries(climate.data.seasonal_rainfall_mm).map(([season, amount]) => {
            const seasonKey = ({ Winter: "winter", "Pre-monsoon": "preMonsoon", Monsoon: "monsoon", "Post-monsoon": "postMonsoon" } as const)[season as "Winter" | "Pre-monsoon" | "Monsoon" | "Post-monsoon"];
            return <div className="season-item" key={season}><span>{seasonKey ? t(seasonKey) : season}</span><strong>{amount == null ? "—" : amount.toFixed(0)}</strong><div className="season-track"><i style={{ width: `${Math.min(100, (amount ?? 0) / Math.max(climate.data?.annual_rainfall_mm ?? 1, 1) * 400)}%` }} /></div></div>;
          })}</div>
        </div>}
        {!polygon && <div className="dashboard-placeholder"><CloudRain size={17} /><span>{t("climatePlaceholder")}</span></div>}
        {climate.loading && <div className="loading-line"><LoaderCircle className="spin" size={16} /> {t("gatheringClimate")}</div>}
      </section>

      <section className="dashboard-section recommendation-section">
        <SectionTitle eyebrow={t("grownForPlace")} title={t("cropRecommendations")} trailing={recommendations.loading ? <LoaderCircle className="spin" size={17} /> : recommendations.data && <span className={`quality-pill ${recommendations.data.data_quality.label.toLowerCase()}`}>{t("confidence", { label: recommendations.data.data_quality.label })}</span>} />
        {recommendations.data && <div className="quality-note"><AlertTriangle size={15} /><span>{recommendations.data.data_quality.notes.join(" ")}</span></div>}
        {recommendations.error && <div className="error-note"><AlertTriangle size={15} /><span>{recommendations.error}</span></div>}
        {recommendations.data?.warnings.map((warning) => <div className="warning-note" key={warning}><AlertTriangle size={14} />{warning}</div>)}
        {recommendations.data && <div className="recommendation-list">{recommendations.data.recommendations.map((item, index) => (
          <article className="crop-card" key={item.crop}>
            <div className="crop-rank" style={{ backgroundColor: COLORS[index % COLORS.length] }}>{String(index + 1).padStart(2, "0")}</div>
            <div className="crop-main"><div className="crop-name">{item.crop}</div><div className="crop-factors">{item.factors.slice(0, 2).map((factor) => `${factor.feature} ${factor.direction}`).join(" · ") || t("modelMatch")}</div></div>
            <div className="crop-confidence"><strong>{(item.probability * 100).toFixed(1)}%</strong><span>{t("match")}</span></div>
          </article>
        ))}</div>}
        {recommendations.loading && <div className="loading-line"><LoaderCircle className="spin" size={16} /> {t("comparingCrops")}</div>}
        {!polygon && <div className="dashboard-placeholder"><Sprout size={17} /><span>{t("cropPlaceholder")}</span></div>}
        {recommendations.data && <details className="why-details">
          <summary>{t("whyCrops")} <ChevronRight size={15} /></summary>
          {recommendations.data.recommendations.slice(0, 3).map((item) => <p key={item.crop}><b>{item.crop}:</b> {item.factors.slice(0, 3).map((factor) => `${factor.feature} (${factor.direction}, ${factor.importance.toFixed(2)} importance)`).join("; ") || t("noFactorExplanation")}</p>)}
          <div className="used-features">{Object.entries(recommendations.data.feature_values).map(([name, feature]) => <span key={name}>{name}: <b>{feature.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} {feature.unit}</b></span>)}</div>
          <small>{t("factorCaveat")}</small>
        </details>}
      </section>

      <section className="dashboard-section irrigation-section">
        <SectionTitle eyebrow={t("irrigationEyebrow")} title={t("irrigationTitle")} trailing={<Droplets size={18} className="irrigation-heading-icon" />} />
        {!polygon && <div className="dashboard-placeholder"><Droplets size={17} /><span>{t("irrigationSelectField")}</span></div>}
        {polygon && recommendations.loading && <div className="loading-line"><LoaderCircle className="spin" size={16} />{t("irrigationWaiting")}</div>}
        {polygon && !recommendations.loading && !recommendedCrops.length && <div className="dashboard-placeholder"><Droplets size={17} /><span>{t("irrigationNeedsCrop")}</span></div>}
        {polygon && irrigationCrop && irrigation && (
          <div className="irrigation-card">
            <label className="irrigation-crop-picker">
              <span>{t("irrigationForCrop")}</span>
              <select value={irrigationCrop.crop} onChange={(event) => setSelectedIrrigationCrop(event.target.value)}>
                {recommendedCrops.map(({ crop }) => <option key={crop} value={crop}>{crop}</option>)}
              </select>
            </label>
            <div className="irrigation-need">
              <span>{t("irrigationWaterNeed")}</span>
              <strong>{t(irrigation.need)}</strong>
            </div>
            <p className="irrigation-advice">{t(irrigation.advice)}</p>
            <div className="irrigation-region">
              <strong>{t("irrigationRegionSignal")}</strong>
              <p>{rainfall == null ? t("irrigationRainUnavailable") : rainfallContext(rainfall, monsoonRainfall, t)}</p>
              {rainfall != null && <small>{t("irrigationObservedRain", { amount: rainfall.toLocaleString(undefined, { maximumFractionDigits: 0 }) })}</small>}
            </div>
            <div className="irrigation-caveat"><AlertTriangle size={14} /><span>{t("irrigationCaveat")}</span></div>
          </div>
        )}
      </section>

      <section className="dashboard-section advanced-section">
        <details>
          <summary><span className="advanced-icon"><FlaskConical size={16} /></span><span><b>{t("soilTest")}</b><small>{t("soilTestHelp")}</small></span><ChevronRight size={16} /></summary>
          <form onSubmit={submitSoilTest} className="npk-form">
            {(["n", "p", "k"] as const).map((key) => <label key={key}>{key.toUpperCase()} <span>{t("kgHa")}</span><input disabled={!polygon} type="number" min="0" step="any" value={soilTest[key]} onChange={(event) => setSoilTest({ ...soilTest, [key]: event.target.value })} placeholder="e.g. 70" /></label>)}
            <label>pH <span>{t("pHRange")}</span><input disabled={!polygon} type="number" min="0" max="14" step="any" value={soilTest.ph} onChange={(event) => setSoilTest({ ...soilTest, ph: event.target.value })} placeholder="e.g. 6.5" /></label>
            <button type="submit" disabled={!polygon}>{t("updateRecommendations")} <ArrowUp size={14} /></button>
            {advancedError && <div className="form-error">{advancedError}</div>}
          </form>
          <div className="advanced-footnote"><ArrowDown size={13} /> {t("soilTestHint")}</div>
        </details>
      </section>
      <div className="dashboard-footer">{t("dataFooter")} <span>·</span> {t("screeningAid")}</div>
    </aside>
  );
}
