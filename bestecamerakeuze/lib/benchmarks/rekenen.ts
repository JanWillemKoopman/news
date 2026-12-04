/**
 * Benchmarks: van items naar benchmarkregels (plan §5.2, §5.3). Per groep (bedrijf × bron × soort × subtype) en per
 * metric de verdeling over de items: mediaan, eerste en derde kwartiel, min, max, ongewogen en gewogen gemiddelde
 * en het aantal. Ook groepen met minder dan 5 items worden bewaard (besluit 4 december 2026): de hover toont dan de
 * cijfers met het aantal, zonder oordeel.
 */
import { BRON_NAAM, PORSCHE_SAMEN, samenvoegingVan, type Bron, type Soort } from "./indeling";
import type { Item } from "./items";
import { CATALOGUS, type MetricDef, type MetricEenheid } from "./metrics";

/** Vanaf dit aantal items geeft de hover een oordeel (Beter, Gemiddeld, Slechter); daaronder alleen de cijfers. */
export const OORDEEL_MIN_AANTAL = 5;

/** Een regel van `dataloket.marketing_analyse_benchmarks`. */
export interface BenchmarkRegel {
  bedrijf: string;
  bron: Bron;
  soort: Soort;
  subtype: string;
  metric: string;
  label: string;
  eenheid: MetricEenheid;
  hoger_is_beter: boolean | null;
  aantal: number;
  eenheid_item: string;
  mediaan: number;
  p25: number;
  p75: number;
  min: number;
  max: number;
  gemiddelde: number;
  gewogen_gemiddelde: number | null;
  groep_tekst: string;
  periode_van: string;
  periode_tot: string;
}

/** Kwantiel met lineaire interpolatie (zoals Excel KWARTIEL.INC en R type 7) over een oplopend gesorteerde lijst. */
export function kwantiel(gesorteerd: number[], q: number): number {
  if (gesorteerd.length === 0) return NaN;
  const pos = (gesorteerd.length - 1) * q;
  const onder = Math.floor(pos);
  const boven = Math.ceil(pos);
  return gesorteerd[onder] + (gesorteerd[boven] - gesorteerd[onder]) * (pos - onder);
}

export function statistiek(waarden: number[]) {
  const s = [...waarden].sort((a, b) => a - b);
  return {
    aantal: s.length,
    mediaan: kwantiel(s, 0.5),
    p25: kwantiel(s, 0.25),
    p75: kwantiel(s, 0.75),
    min: s[0],
    max: s[s.length - 1],
    gemiddelde: s.reduce((a, b) => a + b, 0) / s.length,
  };
}

/** De waarde van een metric voor één item, of null als het item niet meetelt voor deze metric. */
export function itemWaarde(item: Item, m: MetricDef): number | null {
  if (m.alleenSubtype && !m.alleenSubtype.includes(item.subtype)) return null;
  if (m.alleenSoort && !m.alleenSoort.includes(item.soort)) return null;
  for (const [veld, min] of Object.entries(m.minimum ?? {})) {
    if ((item.v[veld as keyof Item["v"]] ?? 0) < (min as number)) return null;
  }
  const teller = item.v[m.teller];
  if (teller === undefined) return null;
  if (!m.noemer) return teller;
  const noemer = item.v[m.noemer];
  if (!noemer || noemer <= 0) return null;
  return (teller / noemer) * (m.factor ?? 1);
}

const SOORT_WOORD: Record<Soort, string> = {
  actie: "actie",
  werving: "vacature",
  branding: "branding",
  "always-on": "always-on-",
  "after-sales": "after-sales-",
  verhuur: "verhuur",
  overig: "",
};

/**
 * De tekst voor de hover, altijd met het aantal en wat er geteld is (besluit 4 december 2026):
 * "32 actiecampagnes van Van den Udenhout op Meta", "maar 3 vacatureposts van Bentley Maastricht op Instagram",
 * "9 Demand Gen-actiecampagnes van Van den Udenhout op Google Ads", "67 actiepagina's van Van den Udenhout op de website".
 */
export function groepTekst(bron: Bron, bedrijf: string, soort: Soort, subtype: string, aantal: number): string {
  const def = CATALOGUS[bron];
  const ding = aantal === 1 ? def.item.een : def.item.meer;
  const woord = soort === "overig" ? `overige ${ding}` : `${SOORT_WOORD[soort]}${ding}`;
  const sub = subtype && def.item.een === "campagne" ? `${subtype}-` : "";
  const subPost = subtype && def.item.een === "post" ? ` (${subtype.toLowerCase()})` : "";
  const voor = aantal < OORDEEL_MIN_AANTAL ? "maar " : "";
  const wie = bedrijf === PORSCHE_SAMEN ? "Porsche Centrum Brabant en Maastricht samen" : bedrijf;
  return `${voor}${aantal} ${sub}${woord}${subPost} van ${wie} op ${BRON_NAAM[bron]}`;
}

export interface Periode {
  van: string;
  tot: string;
}

function dagenVoor(datum: string, dagen: number): string {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dagen);
  return d.toISOString().slice(0, 10);
}

/** Telt een item mee voor de benchmarks van zijn bron (drempel, posts minstens 14 dagen oud en niet betaald)? */
export function telItemMee(item: Item, periode: Periode): boolean {
  const def = CATALOGUS[item.bron];
  for (const [veld, min] of Object.entries(def.drempel)) {
    if ((item.v[veld as keyof Item["v"]] ?? 0) < (min as number)) return false;
  }
  if (def.item.een === "post") {
    if (item.betaald) return false;
    if (item.datum && item.datum > dagenVoor(periode.tot, 14)) return false;
  }
  return true;
}

/**
 * Alle benchmarkregels van één bron. Groepen: bedrijf × soort × subtype, bedrijf × soort (subtype ''), en voor
 * Porsche Centrum Brabant en Maastricht dezelfde twee voor beide samen. Alleen groepen met minstens 1 item.
 */
export function berekenBenchmarks(bron: Bron, items: Item[], periode: Periode): BenchmarkRegel[] {
  const def = CATALOGUS[bron];
  const groepen = new Map<string, { bedrijf: string; soort: Soort; subtype: string; items: Item[] }>();
  const voegToe = (bedrijf: string, soort: Soort, subtype: string, it: Item) => {
    const k = `${bedrijf}|${soort}|${subtype}`;
    const g = groepen.get(k) ?? { bedrijf, soort, subtype, items: [] };
    g.items.push(it);
    groepen.set(k, g);
  };
  for (const it of items) {
    if (it.bron !== bron || !telItemMee(it, periode)) continue;
    for (const bedrijf of [it.bedrijf, samenvoegingVan(it.bedrijf)]) {
      if (!bedrijf) continue;
      voegToe(bedrijf, it.soort, "", it);
      if (it.subtype) voegToe(bedrijf, it.soort, it.subtype, it);
    }
  }

  const regels: BenchmarkRegel[] = [];
  for (const g of groepen.values()) {
    for (const m of def.metrics) {
      const waarden: number[] = [];
      let somTeller = 0;
      let somNoemer = 0;
      for (const it of g.items) {
        const w = itemWaarde(it, m);
        if (w === null || !Number.isFinite(w)) continue;
        waarden.push(w);
        somTeller += it.v[m.teller] ?? 0;
        if (m.noemer) somNoemer += it.v[m.noemer] ?? 0;
      }
      if (waarden.length === 0) continue;
      const s = statistiek(waarden);
      regels.push({
        bedrijf: g.bedrijf,
        bron,
        soort: g.soort,
        subtype: g.subtype,
        metric: m.id,
        label: m.label,
        eenheid: m.eenheid,
        hoger_is_beter: m.hogerIsBeter,
        aantal: s.aantal,
        eenheid_item: def.item.meer,
        mediaan: rond(s.mediaan),
        p25: rond(s.p25),
        p75: rond(s.p75),
        min: rond(s.min),
        max: rond(s.max),
        gemiddelde: rond(s.gemiddelde),
        gewogen_gemiddelde: m.noemer ? (somNoemer > 0 ? rond((somTeller / somNoemer) * (m.factor ?? 1)) : null) : rond(somTeller / waarden.length),
        groep_tekst: groepTekst(bron, g.bedrijf, g.soort, g.subtype, s.aantal),
        periode_van: periode.van,
        periode_tot: periode.tot,
      });
    }
  }
  return regels.sort((a, b) =>
    a.bedrijf.localeCompare(b.bedrijf) || a.soort.localeCompare(b.soort) || a.subtype.localeCompare(b.subtype) || a.metric.localeCompare(b.metric),
  );
}

/** Vier significante decimalen is genoeg en houdt de tabel leesbaar. */
function rond(x: number): number {
  return Math.round(x * 10000) / 10000;
}

/** Een kort overzicht voor het verslag van de skill: per bedrijf × soort het aantal items. */
export function itemOverzicht(items: Item[], periode: Periode) {
  const telt = items.filter((it) => telItemMee(it, periode));
  const per: Record<string, number> = {};
  for (const it of telt) per[`${it.bedrijf} · ${it.soort}`] = (per[`${it.bedrijf} · ${it.soort}`] ?? 0) + 1;
  return { totaal: items.length, meegeteld: telt.length, perBedrijfSoort: per };
}
