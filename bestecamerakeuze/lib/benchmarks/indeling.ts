/**
 * Benchmarks: welk bedrijf, welke bron en welke soort campagne een item is (plan benchmark-cijfers-plan.md §3.2,
 * §5.3). Gedeeld door het rekenscript (`scripts/benchmarks-berekenen.mjs`) en het dashboard (hover), dus zonder
 * server-imports: dit bestand laadt ook in de browser.
 *
 * Besluiten van de eigenaar (4 december 2026):
 * - Elk bedrijf staat op zichzelf; Van den Udenhout zit altijd alleen. Audi Sport en Instra horen bij Van den Udenhout.
 * - Alleen Porsche Centrum Brabant en Porsche Centrum Maastricht mogen bij te weinig data samen ("Porsche Brabant en
 *   Maastricht"). Er is geen stap "alle bedrijven".
 * - After sales en verhuur zijn een eigen soort.
 */

export const BEDRIJVEN = [
  "Van den Udenhout",
  "Porsche Centrum Brabant",
  "Porsche Centrum Maastricht",
  "PGZ",
  "Bentley Maastricht",
  "VELOO",
] as const;
export type Bedrijf = (typeof BEDRIJVEN)[number];

/** De enige samenvoeging (besluit 4 december 2026). */
export const PORSCHE_SAMEN = "Porsche Brabant en Maastricht";
export const PORSCHE_DELEN: readonly string[] = ["Porsche Centrum Brabant", "Porsche Centrum Maastricht"];

/** Waar een bedrijf bij te weinig data mee wordt samengevoegd, of null. */
export function samenvoegingVan(bedrijf: string): string | null {
  return PORSCHE_DELEN.includes(bedrijf) ? PORSCHE_SAMEN : null;
}

export const BRONNEN = [
  "meta_ads",
  "google_ads",
  "linkedin_ads",
  "facebook",
  "instagram",
  "linkedin_organisch",
  "ga4",
] as const;
export type Bron = (typeof BRONNEN)[number];

export const BRON_NAAM: Record<Bron, string> = {
  meta_ads: "Meta",
  google_ads: "Google Ads",
  linkedin_ads: "LinkedIn Ads",
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin_organisch: "LinkedIn",
  ga4: "de website",
};

export const SOORTEN = ["actie", "werving", "branding", "always-on", "after-sales", "verhuur", "overig"] as const;
export type Soort = (typeof SOORTEN)[number];

export const SOORT_NAAM: Record<Soort, string> = {
  actie: "Actie",
  werving: "Werving",
  branding: "Branding",
  "always-on": "Always-on",
  "after-sales": "After sales",
  verhuur: "Verhuur",
  overig: "Overig",
};

/**
 * Accounts per bedrijf, uit de semantic layer (blok Algemeen, versie 23). Op id én op naam, kleine letters.
 * Instagram en Facebook van Audi Sport en de Facebook-pagina van Instra tellen bij Van den Udenhout.
 */
const ACCOUNTS: Record<Bedrijf, string[]> = {
  "Van den Udenhout": [
    "69324444", "van den udenhout", "210-769-6929", "2107696929", "udenhout", "741-059-0945", "7410590945",
    "van den udenhout lease", "500669928", "van den udenhout groep", "135654409827841", "324389797988583",
    "audi sport eindhoven", "17841400383959539", "udenhoutgroep", "17841402138338797", "audisportdealer", "288254",
    "255949462", "ga4_https://udenhout.nl", "udenhout.nl", "274218899266126",
    "instra bedrijfswagen- en werkplaatsinrichtingen", "instra",
  ],
  "Porsche Centrum Brabant": [
    "293327521823561", "porsche groep zuid", "846-005-3447", "8460053447", "porsche centrum brabant b.v.",
    "515422432", "porsche centrum brabant", "152454588113374", "17841400735388282", "porschebrabant", "1688996",
    "306403800", "www.porschecentrumbrabant.nl", "porschecentrumbrabant.nl",
  ],
  "Porsche Centrum Maastricht": [
    "315013592825616", "porsche centrum maastricht", "383-831-5062", "3838315062", "515419437",
    "1856659467764845", "17841409820778415", "porschecentrummaastricht", "77458602", "306394313",
    "www.porschecentrummaastricht.nl", "porschecentrummaastricht.nl",
  ],
  PGZ: ["744220736319839", "pgz", "973-942-0035", "9739420035", "515420451", "pgz moved by mobility", "405407306", "www.pgz.nl", "pgz.nl"],
  "Bentley Maastricht": [
    "192180818785600", "703-471-9539", "7034719539", "515420450", "435349999", "pon bentley maastricht",
    "bentley maastricht",
  ],
  VELOO: [
    "1662865740824278", "987-872-1552", "9878721552", "113133791655546", "17841457360463399", "veloonl", "91687065",
    "381559171", "www.veloo.nl", "veloo.nl", "veloo",
  ],
};

const ACCOUNT_NAAR_BEDRIJF = new Map<string, Bedrijf>();
for (const [bedrijf, sleutels] of Object.entries(ACCOUNTS) as [Bedrijf, string[]][]) {
  for (const s of sleutels) ACCOUNT_NAAR_BEDRIJF.set(s, bedrijf);
}

/** Het bedrijf bij een account (id of naam), of null als het account onbekend is. */
export function bedrijfVanAccount(...sleutels: (string | number | null | undefined)[]): Bedrijf | null {
  for (const s of sleutels) {
    if (s === null || s === undefined) continue;
    const k = String(s).trim().toLowerCase();
    if (!k) continue;
    const direct = ACCOUNT_NAAR_BEDRIJF.get(k) ?? ACCOUNT_NAAR_BEDRIJF.get(k.replace(/^act_/, ""));
    if (direct) return direct;
  }
  // Losse naamdelen ("Porsche centrum Maastricht", "PON Bentley Maastricht") als laatste redmiddel.
  for (const s of sleutels) {
    if (s === null || s === undefined) continue;
    const k = String(s).toLowerCase();
    if (/maastricht/.test(k) && /porsche/.test(k)) return "Porsche Centrum Maastricht";
    if (/bentley/.test(k)) return "Bentley Maastricht";
    if (/porsche/.test(k)) return "Porsche Centrum Brabant";
    if (/veloo/.test(k)) return "VELOO";
    if (/udenhout|audi sport|instra/.test(k)) return "Van den Udenhout";
  }
  return null;
}

const WERVING = /vacature|werving|meeloopdag|sollicit|^ll14--|werken bij|werkenbij|kom werken|banen/i;
const VERHUUR = /verhuur|\brent\b/i;
const AFTER_SALES = /after ?sales|werkplaatscampagne|onderhoud|\bservice\b|schade|\bapk\b|winterbanden|zomerbanden|bandenwissel/i;
const BRANDING = /branding|bekendheid|promotie organische berichten|events?_traffic|awareness|merkcampagne/i;
const ALWAYS_ON = /marketing_traffic|vehicle ads|shopping|\bt \| sales\b|\bt \| modellen\b|\bdealer\b|occasions?|\bdsa\b|dynamic catalog|voorraad|catalogus/i;
const ACTIE = /\bacties?\b|zakelijke? lease|promotie -|private lease|groeilease|aanbieding|voordeel|deals?\b|korting/i;

/**
 * De soort van een advertentiecampagne uit haar naam (§3.2). Werving wint altijd: een "Werkplaats"-vacature is
 * werving, de "Werkplaatscampagne" van Porsche after sales, "4. Vacatures - Branding video's" werving. Een
 * Meta-doel OUTCOME_AWARENESS zonder andere treffer is branding.
 */
export function soortVanCampagne(naam: string | null | undefined, doel?: string | null): Soort {
  const n = (naam ?? "").trim();
  if (WERVING.test(n)) return "werving";
  if (VERHUUR.test(n)) return "verhuur";
  if (AFTER_SALES.test(n)) return "after-sales";
  if (BRANDING.test(n)) return "branding";
  if (ACTIE.test(n)) return "actie";
  if (ALWAYS_ON.test(n)) return "always-on";
  if (doel && /awareness|reach|brand/i.test(doel)) return "branding";
  return "overig";
}

/**
 * De soort van een landingspagina, of null als het geen campagnepagina is (dan telt hij niet mee). Op udenhout.nl
 * zijn campagnepagina's /acties/…; op de andere sites de paden met actie, aanbieding of promotie. Vacaturepagina's
 * zijn werving; service, onderhoud en werkplaats after sales. De eigenaar bevestigt de lijst per site bij de eerste
 * run (plan §8, keuze 7); pas dan deze regels aan, met een testgeval.
 */
export function soortVanPagina(pad: string | null | undefined): Soort | null {
  const p = (pad ?? "").toLowerCase().split("?")[0];
  if (!p || p === "/" || p === "(not set)") return null;
  if (/vacature|werken-bij|werkenbij|meeloopdag|sollicit/.test(p)) return "werving";
  const isActie = /\/acties?\/|\/aanbieding|\/promotie|\/actie-|\/deals?\//.test(p);
  if (!isActie) return null;
  if (/verhuur|\/rent/.test(p)) return "verhuur";
  if (/service|onderhoud|werkplaats|\bapk\b|banden|schade/.test(p)) return "after-sales";
  return "actie";
}

/**
 * De soort van een organische post uit zijn tekst. Minder zeker dan bij advertenties (plan §5.1); wat nergens
 * op past is `overig`, en dat is bij posts de grootste groep.
 */
export function soortVanPost(tekst: string | null | undefined): Soort {
  const t = (tekst ?? "").toLowerCase();
  if (/vacature|we zoeken|wij zoeken|solliciteer|kom werken|werken bij|meeloopdag|collega gezocht|#vacature/.test(t)) return "werving";
  if (/private lease|zakelijke? lease|actie|aanbieding|voordeel|korting|\bdeal|nu bij ons voor|vanaf € ?\d/.test(t)) return "actie";
  return "overig";
}

/** Google Ads `campaign_type` (SEARCH, PERFORMANCE_MAX …) als korte, leesbare subtype. */
export function googleSubtype(type: string | null | undefined): string {
  const t = (type ?? "").toUpperCase().replace(/[\s-]+/g, "_");
  if (!t) return "";
  if (t.includes("PERFORMANCE_MAX") || t === "PMAX") return "Pmax";
  if (t.includes("DEMAND_GEN") || t.includes("DISCOVERY")) return "Demand Gen";
  if (t.includes("SEARCH")) return "Search";
  if (t.includes("DISPLAY")) return "Display";
  if (t.includes("VIDEO")) return "Video";
  if (t.includes("SHOPPING")) return "Shopping";
  return t.charAt(0) + t.slice(1).toLowerCase();
}

/** Posttype (reel, afbeelding, carrousel, video …) als korte subtype; leeg als onbekend. */
export function postSubtype(type: string | null | undefined): string {
  const t = (type ?? "").toLowerCase();
  if (!t) return "";
  if (/reel|clips/.test(t)) return "Reel";
  if (/carousel|carrousel|album|multi/.test(t)) return "Carrousel";
  if (/video/.test(t)) return "Video";
  if (/story/.test(t)) return "Story";
  if (/photo|image|afbeelding|feed|status|link|article|artikel/.test(t)) return /link|article|artikel/.test(t) ? "Link" : "Afbeelding";
  return "";
}
