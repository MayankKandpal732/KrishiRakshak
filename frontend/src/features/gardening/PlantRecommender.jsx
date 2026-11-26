import React, { useState, useEffect } from 'react';
import {
  Sun,
  Maximize2,
  Compass,
  Sprout,
  Plus,
  Check,
  Loader2,
  Calendar,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api';

export function PlantRecommender({ onSelectPlantForLifecycle, onPlantAddedToGarden }) {
  const [spaceType, setSpaceType] = useState('balcony');
  const [sunlight, setSunlight] = useState('full_sun');
  const [category, setCategory] = useState('all');
  const [experience, setExperience] = useState('any');
  const [season, setSeason] = useState('all_season');

  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [addedIds, setAddedIds] = useState(new Set());
  const [addingId, setAddingId] = useState(null);

  const fetchRecommendations = async () => {
    setLoading(true);
    try {
      const res = await api.recommendGardeningPlants({
        space_type: spaceType,
        sunlight: sunlight,
        category: category,
        experience: experience,
        season: season,
        top_k: 12,
      });
      if (res?.recommendations) {
        setRecommendations(res.recommendations);
      }
    } catch (err) {
      console.error('Error fetching gardening recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [spaceType, sunlight, category, experience, season]);

  const handleQuickAdd = async (plant) => {
    setAddingId(plant.id);
    try {
      await api.addToMyGarden({
        plant_id: plant.id,
        nickname: `${plant.hindi_name || plant.name} (Potted)`,
        planted_date: new Date().toISOString().slice(0, 10),
        location_type: spaceType,
        notes: `Selected via Recommender for ${spaceType} with ${sunlight.replace('_', ' ')}.`,
      });
      setAddedIds((prev) => new Set([...prev, plant.id]));
      if (onPlantAddedToGarden) onPlantAddedToGarden();
    } catch (err) {
      console.error('Error adding to garden:', err);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Sticky Left Control Panel (4 cols) */}
      <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
        <div className="bg-surface rounded-2xl border border-borderline p-6 space-y-4 shadow-eco">
          <div className="border-b border-borderline pb-3.5">
            <h2 className="font-display text-lg font-bold text-main">Garden Microclimate</h2>
            <p className="text-xs text-charcoal-muted mt-0.5">
              Specify your balcony, terrace or sill conditions
            </p>
          </div>

          <div className="space-y-4">
            {/* Space Type */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
                Available Space
              </label>
              <select
                value={spaceType}
                onChange={(e) => setSpaceType(e.target.value)}
                className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors font-medium"
              >
                <option value="balcony">Balcony Planter Box</option>
                <option value="terrace">Open Terrace / Rooftop</option>
                <option value="window_sill">Window Sill Container</option>
                <option value="backyard">Courtyard / Ground Plot</option>
                <option value="any">Any Available Space</option>
              </select>
            </div>

            {/* Sunlight */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
                Daily Direct Sunlight
              </label>
              <select
                value={sunlight}
                onChange={(e) => setSunlight(e.target.value)}
                className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors font-medium"
              >
                <option value="full_sun">Full Sun (6+ Hours)</option>
                <option value="partial_sun">Partial Sun (3 to 5 Hours)</option>
                <option value="shade">Low Sun / Bright Shade (&lt;3 Hours)</option>
                <option value="any">Any Exposure</option>
              </select>
            </div>

            {/* Plant Category */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
                Plant Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors font-medium"
              >
                <option value="all">All Varieties (45 Plants)</option>
                <option value="vegetable">Vegetables &amp; Greens</option>
                <option value="fruit">Container Fruits</option>
                <option value="flower">Flowering &amp; Puja Flora</option>
                <option value="herb">Kitchen &amp; Ayurvedic Herbs</option>
              </select>
            </div>

            {/* Experience Level */}
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider mb-1.5">
                Gardener Experience
              </label>
              <select
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full text-xs rounded-xl border border-borderline bg-surface-alt text-main px-3.5 py-2.5 focus:outline-none focus:border-forest transition-colors font-medium"
              >
                <option value="any">All Skill Levels</option>
                <option value="beginner">Beginner Friendly (Hardy / Low Care)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Microclimate Rule Card */}
        <div className="p-5 rounded-2xl bg-[#E7FCA2] dark:bg-[#202E10] border border-[#D5F580] dark:border-[#2F4217] text-xs space-y-1.5 text-[#131A15] dark:text-[#EDF3EE] shadow-eco">
          <div className="flex items-center space-x-1.5 font-bold">
            <Sparkles className="w-4 h-4 text-forest dark:text-limeaccent" />
            <span>Container Agronomy Rule</span>
          </div>
          <p className="text-[11px] leading-relaxed opacity-90">
            Potted crops thrive with 50% red soil, 30% organic compost, and 20% cocopeat with unblocked drainage holes to protect root zones in hot Indian summers.
          </p>
        </div>
      </div>

      {/* Scrollable Right Results Canvas (8 cols) */}
      <div className="lg:col-span-8 space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h3 className="font-display text-lg font-bold text-main">
              Recommended Household Varieties
            </h3>
            <p className="text-xs text-charcoal-muted">
              Ranked by microclimate suitability, container size limits, and seasonal vigor
            </p>
          </div>
          <span className="text-xs font-mono font-medium text-charcoal-muted">
            {recommendations.length} matched
          </span>
        </div>

        {loading ? (
          <div className="bg-surface rounded-2xl border border-borderline p-16 text-center flex flex-col items-center justify-center space-y-3 shadow-eco">
            <Loader2 className="w-6 h-6 animate-spin text-forest" />
            <p className="text-xs text-charcoal-muted">Filtering 45 Indian container varieties...</p>
          </div>
        ) : recommendations.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-borderline p-12 text-center space-y-2 shadow-eco">
            <p className="text-base font-bold text-main">No exact matches for this combination</p>
            <p className="text-xs text-charcoal-muted">
              Try adjusting daily sunlight or selecting "All Varieties" to see adaptable choices.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map(({ plant, suitability_score, reason, container_tip, sunlight_fit }) => {
              const isAdded = addedIds.has(plant.id);
              const isAdding = addingId === plant.id;

              return (
                <div
                  key={plant.id}
                  className="bg-surface rounded-2xl border border-borderline p-6 flex flex-col justify-between hover:border-forest/50 transition-all shadow-eco space-y-4"
                >
                  <div className="space-y-3">
                    {/* Top Badges & Title */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-display text-lg font-bold text-main">
                            {plant.name}
                          </h4>
                          {plant.hindi_name && (
                            <span className="text-xs font-semibold text-forest">
                              ({plant.hindi_name})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-charcoal-muted italic mt-0.5">
                          {plant.botanical_name}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-display text-xl font-extrabold text-forest">
                          {Math.round(suitability_score)}%
                        </span>
                        <span className="block text-[9px] uppercase font-bold text-charcoal-muted tracking-wider">
                          Match
                        </span>
                      </div>
                    </div>

                    {/* Metadata Badges */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-alt border border-borderline font-medium text-charcoal-muted">
                        {plant.category}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-alt border border-borderline font-medium text-charcoal-muted flex items-center space-x-1">
                        <Sun className="w-2.5 h-2.5 text-amber-500" />
                        <span>{sunlight_fit}</span>
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-alt border border-borderline font-medium text-charcoal-muted flex items-center space-x-1">
                        <Maximize2 className="w-2.5 h-2.5 text-forest" />
                        <span>{plant.container_size_liters}L pot</span>
                      </span>
                    </div>

                    {/* Suitability Reason */}
                    <p className="text-xs text-charcoal-muted leading-relaxed">
                      {reason}
                    </p>

                    {/* Container Tip Callout */}
                    {container_tip && (
                      <div className="p-3 rounded-xl bg-surface-alt border border-borderline text-[11px] text-charcoal-muted leading-relaxed">
                        <span className="font-bold text-main">Container Spec: </span>
                        {container_tip}
                      </div>
                    )}
                  </div>

                  {/* Actions Bottom Bar */}
                  <div className="pt-3 border-t border-borderline flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPlantForLifecycle(plant.id)}
                      className="inline-flex items-center space-x-1 text-xs font-semibold text-forest hover:underline transition-colors"
                    >
                      <span>Lifecycle Guide</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickAdd(plant)}
                      disabled={isAdded || isAdding}
                      className={`inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all shadow-xs ${
                        isAdded
                          ? 'bg-limeaccent text-forest border border-limeaccent font-bold'
                          : 'bg-forest hover:bg-forest-dark text-white'
                      }`}
                    >
                      {isAdding ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : isAdded ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}
                      <span>{isAdded ? 'In Garden' : 'Add to Garden'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
