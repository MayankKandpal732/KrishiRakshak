import React, { useState, useEffect } from 'react';
import { Search, ExternalLink, ShieldCheck, TrendingUp, Filter, Landmark } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export function SchemesPage() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('msp'); // 'msp' | 'schemes'
  const [mspData, setMspData] = useState([]);
  const [schemesData, setSchemesData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [seasonFilter, setSeasonFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getMSP(), api.getSchemes()])
      .then(([msp, schemes]) => {
        setMspData(msp || []);
        setSchemesData(schemes || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load agricultural information');
        setLoading(false);
      });
  }, []);

  const filteredMsp = mspData.filter((item) => {
    const matchesSeason = seasonFilter === 'All' || item.season.toLowerCase() === seasonFilter.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      item.crop.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.variety && item.variety.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSeason && matchesSearch;
  });

  const categories = ['All', ...new Set(schemesData.map((s) => s.category).filter(Boolean))];

  const filteredSchemes = schemesData.filter((s) => {
    const matchesCat = categoryFilter === 'All' || s.category === categoryFilter;
    const matchesSearch =
      !searchQuery ||
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.benefit.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.eligibility.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="border-b border-borderline pb-6">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-forest mb-2">
          <Landmark className="w-4 h-4 text-forest" />
          <span>Government Policy &amp; Floor Rates &bull; CACP 2024-25</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-main tracking-tight">
          {activeTab === 'msp' ? (
            <>Minimum Support <span className="text-[#14533C] dark:text-[#D4F077]">Price</span> (MSP)</>
          ) : (
            <>Farmer Welfare <span className="text-[#14533C] dark:text-[#D4F077]">Schemes</span></>
          )}
        </h1>
        <p className="text-xs sm:text-sm text-charcoal-muted mt-2 max-w-2xl leading-relaxed">
          {activeTab === 'msp'
            ? t('msp_subtitle', 'Government of India assured floor prices recommended by CACP for Kharif & Rabi seasons.')
            : t('schemes_subtitle', 'Central & State direct financial transfers, subsidised credit, and risk security schemes.')}
        </p>

        {/* Tab Switcher Pills */}
        <div className="flex items-center p-1 rounded-full bg-surface-alt/80 border border-borderline w-fit mt-5 shadow-inner">
          <button
            onClick={() => setActiveTab('msp')}
            className={`px-5 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'msp'
                ? 'bg-forest text-white shadow-xs'
                : 'text-charcoal-muted hover:text-main'
            }`}
          >
            MSP Floor Rates (2024-25)
          </button>
          <button
            onClick={() => setActiveTab('schemes')}
            className={`px-5 py-2 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'schemes'
                ? 'bg-forest text-white shadow-xs'
                : 'text-charcoal-muted hover:text-main'
            }`}
          >
            Welfare Schemes ({schemesData.length})
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3.5 bg-surface p-4 rounded-2xl border border-borderline shadow-eco">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-charcoal-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'msp' ? 'Search by crop or variety (e.g. Wheat, Paddy, Mustard)...' : 'Search schemes, benefits, eligibility...'}
            className="w-full text-xs pl-10 pr-4 py-2.5 rounded-full border border-borderline bg-surface-alt text-main focus:outline-none focus:border-forest"
          />
        </div>

        {/* Filters */}
        {activeTab === 'msp' ? (
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono font-medium text-charcoal-muted">Season:</span>
            {['All', 'Kharif', 'Rabi'].map((s) => (
              <button
                key={s}
                onClick={() => setSeasonFilter(s)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  seasonFilter === s
                    ? 'bg-limeaccent text-forest border border-limeaccent shadow-xs'
                    : 'bg-surface-alt text-charcoal-muted hover:text-main border border-borderline'
                }`}
              >
                {s === 'All' ? t('filter_all', 'All') : s === 'Kharif' ? t('filter_kharif', 'Kharif') : t('filter_rabi', 'Rabi')}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center space-x-2">
            <Filter className="w-3.5 h-3.5 text-charcoal-muted" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs rounded-full border border-borderline bg-surface-alt text-main py-2 px-3.5 focus:outline-none font-semibold"
            >
              {categories.map((c) => (
                <option key={c} value={c} className="bg-surface text-main">
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content Rendering */}
      {loading ? (
        <div className="py-20 text-center text-xs text-charcoal-muted font-mono">
          Loading official records...
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-xs text-red-700 dark:text-red-400">
          {error}
        </div>
      ) : activeTab === 'msp' ? (
        /* ================= MSP STRUCTURED DATA TABLE ================= */
        <div className="bg-surface border border-borderline rounded-2xl overflow-hidden shadow-eco">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-alt border-b border-borderline text-charcoal-muted font-mono font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3.5 px-5">Crop Name</th>
                  <th className="py-3.5 px-5">Variety / Grade</th>
                  <th className="py-3.5 px-5">Season</th>
                  <th className="py-3.5 px-5 text-right">MSP 2024-25</th>
                  <th className="py-3.5 px-5 text-right">Cost (A2+FL)</th>
                  <th className="py-3.5 px-5 text-right">Return over Cost</th>
                  <th className="py-3.5 px-5 text-right">Increase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline text-main">
                {filteredMsp.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-charcoal-muted font-mono">
                      No MSP entries matched your search.
                    </td>
                  </tr>
                ) : (
                  filteredMsp.map((item, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-surface-alt/60 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-bold text-main">
                        {item.crop}
                      </td>
                      <td className="py-3.5 px-5 text-charcoal-muted">
                        {item.variety || '—'}
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                            item.season === 'Kharif'
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                              : item.season === 'Rabi'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                              : 'bg-surface-alt text-charcoal-muted border border-borderline'
                          }`}
                        >
                          {item.season}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-extrabold text-sm text-forest">
                        ₹{item.msp_2024_25.toLocaleString('en-IN')}
                        <span className="text-[10px] text-charcoal-muted font-normal ml-0.5">/qtl</span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-charcoal-muted">
                        {item.cost_of_production ? `₹${item.cost_of_production.toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-extrabold text-forest">
                        {item.return_percentage ? `+${item.return_percentage}%` : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-main font-semibold">
                        {item.increase_over_prev ? `+₹${item.increase_over_prev}` : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ================= SCHEMES BENTO GRID ================= */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredSchemes.length === 0 ? (
            <div className="col-span-full py-16 text-center text-xs text-charcoal-muted">
              No government schemes matched your search.
            </div>
          ) : (
            filteredSchemes.map((scheme) => (
              <div
                key={scheme.id}
                className="bg-surface border border-borderline rounded-2xl p-6 flex flex-col justify-between hover:border-forest/50 hover:shadow-eco-lg transition-all shadow-eco"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display font-bold text-lg text-main leading-snug">
                      {scheme.name}
                    </h3>
                    <span className="shrink-0 px-3 py-1 rounded-full text-[10px] font-mono font-bold bg-surface-alt border border-borderline text-charcoal-muted">
                      {scheme.category}
                    </span>
                  </div>

                  {/* Benefit Callout */}
                  <div className="p-3.5 rounded-xl bg-surface-alt border border-borderline text-xs">
                    <span className="font-bold text-forest block mb-0.5">
                      {t('benefit', 'Key Benefit')}:
                    </span>
                    <p className="text-main">{scheme.benefit}</p>
                  </div>

                  {/* Eligibility & Application */}
                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="font-bold text-charcoal-muted">
                        {t('eligibility', 'Eligibility')}:{' '}
                      </span>
                      <span className="text-main">{scheme.eligibility}</span>
                    </div>
                    <div>
                      <span className="font-bold text-charcoal-muted">
                        Required Documents:{' '}
                      </span>
                      <span className="text-main">{scheme.documents}</span>
                    </div>
                    <div>
                      <span className="font-bold text-charcoal-muted">
                        {t('how_to_apply', 'How to Apply')}:{' '}
                      </span>
                      <span className="text-main">{scheme.how_to_apply}</span>
                    </div>
                  </div>
                </div>

                {/* Direct Portal Link */}
                <div className="pt-4 mt-3.5 border-t border-borderline flex items-center justify-between">
                  <span className="text-[11px] text-charcoal-muted font-mono">
                    Official .gov.in Portal
                  </span>
                  <a
                    href={scheme.portal_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline transition-colors"
                  >
                    <span>{t('portal_link', 'Visit Portal')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
