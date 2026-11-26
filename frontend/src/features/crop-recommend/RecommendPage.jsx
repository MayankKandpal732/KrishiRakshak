import React, { useEffect, useState } from 'react';
import { RegionPicker } from './RegionPicker';
import { CropResults } from './CropResults';
import { api } from '../../services/api';
import { Sprout, AlertCircle } from 'lucide-react';

export function RecommendPage() {
  const [statesData, setStatesData] = useState({});
  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedSeason, setSelectedSeason] = useState('rabi');
  const [selectedIrrigation, setSelectedIrrigation] = useState('irrigated');
  const [coords, setCoords] = useState({ lat: 26.85, lon: 80.95 });

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Load available states and districts on mount
  useEffect(() => {
    api.getRegions()
      .then((data) => {
        if (data?.states) {
          setStatesData(data.states);
          if (data.current_season) {
            setSelectedSeason(data.current_season);
          }

          // Initial selection: Uttar Pradesh -> LUCKNOW
          const defaultState = 'Uttar Pradesh';
          if (data.states[defaultState]) {
            setSelectedState(defaultState);
            const dists = data.states[defaultState];
            const defaultDist = dists.includes('LUCKNOW') ? 'LUCKNOW' : dists[0];
            setSelectedDistrict(defaultDist);

            // Fetch initial recommendation
            fetchAdvisory(defaultState, defaultDist, data.current_season || 'rabi', 'irrigated', 26.85, 80.95);
          }
        }
      })
      .catch(() => {
        setErrorMessage('Unable to load region data. Please ensure the advisory service is active.');
      });
  }, []);

  const handleStateChange = (state, defaultDist = null) => {
    setSelectedState(state);
    const dists = statesData[state] || [];
    const newDistrict = defaultDist || (dists.length > 0 ? dists[0] : '');
    setSelectedDistrict(newDistrict);
  };

  const handleDistrictChange = async (district) => {
    setSelectedDistrict(district);
    if (selectedState && district) {
      try {
        const res = await api.forwardGeocode(selectedState, district);
        if (res?.lat && res?.lon) {
          setCoords({ lat: res.lat, lon: res.lon });
        }
      } catch {
        // Soft fallback
      }
    }
  };

  const fetchAdvisory = async (st, dst, ssn, irr, lat, lon) => {
    if (!st || !dst) return;
    setLoading(true);
    setErrorMessage('');

    try {
      const data = await api.getRecommendations({
        state: st,
        district: dst,
        season: ssn,
        irrigation: irr,
        lat,
        lon,
      });

      if (data?.status === 'success') {
        setResults(data);
      } else {
        setErrorMessage('Could not generate advisory for the chosen parameters.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Service temporarily unreachable. Please retry shortly.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    fetchAdvisory(
      selectedState,
      selectedDistrict,
      selectedSeason,
      selectedIrrigation,
      coords.lat,
      coords.lon
    );
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="border-b border-borderline pb-6">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-forest mb-2">
          <Sprout className="w-4 h-4 text-forest" />
          <span>Agro-Climatic Intelligence Engine &bull; 652 Districts</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-main tracking-tight">
          District Crop <span className="text-[#14533C] dark:text-[#D4F077]">Advisory</span>
        </h1>
        <p className="text-xs sm:text-sm text-charcoal-muted mt-2 max-w-2xl leading-relaxed">
          Evaluate expected harvest yields, CACP MSP support rates, and micro-climatic alignment across 38+ Indian field crops.
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-400 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Split-Pane Layout: Sticky Left Panel (5 cols) + Scrollable Right Results (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sticky Left Control Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <RegionPicker
            statesData={statesData}
            selectedState={selectedState}
            selectedDistrict={selectedDistrict}
            selectedSeason={selectedSeason}
            selectedIrrigation={selectedIrrigation}
            onStateChange={handleStateChange}
            onDistrictChange={handleDistrictChange}
            onSeasonChange={setSelectedSeason}
            onIrrigationChange={setSelectedIrrigation}
            onCoordsChange={setCoords}
            coords={coords}
            onSubmit={handleSubmit}
            loading={loading}
          />
        </div>

        {/* Scrollable Right Results Canvas */}
        <div className="lg:col-span-7">
          <CropResults
            results={results}
            loading={loading}
            regionMeta={{
              state: selectedState,
              district: selectedDistrict,
              season: selectedSeason,
              irrigation: selectedIrrigation,
            }}
          />
        </div>
      </div>
    </div>
  );
}
