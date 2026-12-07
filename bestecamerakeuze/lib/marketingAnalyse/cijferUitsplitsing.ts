/**
 * De verdieping achter een scorekaartje (30 november 2026, op verzoek): met de muis erop staat waaruit het cijfer bestaat.
 * Eerst wat de analyse zelf meegaf (`kerncijfer.uitsplitsing`); anders zoeken we in de data en grafieken van dezelfde stap
 * naar hetzelfde cijfer: een dataset-metric met dezelfde naam, gesplitst per kanaal, platform, campagne enzovoort, en een
 * grafiek met dezelfde naam als verloop of als verdeling over de reeksen. Puur, zonder React.
 */

import { metNamenInPlaatsVanIds, periodeLabel, periodeUitsplitsingen, type Bronnen } from "@/lib/marketingAnalyse/periodeUitsplitsing";
import { reeksVoor } from "@/lib/marketingAnalyse/rapportageKaarten";
import { groepeer, isOptelbaar } from "@/lib/marketingAnalyse/stapTabel";
import type { DataSet, Eenheid, Grafiek, Kerncijfer, KerncijferUitsplitsing } from "@/lib/marketingAnalyse/types";

export interface StapBron {
  datasets: readonly DataSet[];
  grafieken: readonly Grafiek[];
  /**
   * De data en grafieken van de andere stappen (1 december 2026): een cijfer op de samenvatting van een rapportage komt uit
   * de eerste stap, maar zijn uitsplitsing per bedrijf of functiegroep staat vaak bij een andere stap.
   */
  overig?: Bronnen["overig"];
  /** De laatste maand van de analyse (0 = januari), voor een kolom of cijfer zonder maand in de naam. */
  maand?: number | null;
}

export interface Uitsplitsing {
  titel: string;
  eenheid: Exclude<Eenheid, "tekst">;
  rijen: { label: string; waarde: number; aandeel: number | null }[];
  /** Hoeveel rijen er nog meer waren dan getoond. */
  meer: number;
}

export interface Verloop {
  titel: string;
  eenheid: Exclude<Eenheid, "tekst">;
  punten: { label: string; waarde: number | null }[];
}

const MAX_RIJEN = 7;
/** Dimensies die een tijdsas zijn: die horen bij het verloop, niet bij een verdeling. */
const TIJD = /week|datum|dag|maand|periode|jaar|^tijd/i;
/** Welke dimensies het eerst een verdeling krijgen. */
const VOORKEUR = [/kanaal|bron|herkomst/i, /platform/i, /bedrijf|website|merk/i, /campagne/i, /advertentie|beeld|creative/i, /pagina|url/i];

const schoon = (t: string) =>
  t
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(totaal|aantal|het|de|per|op|in)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Dezelfde naam, of de ene begint met de andere (minstens vier tekens): "Sessies" past bij "Sessies op campagnepagina", niet bij "Betrokken sessies". */
export function zelfdeNaam(a: string, b: string): boolean {
  const x = schoon(a);
  const y = schoon(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [kort, lang] = x.length <= y.length ? [x, y] : [y, x];
  return kort.length >= 4 && lang.startsWith(`${kort} `);
}

function rangVan(label: string): number {
  const i = VOORKEUR.findIndex((r) => r.test(label));
  return i === -1 ? VOORKEUR.length : i;
}

function eigen(u: KerncijferUitsplitsing, c: Kerncijfer): Uitsplitsing | null {
  const rijen = u.rijen.filter((r) => typeof r.waarde === "number" && Number.isFinite(r.waarde)).sort((a, b) => b.waarde - a.waarde);
  if (rijen.length === 0) return null;
  const som = rijen.reduce((t, r) => t + r.waarde, 0);
  const eenheid = u.eenheid ?? (c.eenheid === "tekst" ? "aantal" : c.eenheid);
  const metAandeel = (u.aandeel ?? eenheid !== "procent") && som > 0;
  return {
    titel: u.titel,
    eenheid,
    rijen: rijen.slice(0, MAX_RIJEN).map((r) => ({ label: r.label, waarde: r.waarde, aandeel: metAandeel ? (r.waarde / som) * 100 : null })),
    meer: Math.max(0, rijen.length - MAX_RIJEN),
  };
}

function uitDatasets(c: Kerncijfer, bron: StapBron): Uitsplitsing[] {
  const uit: Uitsplitsing[] = [];
  for (const origineel of bron.datasets) {
    const ds = metNamenInPlaatsVanIds(origineel);
    const m = ds.metrics.find((x) => zelfdeNaam(x.label, c.label));
    if (!m) continue;
    const dimensies = ds.dimensies
      .filter((d) => !TIJD.test(d.label) && !TIJD.test(d.id))
      .map((d) => ({ d, groepen: new Set(ds.rijen.map((r) => r.d[d.id] ?? "")).size }))
      .filter((x) => x.groepen >= 2 && x.groepen <= 60)
      .sort((a, b) => rangVan(a.d.label) - rangVan(b.d.label) || a.groepen - b.groepen);
    const optelbaar = Boolean(m.teller && m.noemer) || isOptelbaar(m.label, m.eenheid);
    for (const { d } of dimensies.slice(0, 2)) {
      const { rijen } = groepeer(ds, { dimensies: [d.id], metrics: [m.id] });
      const lijst = rijen
        .map((r) => ({ label: r.dims[0] || "(leeg)", waarde: r.waarden[m.id] }))
        .filter((r): r is { label: string; waarde: number } => typeof r.waarde === "number")
        .sort((a, b) => (m.hogerIsBeter === false ? a.waarde - b.waarde : b.waarde - a.waarde));
      if (lijst.length < 2) continue;
      const u = eigen({ titel: `${m.label} per ${d.label.toLowerCase()}`, rijen: lijst, eenheid: m.eenheid, aandeel: optelbaar && !m.teller && m.eenheid !== "procent" }, c);
      if (u) uit.push(m.hogerIsBeter === false ? { ...u, rijen: u.rijen } : u);
    }
    if (uit.length > 0) break;
  }
  return uit;
}

function uitGrafieken(c: Kerncijfer, bron: StapBron): Uitsplitsing[] {
  const uit: Uitsplitsing[] = [];
  for (const g of bron.grafieken) {
    const past = zelfdeNaam(g.titel, c.label) || g.titel.toLowerCase().includes(c.label.toLowerCase());
    if (!past || g.reeksen.length < 2 || !isOptelbaar(c.label, c.eenheid)) continue;
    const rijen = g.reeksen
      .map((r) => ({ label: r.naam, waarde: r.waarden.reduce<number>((t, w) => t + (typeof w === "number" ? w : 0), 0) }))
      .filter((r) => r.waarde > 0);
    const u = rijen.length >= 2 ? eigen({ titel: g.titel.replace(/ per week$/i, ""), rijen, eenheid: g.eenheid }, c) : null;
    if (u) uit.push(u);
  }
  return uit.slice(0, 1);
}

/** De verdelingen die bij dit kerncijfer horen: eerst die van de analyse zelf, anders uit de data en grafieken van de stap. */
export function uitsplitsingenVan(c: Kerncijfer, bron: StapBron | null): Uitsplitsing[] {
  const zelf = (c.uitsplitsing ?? []).map((u) => eigen(u, c)).filter((u): u is Uitsplitsing => u !== null);
  if (zelf.length > 0) return zelf;
  if (!bron || typeof c.waarde === "string") return [];
  // Eerst op periode ("oktober", "sinds 1 januari"): de kolom en de maand die bij het cijfer horen, ook in de andere
  // stappen, alleen als de onderdelen samen het cijfer zijn (`periodeUitsplitsing.ts`).
  const opPeriode = periodeUitsplitsingen(c, bron);
  if (opPeriode.length > 0) {
    // Het eerste blok (meestal per bedrijf) toont tot zeven regels, de volgende vijf: drie volle blokken passen anders niet.
    return opPeriode
      .map((s, blok) => {
        const max = blok === 0 ? MAX_RIJEN : 5;
        const rijen = [...s.rijen].sort((a, b) => b.waarde - a.waarde);
        const som = rijen.reduce((t, r) => t + r.waarde, 0);
        const metAandeel = s.optelbaar && s.eenheid !== "procent" && som > 0;
        return {
          titel: s.titel,
          eenheid: s.eenheid,
          rijen: rijen.slice(0, max).map((r) => ({ label: r.label, waarde: r.waarde, aandeel: metAandeel ? (r.waarde / som) * 100 : null })),
          meer: Math.max(0, rijen.length - max),
        };
      });
  }
  const uitData = uitDatasets(c, bron);
  return uitData.length > 0 ? uitData : uitGrafieken(c, bron);
}

/** Het weekverloop van dit cijfer, uit een grafiek met één passende reeks (of de reeks met dezelfde naam). */
export function verloopVan(c: Kerncijfer, bron: StapBron | null): Verloop | null {
  if (!bron || typeof c.waarde === "string") return null;
  for (const g of bron.grafieken) {
    const reeks = g.reeksen.find((r) => zelfdeNaam(r.naam, c.label)) ?? (g.reeksen.length === 1 && zelfdeNaam(g.titel, c.label) ? g.reeksen[0] : undefined);
    if (!reeks || reeks.waarden.filter((w) => typeof w === "number").length < 3) continue;
    return { titel: g.titel, eenheid: g.eenheid, punten: g.x.map((label, i) => ({ label: periodeLabel(label), waarde: reeks.waarden[i] ?? null })) };
  }
  // Een rapportage noemt de maand in het cijfer ("Leads oktober"); het verloop is dan de maandgrafiek met dezelfde
  // kernwoorden, de reeks "Groep" of de som (`reeksVoor`, dezelfde als het mini grafiekje op de samenvatting).
  if (c.eenheid === "tekst") return null;
  const r = reeksVoor(c.label, bron.grafieken, bron.overig?.grafieken ?? []);
  if (!r || r.waarden.filter((w) => typeof w === "number").length < 3) return null;
  const eenheid = [...bron.grafieken, ...(bron.overig?.grafieken ?? [])].find((g) => g.x.length === r.x.length && g.x.every((x, i) => x === r.x[i]))?.eenheid ?? c.eenheid;
  return { titel: "Verloop", eenheid, punten: r.x.map((x, i) => ({ label: periodeLabel(x), waarde: r.waarden[i] ?? null })) };
}
