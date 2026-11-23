import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ExternalLink, Newspaper, RefreshCw, Search } from "lucide-react";
import { translate } from "../i18n";
import type { LanguageCode, TranslationKey } from "../i18n";

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:8000";
const categories = ["all", "agriculture", "india", "business", "world"] as const;
type NewsCategory = (typeof categories)[number];
type Article = {
  title: string;
  url: string;
  source: string;
  category: Exclude<NewsCategory, "all">;
  published_at: string | null;
};
type NewsResponse = {
  articles: Article[];
  warnings: string[];
  fetched_at: string;
};
type TranslationResponse = {
  translations: string[];
  warnings: string[];
};

function isNewsCategory(value: string): value is NewsCategory {
  return categories.includes(value as NewsCategory);
}

export function NewsPage({ language }: { language: LanguageCode }) {
  const t = (key: TranslationKey, values?: Record<string, string | number>) => translate(language, key, values);
  const [category, setCategory] = useState<NewsCategory>("agriculture");
  const [query, setQuery] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [news, setNews] = useState<NewsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [translatedTitles, setTranslatedTitles] = useState<Record<string, string>>({});
  const [translationLoading, setTranslationLoading] = useState(false);
  const [translationWarning, setTranslationWarning] = useState("");
  const refreshRequested = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ category, refresh: String(refreshRequested.current) });
    refreshRequested.current = false;
    fetch(`${API_URL}/api/news?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as NewsResponse | { detail?: string } | null;
        if (!response.ok) {
          const detail = payload && "detail" in payload ? payload.detail : undefined;
          throw new Error(detail || t("newsUnavailable"));
        }
        return payload as NewsResponse;
      })
      .then((payload) => {
        if (!controller.signal.aborted) setNews(payload);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setNews(null);
          setError(cause instanceof Error ? cause.message : t("newsUnavailable"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [category, refreshKey]);

  useEffect(() => {
    const articles = news?.articles;
    if (!articles?.length || language === "en") {
      setTranslatedTitles({});
      setTranslationWarning("");
      setTranslationLoading(false);
      return;
    }

    const controller = new AbortController();
    setTranslatedTitles({});
    setTranslationWarning("");
    setTranslationLoading(true);
    fetch(`${API_URL}/api/news/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, titles: articles.map(({ title }) => title) }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as TranslationResponse | { detail?: string } | null;
        if (!response.ok) {
          const detail = payload && "detail" in payload ? payload.detail : undefined;
          throw new Error(detail || t("newsTranslationUnavailable"));
        }
        return payload as TranslationResponse;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(payload.translations) || payload.translations.length !== articles.length) {
          throw new Error(t("newsTranslationUnavailable"));
        }
        setTranslatedTitles(Object.fromEntries(articles.map(({ url, title }, index) => [
          url,
          payload.translations[index]?.trim() || title,
        ])));
        setTranslationWarning(payload.warnings.join(" "));
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setTranslationWarning(cause instanceof Error ? cause.message : t("newsTranslationUnavailable"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setTranslationLoading(false);
      });
    return () => controller.abort();
  }, [news, language]);

  const filteredArticles = useMemo(() => {
    const searchTerm = query.trim().toLocaleLowerCase();
    return (news?.articles ?? []).filter((article) =>
      isNewsCategory(category) && category !== "all"
        ? article.category === category && (!searchTerm || `${article.title} ${translatedTitles[article.url] ?? ""} ${article.source}`.toLocaleLowerCase().includes(searchTerm))
        : !searchTerm || `${article.title} ${translatedTitles[article.url] ?? ""} ${article.source}`.toLocaleLowerCase().includes(searchTerm),
    );
  }, [category, news, query, translatedTitles]);

  function publishedLabel(value: string | null) {
    if (!value) return t("newsDateUnavailable");
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? t("newsDateUnavailable")
      : date.toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
  }

  function selectCategory(value: string) {
    if (isNewsCategory(value)) setCategory(value);
  }

  function refreshNews() {
    refreshRequested.current = true;
    setRefreshKey((key) => key + 1);
  }

  return (
    <section className="news-page">
      <header className="news-hero">
        <div className="news-hero-copy">
          <span className="eyebrow">{t("newsEyebrow")}</span>
          <h1>{t("newsTitle")}</h1>
          <p>{t("newsIntro")}</p>
        </div>
        <div className="news-hero-actions">
          <button type="button" className="news-refresh" onClick={refreshNews} disabled={loading}>
            <RefreshCw size={15} className={loading ? "news-refresh-spin" : ""} />
            {t("newsRefresh")}
          </button>
          <div className="news-hero-mark"><Newspaper size={34} strokeWidth={1.5} /></div>
        </div>
      </header>

      <div className="news-controls">
        <div className="news-tabs" role="group" aria-label={t("newsCategories")}>
          {categories.map((item) => (
            <button type="button" key={item} className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => selectCategory(item)}>
              {t(({ all: "newsAll", agriculture: "newsAgriculture", india: "newsIndia", business: "newsBusiness", world: "newsWorld" } as const)[item])}
            </button>
          ))}
        </div>
        <label className="news-search">
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("newsSearch")} aria-label={t("newsSearch")} />
        </label>
      </div>

      <div className="news-meta">
        <span>{loading ? t("newsLoading") : translationLoading ? t("newsTranslating") : t("newsHeadlineCount", { count: filteredArticles.length })}</span>
        {news && <span>{t("newsUpdated", { time: publishedLabel(news.fetched_at) })}</span>}
      </div>
      {news?.warnings.map((warning) => <div className="news-warning" key={warning}><AlertTriangle size={15} />{warning}</div>)}
      {translationWarning && <div className="news-warning"><AlertTriangle size={15} />{translationWarning}</div>}
      {error && <div className="news-error"><AlertTriangle size={16} /><span>{error}</span><button type="button" onClick={refreshNews}>{t("newsTryAgain")}</button></div>}
      {loading && !news && <div className="news-loading"><RefreshCw size={18} className="news-refresh-spin" />{t("newsLoading")}</div>}
      {!loading && !error && filteredArticles.length === 0 && <div className="news-empty"><Newspaper size={24} /><strong>{t("newsNoResults")}</strong><span>{t("newsNoResultsHelp")}</span></div>}

      <div className="news-grid">
        {filteredArticles.map((article) => (
          <article className="news-card" key={article.url}>
            <div className="news-card-meta">
              <span className={`news-category-tag ${article.category}`}>{t(({ agriculture: "newsAgriculture", india: "newsIndia", business: "newsBusiness", world: "newsWorld" } as const)[article.category])}</span>
              <time dateTime={article.published_at ?? undefined}>{publishedLabel(article.published_at)}</time>
            </div>
            <h2>{translatedTitles[article.url] ?? article.title}</h2>
            {translatedTitles[article.url] && translatedTitles[article.url] !== article.title && (
              <p className="news-original-title">{t("newsOriginalHeadline")}: {article.title}</p>
            )}
            <div className="news-card-footer">
              <span>{article.source}</span>
              <a href={article.url} target="_blank" rel="noopener noreferrer">
                {t("newsReadFull")} <ExternalLink size={14} />
              </a>
            </div>
          </article>
        ))}
      </div>
      <footer className="news-footer">{t("newsSourceNote")} {language !== "en" && t("newsMachineTranslation")}</footer>
    </section>
  );
}
