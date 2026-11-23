import { useMemo, useState } from "react";
import { ArrowDownRight, ExternalLink, IndianRupee, Search, ShieldCheck, Sprout, Tractor, Wallet } from "lucide-react";
import { translate } from "../i18n";
import type { LanguageCode, TranslationKey } from "../i18n";

type Scheme = {
  name: string;
  category: string;
  description: string;
  eligibility: string;
  url: string;
  icon: "wallet" | "shield" | "water" | "soil" | "market" | "solar";
};

const schemes: Scheme[] = [
  {
    name: "PM-KISAN Samman Nidhi",
    category: "Income support",
    description: "Income support of ₹6,000 per year in three instalments to eligible landholding farmer families, subject to scheme exclusions and verification.",
    eligibility: "Landholding farmer families; exclusion categories apply. eKYC and beneficiary records must be kept up to date.",
    url: "https://pmkisan.gov.in/",
    icon: "wallet",
  },
  {
    name: "Pradhan Mantri Fasal Bima Yojana (PMFBY)",
    category: "Crop insurance",
    description: "Crop insurance for notified crops and areas against specified natural risks, including localized calamities and post-harvest losses under scheme rules.",
    eligibility: "Availability depends on state notifications, crop, season, and enrollment window. Check current notification and premium details.",
    url: "https://pmfby.gov.in/",
    icon: "shield",
  },
  {
    name: "Pradhan Mantri Krishi Sinchayee Yojana (PMKSY)",
    category: "Irrigation",
    description: "Supports irrigation development and water-use efficiency, including micro-irrigation assistance through state implementation.",
    eligibility: "Components, application windows, and subsidy levels are administered by states and can vary by location.",
    url: "https://pmksy.gov.in/",
    icon: "water",
  },
  {
    name: "Soil Health Card",
    category: "Soil & nutrients",
    description: "Provides soil test results and nutrient-management recommendations to help farmers make informed fertilizer decisions.",
    eligibility: "Contact a local soil testing laboratory or agriculture office for sampling and current service availability.",
    url: "https://soilhealth.dac.gov.in/",
    icon: "soil",
  },
  {
    name: "Kisan Credit Card (KCC)",
    category: "Farm credit",
    description: "Enables eligible farmers to access timely institutional credit for crop cultivation and other approved agricultural needs.",
    eligibility: "Apply through participating banks. Credit limits, documents, and renewal terms are assessed by the lender.",
    url: "https://www.myscheme.gov.in/schemes/kcc",
    icon: "market",
  },
  {
    name: "e-NAM (National Agriculture Market)",
    category: "Market access",
    description: "An electronic trading platform connecting participating agricultural markets to support transparent online trading and price discovery.",
    eligibility: "Market, commodity, and trader participation varies. Check the portal for participating mandis and registration details.",
    url: "https://enam.gov.in/web/",
    icon: "market",
  },
  {
    name: "PM-KUSUM",
    category: "Solar energy",
    description: "Supports decentralized solar power and solar pumps for agriculture through approved scheme components.",
    eligibility: "Applications are processed by state implementing agencies; component availability and beneficiary conditions vary.",
    url: "https://pmkusum.mnre.gov.in/",
    icon: "solar",
  },
];

type Msp = { crop: string; variety: string; season: "kharif" | "rabi"; price: number };

const mspPrices: Msp[] = [
  { crop: "Paddy", variety: "Common", season: "kharif", price: 2441 },
  { crop: "Paddy", variety: "Grade A", season: "kharif", price: 2461 },
  { crop: "Jowar", variety: "Hybrid", season: "kharif", price: 4023 },
  { crop: "Jowar", variety: "Maldandi", season: "kharif", price: 4073 },
  { crop: "Bajra", variety: "—", season: "kharif", price: 2900 },
  { crop: "Ragi", variety: "—", season: "kharif", price: 5205 },
  { crop: "Maize", variety: "—", season: "kharif", price: 2410 },
  { crop: "Tur / Arhar", variety: "—", season: "kharif", price: 8450 },
  { crop: "Moong", variety: "—", season: "kharif", price: 8780 },
  { crop: "Urad", variety: "—", season: "kharif", price: 8200 },
  { crop: "Groundnut", variety: "—", season: "kharif", price: 7517 },
  { crop: "Sunflower seed", variety: "—", season: "kharif", price: 8343 },
  { crop: "Soybean", variety: "Yellow", season: "kharif", price: 5708 },
  { crop: "Sesamum", variety: "—", season: "kharif", price: 10346 },
  { crop: "Nigerseed", variety: "—", season: "kharif", price: 10052 },
  { crop: "Cotton", variety: "Medium staple", season: "kharif", price: 8267 },
  { crop: "Cotton", variety: "Long staple", season: "kharif", price: 8667 },
  { crop: "Wheat", variety: "—", season: "rabi", price: 2585 },
  { crop: "Barley", variety: "—", season: "rabi", price: 2150 },
  { crop: "Gram", variety: "—", season: "rabi", price: 5875 },
  { crop: "Lentil (Masur)", variety: "—", season: "rabi", price: 7000 },
  { crop: "Rapeseed & mustard", variety: "—", season: "rabi", price: 6200 },
  { crop: "Safflower", variety: "—", season: "rabi", price: 6540 },
];

function SchemeIcon({ icon }: { icon: Scheme["icon"] }) {
  const props = { size: 19, strokeWidth: 1.8 };
  if (icon === "wallet") return <Wallet {...props} />;
  if (icon === "shield") return <ShieldCheck {...props} />;
  if (icon === "water") return <Sprout {...props} />;
  if (icon === "soil") return <Tractor {...props} />;
  if (icon === "solar") return <ArrowDownRight {...props} />;
  return <IndianRupee {...props} />;
}

export function SchemesPage({ language }: { language: LanguageCode }) {
  const t = (key: TranslationKey, values?: Record<string, string | number>) => translate(language, key, values);
  const [season, setSeason] = useState<"all" | Msp["season"]>("all");
  const [query, setQuery] = useState("");
  const filteredPrices = useMemo(() => {
    const searchTerm = query.trim().toLocaleLowerCase();
    return mspPrices.filter(({ crop, variety, season: cropSeason }) =>
      (season === "all" || cropSeason === season)
      && (!searchTerm || `${crop} ${variety}`.toLocaleLowerCase().includes(searchTerm)),
    );
  }, [query, season]);

  return (
    <section className="schemes-page">
      <div className="schemes-hero">
        <div className="schemes-hero-copy">
          <span className="eyebrow">{t("schemesSection")}</span>
          <h1>{t("schemesTitle")}</h1>
          <p>{t("schemesIntro")}</p>
        </div>
        <div className="schemes-hero-mark"><Sprout size={38} strokeWidth={1.4} /></div>
      </div>

      <section className="schemes-section">
        <div className="schemes-section-heading">
          <div><span className="eyebrow">INDIA · FARMER SUPPORT</span><h2>{t("schemesSection")}</h2></div>
          <a className="source-link" href="https://www.myscheme.gov.in/" target="_blank" rel="noreferrer">
            {t("officialPortal")} <ExternalLink size={14} />
          </a>
        </div>
        <p className="schemes-note">{t("schemeEligibility")}</p>
        <div className="scheme-grid">
          {schemes.map((scheme) => (
            <article className="scheme-card" key={scheme.name}>
              <div className={`scheme-icon scheme-icon-${scheme.icon}`}><SchemeIcon icon={scheme.icon} /></div>
              <span className="scheme-category">{scheme.category}</span>
              <h3>{scheme.name}</h3>
              <p>{scheme.description}</p>
              <div className="scheme-eligibility"><b>{t("schemeBenefit")}</b>{scheme.eligibility}</div>
              <a href={scheme.url} target="_blank" rel="noreferrer">{t("officialPortal")} <ExternalLink size={13} /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="schemes-section msp-section">
        <div className="schemes-section-heading">
          <div><span className="eyebrow">₹ · PER QUINTAL</span><h2>{t("mspSection")}</h2></div>
          <a className="source-link" href="https://pib.gov.in/" target="_blank" rel="noreferrer">
            PIB <ExternalLink size={14} />
          </a>
        </div>
        <p className="schemes-note">{t("mspSource")}</p>
        <div className="msp-toolbar">
          <div className="msp-tabs" aria-label={t("mspSeason")}>
            <button type="button" className={season === "all" ? "active" : ""} onClick={() => setSeason("all")}>{t("allSeasons")}</button>
            <button type="button" className={season === "kharif" ? "active" : ""} onClick={() => setSeason("kharif")}>{t("kharifSeason")}</button>
            <button type="button" className={season === "rabi" ? "active" : ""} onClick={() => setSeason("rabi")}>{t("rabiSeason")}</button>
          </div>
          <label className="msp-search">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchCrop")} aria-label={t("searchCrop")} />
          </label>
        </div>
        <div className="msp-table-wrap">
          <table className="msp-table">
            <thead><tr><th>{t("cropColumn")}</th><th>{t("varietyColumn")}</th><th>{t("seasonLabel")}</th><th>{t("mspColumn")}</th></tr></thead>
            <tbody>
              {filteredPrices.map(({ crop, variety, season: cropSeason, price }) => (
                <tr key={`${crop}-${variety}-${cropSeason}`}>
                  <td><strong>{crop}</strong></td>
                  <td>{variety}</td>
                  <td><span className={`season-badge ${cropSeason}`}>{t(cropSeason === "kharif" ? "kharifSeason" : "rabiSeason")}</span></td>
                  <td className="msp-value">₹{price.toLocaleString("en-IN")}</td>
                </tr>
              ))}
              {filteredPrices.length === 0 && <tr><td className="msp-empty" colSpan={4}>{t("noCrops")}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="msp-disclaimer">
          <ShieldCheck size={17} />
          <p>{t("mspDisclaimer")}</p>
        </div>
        <a className="mandi-link" href="https://agmarknet.gov.in/" target="_blank" rel="noreferrer">{t("mandiRates")} <ExternalLink size={14} /></a>
      </section>
      <footer className="schemes-footer">Scheme information is a summary for discovery; official notifications and state implementation rules take precedence.</footer>
    </section>
  );
}
