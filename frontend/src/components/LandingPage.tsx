import { ArrowRight, CloudSun, Languages, Leaf, Sprout } from "lucide-react";
import { languages, translate } from "../i18n";
import type { LanguageCode } from "../i18n";

type Props = {
  language: LanguageCode;
  onLanguageChange: (value: string) => void;
};

export function LandingPage({ language, onLanguageChange }: Props) {
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key);

  return (
    <main className="landing-page">
      <header className="landing-header">
        <a className="landing-brand" href="/" aria-label="KrishiRakshak home">
          <span className="landing-brand-mark"><Leaf size={20} /></span>
          <span>krishi<span>rakshak</span></span>
        </a>
        <div className="landing-header-tools">
          <span className="landing-header-label">{t("farmIntelligence")}</span>
          <label className="landing-language">
            <Languages size={16} aria-hidden="true" />
            <span className="sr-only">{t("language")}</span>
            <select aria-label={t("language")} value={language} onChange={(event) => onLanguageChange(event.target.value)}>
              {languages.map(({ code, native }) => <option key={code} value={code}>{native}</option>)}
            </select>
          </label>
        </div>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <img className="landing-image" src="/images/farm-hero.jpg" alt={t("landingImageAlt")} />
        <div className="landing-image-shade" />
        <div className="landing-content">
          <div className="landing-copy">
            <p className="landing-eyebrow"><span />{t("landingEyebrow")}</p>
            <h1 id="landing-title">{t("landingTitle")}</h1>
            <p className="landing-description">{t("landingDescription")}</p>
            <a className="landing-cta" href="/app#farm">
              {t("landingCta")} <ArrowRight size={19} aria-hidden="true" />
            </a>
            <div className="landing-features" aria-label={t("farmIntelligence")}>
              <span><Sprout size={16} />{t("soilProfile")}</span>
              <span><CloudSun size={16} />{t("localClimate")}</span>
              <span><Leaf size={16} />{t("cropRecommendations")}</span>
            </div>
          </div>
          <div className="landing-photo-credit">
            <span>FIELD NOTES&nbsp; / &nbsp;INDIA</span>
            <a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Photo: Unsplash</a>
          </div>
        </div>
      </section>
      <footer className="landing-footer">
        <span>KRISHIRAKSHAK</span>
        <span>{t("screeningAid")}</span>
      </footer>
    </main>
  );
}
