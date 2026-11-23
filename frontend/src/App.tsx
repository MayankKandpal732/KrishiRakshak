import { useEffect, useState } from "react";
import { CircleHelp, Languages, Leaf, ShieldCheck } from "lucide-react";
import { FarmMap } from "./components/FarmMap";
import { Dashboard } from "./components/Dashboard";
import { NewsPage } from "./components/NewsPage";
import { SchemesPage } from "./components/SchemesPage";
import { LandingPage } from "./components/LandingPage";
import { languages, translate } from "./i18n";
import type { LanguageCode } from "./i18n";
import type { PolygonGeometry } from "./types";

function getInitialLanguage(): LanguageCode {
  const savedLanguage = window.localStorage.getItem("krishirakshak-language");
  return languages.find(({ code }) => code === savedLanguage)?.code ?? "en";
}

type Page = "farm" | "schemes" | "news";

function getInitialPage(): Page {
  if (window.location.hash === "#schemes") return "schemes";
  if (window.location.hash === "#news") return "news";
  return "farm";
}

export default function App() {
  const [polygon, setPolygon] = useState<PolygonGeometry | null>(null);
  const [hectares, setHectares] = useState(0);
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);
  const [page, setPage] = useState<Page>(getInitialPage);
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    function syncPage() {
      setPage(getInitialPage());
    }
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  function changeLanguage(value: string) {
    const nextLanguage = languages.find(({ code }) => code === value)?.code;
    if (!nextLanguage) return;
    window.localStorage.setItem("krishirakshak-language", nextLanguage);
    setLanguage(nextLanguage);
  }

  if (window.location.pathname !== "/app" && window.location.pathname !== "/app/") {
    return <LandingPage language={language} onLanguageChange={changeLanguage} />;
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="KrishiRakshak home"><span className="brand-mark"><Leaf size={19} /></span><span>krishi<span>rakshak</span></span></a>
        <nav className="app-nav" aria-label="Main navigation">
          <a href="#farm" aria-current={page === "farm" ? "page" : undefined} className={page === "farm" ? "active" : ""}>{t("farmTab")}</a>
          <a href="#schemes" aria-current={page === "schemes" ? "page" : undefined} className={page === "schemes" ? "active" : ""}>{t("schemesTab")}</a>
          <a href="#news" aria-current={page === "news" ? "page" : undefined} className={page === "news" ? "active" : ""}>{t("newsTab")}</a>
        </nav>
        <div className="topbar-tools">
          <label className="language-picker">
            <Languages size={16} aria-hidden="true" />
            <span className="sr-only">{t("language")}</span>
            <select aria-label={t("language")} value={language} onChange={(event) => changeLanguage(event.target.value)}>
              {languages.map(({ code, native }) => <option key={code} value={code}>{native}</option>)}
            </select>
          </label>
          <span className="secure-label"><ShieldCheck size={14} /> {t("dataLed")}</span>
          <button className="help-button" title={t("about")} aria-label={t("about")} onClick={() => window.alert(t("aboutMessage"))}><CircleHelp size={17} /></button>
        </div>
      </header>
      <div className="workspace" hidden={page !== "farm"}>
        <FarmMap language={language} active={page === "farm"} onPolygonChange={(value, size) => { setPolygon(value); setHectares(size); }} />
        <Dashboard language={language} polygon={polygon} hectares={hectares} />
      </div>
      {page === "schemes" && <SchemesPage language={language} />}
      {page === "news" && <NewsPage language={language} />}
    </main>
  );
}
