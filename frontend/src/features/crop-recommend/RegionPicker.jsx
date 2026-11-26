import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, Map as MapIcon, Loader2, Search, X, MapPin } from 'lucide-react';
import { api } from '../../services/api';

const INDIA_CENTER = [22.5, 79.0];
const DEFAULT_ZOOM = 5;

// Tile layer endpoints (100% free, zero API key required)
const SATELLITE_BASE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_ROADS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const STREET_URL =
  'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export function RegionPicker({
  statesData,
  selectedState,
  selectedDistrict,
  selectedSeason,
  selectedIrrigation,
  onStateChange,
  onDistrictChange,
  onSeasonChange,
  onIrrigationChange,
  onCoordsChange,
  coords,
  onSubmit,
  loading,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const satelliteGroupRef = useRef(null);
  const streetLayerRef = useRef(null);
  const searchContainerRef = useRef(null);
  const toggleContainerRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  const [mapMode, setMapMode] = useState('satellite'); // 'satellite' | 'street'
  const [locating, setLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: INDIA_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
    });

    if (map.zoomControl) {
      map.zoomControl.setPosition('bottomright');
    }

    const satBase = L.tileLayer(SATELLITE_BASE_URL, {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri',
    });
    const satRoads = L.tileLayer(SATELLITE_ROADS_URL, {
      maxZoom: 19,
    });
    const satLabels = L.tileLayer(SATELLITE_LABELS_URL, {
      maxZoom: 19,
    });
    const satelliteGroup = L.layerGroup([satBase, satRoads, satLabels]);

    const streetLayer = L.tileLayer(STREET_URL, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    satelliteGroup.addTo(map);

    satelliteGroupRef.current = satelliteGroup;
    streetLayerRef.current = streetLayer;

    const customIcon = L.divIcon({
      className: 'earth-marker',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const markerLat = coords?.lat || 26.85;
    const markerLon = coords?.lon || 80.95;

    const marker = L.marker([markerLat, markerLon], {
      icon: customIcon,
      draggable: true,
    }).addTo(map);

    map.on('click', async (e) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      onCoordsChange({ lat, lon: lng });
      handleReverseGeocode(lat, lng);
    });

    marker.on('dragend', async (e) => {
      const pos = e.target.getLatLng();
      onCoordsChange({ lat: pos.lat, lon: pos.lng });
      handleReverseGeocode(pos.lat, pos.lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (searchContainerRef.current) {
      L.DomEvent.disableClickPropagation(searchContainerRef.current);
      L.DomEvent.disableScrollPropagation(searchContainerRef.current);
    }
    if (toggleContainerRef.current) {
      L.DomEvent.disableClickPropagation(toggleContainerRef.current);
      L.DomEvent.disableScrollPropagation(toggleContainerRef.current);
    }
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const primaryUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          trimmed
        )}&countrycodes=in&limit=5&addressdetails=1`;

        let response = await fetch(primaryUrl, {
          headers: { 'Accept-Language': 'en' },
        });
        let data = response.ok ? await response.json() : [];

        if (!data || data.length === 0) {
          const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            trimmed
          )}&limit=5&addressdetails=1`;
          response = await fetch(fallbackUrl, {
            headers: { 'Accept-Language': 'en' },
          });
          data = response.ok ? await response.json() : [];
        }

        setSearchResults(data || []);
        setShowDropdown(true);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const handleModeSwitch = (mode) => {
    if (!mapInstanceRef.current || mode === mapMode) return;

    if (mode === 'satellite') {
      if (streetLayerRef.current) mapInstanceRef.current.removeLayer(streetLayerRef.current);
      if (satelliteGroupRef.current) satelliteGroupRef.current.addTo(mapInstanceRef.current);
    } else {
      if (satelliteGroupRef.current) mapInstanceRef.current.removeLayer(satelliteGroupRef.current);
      if (streetLayerRef.current) streetLayerRef.current.addTo(mapInstanceRef.current);
    }
    setMapMode(mode);
  };

  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current && coords?.lat && coords?.lon) {
      markerRef.current.setLatLng([coords.lat, coords.lon]);
    }
  }, [coords]);

  const handleReverseGeocode = async (lat, lon) => {
    try {
      const res = await api.reverseGeocode(lat, lon);
      if (res?.data?.state) {
        onStateChange(res.data.state, res.data.district);
      }
    } catch {
      // Safe fallback
    }
  };

  const handleSelectPlace = (item) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (isNaN(lat) || isNaN(lon)) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], 12, { duration: 1.5 });
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lon]);
    }
    onCoordsChange({ lat, lon });
    handleReverseGeocode(lat, lon);

    const { main } = formatPlaceName(item);
    setSearchQuery(main);
    setShowDropdown(false);
  };

  const formatPlaceName = (item) => {
    const addr = item.address || {};
    const main =
      item.name ||
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      item.display_name.split(',')[0];
    const secondary = [
      addr.state_district || addr.district || addr.county,
      addr.state,
      addr.country,
    ]
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx && v !== main)
      .join(', ');
    return { main, secondary: secondary || item.display_name };
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        onCoordsChange({ lat: latitude, lon: longitude });
        if (mapInstanceRef.current && markerRef.current) {
          markerRef.current.setLatLng([latitude, longitude]);
          mapInstanceRef.current.flyTo([latitude, longitude], 11, { duration: 1.5 });
        }
        await handleReverseGeocode(latitude, longitude);
        setLocating(false);
      },
      () => {
        setLocating(false);
        alert('Unable to retrieve GPS coordinates. Please choose your district manually.');
      },
      { timeout: 9000, enableHighAccuracy: true }
    );
  };

  const sortedStates = Object.keys(statesData || {}).sort();
  const availableDistricts = selectedState && statesData?.[selectedState] ? statesData[selectedState] : [];

  return (
    <div className="space-y-6">
      {/* Location & Season Controls Card */}
      <div className="bg-surface rounded-2xl border border-borderline p-6 space-y-5 shadow-eco">
        <div className="flex items-center justify-between border-b border-borderline pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-main">Field Parameters</h2>
            <p className="text-xs text-charcoal-muted mt-0.5">Define your location and water infrastructure</p>
          </div>
          <button
            type="button"
            onClick={handleUseGPS}
            disabled={locating}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full border border-borderline bg-surface hover:bg-surface-alt text-xs font-semibold text-forest transition-colors disabled:opacity-50 shadow-xs"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-forest" />
            ) : (
              <Crosshair className="w-3.5 h-3.5 text-forest" />
            )}
            <span>GPS Pin</span>
          </button>
        </div>

        {/* State and District Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="state-select" className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
              State / UT
            </label>
            <select
              id="state-select"
              value={selectedState}
              onChange={(e) => onStateChange(e.target.value)}
              className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors font-medium"
            >
              <option value="">Choose State</option>
              {sortedStates.map((st) => (
                <option key={st} value={st} className="bg-surface text-main">
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="district-select" className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
              District
            </label>
            <select
              id="district-select"
              value={selectedDistrict}
              onChange={(e) => onDistrictChange(e.target.value)}
              disabled={!selectedState}
              className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors disabled:opacity-50 font-medium"
            >
              <option value="">Choose District</option>
              {availableDistricts.map((dst) => (
                <option key={dst} value={dst} className="bg-surface text-main">
                  {dst}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Coordinates Readout */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-surface-alt border border-borderline text-[11px] font-mono text-charcoal-muted">
          <span>Target Coordinates:</span>
          <span className="text-main font-bold">
            {coords?.lat?.toFixed(4)}° N, {coords?.lon?.toFixed(4)}° E
          </span>
        </div>

        {/* Season Selector with Lime Highlight */}
        <div>
          <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
            Cultivation Season
          </label>
          <div className="grid grid-cols-4 gap-1.5 bg-surface-alt p-1 rounded-xl border border-borderline text-xs font-medium text-center">
            {[
              { id: 'kharif', label: 'Kharif', period: 'Jun–Oct' },
              { id: 'rabi', label: 'Rabi', period: 'Nov–Mar' },
              { id: 'zaid', label: 'Zaid', period: 'Apr–May' },
              { id: 'whole year', label: 'Annual', period: 'Full Year' },
            ].map((s) => {
              const active = selectedSeason.toLowerCase() === s.id;
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => onSeasonChange(s.id)}
                  className={`py-2 px-1 rounded-lg transition-all ${
                    active
                      ? 'bg-limeaccent text-forest font-bold shadow-xs'
                      : 'text-charcoal-muted hover:text-main'
                  }`}
                >
                  <div className="font-display text-xs font-bold">{s.label}</div>
                  <div className="text-[10px] opacity-75 font-mono">{s.period}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Irrigation Option */}
        <div>
          <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
            Field Water Infrastructure
          </label>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label
              className={`flex items-start space-x-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                selectedIrrigation === 'irrigated'
                  ? 'border-forest bg-forest/5 dark:bg-forest/15 text-main font-medium shadow-xs'
                  : 'border-borderline bg-surface-alt text-charcoal-muted hover:bg-surface'
              }`}
            >
              <input
                type="radio"
                name="irrigation"
                value="irrigated"
                checked={selectedIrrigation === 'irrigated'}
                onChange={(e) => onIrrigationChange(e.target.value)}
                className="mt-0.5 text-forest focus:ring-forest"
              />
              <div>
                <span className="block font-bold text-main text-xs">Irrigated</span>
                <span className="text-[11px] text-charcoal-muted leading-tight">Canal, bore, tube well</span>
              </div>
            </label>

            <label
              className={`flex items-start space-x-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                selectedIrrigation === 'rainfed'
                  ? 'border-forest bg-forest/5 dark:bg-forest/15 text-main font-medium shadow-xs'
                  : 'border-borderline bg-surface-alt text-charcoal-muted hover:bg-surface'
              }`}
            >
              <input
                type="radio"
                name="irrigation"
                value="rainfed"
                checked={selectedIrrigation === 'rainfed'}
                onChange={(e) => onIrrigationChange(e.target.value)}
                className="mt-0.5 text-forest focus:ring-forest"
              />
              <div>
                <span className="block font-bold text-main text-xs">Rainfed Dryland</span>
                <span className="text-[11px] text-charcoal-muted leading-tight">Monsoon dependent</span>
              </div>
            </label>
          </div>
        </div>

        {/* Submit Pill Button */}
        <button
          type="button"
          onClick={onSubmit}
          disabled={loading || !selectedState || !selectedDistrict}
          className="w-full py-3.5 px-6 rounded-full bg-forest hover:bg-forest-dark text-white font-semibold text-xs tracking-wider uppercase transition-all shadow-eco flex items-center justify-center space-x-2 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              <span>Analyzing Soil &amp; Climate Telemetry...</span>
            </>
          ) : (
            <span>Run Suitability Advisory</span>
          )}
        </button>
      </div>

      {/* Interactive Hybrid Map Card */}
      <div className="bg-surface rounded-2xl border border-borderline p-4 space-y-3 shadow-eco">
        <div className="flex items-center justify-between text-xs px-1">
          <div className="flex items-center space-x-1.5 font-bold font-display text-main">
            <MapIcon className="w-3.5 h-3.5 text-forest" />
            <span>Field Satellite Layer</span>
          </div>
          <span className="text-[11px] font-mono text-charcoal-muted">
            {mapMode === 'satellite' ? 'Esri Hybrid Satellite' : 'OpenStreetMap'}
          </span>
        </div>

        <div className="relative overflow-visible">
          {/* India-First Place Search Input & Autocomplete Dropdown */}
          <div
            ref={searchContainerRef}
            className="absolute top-2.5 left-2.5 z-[1000] w-64 sm:w-72"
          >
            <div className="relative flex items-center rounded-full border border-borderline bg-surface/95 dark:bg-surface/90 backdrop-blur-md shadow-eco px-3 py-1.5 transition-colors focus-within:border-forest">
              {isSearching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-forest mr-2 shrink-0" />
              ) : (
                <Search className="w-3.5 h-3.5 text-charcoal-muted mr-2 shrink-0" />
              )}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
                placeholder="Search town, mandi, or place..."
                className="w-full bg-transparent text-xs text-main placeholder:text-charcoal-muted focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setShowDropdown(false);
                  }}
                  className="text-charcoal-muted hover:text-main p-0.5 ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Suggestions Dropdown */}
            {showDropdown && searchResults.length > 0 && (
              <div className="mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-borderline bg-surface shadow-eco-lg divide-y divide-borderline">
                {searchResults.map((item, idx) => {
                  const { main, secondary } = formatPlaceName(item);
                  return (
                    <button
                      key={`${item.place_id || idx}-${item.lat}`}
                      type="button"
                      onClick={() => handleSelectPlace(item)}
                      className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-surface-alt transition-colors flex items-start space-x-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-forest mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-main truncate">{main}</div>
                        <div className="text-[10px] text-charcoal-muted font-mono truncate">{secondary}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Satellite vs Street Mode Toggle */}
          <div
            ref={toggleContainerRef}
            className="absolute top-2.5 right-2.5 z-[1000] inline-flex rounded-full border border-borderline bg-surface/95 dark:bg-surface/90 backdrop-blur-md p-0.5 text-xs font-medium shadow-eco"
          >
            <button
              type="button"
              onClick={() => handleModeSwitch('satellite')}
              className={`px-3 py-1 rounded-full transition-all text-[11px] font-semibold ${
                mapMode === 'satellite'
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-charcoal-muted hover:text-main'
              }`}
            >
              Satellite
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('street')}
              className={`px-3 py-1 rounded-full transition-all text-[11px] font-semibold ${
                mapMode === 'street'
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-charcoal-muted hover:text-main'
              }`}
            >
              Street
            </button>
          </div>

          {/* Leaflet Map Canvas */}
          <div ref={mapContainerRef} className="h-72 w-full rounded-2xl border border-borderline overflow-hidden" />

          <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-charcoal-muted px-1">
            <span>Global map &bull; Click anywhere to reposition pin</span>
            <span>Smooth trackpad zoom</span>
          </div>
        </div>
      </div>
    </div>
  );
}
