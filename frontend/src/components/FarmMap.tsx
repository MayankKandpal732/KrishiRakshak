import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import MapboxDraw from "@mapbox/mapbox-gl-draw";
import area from "@turf/area";
import bbox from "@turf/bbox";
import pointGrid from "@turf/point-grid";
import pointsWithinPolygon from "@turf/points-within-polygon";
import { LocateFixed, Map, MapPinned, Mountain, Satellite, Search, X } from "lucide-react";
import { translate } from "../i18n";
import type { LanguageCode, TranslationKey } from "../i18n";
import type { PolygonGeometry } from "../types";
import "@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css";
import "mapbox-gl/dist/mapbox-gl.css";

type Props = {
  active: boolean;
  language: LanguageCode;
  onPolygonChange: (polygon: PolygonGeometry | null, hectares: number) => void;
};

type PlaceFeature = {
  id: string;
  place_name: string;
  text?: string;
  center: [number, number];
  place_type?: string[];
};

type MapStyle = "streets" | "terrain" | "satellite";

const token = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;
const INDIA_CENTER: [number, number] = [78.9629, 20.5937];

function mapStyleUrl(style: MapStyle) {
  if (style === "terrain") return "mapbox://styles/mapbox/outdoors-v12";
  if (style === "satellite") return "mapbox://styles/mapbox/satellite-streets-v12";
  return "mapbox://styles/mapbox/streets-v12";
}

function enableTerrain(map: mapboxgl.Map) {
  if (!map.getSource("mapbox-dem")) {
    map.addSource("mapbox-dem", {
      type: "raster-dem",
      url: "mapbox://mapbox.mapbox-terrain-dem-v1",
      tileSize: 512,
      maxzoom: 14,
    });
  }
  map.setTerrain({ source: "mapbox-dem", exaggeration: 1.15 });
}

function placeSearchUrl(query: string, language: LanguageCode) {
  const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`);
  url.searchParams.set("access_token", token ?? "");
  url.searchParams.set("autocomplete", "true");
  url.searchParams.set("limit", "6");
  url.searchParams.set("language", language);
  url.searchParams.set("country", "in");
  url.searchParams.set("proximity", `${INDIA_CENTER[0]},${INDIA_CENTER[1]}`);
  url.searchParams.set("types", "country,region,postcode,district,place,locality,neighborhood,address,poi");
  return url;
}

export function FarmMap({ active, language, onPolygonChange }: Props) {
  const t = (key: TranslationKey, values?: Record<string, string | number>) => translate(language, key, values);
  const mapNode = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyle>("streets");
  const mapStyleRef = useRef<MapStyle>("streets");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [mapError, setMapError] = useState("");
  const [sampleCount, setSampleCount] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceFeature[]>([]);
  const [selectedLocation, setSelectedLocation] = useState("");
  const [hectares, setHectares] = useState<number | null>(null);
  const suppressSuggestions = useRef(false);

  useEffect(() => {
    if (!mapNode.current || !token) return;
    mapboxgl.accessToken = token;
    const map = new mapboxgl.Map({
      container: mapNode.current,
      style: mapStyleUrl(mapStyle),
      center: INDIA_CENTER,
      zoom: 4.2,
      attributionControl: true,
    });
    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: { trash: true },
      defaultMode: "simple_select",
    });
    map.addControl(draw, "top-left");
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "bottom-right");
    if (mapStyle === "terrain") map.once("style.load", () => enableTerrain(map));
    map.on("draw.create", () => updateSelection(draw));
    map.on("draw.update", () => updateSelection(draw));
    map.on("draw.delete", clearSelection);
    map.on("error", (event) => {
      if (event.error?.message) setMapError(event.error.message);
    });
    mapRef.current = map;
    drawRef.current = draw;
    return () => {
      map.remove();
      mapRef.current = null;
      drawRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapStyle === mapStyleRef.current) return;
    mapStyleRef.current = mapStyle;
    map.setTerrain(null);
    map.setStyle(mapStyleUrl(mapStyle));
    if (mapStyle === "terrain") map.once("style.load", () => enableTerrain(map));
  }, [mapStyle]);

  useEffect(() => {
    if (!active || !mapRef.current) return;
    const frame = window.requestAnimationFrame(() => mapRef.current?.resize());
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  useEffect(() => {
    if (suppressSuggestions.current) {
      suppressSuggestions.current = false;
      return;
    }
    const searchTerm = query.trim();
    if (!token || searchTerm.length < 3) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const url = placeSearchUrl(searchTerm, language);
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Indian place suggestions are unavailable (HTTP ${response.status}).`);
        const result = await response.json() as { features?: PlaceFeature[] };
        setSuggestions(result.features ?? []);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSuggestions([]);
        setMapError(error instanceof Error ? error.message : "Indian place suggestions are unavailable.");
      }
    }, 350);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, language]);

  function choosePlace(place: PlaceFeature) {
    mapRef.current?.flyTo({ center: place.center, zoom: 13, essential: true });
    suppressSuggestions.current = true;
    setQuery(place.place_name);
    setSelectedLocation(place.place_name);
    setSuggestions([]);
    setMapError("");
  }

  function startDrawing() {
    const draw = drawRef.current;
    if (!draw) return;
    draw.deleteAll();
    clearSelection();
    draw.changeMode("draw_polygon");
    setSelectedLocation("");
    setMapError("");
  }

  function clearSelection() {
    setSampleCount(null);
    setHectares(null);
    setSelectedLocation("");
    onPolygonChange(null, 0);
  }

  function updateSelection(draw: MapboxDraw) {
    const feature = draw.getAll().features.find((item) => item.geometry.type === "Polygon");
    if (!feature || feature.geometry.type !== "Polygon") return;
    const polygonFeature = {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "Polygon" as const, coordinates: feature.geometry.coordinates },
    };
    const polygon: PolygonGeometry = polygonFeature.geometry;
    const hectares = area(polygonFeature) / 10_000;
    const spacingKm = Math.max(0.1, Math.sqrt((hectares * 10_000) / 25) / 1_000);
    const grid = pointGrid(bbox(polygonFeature), spacingKm, { units: "kilometers" });
    const interiorPoints = pointsWithinPolygon(grid, polygonFeature).features;
    setSampleCount(Math.min(5, interiorPoints.length) + 1);
    setHectares(hectares);
    setSelectedLocation("Selected field");
    mapRef.current?.fitBounds(bbox(polygonFeature) as [number, number, number, number], {
      padding: { top: 125, right: 90, bottom: 110, left: 90 },
      maxZoom: 14,
      duration: 650,
    });
    onPolygonChange(polygon, hectares);
  }

  async function searchPlace(event: React.FormEvent) {
    event.preventDefault();
    if (!token || !query.trim()) return;
    setSearching(true);
    setMapError("");
    try {
      const url = placeSearchUrl(query, language);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Indian place search failed (HTTP ${response.status}).`);
      const result = await response.json() as { features?: PlaceFeature[] };
      const place = result.features?.[0];
      if (!place) throw new Error("No matching place was found.");
      choosePlace(place);
    } catch (error) {
      setMapError(error instanceof Error ? error.message : "Indian place search failed.");
    } finally {
      setSearching(false);
    }
  }

  function cycleMapStyle() {
    setMapStyle((current) => current === "streets" ? "terrain" : current === "terrain" ? "satellite" : "streets");
  }

  if (!token) {
    return (
      <div className="map-placeholder" id="farm-map">
        <div className="map-placeholder-card">
          <div className="icon-tile"><Map size={19} /></div>
          <span className="eyebrow">{t("connectMap")}</span>
          <h2>{t("connectMap")}</h2>
          <p>{t("mapSetup")}</p>
        </div>
      </div>
    );
  }

  return (
    <section className="map-shell" id="farm-map" aria-label={t("selectYourField")}>
      <div ref={mapNode} className="map-canvas" />
      <form className="map-search" onSubmit={searchPlace} role="search">
        <Search size={17} />
        <span className="search-country">INDIA</span>
        <input
          aria-label={t("search")}
          aria-autocomplete="list"
          aria-expanded={suggestions.length > 0}
          aria-controls="place-suggestions"
          placeholder={t("mapSearch")}
          value={query}
          onFocus={() => setSelectedLocation("")}
          onChange={(event) => { setQuery(event.target.value); setSuggestions([]); setSelectedLocation(""); }}
        />
        {query && <button type="button" className="icon-button" aria-label={t("clearSearch")} onClick={() => { setQuery(""); setSuggestions([]); setSelectedLocation(""); }}><X size={15} /></button>}
        <button type="submit" className="search-submit" disabled={searching} aria-label={t("search")}>{searching ? "…" : t("search")}</button>
      </form>
      {suggestions.length > 0 && (
        <div className="place-suggestions" id="place-suggestions" role="listbox" aria-label={t("suggestions")}>
          {suggestions.map((place) => (
            <button type="button" role="option" aria-selected="false" className="place-suggestion" key={place.id} onClick={() => choosePlace(place)}>
              <MapPinned size={16} />
              <span><strong>{place.text ?? place.place_name.split(",")[0]}</strong><small>{place.place_name}</small></span>
            </button>
          ))}
        </div>
      )}
      <div className="map-actions">
        <button
          className="map-toggle"
          onClick={cycleMapStyle}
          type="button"
          aria-label={t("switchTo", { style: t(mapStyle === "streets" ? "terrain" : mapStyle === "terrain" ? "satellite" : "streets") })}
        >
          {mapStyle === "streets" ? <Mountain size={16} /> : mapStyle === "terrain" ? <Satellite size={16} /> : <Map size={16} />}
          {t(mapStyle === "streets" ? "terrain" : mapStyle === "terrain" ? "satellite" : "streets")}
        </button>
        <button className="map-toggle location-toggle" onClick={() => mapRef.current?.flyTo({ center: INDIA_CENTER, zoom: 4.2 })} type="button">
          <LocateFixed size={16} /> {t("india")}
        </button>
      </div>
      <button className="map-draw-cta" onClick={startDrawing} type="button">
        <MapPinned size={17} /> {t(sampleCount == null ? "selectFarmArea" : "redrawFarmArea")}
      </button>
      <div className="draw-hint">
        <span className="draw-dot" />
        {sampleCount == null
          ? selectedLocation ? t("viewDraw", { place: selectedLocation }) : t("searchDraw")
          : t("areaSamples", { area: hectares?.toFixed(2) ?? "0.00", samples: sampleCount })}
      </div>
      {sampleCount == null && <div className="draw-instructions">{t("drawingHelp")}</div>}
      {mapError && <div className="map-error" role="status">{mapError}</div>}
    </section>
  );
}
