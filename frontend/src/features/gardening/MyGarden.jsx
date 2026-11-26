import React, { useState, useEffect } from 'react';
import {
  Sprout,
  Calendar,
  Droplets,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../../services/api';

export function MyGarden({ onNavigateToRecommender }) {
  const [garden, setGarden] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchGarden = async () => {
    try {
      const res = await api.getMyGarden();
      if (res?.garden) {
        setGarden(res.garden);
      }
    } catch (err) {
      console.error('Error fetching garden:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGarden();
  }, []);

  const handleQuickLog = async (recordId, activityType) => {
    setActionLoading(`${recordId}-${activityType}`);
    try {
      await api.logGardenActivity(recordId, {
        activity_type: activityType,
        notes: `Quick-logged ${activityType} via My Garden dashboard`,
        log_date: new Date().toISOString().slice(0, 10),
      });
      await fetchGarden();
    } catch (err) {
      console.error('Error logging activity:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (recordId) => {
    if (!window.confirm('Are you sure you want to remove this plant from your garden?')) return;
    setActionLoading(`del-${recordId}`);
    try {
      await api.deleteGardenPlant(recordId);
      await fetchGarden();
    } catch (err) {
      console.error('Error deleting plant:', err);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-surface rounded-2xl border border-borderline p-16 text-center flex flex-col items-center justify-center space-y-3 shadow-eco">
        <Loader2 className="w-6 h-6 animate-spin text-forest" />
        <p className="text-xs text-charcoal-muted">Loading your home garden records...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Garden Header */}
      <div className="bg-surface rounded-2xl border border-borderline p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-eco">
        <div>
          <h2 className="font-display text-lg font-bold text-main">My Tracked Garden</h2>
          <p className="text-xs text-charcoal-muted mt-0.5">
            Active pots, dynamic growth stages, watering logs, and harvest countdown
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateToRecommender}
          className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-all shrink-0 shadow-eco"
        >
          <Plus className="w-4 h-4 text-limeaccent" />
          <span>Add New Plant</span>
        </button>
      </div>

      {garden.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-borderline p-14 text-center space-y-4 shadow-eco">
          <div className="w-14 h-14 rounded-2xl bg-surface-alt border border-borderline mx-auto flex items-center justify-center">
            <Sprout className="w-7 h-7 text-forest" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-main">
              Your Garden is Currently Empty
            </h3>
            <p className="text-xs text-charcoal-muted max-w-md mx-auto mt-1 leading-relaxed">
              Begin by exploring our 45-variety Indian household recommender to find the best plants
              for your balcony, terrace, or window sill.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToRecommender}
            className="inline-flex items-center space-x-2 px-6 py-3 rounded-full bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-all shadow-eco"
          >
            <span>Explore Recommended Plants</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {garden.map((item) => {
            const lc = item.lifecycle || {};
            const plant = item.plant || {};
            const currentStage = lc.current_stage || {};
            const progress = lc.progress_percent || 0;
            const daysAlive = lc.days_alive || 0;
            const daysUntilHarvest = lc.days_until_harvest || 0;

            const isWatering = actionLoading === `${item.id}-watered`;
            const isFertilizing = actionLoading === `${item.id}-fertilized`;
            const isDeleting = actionLoading === `del-${item.id}`;

            return (
              <div
                key={item.id}
                className="bg-surface rounded-2xl border border-borderline p-6 flex flex-col justify-between space-y-4 hover:border-forest/50 transition-all shadow-eco"
              >
                <div className="space-y-3.5">
                  {/* Top Bar: Nickname & Days Active */}
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="font-display text-lg font-bold text-main">
                          {item.nickname}
                        </h4>
                        <span className="text-xs font-semibold text-charcoal-muted">
                          ({plant.hindi_name || plant.name})
                        </span>
                      </div>
                      <div className="flex items-center space-x-2 mt-1 text-[11px] font-mono text-charcoal-muted">
                        <span className="capitalize">{item.location_type}</span>
                        <span>&bull;</span>
                        <span>Planted {item.planted_date}</span>
                        <span>&bull;</span>
                        <span className="text-forest font-bold">{daysAlive}d active</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={isDeleting}
                      className="text-charcoal-muted hover:text-red-600 transition-colors p-1"
                      title="Remove plant"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Growth Stage Progress Bar */}
                  <div className="space-y-2 bg-surface-alt p-4 rounded-xl border border-borderline">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-main">
                        Stage: {currentStage.stage_name || 'Cultivation'}
                      </span>
                      <span className="font-mono text-forest font-bold">{progress}%</span>
                    </div>

                    <div className="w-full bg-surface h-2 rounded-full overflow-hidden border border-borderline">
                      <div
                        className="bg-forest h-full rounded-full transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono text-charcoal-muted pt-0.5">
                      <span>Day {daysAlive} of {lc.days_to_harvest}</span>
                      <span>
                        {daysUntilHarvest > 0
                          ? `${daysUntilHarvest} days to harvest`
                          : 'Ready for harvest!'}
                      </span>
                    </div>
                  </div>

                  {/* Immediate Care Advice */}
                  <div className="text-xs space-y-1">
                    <div className="font-mono font-semibold text-charcoal-muted uppercase tracking-wider text-[10px]">
                      Recommended Care:
                    </div>
                    <p className="text-main text-xs leading-relaxed">
                      {lc.next_task || currentStage.care_instructions}
                    </p>
                  </div>

                  {/* Recent Logs Snippet */}
                  {item.recent_logs && item.recent_logs.length > 0 && (
                    <div className="text-[11px] font-mono text-charcoal-muted border-t border-borderline pt-2.5 flex items-center space-x-2">
                      <Clock className="w-3 h-3 text-forest" />
                      <span>
                        Last logged: {item.recent_logs[0].activity_type} on{' '}
                        {item.recent_logs[0].log_date}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Action Bar */}
                <div className="flex items-center justify-between pt-3.5 border-t border-borderline text-xs">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => handleQuickLog(item.id, 'watered')}
                      disabled={isWatering}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-surface hover:bg-surface-alt border border-borderline text-main font-semibold transition-all shadow-xs"
                    >
                      {isWatering ? (
                        <Loader2 className="w-3 h-3 animate-spin text-forest" />
                      ) : (
                        <Droplets className="w-3 h-3 text-forest" />
                      )}
                      <span>Water</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickLog(item.id, 'fertilized')}
                      disabled={isFertilizing}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-surface hover:bg-surface-alt border border-borderline text-main font-semibold transition-all shadow-xs"
                    >
                      {isFertilizing ? (
                        <Loader2 className="w-3 h-3 animate-spin text-forest" />
                      ) : (
                        <Sprout className="w-3 h-3 text-forest" />
                      )}
                      <span>Feed</span>
                    </button>
                  </div>

                  <span className="text-[10px] font-mono font-semibold uppercase px-2.5 py-0.5 rounded-full bg-surface-alt text-charcoal-muted border border-borderline">
                    {plant.category}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
