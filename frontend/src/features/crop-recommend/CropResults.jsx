import React, { useState, useEffect } from 'react';
import { Thermometer, CloudRain, Droplet, Layers, Tag, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { api } from '../../services/api';

export function CropResults({ results, loading, regionMeta }) {
  const [mspList, setMspList] = useState([]);

  useEffect(() => {
    api.getMSP()
      .then((data) => setMspList(data || []))
      .catch(() => {});
  }, []);

  const findMsp = (cropName) => {
    if (!cropName || !mspList.length) return null;
    const cn = cropName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return mspList.find((m) => {
      const mn = m.crop.toLowerCase().replace(/[^a-z0-9]/g, '');
      const vn = (m.variety || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return (
        cn === mn ||
        cn.includes(mn) ||
        mn.includes(cn) ||
        (vn && (cn.includes(vn) || vn.includes(cn))) ||
        (cn.includes('rice') && mn.includes('paddy')) ||
        (cn.includes('mustard') && mn.includes('rapeseed'))
      );
    });
  };

  if (loading) {
    return (
      <div className="bg-surface rounded-2xl border border-borderline p-14 text-center space-y-4 shadow-eco">
        <div className="w-10 h-10 rounded-full border-3 border-forest border-t-transparent animate-spin mx-auto" />
        <div className="space-y-1.5">
          <h3 className="font-display text-lg font-bold text-main">Evaluating District Agro-Climatic Match</h3>
          <p className="text-xs text-charcoal-muted max-w-sm mx-auto">
            Blending 240,000+ harvest records with Open-Meteo live weather and SoilGrids physical layers...
          </p>
        </div>
      </div>
    );
  }

  if (!results) {
    return (
      <div className="bg-surface rounded-2xl border border-dashed border-borderline p-14 text-center space-y-3.5 shadow-eco">
        <div className="w-12 h-12 rounded-2xl bg-surface-alt border border-borderline flex items-center justify-center mx-auto text-charcoal-muted">
          <Layers className="w-6 h-6 text-forest" />
        </div>
        <h3 className="font-display text-lg font-bold text-main">No Advisory Generated Yet</h3>
        <p className="text-xs text-charcoal-muted max-w-md mx-auto leading-relaxed">
          Select your State and District on the left control panel, or drop a pin on the satellite map to inspect expected yields and suitability ratings.
        </p>
      </div>
    );
  }

  const { weather, soil, recommendations, region } = results;

  const waterStyles = {
    Low: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
    Medium: 'bg-surface-alt text-main border-borderline',
    High: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
    'Very High': 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/30',
  };

  return (
    <div className="space-y-6">
      {/* Local Growing Conditions Strip */}
      <div className="bg-surface rounded-2xl border border-borderline p-6 shadow-eco">
        <div className="flex items-center justify-between border-b border-borderline pb-3.5 mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
            Live Observed Microclimate
          </div>
          <div className="text-xs font-mono text-charcoal-muted">
            <span className="text-main font-bold">{region?.district}, {region?.state}</span> &bull; <span className="capitalize">{region?.season}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
          <div className="bg-surface-alt rounded-xl p-3.5 border border-borderline">
            <div className="flex items-center space-x-1.5 text-charcoal-muted text-[11px]">
              <Thermometer className="w-3.5 h-3.5 text-forest" />
              <span>Mean Temp</span>
            </div>
            <div className="font-mono text-lg font-bold text-main mt-1">
              {weather?.avg_temp != null ? `${weather.avg_temp}°C` : '--'}
            </div>
          </div>

          <div className="bg-surface-alt rounded-xl p-3.5 border border-borderline">
            <div className="flex items-center space-x-1.5 text-charcoal-muted text-[11px]">
              <CloudRain className="w-3.5 h-3.5 text-forest" />
              <span>44-Day Rain</span>
            </div>
            <div className="font-mono text-lg font-bold text-main mt-1">
              {weather?.total_rain_44d != null ? `${weather.total_rain_44d} mm` : '--'}
            </div>
          </div>

          <div className="bg-surface-alt rounded-xl p-3.5 border border-borderline">
            <div className="flex items-center space-x-1.5 text-charcoal-muted text-[11px]">
              <Droplet className="w-3.5 h-3.5 text-forest" />
              <span>Soil pH</span>
            </div>
            <div className="font-mono text-lg font-bold text-main mt-1">
              {soil?.ph != null ? soil.ph : '--'}
            </div>
          </div>

          <div className="bg-surface-alt rounded-xl p-3.5 border border-borderline">
            <div className="flex items-center space-x-1.5 text-charcoal-muted text-[11px]">
              <Layers className="w-3.5 h-3.5 text-forest" />
              <span>Soil Texture</span>
            </div>
            <div className="font-mono text-lg font-bold text-main mt-1 truncate">
              {soil?.texture || '--'}
            </div>
          </div>
        </div>
      </div>

      {/* Top Recommendations Cards Stack */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-lg font-bold text-main">
            Ranked Recommendations for {region?.district || 'Selected Region'}
          </h2>
          <span className="text-xs text-charcoal-muted font-mono font-medium">Top {recommendations?.length || 5} Crops</span>
        </div>

        {recommendations?.length === 0 ? (
          <div className="bg-surface rounded-2xl border border-borderline p-8 text-center text-xs text-charcoal-muted shadow-eco">
            No suitable crops identified for this specific season and water combination. Try evaluating with an irrigated setting.
          </div>
        ) : (
          recommendations?.map((crop, idx) => {
            const waterClass = waterStyles[crop.water_need] || 'bg-surface-alt text-main border-borderline';
            const score = Math.round(crop.score || crop.suitability_score || 0);
            const expectedYield = crop.yield_t_ha || crop.predicted_yield_t_ha || 0;
            const displayName = crop.name || crop.display_name || crop.crop;
            const explanation = crop.explanation || crop.desc || '';
            const matchedMsp = findMsp(crop.crop || displayName);

            return (
              <div
                key={crop.crop || idx}
                className="bg-surface rounded-2xl border border-borderline p-6 hover:border-forest/50 transition-all shadow-eco space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start space-x-3.5">
                    <span className="w-8 h-8 rounded-full bg-forest text-limeaccent font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-bold text-main leading-snug">
                          {displayName}
                        </h3>
                        {matchedMsp && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-mono font-semibold">
                            <Tag className="w-2.5 h-2.5 text-terracotta" />
                            <span>Govt MSP: ₹{matchedMsp.msp_2024_25.toLocaleString('en-IN')}/qtl</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs">
                        <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${waterClass}`}>
                          {crop.water_need} Water Demand
                        </span>
                        <span className="text-charcoal-muted">&bull;</span>
                        <span className="text-charcoal-muted">
                          Predicted Yield:{' '}
                          <strong className="text-main font-mono font-bold">
                            {expectedYield} t/ha
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Suitability Score Callout */}
                  <div className="text-right shrink-0">
                    <div className="font-display text-2xl font-extrabold text-forest tracking-tight">
                      {score}%
                    </div>
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-charcoal-muted">
                      Suitability
                    </div>
                  </div>
                </div>

                {/* Plain-Language Agronomic Explanation */}
                {explanation && (
                  <p className="pt-3 border-t border-borderline text-xs text-charcoal-muted leading-relaxed">
                    {explanation}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
