/**
 * De scorekaartjes bovenaan de samenvatting van een Campagne analyse (30 november 2026, op verzoek):
 * vijf kaartjes met een groot cijfer en een mini weekgrafiekje, te wisselen met de filterknop. De cijfers
 * zijn dezelfde als in de tabel op Campagne analyse (`overzichtCijfers`), dus beide pagina's tonen altijd
 * hetzelfde getal. Puur rekenwerk, zonder React.
 */

import { kostenPer } from "@/lib/marketingAnalyse/uitsplitsing";
import type { MaKerncijfers, MaResultaat } from "@/lib/marketingAnalyse/types";

export type ScoreId =
  | "uitgaven"
  | "leads"
  | "sessies"
  | "ctr"
  | "cpc"
  | "vertoningen"
  | "cpm"
  | "kostenPerLead"
  | "kostenPerBezoeker"
  | "doelGehaald";

export interface ScoreDef {
  id: ScoreId;
  label: string;
  eenheid: "aantal" | "euro" | "procent";
  /** Voor de kleur van het weekgrafiekje: null = geen oordeel. */
  hogerIsBeter: boolean | null;
  uitleg: string;
}

export const SCORES: readonly ScoreDef[] = [
  { id: "uitgaven", label: "Uitgaven", eenheid: "euro", hogerIsBeter: null, uitleg: "Mediakosten uit Google Ads, Meta Ads en LinkedIn Ads, plus de extra kanaalkosten (Gaspedaal e.d.) naar de sessies op de campagnepagina." },
  { id: "leads", label: "Leads", eenheid: "aantal", hogerIsBeter: true, uitleg: "Behaalde leads, uit de bron die het doel noemt." },
  { id: "sessies", label: "Sessies", eenheid: "aantal", hogerIsBeter: true, uitleg: "Sessies die op de campagnepagina begonnen (GA4)." },
  { id: "ctr", label: "CTR", eenheid: "procent", hogerIsBeter: true, uitleg: "Klikken ÷ vertoningen van de advertenties." },
  { id: "cpc", label: "CPC", eenheid: "euro", hogerIsBeter: false, uitleg: "Kosten per klik: mediakosten ÷ klikken." },
  { id: "vertoningen", label: "Vertoningen", eenheid: "aantal", hogerIsBeter: true, uitleg: "Vertoningen van de advertenties." },
  { id: "cpm", label: "CPM", eenheid: "euro", hogerIsBeter: false, uitleg: "Kosten per duizend vertoningen." },
  { id: "kostenPerLead", label: "Kosten per lead", eenheid: "euro", hogerIsBeter: false, uitleg: "Uitgaven (media en extra kanaalkosten) ÷ leads." },
  { id: "kostenPerBezoeker", label: "Kosten per bezoeker", eenheid: "euro", hogerIsBeter: false, uitleg: "Uitgaven (media en extra kanaalkosten) ÷ sessies op de campagnepagina." },
  { id: "doelGehaald", label: "Doel gehaald", eenheid: "procent", hogerIsBeter: true, uitleg: "Het deel van het leaddoel dat gehaald is." },
];

export const STANDAARD_SCORES: readonly ScoreId[] = ["uitgaven", "leads", "sessies", "ctr", "cpc"];
export const AANTAL_KAARTJES = 5;
export const SCORES_SLEUTEL = "analyse-scorekaartjes";

export function scoreDef(id: ScoreId): ScoreDef {
  return SCORES.find((s) => s.id === id) ?? SCORES[0];
}

/** De opgeslagen keuze terug: alleen bekende id's, zonder dubbelen, hoogstens vijf; anders de standaard. */
export function leesScoreKeuze(tekst: string | null | undefined): ScoreId[] {
  try {
    const data: unknown = tekst ? JSON.parse(tekst) : null;
    if (Array.isArray(data)) {
      const ids = data.filter((x): x is ScoreId => typeof x === "string" && SCORES.some((s) => s.id === x));
      const uniek = [...new Set(ids)].slice(0, AANTAL_KAARTJES);
      if (uniek.length > 0) return uniek;
    }
  } catch {
    // Geen geldige opslag: de standaard.
  }
  return [...STANDAARD_SCORES];
}

/** Wat het dashboard al uitrekent voor deze analyse (`OverzichtCijfers`), voor zover de kaartjes het nodig hebben. */
export interface ScoreBron {
  kosten: number | null;
  /** Alleen de mediakosten (CPC, CPM); weg of undefined = `kosten` (analyses zonder kanaalkosten). */
  mediakosten?: number | null;
  leads: number | null;
  bezoekers: number | null;
  ctr: number | null;
  gehaaldPct: number | null;
}

export function scoreWaarde(id: ScoreId, o: ScoreBron, k: MaKerncijfers | null): number | null {
  const vertoningen = k?.vertoningenAds ?? null;
  const media = o.mediakosten !== undefined ? o.mediakosten : o.kosten;
  switch (id) {
    case "uitgaven":
      return o.kosten;
    case "leads":
      return o.leads;
    case "sessies":
      return o.bezoekers;
    case "ctr":
      return o.ctr;
    case "cpc":
      return kostenPer(media, k?.klikken);
    case "vertoningen":
      return vertoningen;
    case "cpm":
      return media !== null && vertoningen ? (media / vertoningen) * 1000 : null;
    case "kostenPerLead":
      return kostenPer(o.kosten, o.leads);
    case "kostenPerBezoeker":
      return kostenPer(o.kosten, o.bezoekers);
    case "doelGehaald":
      return o.gehaaldPct;
  }
}

// ---------------------------------------------------------------------------
// Weekcijfers
// ---------------------------------------------------------------------------

export interface Weekpunt {
  /** Maandag van de week, "JJJJ-MM-DD". */
  start: string;
  /** Totale kosten van de week (media en extra kanaalkosten). */
  uitgaven: number | null;
  /** Alleen de mediakosten van de week; null bij oudere analyses (dan zijn `uitgaven` de mediakosten). */
  mediakosten: number | null;
  leads: number | null;
  sessies: number | null;
  klikken: number | null;
  vertoningen: number | null;
}

const ISO_DAG = /^\d{4}-\d{2}-\d{2}$/;
const getal = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** `resultaat.weekcijfers` zoals de analyse het schreef; wat niet klopt valt weg. */
export function leesWeekcijfers(ruw: unknown): Weekpunt[] {
  if (!Array.isArray(ruw)) return [];
  return ruw
    .filter((w): w is Record<string, unknown> => !!w && typeof w === "object" && ISO_DAG.test(String((w as { start?: unknown }).start)))
    .map((w) => ({
      start: String(w.start),
      uitgaven: getal(w.uitgaven),
      mediakosten: getal(w.mediakosten),
      leads: getal(w.leads),
      sessies: getal(w.sessies),
      klikken: getal(w.klikken),
      vertoningen: getal(w.vertoningen),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** Een grafiek van de analyse als weekreeks: de reeksen opgeteld per datum. Alleen datums, geen maanden. */
function somPerDatum(g: { x: string[]; reeksen: { waarden: (number | null)[] }[] }): Map<string, number> {
  const uit = new Map<string, number>();
  g.x.forEach((x, i) => {
    if (!ISO_DAG.test(x)) return;
    let som: number | null = null;
    for (const r of g.reeksen) {
      const w = getal(r.waarden?.[i]);
      if (w !== null) som = (som ?? 0) + w;
    }
    if (som !== null) uit.set(x, som);
  });
  return uit;
}

/**
 * De weekcijfers van een analyse: de uitdrukkelijke `weekcijfers` als de analyse die schreef (vanaf
 * 30 november 2026), anders uit de weekgrafieken van de stappen: kosten per week bij Advertenties, sessies per
 * week bij Campagnepagina en de weekgrafiek van Conversies (of Leads in Syntec). Klikken en vertoningen per
 * week bestaan in die grafieken niet, dus CTR en CPC hebben dan geen weekreeks.
 */
export function weekReeksen(r: Pick<MaResultaat, "secties"> & { weekcijfers?: unknown }): Weekpunt[] {
  const eigen = leesWeekcijfers(r.weekcijfers);
  if (eigen.length > 0) return eigen;

  const vind = (tab: string, titel: RegExp) =>
    (r.secties ?? [])
      .filter((s) => s.tab === tab)
      .flatMap((s) => s.grafieken ?? [])
      .find((g) => titel.test(g.titel));
  const uitgaven = vind("advertenties", /(kosten|uitgaven).*week/i);
  const sessies = vind("campagnepagina", /sessies.*week/i);
  const leads = vind("conversies", /week/i) ?? vind("syntec", /leads.*week|week.*leads/i);

  const reeksen = {
    uitgaven: uitgaven ? somPerDatum(uitgaven) : new Map<string, number>(),
    sessies: sessies ? somPerDatum(sessies) : new Map<string, number>(),
    leads: leads ? somPerDatum(leads) : new Map<string, number>(),
  };
  const datums = [...new Set([...reeksen.uitgaven.keys(), ...reeksen.sessies.keys(), ...reeksen.leads.keys()])].sort();
  return datums.map((start) => ({
    start,
    uitgaven: reeksen.uitgaven.get(start) ?? null,
    mediakosten: null,
    sessies: reeksen.sessies.get(start) ?? null,
    leads: reeksen.leads.get(start) ?? null,
    klikken: null,
    vertoningen: null,
  }));
}

/** De waarde van één kaartje in één week; null als de week er geen cijfers voor heeft. */
export function scoreWeek(id: ScoreId, w: Weekpunt): number | null {
  const per = (a: number | null, b: number | null) => (a !== null && b !== null && b > 0 ? a / b : null);
  const media = w.mediakosten ?? w.uitgaven;
  switch (id) {
    case "uitgaven":
      return w.uitgaven;
    case "leads":
      return w.leads;
    case "sessies":
      return w.sessies;
    case "ctr": {
      const v = per(w.klikken, w.vertoningen);
      return v === null ? null : v * 100;
    }
    case "cpc":
      return per(media, w.klikken);
    case "vertoningen":
      return w.vertoningen;
    case "cpm": {
      const v = per(media, w.vertoningen);
      return v === null ? null : v * 1000;
    }
    case "kostenPerLead":
      return per(w.uitgaven, w.leads);
    case "kostenPerBezoeker":
      return per(w.uitgaven, w.sessies);
    case "doelGehaald":
      return null;
  }
}

/** De weekreeks van een kaartje; leeg als er minder dan twee weken met een waarde zijn. */
export function scoreReeks(id: ScoreId, weken: readonly Weekpunt[]): (number | null)[] {
  const reeks = weken.map((w) => scoreWeek(id, w));
  return reeks.filter((x) => x !== null).length >= 2 ? reeks : [];
}
