/**
 * De drie totaalkaarten bovenaan Campagne analyse (30 november 2026, op verzoek): totale uitgaven, totaal aantal
 * leads en onbetaalde social impressies, over alle bedrijven, los van de losse campagnes. Dit bestand legt vast welk
 * account bij welk bedrijf hoort en welke cijfers meetellen.
 */

export type MetricId = "uitgaven" | "leads" | "impressies";

export const METRICS: readonly { id: MetricId; label: string; eenheid: "euro" | "aantal"; uitleg: string }[] = [
  {
    id: "uitgaven",
    label: "Totale uitgaven",
    eenheid: "euro",
    uitleg:
      "Alle bekende uitgaven. Van den Udenhout: Google Ads, Meta, LinkedIn en de handmatige kosten buiten de advertentieplatformen om (Kostenverdeling op Online leads: o.a. Gaspedaal, Bing, DPG). De andere bedrijven: Google Ads, Meta en LinkedIn.",
  },
  {
    id: "leads",
    label: "Totaal aantal leads",
    eenheid: "aantal",
    uitleg:
      "Online leads. Van den Udenhout: Syntec-leads met kanaalgroep Internet. De andere bedrijven: de aanvragen op hun website uit Google Analytics (de lead-KPI's van KPI's Google Analytics).",
  },
  {
    id: "impressies",
    label: "Social impressies, onbetaald",
    eenheid: "aantal",
    uitleg:
      "Onbetaalde impressies van de organische accounts: Facebook (page_impressions_organic), Instagram (views) en LinkedIn (organische pagina-impressies).",
  },
];

export interface Bedrijf {
  sleutel: string;
  naam: string;
}

/** De bedrijven in de verdeling bij hover, in deze volgorde. Audi Sport en Instra rekenen we bij Van den Udenhout. */
export const BEDRIJVEN: readonly Bedrijf[] = [
  { sleutel: "udenhout", naam: "Van den Udenhout" },
  { sleutel: "porsche-brabant", naam: "Porsche Centrum Brabant" },
  { sleutel: "porsche-maastricht", naam: "Porsche Centrum Maastricht" },
  { sleutel: "pgz", naam: "PGZ" },
  { sleutel: "bentley", naam: "Bentley Maastricht" },
  { sleutel: "veloo", naam: "VELOO" },
];

/** Hoort een social-merk (KPI's social media) bij een bedrijf? Audi Sport en Instra horen bij Van den Udenhout. */
export const SOCIAL_MERK_NAAR_BEDRIJF: Record<string, string> = {
  udenhout: "udenhout",
  "audi-sport": "udenhout",
  instra: "udenhout",
  veloo: "veloo",
  "porsche-brabant": "porsche-brabant",
  "porsche-maastricht": "porsche-maastricht",
  bentley: "bentley",
  pgz: "pgz",
};

export type AdsConnector = "google_ads" | "facebook" | "linkedin";

/** Advertentieaccounts per bedrijf (Windsor). Account-id's zonder streepjes vergeleken, zie `schoonId`. */
export const ADS_ACCOUNTS: readonly { connector: AdsConnector; accountId: string; bedrijf: string; naam: string }[] = [
  { connector: "google_ads", accountId: "210-769-6929", bedrijf: "udenhout", naam: "Udenhout" },
  { connector: "google_ads", accountId: "741-059-0945", bedrijf: "udenhout", naam: "Van den Udenhout Lease" },
  { connector: "google_ads", accountId: "846-005-3447", bedrijf: "porsche-brabant", naam: "Porsche Centrum Brabant B.V." },
  { connector: "google_ads", accountId: "383-831-5062", bedrijf: "porsche-maastricht", naam: "Porsche Centrum Maastricht" },
  { connector: "google_ads", accountId: "973-942-0035", bedrijf: "pgz", naam: "PGZ" },
  { connector: "google_ads", accountId: "703-471-9539", bedrijf: "bentley", naam: "Bentley Maastricht" },
  { connector: "google_ads", accountId: "987-872-1552", bedrijf: "veloo", naam: "Veloo" },
  { connector: "facebook", accountId: "69324444", bedrijf: "udenhout", naam: "Van den Udenhout" },
  // Dit account heette tot 1 augustus 2026 "Porsche Groep Zuid" en is sindsdien Porsche Centrum Brabant.
  { connector: "facebook", accountId: "293327521823561", bedrijf: "porsche-brabant", naam: "Porsche Centrum Brabant" },
  { connector: "facebook", accountId: "315013592825616", bedrijf: "porsche-maastricht", naam: "Porsche Centrum Maastricht" },
  { connector: "facebook", accountId: "744220736319839", bedrijf: "pgz", naam: "PGZ" },
  { connector: "facebook", accountId: "192180818785600", bedrijf: "bentley", naam: "Bentley Maastricht" },
  { connector: "facebook", accountId: "1662865740824278", bedrijf: "veloo", naam: "Veloo" },
  { connector: "linkedin", accountId: "500669928", bedrijf: "udenhout", naam: "Van den Udenhout Groep" },
  { connector: "linkedin", accountId: "515422432", bedrijf: "porsche-brabant", naam: "Porsche Centrum Brabant" },
  { connector: "linkedin", accountId: "515419437", bedrijf: "porsche-maastricht", naam: "Porsche Centrum Maastricht" },
  { connector: "linkedin", accountId: "515420451", bedrijf: "pgz", naam: "PGZ Moved by Mobility" },
  { connector: "linkedin", accountId: "515420450", bedrijf: "bentley", naam: "Bentley Maastricht" },
];

/** De KPI-website (KPI's Google Analytics) per bedrijf voor de leads; Van den Udenhout gaat via Syntec. */
export const LEAD_WEBSITES: Record<string, string> = {
  "porsche-brabant": "porsche-brabant",
  "porsche-maastricht": "porsche-maastricht",
  pgz: "pgz",
  bentley: "bentley",
  veloo: "veloo",
};

export const OVERZICHT_SLEUTEL = "totaaloverzicht";

/** Eerste jaar dat wordt bijgehouden: het vorige jaar, voor de vergelijking. */
export const EERSTE_JAAR = 2025;
