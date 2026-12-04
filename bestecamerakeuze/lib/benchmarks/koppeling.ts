/**
 * Benchmarks: welk cijfer in het dashboard bij welke benchmark hoort (plan §7.2–§7.4).
 *
 * Regel (§7.3): alleen koppelen als teller en noemer precies gelijk zijn. Kanalen rekent CTR en kosten per klik op
 * álle klikken (ctr_alle, cpc_alle), de analyse bij Meta op linkklikken (ctr_link, cpc_link); de interactieratio op
 * Social organisch deelt op vertoningen (interacties_per_vertoning), niet op bereik; de conversieratio op Website is
 * alle key events per sessie (key_events_per_100), niet het leadcijfer. `koppeling.test.ts` legt de formules naast
 * die van `lib/windsor/velden.ts`.
 */
import {
  bedrijfVanAccount,
  googleSubtype,
  postSubtype,
  soortVanCampagne,
  soortVanPagina,
  soortVanPost,
  type Bron,
  type Soort,
} from "./indeling";
import { CATALOGUS } from "./metrics";
import type { BenchmarkVraag } from "./zoeken";

export type KanaalPagina = "social-ads" | "google-ads" | "organisch" | "website";

/** Kanalen-statistiek → metric, per bron. Ontbreekt een statistiek, dan heeft hij geen benchmark. */
export const KANAAL_METRIC: Partial<Record<Bron, Record<string, string>>> = {
  meta_ads: { ctr: "ctr_alle", cpc: "cpc_alle", cpm: "cpm" },
  linkedin_ads: { ctr: "ctr", cpc: "cpc", cpm: "cpm" },
  google_ads: { ctr: "ctr", cpc: "cpc", cpm: "cpm" },
  facebook: { interactieratio: "interacties_per_vertoning", vertoningen: "vertoningen_per_post", interacties: "interacties_per_post", klikken: "klikken_per_post" },
  instagram: { interactieratio: "interacties_per_vertoning", vertoningen: "vertoningen_per_post", interacties: "interacties_per_post" },
  linkedin_organisch: { interactieratio: "interacties_per_vertoning", vertoningen: "vertoningen_per_post", interacties: "interacties_per_post", klikken: "klikken_per_post" },
  ga4: { engagementratio: "betrokken_pct", conversieratio: "key_events_per_100", sessieduur: "tijd_per_sessie", weergaven_per_sessie: "weergaven_per_sessie" },
};

/** Welke tabellen op een Kanalen-pagina een benchmark krijgen: één regel is daar één campagne, post of pagina. */
export const KANAAL_TABEL_DIMENSIE: Record<KanaalPagina, string> = {
  "social-ads": "campagne",
  "google-ads": "campagne",
  organisch: "post_id",
  website: "landingspagina",
};

function bronVanPlatform(pagina: KanaalPagina, d: Record<string, string>): Bron | null {
  const p = (d.platform ?? d.bron ?? "").toLowerCase();
  if (pagina === "google-ads") return "google_ads";
  if (pagina === "social-ads") return p === "linkedin" ? "linkedin_ads" : p === "google" ? null : "meta_ads";
  if (pagina === "organisch") return p === "facebook" ? "facebook" : p === "instagram" ? "instagram" : p === "linkedin" ? "linkedin_organisch" : null;
  return "ga4";
}

/**
 * De benchmarkvraag voor één regel in een Kanalen-tabel. `d` zijn de dimensies van die regel (account, platform,
 * campagne, post_type, website, landingspagina …), `naam` de leesbare naam (posttekst bij een post).
 */
export function kanaalVraag(
  pagina: KanaalPagina,
  d: Record<string, string>,
  statistiekId: string,
  naam?: string,
): BenchmarkVraag | null {
  const bron = bronVanPlatform(pagina, d);
  if (!bron) return null;
  const metric = KANAAL_METRIC[bron]?.[statistiekId];
  if (!metric) return null;
  const bedrijf = bedrijfVanAccount(pagina === "website" ? d.website : d.account);
  if (!bedrijf) return null;
  let soort: Soort | null;
  let subtype = "";
  if (pagina === "website") soort = soortVanPagina(d.landingspagina);
  else if (pagina === "organisch") {
    soort = soortVanPost(naam);
    subtype = postSubtype(d.post_type);
  } else {
    soort = soortVanCampagne(d.campagne, d.campagne_doel);
    if (bron === "google_ads") subtype = googleSubtype(d.campagne_type ?? d.campagne_doel);
  }
  if (!soort) return null;
  return { bedrijf, bron, soort, subtype, metric };
}

/**
 * Zit een regel onder de drempel waarmee items in de benchmark meetellen? Dan toont de hover de cijfers wel, maar
 * zonder oordeel (te weinig data om te vergelijken). `totalen` zijn de opgetelde cijfers van de regel.
 */
export function onderDrempel(bron: Bron, totalen: Record<string, number | undefined>): string | null {
  const def = CATALOGUS[bron];
  const dashboardNaam: Record<string, string> = { uitgaven: "uitgaven", vertoningen: "vertoningen", sessies: "sessies" };
  for (const [veld, min] of Object.entries(def.drempel)) {
    const w = totalen[dashboardNaam[veld] ?? veld];
    if (w !== undefined && w < (min as number)) return def.drempelTekst;
  }
  return null;
}

/** Een metric uit een kerncijfer: `kerncijfer.metric` ("meta_ads.ctr_link") of, bij oudere analyses, uit het label. */
export function parseMetric(m: string | null | undefined): { bron: Bron; metric: string } | null {
  if (!m) return null;
  const [bron, metric] = m.split(".");
  if (!bron || !metric || !(bron in CATALOGUS)) return null;
  if (!CATALOGUS[bron as Bron].metrics.some((x) => x.id === metric)) return null;
  return { bron: bron as Bron, metric };
}

/**
 * Oudere analyses (vóór de benchmarktabel) hebben geen `metric`; dan leiden we hem af uit het label. Alleen labels die
 * ondubbelzinnig zijn; een label met een platform erin ("Kosten per klik Meta") gaat naar dat platform.
 */
const LABEL_REGELS: [RegExp, string][] = [
  [/^ctr\b.*(meta|facebook|instagram)/i, "meta_ads.ctr_link"],
  [/^ctr\b.*(google|demand gen|display|search|pmax)/i, "google_ads.ctr"],
  [/^ctr\b.*linkedin/i, "linkedin_ads.ctr"],
  [/^kosten per (link)?klik.*(meta|facebook|instagram)/i, "meta_ads.cpc_link"],
  [/^kosten per klik.*(google|demand gen|display|search|pmax)/i, "google_ads.cpc"],
  [/^kosten per klik.*linkedin/i, "linkedin_ads.cpc"],
  [/^(kosten per 1\.?000 vertoningen|cpm).*(meta|facebook|instagram)/i, "meta_ads.cpm"],
  [/^(kosten per 1\.?000 vertoningen|cpm).*(google|demand gen|display|search|pmax)/i, "google_ads.cpm"],
  [/^(kosten per 1\.?000 vertoningen|cpm).*linkedin/i, "linkedin_ads.cpm"],
  [/^frequentie.*meta/i, "meta_ads.frequentie"],
  [/^klik naar sessie meta|^linkklik.*paginaweergave/i, "meta_ads.lpv_per_linkklik"],
  [/^kosten per lead.*meta/i, "meta_ads.kosten_per_lead"],
  [/^betrokken sessies( op| %)?$|^betrokken sessies \(%\)/i, "ga4.betrokken_pct"],
  [/^betrokkenheidstijd per sessie$/i, "ga4.tijd_per_sessie"],
  [/^paginaweergaven per sessie$/i, "ga4.weergaven_per_sessie"],
  [/^(leads|autoleads|lead-events) per 100 sessies$/i, "ga4.leads_per_100"],
  [/^sollicitaties per 100 sessies$/i, "ga4.sollicitaties_per_100"],
  [/^weergaven per instagram-post$|^vertoningen per instagram-post$/i, "instagram.vertoningen_per_post"],
  [/^klikken per facebook-post$/i, "facebook.klikken_per_post"],
  [/^vertoningen per facebook-post$/i, "facebook.vertoningen_per_post"],
  [/^interacties per (instagram-)?post$/i, "instagram.interacties_per_post"],
];

export function metricUitLabel(label: string): { bron: Bron; metric: string } | null {
  const l = label.trim();
  for (const [re, m] of LABEL_REGELS) if (re.test(l)) return parseMetric(m);
  return null;
}

/** Scorekaartjes van de samenvatting en kolommen van het overzicht: per platform de metric (analysecijfers). */
export const SCORE_METRIC: Record<string, Partial<Record<"Meta" | "Google" | "LinkedIn", string>>> = {
  ctr: { Meta: "meta_ads.ctr_link", Google: "google_ads.ctr", LinkedIn: "linkedin_ads.ctr" },
  cpc: { Meta: "meta_ads.cpc_link", Google: "google_ads.cpc", LinkedIn: "linkedin_ads.cpc" },
  cpm: { Meta: "meta_ads.cpm", Google: "google_ads.cpm", LinkedIn: "linkedin_ads.cpm" },
  frequentie: { Meta: "meta_ads.frequentie" },
};

/** De soort van een analyse: `resultaat.soort` of anders uit de campagnenaam; een HRM campagne is werving. */
export function soortVanAnalyse(opgegeven: string | null | undefined, campagneNaam: string, opzetNaam?: string | null): Soort {
  const s = (opgegeven ?? "").toLowerCase();
  if (s && ["actie", "werving", "branding", "always-on", "after-sales", "verhuur", "overig"].includes(s)) return s as Soort;
  if (opzetNaam && /hrm|werving|vacature/i.test(opzetNaam)) return "werving";
  const uitNaam = soortVanCampagne(campagneNaam);
  return uitNaam === "overig" ? "actie" : uitNaam;
}

/** Een platformnaam uit de analyse ("Meta", "Google Ads", "LinkedIn Ads", "Facebook") als sleutel van `SCORE_METRIC`. */
export function platformSleutel(naam: string): "Meta" | "Google" | "LinkedIn" | null {
  const n = naam.toLowerCase();
  if (/meta|facebook|instagram/.test(n)) return "Meta";
  if (/google/.test(n)) return "Google";
  if (/linkedin/.test(n)) return "LinkedIn";
  return null;
}

/**
 * Bedrijf en soort van een campagne in Marketing analyse, voor de benchmarks. Alleen bij precies één bedrijf: een
 * analyse over meerdere bedrijven (een rapportage) vergelijkt niet met één bedrijf, tenzij een kerncijfer zelf zegt
 * welk bedrijf het is.
 */
export function analyseContext(
  bedrijven: readonly string[] | null | undefined,
  campagneNaam: string,
  soort?: string | null,
  opzetNaam?: string | null,
): { bedrijf: string | null; soort: Soort } {
  const b = bedrijven && bedrijven.length === 1 ? bedrijfVanAccount(bedrijven[0]) : null;
  return { bedrijf: b, soort: soortVanAnalyse(soort, campagneNaam, opzetNaam) };
}

/** Welke dimensies van een Kanalen-regel de benchmarkvraag bepalen, per pagina. */
export const KANAAL_DIMENSIES: Record<KanaalPagina, string[]> = {
  "social-ads": ["account", "platform", "campagne", "campagne_doel"],
  "google-ads": ["account", "campagne", "campagne_doel", "campagne_type"],
  organisch: ["bron", "account", "post_type"],
  website: ["website", "landingspagina"],
};

/**
 * Per groep in een Kanalen-tabel de dimensies die bij de benchmark horen, uit de rijen van die groep. Hebben de rijen
 * van één groep verschillende waarden (een campagnenaam in twee accounts), dan is de groep `null`: geen eerlijke
 * vergelijking. Meta-platforms (facebook, instagram, audience network) tellen als één.
 */
export function groepDimensies(
  kubus: { dimensies: string[]; labels: Record<string, string[]> },
  rijen: number[][],
  groepeerOp: string,
  pagina: KanaalPagina,
): Map<string, Record<string, string> | null> {
  const groepKolom = kubus.dimensies.indexOf(groepeerOp);
  const uit = new Map<string, Record<string, string> | null>();
  if (groepKolom === -1) return uit;
  const dims = KANAAL_DIMENSIES[pagina].filter((d) => kubus.dimensies.includes(d));
  const kolom = dims.map((d) => kubus.dimensies.indexOf(d));
  const norm = (d: string, w: string) =>
    d === "platform" && pagina === "social-ads" ? (/linkedin/i.test(w) ? "linkedin" : /google/i.test(w) ? "google" : "facebook") : w;
  for (const rij of rijen) {
    const sleutel = kubus.labels[groepeerOp]?.[rij[groepKolom]] ?? "—";
    if (uit.has(sleutel) && uit.get(sleutel) === null) continue;
    const d: Record<string, string> = { [groepeerOp]: sleutel };
    dims.forEach((naam, i) => {
      d[naam] = norm(naam, kubus.labels[naam]?.[rij[kolom[i]]] ?? "");
    });
    const eerder = uit.get(sleutel);
    if (!eerder) uit.set(sleutel, d);
    else if (dims.some((naam) => eerder[naam] !== d[naam])) uit.set(sleutel, null);
  }
  return uit;
}
