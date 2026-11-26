import React, { useState, useEffect } from 'react';
import { Newspaper, ExternalLink, RefreshCw, Calendar, Tag, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export function NewsPage() {
  const { t } = useLanguage();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNews = () => {
    setLoading(true);
    setError(null);
    api.getNews()
      .then((data) => {
        setArticles(data || []);
        setLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to fetch agricultural news updates');
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchNews();
  };

  // Stock imagery rotation for articles without images
  const fallbackImages = [
    'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=800&q=80',
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="border-b border-borderline pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-forest mb-2">
            <Newspaper className="w-4 h-4 text-forest" />
            <span>National Bulletins &amp; ICAR Advisories</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-main tracking-tight">
            Latest Insights &amp; <span className="text-[#14533C] dark:text-[#D4F077]">News</span>
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-muted mt-2 max-w-2xl leading-relaxed">
            {t('news_subtitle', 'Verified agro-policy announcements, monsoon reports, and official advisories.')}
          </p>
        </div>

        <button
          onClick={handleManualRefresh}
          disabled={loading || refreshing}
          className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-full border border-borderline bg-surface hover:bg-surface-alt text-xs font-semibold text-main transition-all self-start sm:self-auto disabled:opacity-50 shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-forest' : 'text-forest'}`} />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* Feed Rendering */}
      {loading ? (
        <div className="py-20 text-center text-xs text-charcoal-muted font-mono">
          Fetching latest bulletins...
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-xs text-red-700 dark:text-red-400">
          {error}
        </div>
      ) : articles.length === 0 ? (
        <div className="py-20 text-center text-xs text-charcoal-muted font-mono">
          No news bulletins available at this moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((item, idx) => {
            const articleImg = item.image || fallbackImages[idx % fallbackImages.length];

            return (
              <article
                key={idx}
                className="bg-surface border border-borderline rounded-2xl overflow-hidden hover:border-forest/50 hover:shadow-eco-lg transition-all shadow-eco flex flex-col justify-between group"
              >
                <div>
                  <div className="relative aspect-[16/10] overflow-hidden bg-surface-alt">
                    <img
                      src={articleImg}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-surface/90 backdrop-blur-xs text-[10px] font-mono font-bold text-main shadow-xs">
                      {item.pubDate || 'Latest Bulletin'}
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center space-x-1 text-[11px] font-mono text-forest font-semibold">
                      <Tag className="w-3 h-3" />
                      <span>{item.source || 'PIB Agriculture'}</span>
                    </div>

                    <h2 className="font-display font-bold text-base text-main leading-snug group-hover:text-forest transition-colors line-clamp-2">
                      {item.title}
                    </h2>

                    <p className="text-xs text-charcoal-muted leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline"
                  >
                    <span>Read Full Bulletin</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
