/**
 * Benchmarks: de metriccatalogus (plan §5.1, uitgebreid in §7.3/§7.6). Per bron: welke verhoudingen per item
 * (campagne, post of pagina) worden uitgerekend, met teller, noemer en factor, en welke items meetellen (drempel).
 *
 * Elke metric rekent per item de verhouding uit de eigen totalen; de verdeling daarvan is de benchmark. Een metric
 * zonder noemer (`vertoningen_per_post`) is het getal van het item zelf.
 *
 * Een koppeling naar een cijfer in het dashboard mag alleen als teller en noemer precies gelijk zijn
 * (`koppeling.ts`, getest): Kanalen rekent CTR op álle klikken, de analyse bij Meta op linkklikken.
 */
import type { Bron } from "./indeling";

/** De velden van een item, genormaliseerd (zie `ITEM_VELDEN` in items.ts voor de Windsor-namen). */
export type Veld =
  | "uitgaven"
  | "vertoningen"
  | "bereik"
  | "klikken"
  | "linkklikken"
  | "paginaweergaven"
  | "interacties"
  | "videoweergaven"
  | "leads"
  | "conversies"
  | "sessies"
  | "betrokken_sessies"
  | "betrokkenheidstijd"
  | "weergaven"
  | "lead_events"
  | "sollicitaties"
  | "key_events";

export type MetricEenheid = "procent" | "euro" | "aantal" | "seconden";

export interface MetricDef {
  id: string;
  label: string;
  eenheid: MetricEenheid;
  /** true: hoger is beter; false: lager is beter (kosten); null: alleen context, nooit een oordeel (frequentie). */
  hogerIsBeter: boolean | null;
  teller: Veld;
  noemer?: Veld;
  factor?: number;
  /** Extra eis aan het item voor deze metric (bijv. minstens 5 leads voor kosten per lead). */
  minimum?: Partial<Record<Veld, number>>;
  /** Alleen voor items met deze subtypes / soorten (Google: kosten per conversie alleen Search, always-on). */
  alleenSubtype?: string[];
  alleenSoort?: string[];
  uitleg: string;
}

export interface BronDef {
  bron: Bron;
  /** Wat een item is, enkelvoud en meervoud, voor de tekst in de hover ("32 actiecampagnes"). */
  item: { een: string; meer: string };
  /** Welke items meetellen (plan §5.1). */
  drempel: Partial<Record<Veld, number>>;
  drempelTekst: string;
  metrics: MetricDef[];
}

const CAMPAGNE = { een: "campagne", meer: "campagnes" };
const POST = { een: "post", meer: "posts" };
const PAGINA = { een: "pagina", meer: "pagina's" };

const ctr = (id: string, teller: Veld, label: string, uitleg: string): MetricDef => ({
  id, label, eenheid: "procent", hogerIsBeter: true, teller, noemer: "vertoningen", factor: 100, uitleg,
});
const cpc = (id: string, noemer: Veld, label: string, uitleg: string): MetricDef => ({
  id, label, eenheid: "euro", hogerIsBeter: false, teller: "uitgaven", noemer, uitleg,
});
const CPM: MetricDef = {
  id: "cpm", label: "Kosten per 1.000 vertoningen", eenheid: "euro", hogerIsBeter: false, teller: "uitgaven",
  noemer: "vertoningen", factor: 1000, uitleg: "uitgaven ÷ vertoningen × 1.000",
};

const ORGANISCH: MetricDef[] = [
  { id: "vertoningen_per_post", label: "Vertoningen per post", eenheid: "aantal", hogerIsBeter: true, teller: "vertoningen", uitleg: "vertoningen van de post (lifetime)" },
  { id: "interacties_per_post", label: "Interacties per post", eenheid: "aantal", hogerIsBeter: true, teller: "interacties", uitleg: "interacties op de post (lifetime)" },
  {
    id: "interacties_per_vertoning", label: "Interactieratio", eenheid: "procent", hogerIsBeter: true, teller: "interacties",
    noemer: "vertoningen", factor: 100, uitleg: "interacties ÷ vertoningen × 100 (zoals Social organisch in het dashboard)",
  },
  {
    id: "engagement_rate", label: "Engagement rate (op bereik)", eenheid: "procent", hogerIsBeter: true, teller: "interacties",
    noemer: "bereik", factor: 100, uitleg: "interacties ÷ bereik × 100",
  },
  { id: "klikken_per_post", label: "Klikken per post", eenheid: "aantal", hogerIsBeter: true, teller: "klikken", uitleg: "klikken op de post (lifetime); niet bij Instagram" },
];

export const CATALOGUS: Record<Bron, BronDef> = {
  meta_ads: {
    bron: "meta_ads",
    item: CAMPAGNE,
    drempel: { uitgaven: 100, vertoningen: 1000 },
    drempelTekst: "campagnes met minstens € 100 uitgaven en 1.000 vertoningen",
    metrics: [
      ctr("ctr_link", "linkklikken", "CTR (linkklikken)", "linkklikken ÷ vertoningen × 100"),
      ctr("ctr_alle", "klikken", "CTR (alle klikken)", "alle klikken ÷ vertoningen × 100 (zoals Social ads in het dashboard)"),
      cpc("cpc_link", "linkklikken", "Kosten per linkklik", "uitgaven ÷ linkklikken"),
      cpc("cpc_alle", "klikken", "Kosten per klik (alle)", "uitgaven ÷ alle klikken (zoals Social ads in het dashboard)"),
      CPM,
      { id: "frequentie", label: "Frequentie", eenheid: "aantal", hogerIsBeter: null, teller: "vertoningen", noemer: "bereik", uitleg: "vertoningen ÷ bereik over de looptijd" },
      { id: "kosten_per_1000_bereik", label: "Kosten per 1.000 bereikte mensen", eenheid: "euro", hogerIsBeter: false, teller: "uitgaven", noemer: "bereik", factor: 1000, uitleg: "uitgaven ÷ bereik × 1.000" },
      { id: "lpv_per_linkklik", label: "Linkklik wordt paginaweergave", eenheid: "procent", hogerIsBeter: true, teller: "paginaweergaven", noemer: "linkklikken", factor: 100, uitleg: "paginaweergaven ÷ linkklikken × 100" },
      { id: "kosten_per_lpv", label: "Kosten per paginaweergave", eenheid: "euro", hogerIsBeter: false, teller: "uitgaven", noemer: "paginaweergaven", uitleg: "uitgaven ÷ paginaweergaven" },
      { id: "interactie_ratio", label: "Interacties per vertoning", eenheid: "procent", hogerIsBeter: true, teller: "interacties", noemer: "vertoningen", factor: 100, uitleg: "interacties ÷ vertoningen × 100" },
      { id: "video_ratio", label: "Videoweergaven per vertoning", eenheid: "procent", hogerIsBeter: true, teller: "videoweergaven", noemer: "vertoningen", factor: 100, minimum: { videoweergaven: 1 }, uitleg: "videoweergaven ÷ vertoningen × 100, alleen campagnes met video" },
      { id: "kosten_per_lead", label: "Kosten per lead (Meta)", eenheid: "euro", hogerIsBeter: false, teller: "uitgaven", noemer: "leads", minimum: { leads: 5 }, uitleg: "uitgaven ÷ Meta-leads, alleen campagnes met minstens 5 leads" },
      { id: "lead_per_linkklik", label: "Leads per 100 linkklikken", eenheid: "procent", hogerIsBeter: true, teller: "leads", noemer: "linkklikken", factor: 100, minimum: { leads: 5 }, uitleg: "Meta-leads ÷ linkklikken × 100, alleen campagnes met minstens 5 leads" },
    ],
  },
  google_ads: {
    bron: "google_ads",
    item: CAMPAGNE,
    drempel: { uitgaven: 100, vertoningen: 1000 },
    drempelTekst: "campagnes met minstens € 100 uitgaven en 1.000 vertoningen",
    metrics: [
      ctr("ctr", "klikken", "CTR", "klikken ÷ vertoningen × 100"),
      cpc("cpc", "klikken", "Kosten per klik", "uitgaven ÷ klikken"),
      CPM,
      {
        id: "kosten_per_conversie", label: "Kosten per conversie", eenheid: "euro", hogerIsBeter: false, teller: "uitgaven",
        noemer: "conversies", minimum: { conversies: 5 }, alleenSubtype: ["Search"], alleenSoort: ["always-on"],
        uitleg: "uitgaven ÷ Google-conversies; alleen Search en always-on, want elders telt Google andere dingen als conversie",
      },
    ],
  },
  linkedin_ads: {
    bron: "linkedin_ads",
    item: CAMPAGNE,
    drempel: { uitgaven: 100, vertoningen: 1000 },
    drempelTekst: "campagnes met minstens € 100 uitgaven en 1.000 vertoningen",
    metrics: [
      ctr("ctr", "klikken", "CTR", "klikken ÷ vertoningen × 100"),
      cpc("cpc", "klikken", "Kosten per klik", "uitgaven ÷ klikken"),
      CPM,
      { id: "interactie_ratio", label: "Interacties per vertoning", eenheid: "procent", hogerIsBeter: true, teller: "interacties", noemer: "vertoningen", factor: 100, uitleg: "interacties ÷ vertoningen × 100" },
    ],
  },
  facebook: { bron: "facebook", item: POST, drempel: { vertoningen: 1 }, drempelTekst: "posts van minstens 14 dagen oud, niet betaald gepromoot", metrics: ORGANISCH },
  instagram: {
    bron: "instagram", item: POST, drempel: { vertoningen: 1 }, drempelTekst: "posts van minstens 14 dagen oud",
    metrics: ORGANISCH.filter((m) => m.id !== "klikken_per_post"),
  },
  linkedin_organisch: {
    bron: "linkedin_organisch", item: POST, drempel: { vertoningen: 1 }, drempelTekst: "posts van minstens 14 dagen oud",
    metrics: ORGANISCH.filter((m) => m.id !== "engagement_rate"),
  },
  ga4: {
    bron: "ga4",
    item: PAGINA,
    drempel: { sessies: 200 },
    drempelTekst: "campagnepagina's (landingspagina's) met minstens 200 sessies",
    metrics: [
      { id: "betrokken_pct", label: "Betrokken sessies", eenheid: "procent", hogerIsBeter: true, teller: "betrokken_sessies", noemer: "sessies", factor: 100, uitleg: "betrokken sessies ÷ sessies × 100" },
      { id: "tijd_per_sessie", label: "Betrokkenheidstijd per sessie", eenheid: "seconden", hogerIsBeter: true, teller: "betrokkenheidstijd", noemer: "sessies", uitleg: "betrokkenheidstijd ÷ sessies" },
      { id: "weergaven_per_sessie", label: "Paginaweergaven per sessie", eenheid: "aantal", hogerIsBeter: true, teller: "weergaven", noemer: "sessies", uitleg: "paginaweergaven ÷ sessies" },
      { id: "leads_per_100", label: "Leads per 100 sessies", eenheid: "aantal", hogerIsBeter: true, teller: "lead_events", noemer: "sessies", factor: 100, uitleg: "autolead-events in sessies die op de pagina begonnen ÷ sessies × 100" },
      { id: "sollicitaties_per_100", label: "Sollicitaties per 100 sessies", eenheid: "aantal", hogerIsBeter: true, teller: "sollicitaties", noemer: "sessies", factor: 100, alleenSoort: ["werving"], uitleg: "generate_lead_vacature ÷ sessies × 100, alleen vacaturepagina's" },
      { id: "key_events_per_100", label: "Key events per 100 sessies", eenheid: "aantal", hogerIsBeter: true, teller: "key_events", noemer: "sessies", factor: 100, uitleg: "alle key events ÷ sessies × 100 (zoals de conversieratio op Website in het dashboard)" },
    ],
  },
};

export function metricDef(bron: Bron, metric: string): MetricDef | null {
  return CATALOGUS[bron]?.metrics.find((m) => m.id === metric) ?? null;
}
