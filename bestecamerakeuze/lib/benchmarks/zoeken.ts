/**
 * Benchmarks: de juiste regel opzoeken voor een cijfer in het dashboard of de analyse (plan §5.3).
 *
 * Volgorde (besluit 4 december 2026):
 *   1. bedrijf × bron × soort × subtype
 *   2. bedrijf × bron × soort
 *   3. alleen Porsche Centrum Brabant en Maastricht: beide samen, met en dan zonder subtype
 * De eerste met minstens 5 items wint. Heeft geen niveau er 5, dan het meest specifieke niveau met minstens 1 item:
 * de hover toont dan de cijfers met het aantal, zonder oordeel. Geen enkel item: null.
 */
import type { KerncijferBenchmark } from "@/lib/marketingAnalyse/types";
import { samenvoegingVan, type Bron, type Soort } from "./indeling";
import { groepTekst, OORDEEL_MIN_AANTAL, type BenchmarkRegel } from "./rekenen";

export interface BenchmarkVraag {
  bedrijf: string;
  bron: Bron;
  soort: Soort;
  subtype?: string;
  metric: string;
}

export type BenchmarkIndex = Map<string, BenchmarkRegel>;

const sleutel = (bedrijf: string, bron: string, soort: string, subtype: string, metric: string) =>
  `${bedrijf}|${bron}|${soort}|${subtype}|${metric}`;

export function maakIndex(regels: BenchmarkRegel[]): BenchmarkIndex {
  const index: BenchmarkIndex = new Map();
  for (const r of regels) index.set(sleutel(r.bedrijf, r.bron, r.soort, r.subtype ?? "", r.metric), r);
  return index;
}

/** De niveaus van specifiek naar algemeen. */
export function niveaus(v: BenchmarkVraag): { bedrijf: string; subtype: string }[] {
  const lijst: { bedrijf: string; subtype: string }[] = [];
  const sub = v.subtype ?? "";
  for (const bedrijf of [v.bedrijf, samenvoegingVan(v.bedrijf)]) {
    if (!bedrijf) continue;
    if (sub) lijst.push({ bedrijf, subtype: sub });
    lijst.push({ bedrijf, subtype: "" });
  }
  return lijst;
}

export function zoekBenchmark(index: BenchmarkIndex, v: BenchmarkVraag): BenchmarkRegel | null {
  const kandidaten = niveaus(v)
    .map((n) => index.get(sleutel(n.bedrijf, v.bron, v.soort, n.subtype, v.metric)))
    .filter((r): r is BenchmarkRegel => !!r && r.aantal >= 1);
  return kandidaten.find((r) => r.aantal >= OORDEEL_MIN_AANTAL) ?? kandidaten[0] ?? null;
}

const MAAND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
function maandJaar(datum: string): string {
  const [j, m] = datum.split("-");
  return `${MAAND[Number(m) - 1] ?? m} ${j}`;
}

/** Een benchmarkregel in de vorm die het hoverkaartje al leest (`KerncijferBenchmark`). */
export function alsKerncijferBenchmark(r: BenchmarkRegel): KerncijferBenchmark {
  return {
    groep: r.groep_tekst,
    aantal: r.aantal,
    mediaan: Number(r.mediaan),
    p25: Number(r.p25),
    p75: Number(r.p75),
    min: Number(r.min),
    max: Number(r.max),
    hogerIsBeter: r.hoger_is_beter !== false,
    ...(r.hoger_is_beter === null ? { zonderOordeel: true } : {}),
    gemiddelde: r.gemiddelde === null ? undefined : Number(r.gemiddelde),
    periode: `${maandJaar(r.periode_van)} – ${maandJaar(r.periode_tot)}`,
  };
}

export function zoekKerncijferBenchmark(index: BenchmarkIndex, v: BenchmarkVraag): KerncijferBenchmark | null {
  const r = zoekBenchmark(index, v);
  return r ? alsKerncijferBenchmark(r) : null;
}

/** Wat de hover toont voor één vraag: de benchmark, of een zin waarom er geen is. */
export interface HoverBenchmark {
  benchmark: KerncijferBenchmark | null;
  geenTekst: string | null;
}

/**
 * De benchmark voor een hover. `bronnenMetData` zijn de bronnen waarvoor de tabel regels heeft: is een bron nog nooit
 * opgehaald, dan zegt de hover niets (geen "geen vergelijkbare", want dat zou niet waar zijn).
 */
export function hoverBenchmark(index: BenchmarkIndex, bronnenMetData: Set<string>, v: BenchmarkVraag): HoverBenchmark {
  const r = zoekBenchmark(index, v);
  if (r) return { benchmark: alsKerncijferBenchmark(r), geenTekst: null };
  if (!bronnenMetData.has(v.bron)) return { benchmark: null, geenTekst: null };
  const wat = groepTekst(v.bron, v.bedrijf, v.soort, "", OORDEEL_MIN_AANTAL).replace(/^\d+ /, "");
  return { benchmark: null, geenTekst: `Geen vergelijkbare ${wat} in de afgelopen 12 maanden.` };
}
