import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Droplets,
  Sprout,
  ShieldAlert,
  Layers,
  CheckCircle2,
  Clock,
  Plus,
  Check,
  Loader2,
  BookOpen,
} from 'lucide-react';
import { api } from '../../services/api';

export function LifecycleGuide({ initialPlantId, onPlantAddedToGarden }) {
  const [plantsList, setPlantsList] = useState([]);
  const [selectedPlantId, setSelectedPlantId] = useState(initialPlantId || 'tomato');
  const [guideData, setGuideData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    api.getGardeningPlants()
      .then((res) => {
        if (res?.plants) {
          setPlantsList(res.plants);
        }
      })
      .catch((err) => console.error('Error fetching plants catalog:', err));
  }, []);

  useEffect(() => {
    if (initialPlantId) {
      setSelectedPlantId(initialPlantId);
    }
  }, [initialPlantId]);

  useEffect(() => {
    if (!selectedPlantId) return;
    setLoading(true);
    setAdded(false);
    api.getPlantLifecycle(selectedPlantId)
      .then((res) => {
        if (res?.guide) {
          setGuideData(res.guide);
        }
      })
      .catch((err) => console.error('Error fetching plant lifecycle:', err))
      .finally(() => setLoading(false));
  }, [selectedPlantId]);

  const handleAddToGarden = async () => {
    if (!guideData) return;
    setAdding(true);
    try {
      await api.addToMyGarden({
        plant_id: guideData.plant_id,
        nickname: `${guideData.hindi_name || guideData.name} (Home Garden)`,
        planted_date: new Date().toISOString().slice(0, 10),
        location_type: 'balcony',
        notes: 'Tracked directly from Lifecycle & Care Guide.',
      });
      setAdded(true);
      if (onPlantAddedToGarden) onPlantAddedToGarden();
    } catch (err) {
      console.error('Error tracking plant:', err);
    } finally {
      setAdding(false);
    }
  };

  const selectedPlantMeta = plantsList.find((p) => p.id === selectedPlantId);

  return (
    <div className="space-y-6">
      {/* Plant Selector Bar */}
      <div className="bg-surface rounded-2xl border border-borderline p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-eco">
        <div>
          <h2 className="font-display text-lg font-bold text-main">
            Lifecycle &amp; Cultivation Guide
          </h2>
          <p className="text-xs text-charcoal-muted mt-0.5">
            Stage-by-stage Indian agronomy timeline, organic feeding, and pest remedies
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <select
            value={selectedPlantId}
            onChange={(e) => setSelectedPlantId(e.target.value)}
            className="text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 font-semibold focus:outline-none focus:border-forest transition-colors min-w-[200px]"
          >
            {plantsList.map((p) => (
              <option key={p.id} value={p.id} className="bg-surface text-main">
                {p.name} ({p.hindi_name}) — {p.category}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAddToGarden}
            disabled={adding || added}
            className={`inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full text-xs font-semibold transition-all shadow-xs shrink-0 ${
              added
                ? 'bg-limeaccent text-forest border border-limeaccent font-bold cursor-default'
                : 'bg-forest hover:bg-forest-dark text-white'
            }`}
          >
            {adding ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : added ? (
              <>
                <Check className="w-3.5 h-3.5 text-forest" />
                <span>Tracked in Garden</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>Track in Garden</span>
              </>
            )}
          </button>
        </div>
      </div>

      {loading || !guideData ? (
        <div className="bg-surface rounded-2xl border border-borderline p-16 text-center flex flex-col items-center justify-center space-y-3 shadow-eco">
          <Loader2 className="w-6 h-6 animate-spin text-forest" />
          <p className="text-xs text-charcoal-muted">Loading agronomic lifecycle timetable...</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Plant Overview Header Card */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 sm:p-7 shadow-eco">
            <div className="flex flex-col md:flex-row md:items-center justify-between pb-5 border-b border-borderline gap-3">
              <div>
                <div className="flex items-center space-x-2.5">
                  <h3 className="font-display text-2xl font-extrabold text-main">
                    {guideData.name}
                  </h3>
                  <span className="text-sm font-semibold text-charcoal-muted">({guideData.hindi_name})</span>
                  <span className="px-3 py-0.5 rounded-full bg-surface-alt border border-borderline text-[10px] font-mono font-bold text-charcoal-muted uppercase tracking-wider">
                    {guideData.category}
                  </span>
                </div>
                {selectedPlantMeta && (
                  <p className="text-xs font-mono text-charcoal-muted italic mt-1">
                    {selectedPlantMeta.botanical_name}
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-3 text-xs font-mono">
                <div className="bg-surface-alt border border-borderline rounded-xl px-4 py-2 text-center">
                  <div className="text-[10px] text-charcoal-muted uppercase tracking-wider font-sans font-semibold">
                    Full Cycle
                  </div>
                  <div className="font-extrabold text-main text-sm">{guideData.days_to_harvest} Days</div>
                </div>
                {selectedPlantMeta && (
                  <div className="bg-surface-alt border border-borderline rounded-xl px-4 py-2 text-center">
                    <div className="text-[10px] text-charcoal-muted uppercase tracking-wider font-sans font-semibold">
                      Min Pot
                    </div>
                    <div className="font-extrabold text-main text-sm">
                      {selectedPlantMeta.container_size_inches}&Prime;
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Recommended Soil Medium */}
            <div className="pt-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div>
                <span className="font-bold text-main block mb-1">
                  Ideal Potting Substrate (Indian Mix):
                </span>
                <p className="text-charcoal-muted leading-relaxed">{guideData.growing_medium}</p>
              </div>

              {selectedPlantMeta && (
                <div>
                  <span className="font-bold text-main block mb-1">
                    Temperature &amp; Sunlight:
                  </span>
                  <p className="text-charcoal-muted leading-relaxed">
                    Optimal range: <strong className="font-mono text-main">{selectedPlantMeta.temp_min_c}&deg;C to {selectedPlantMeta.temp_max_c}&deg;C</strong>.
                    Exposure: {selectedPlantMeta.sunlight_requirement.replace('_', ' ')}.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Sequential 4-Stage Lifecycle Timetable */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 sm:p-7 space-y-6 shadow-eco">
            <div>
              <h4 className="font-display text-lg font-bold text-main">
                Sequential Growth Stages
              </h4>
              <p className="text-xs text-charcoal-muted mt-0.5">
                Care instructions, organic nutrient schedule, and watering frequency by timeline
              </p>
            </div>

            <div className="relative pl-7 space-y-6 before:content-[''] before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-borderline">
              {guideData.stages.map((st, idx) => (
                <div key={idx} className="relative">
                  {/* Step Dot */}
                  <div className="absolute -left-7 top-1.5 w-6 h-6 rounded-full border-2 border-surface bg-forest text-limeaccent flex items-center justify-center text-[10px] font-mono font-extrabold shadow-xs">
                    {idx + 1}
                  </div>

                  <div className="bg-surface-alt rounded-2xl border border-borderline p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="font-display text-base font-bold text-main">
                          {st.stage_name}
                        </span>
                        <span className="text-[11px] font-mono text-forest font-bold">
                          (Days {st.days_range[0]} &ndash; {st.days_range[1]})
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-main leading-relaxed">{st.care_instructions}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2.5 border-t border-borderline text-xs font-mono">
                      <div>
                        <span className="font-semibold text-charcoal-muted block text-[10px] uppercase mb-0.5 font-sans">
                          Organic Nutrients:
                        </span>
                        <span className="text-main font-semibold text-xs">{st.fertilizer_schedule}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-charcoal-muted block text-[10px] uppercase mb-0.5 font-sans">
                          Watering Regime:
                        </span>
                        <span className="text-main font-semibold text-xs">{st.watering_frequency}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Organic Protection & Companions Card */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 sm:p-7 space-y-4 shadow-eco">
            <div className="flex items-center space-x-2 border-b border-borderline pb-3.5">
              <ShieldAlert className="w-4 h-4 text-forest" />
              <h4 className="font-display text-base font-bold text-main">
                Integrated Pest &amp; Health Protection (Chemical-Free)
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-surface-alt rounded-xl border border-borderline p-4 space-y-1">
                <span className="font-bold text-main block">Companion Plants</span>
                <p className="text-charcoal-muted leading-relaxed">
                  {guideData.companion_plants.length > 0
                    ? guideData.companion_plants.join(', ')
                    : 'Universal companion: French Marigold'}
                </p>
              </div>

              <div className="bg-surface-alt rounded-xl border border-borderline p-4 space-y-1">
                <span className="font-bold text-main block">Pests to Monitor</span>
                <p className="text-charcoal-muted leading-relaxed">
                  {guideData.common_pests.length > 0
                    ? guideData.common_pests.join(', ')
                    : 'Inspect foliage undersides weekly'}
                </p>
              </div>

              <div className="bg-surface-alt rounded-xl border border-borderline p-4 space-y-1">
                <span className="font-bold text-main block">ICAR Organic Remedies</span>
                <p className="text-charcoal-muted leading-relaxed">
                  {guideData.organic_remedies.length > 0
                    ? guideData.organic_remedies.join('; ')
                    : 'Neem oil spray (5ml/L + soap emulsion)'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
