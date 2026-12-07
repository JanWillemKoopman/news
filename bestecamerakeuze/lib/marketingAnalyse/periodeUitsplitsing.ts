/**
 * Uitsplitsingen die op de periode letten (1 december 2026, op verzoek: "heel goed onderzoeken waar een mouse over kan en
 * een uitsplitsing getoond kan worden, bijvoorbeeld per bedrijf"). Een rapportage als HRM heeft kerncijfers per maand
 * ("Leads via social media oktober", "Uitgaven sinds 1 januari") en tabellen met een kolom per periode ("Oktober",
 * "Leads oktober", "Per lead oktober", "Totaal sinds 1 jan"). De gewone uitsplitsing (`cijferUitsplitsing.ts`) zoekt op
 * dezelfde naam en telt grafieken over alle maanden op; hier zoeken we de kolom en de maand die bij het cijfer horen, in de
 * eigen stap én in de andere stappen.
 *
 * Er wordt niets verzonnen: een optelbaar cijfer krijgt alleen een uitsplitsing als de onderdelen samen het cijfer zijn
 * (op 2% na). Een verhouding (kosten per lead) wordt nooit opgeteld; die krijgt alleen de waarde per onderdeel uit een
 * kolom met dezelfde naam, of uit een grafiek waarvan de totaalreeks in die maand het cijfer is. Subtotaal- en
 * totaalregels tellen niet mee. Puur, zonder React.
 */

import { isOptelbaar } from "@/lib/marketingAnalyse/stapTabel";
import type { DataSet, Eenheid, Grafiek, Kerncijfer } from "@/lib/marketingAnalyse/types";

export const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const MAAND_KORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const STOP = new Set(["via", "op", "de", "het", "een", "per", "sinds", "en", "van", "in", "t/m", "tot", "met", "maand", "week", "deze", "vorige", "totaal", "aantal", "start", "meting"]);

/** Een periode: één kalendermaand (0 = januari), het jaar tot nu toe ("sinds 1 januari"), of niet genoemd. */
export type Periode = { soort: "maand"; maand: number } | { soort: "sinds" } | null;

export function periodeVan(tekst: string): Periode {
  const t = tekst.toLowerCase();
  if (/\bsinds\b/.test(t)) return { soort: "sinds" };
  const i = MAANDEN.findIndex((m) => new RegExp(`\\b${m}\\b`).test(t));
  return i >= 0 ? { soort: "maand", maand: i } : null;
}

const zelfdePeriode = (a: Periode, b: Periode) =>
  a === null || b === null ? a === b : a.soort === b.soort && (a.soort === "sinds" || a.maand === (b as { maand: number }).maand);

/** De woorden die zeggen wát er geteld wordt: zonder periode, getallen, lidwoorden en wat er tussen haakjes staat. */
export function telwoorden(tekst: string): Set<string> {
  return new Set(
    tekst
      .toLowerCase()
      .replace(/\(.*?\)/g, " ")
      .replace(/[:,·]/g, " ")
      .split(/\s+/)
      .filter((w) => w && !STOP.has(w) && !MAANDEN.includes(w) && !MAAND_KORT.includes(w) && !/^\d+$/.test(w)),
  );
}

const deelVan = (klein: Set<string>, groot: Set<string>) => [...klein].every((w) => groot.has(w));

/** Een rij die zelf al een optelling is ("Subtotaal PGZ", "Totaal groep"): telt niet als onderdeel. */
export const isSubtotaal = (label: string) => /^\s*(sub)?totaal\b/i.test(label);

/** "Leads via social media oktober" → "Leads via social media"; "Uitgaven sinds 1 januari" → "Uitgaven". */
export function zonderPeriodeWoorden(label: string): string {
  const uit = label
    .replace(/\s+sinds\b.*$/i, "")
    .replace(new RegExp(`\\s+(${MAANDEN.join("|")})(\\s+\\d{4})?$`, "i"), "")
    .trim();
  return uit || label;
}

/** Mag dit cijfer opgeteld worden? Op de naam zonder periode ("sinds" maakt het geen verhouding). */
export const optelbaarCijfer = (c: Kerncijfer) => c.eenheid !== "tekst" && isOptelbaar(zonderPeriodeWoorden(c.label), c.eenheid);

const klopt = (som: number, waarde: number) => Math.abs(som - waarde) <= Math.max(Math.abs(waarde) * 0.02, 1);

export interface Splitsing {
  /** Waarop gesplitst is, in kleine letters: "bedrijf", "functiegroep", "platform", "cluster" … */
  dimensie: string;
  titel: string;
  eenheid: Exclude<Eenheid, "tekst">;
  rijen: { label: string; waarde: number }[];
  /** Tellen de rijen op tot het cijfer? Dan staat het aandeel erbij. */
  optelbaar: boolean;
}

export interface Bronnen {
  /** De data en grafieken van de stap van het cijfer. */
  datasets: readonly DataSet[];
  grafieken: readonly Grafiek[];
  /** Die van de andere stappen (alleen met een kloppende optelling, of een verhouding met dezelfde naam). */
  overig?: { datasets: readonly DataSet[]; grafieken: readonly Grafiek[] };
  /** De laatste maand van de analyse (0 = januari): de periode van een kolom of cijfer zonder maand. */
  maand?: number | null;
}

/** Hoe dicht een dimensie bij "per bedrijf" staat: de volgorde waarin de uitsplitsingen in de hover staan. */
const RANG: RegExp[] = [/bedrijf|cluster|organisatie|merk/i, /platform|kanaal|herkomst|bron/i, /website|site/i, /functie/i, /campagne/i, /pagina|url/i];
const rang = (d: string) => {
  const i = RANG.findIndex((r) => r.test(d));
  return i < 0 ? RANG.length : i;
};
/** Twee namen voor dezelfde indeling: er staat er maar één in de hover. */
const groepVan = (d: string) => (/bedrijf|cluster|organisatie/i.test(d) ? "organisatie" : /platform|kanaal/i.test(d) ? "kanaal" : d.toLowerCase());

const TIJD = /week|datum|dag|maand|periode|jaar|^tijd/i;

function uitDataset(c: Kerncijfer & { waarde: number }, ds: DataSet, eigenStap: boolean, maand: number | null): Splitsing[] {
  ds = metNamenInPlaatsVanIds(ds);
  const pc = periodeVan(c.label) ?? (maand !== null ? { soort: "maand" as const, maand } : null);
  const woorden = telwoorden(c.label);
  const optelbaar = optelbaarCijfer(c);
  const titelPeriode = periodeVan(ds.titel ?? "");
  const rijen = ds.rijen.filter((r) => !Object.values(r.d).some(isSubtotaal));
  const uit: Splitsing[] = [];
  for (const m of ds.metrics) {
    const pm = periodeVan(m.label) ?? titelPeriode ?? (maand !== null ? { soort: "maand" as const, maand } : null);
    if (!zelfdePeriode(pm, pc)) continue;
    const wm = telwoorden(m.label);
    if (!deelVan(wm, woorden)) continue;
    // Een kolom zonder eigen naam ("Oktober") kan alleen via de optelling bij dit cijfer horen.
    if (wm.size === 0 && !optelbaar) continue;
    if (!optelbaar && (m.eenheid !== c.eenheid || !eigenStap && wm.size === 0)) continue;
    if (optelbaar) {
      const som = rijen.reduce((t, r) => t + (r.m[m.id] ?? 0), 0);
      if (!klopt(som, c.waarde)) continue;
    }
    const dims = ds.dimensies
      .filter((d) => !TIJD.test(d.label) && !TIJD.test(d.id) && d.label.trim())
      .map((d) => ({ d, groepen: new Set(rijen.map((r) => r.d[d.id] ?? "")).size }))
      .filter((x) => x.groepen >= 2 && x.groepen <= 60);
    for (const { d, groepen } of dims) {
      // Een verhouding is per groep alleen bekend als de groep één rij is.
      if (!optelbaar && groepen !== rijen.length) continue;
      const per = new Map<string, number>();
      for (const r of rijen) {
        const w = r.m[m.id];
        if (typeof w !== "number") continue;
        const k = r.d[d.id] || "(leeg)";
        per.set(k, optelbaar ? (per.get(k) ?? 0) + w : w);
      }
      // Een onderdeel met nul (Bentley zonder uitgaven in oktober) zegt in een verdeling niets.
      const lijst = [...per].map(([label, waarde]) => ({ label, waarde })).filter((r) => !optelbaar || r.waarde !== 0);
      if (lijst.length < 2) continue;
      uit.push({
        dimensie: d.label.toLowerCase(),
        titel: `${zonderPeriodeWoorden(c.label)} per ${d.label.toLowerCase()}`,
        eenheid: c.eenheid as Splitsing["eenheid"],
        rijen: lijst,
        optelbaar,
      });
    }
    if (uit.length > 0) break;
  }
  return uit;
}

/** Een kolom met alleen een nummer ("Ad-id", "campaign_id"): voor de lezer zegt dat niets. */
const isIdDimensie = (d: { id: string; label: string }) => /(^|[\s_-])id$/i.test(d.label.trim()) || /(^|[\s_-])id$/i.test(d.id.trim());

/**
 * Dezelfde dataset, maar met een naam in plaats van een nummer (7 december 2026, op verzoek: "ad-id zegt ons helemaal
 * niks"). Een id-kolom krijgt per rij de andere kolommen als label, de meest specifieke eerst ("Agenda vol ·
 * Interesses"), en de naam van die meest specifieke kolom ("Advertentie"). Het id blijft alleen staan als twee rijen
 * anders hetzelfde label zouden krijgen, of als er geen andere kolom is.
 */
export function metNamenInPlaatsVanIds(ds: DataSet): DataSet {
  const ids = ds.dimensies.filter(isIdDimensie);
  if (ids.length === 0) return ds;
  const namen = ds.dimensies
    .filter((d) => !isIdDimensie(d) && !TIJD.test(d.label) && !TIJD.test(d.id) && d.label.trim())
    .map((d, plek) => ({ d, plek, groepen: new Set(ds.rijen.map((r) => r.d[d.id] ?? "")).size }))
    // Bij gelijke aantallen de kolom die later staat: die is meestal de fijnere (Advertentie na Advertentieset).
    .sort((a, b) => b.groepen - a.groepen || b.plek - a.plek)
    .map((x) => x.d);
  if (namen.length === 0) return ds;
  const naamVan = (r: DataSet["rijen"][number]) => namen.map((d) => (r.d[d.id] ?? "").trim()).filter(Boolean).join(" · ");
  const dimensies = ds.dimensies.map((d) => (isIdDimensie(d) ? { ...d, label: namen[0].label } : d));
  const rijen = ds.rijen.map((r) => {
    const d = { ...r.d };
    for (const idDim of ids) {
      const id = r.d[idDim.id] ?? "";
      const naam = naamVan(r);
      if (!naam) continue;
      const botst = ds.rijen.some((o) => (o.d[idDim.id] ?? "") !== id && naamVan(o) === naam);
      d[idDim.id] = botst && id ? `${naam} (${id})` : naam;
    }
    return { ...r, d };
  });
  return { ...ds, dimensies, rijen };
}

const MAAND_X = /^(\d{4})-(\d{2})$/;
const TOTAAL_REEKS = /^(groep|totaal|hele groep|alle)$/i;

/** Waarop een grafiek is gesplitst: "per cluster" in de titel, anders afgeleid uit de namen van de reeksen. */
function dimensieVanGrafiek(g: Grafiek): string {
  // Alleen wat ná "per maand" staat is de indeling; "Kosten per lead per maand" noemt het cijfer zelf.
  const m = g.titel.toLowerCase().match(/per (?:maand|week|dag) per ([a-zé' ]+)$/);
  if (m) return m[1].trim();
  const namen = g.reeksen.map((r) => r.naam);
  if (namen.every((n) => /ads$|meta|google|linkedin|tiktok|facebook|instagram|bing/i.test(n))) return "platform";
  if (namen.every((n) => /\.(nl|com|be|de)$/i.test(n))) return "website";
  return "cluster";
}

/** De plekken op de x-as die bij de periode horen: de laatste maand met dat nummer, of alle maanden ("sinds"). */
function plekken(g: Grafiek, p: Periode): number[] {
  if (!g.x.every((x) => MAAND_X.test(x))) return [];
  if (p?.soort === "sinds") return g.x.map((_, i) => i);
  const maand = p?.soort === "maand" ? p.maand : null;
  for (let i = g.x.length - 1; i >= 0; i--) {
    if (maand === null || Number(g.x[i].slice(5, 7)) - 1 === maand) return [i];
  }
  return [];
}

function uitGrafiek(c: Kerncijfer & { waarde: number }, g: Grafiek, maand: number | null): Splitsing | null {
  const pc = periodeVan(c.label) ?? (maand !== null ? { soort: "maand" as const, maand } : null);
  const woorden = telwoorden(c.label);
  const titel = telwoorden(g.titel);
  const eerste = (s: string) => s.toLowerCase().split(/\s+/)[0];
  if (eerste(g.titel) !== eerste(zonderPeriodeWoorden(c.label)) || ![...titel].some((w) => woorden.has(w))) return null;
  const optelbaar = optelbaarCijfer(c);
  const idx = plekken(g, pc);
  if (idx.length === 0 || (!optelbaar && idx.length > 1)) return null;
  const totaal = g.reeksen.find((r) => TOTAAL_REEKS.test(r.naam.trim()));
  const delen = g.reeksen.filter((r) => r !== totaal);
  if (delen.length < 2) return null;
  const waardeVan = (w: (number | null)[]) => {
    let som: number | null = null;
    for (const i of idx) if (typeof w[i] === "number") som = (som ?? 0) + (w[i] as number);
    return som;
  };
  const rijen = delen
    .map((r) => ({ label: r.naam, waarde: waardeVan(r.waarden) }))
    .filter((r): r is { label: string; waarde: number } => r.waarde !== null && (!optelbaar || r.waarde !== 0));
  if (rijen.length < 2) return null;
  if (optelbaar) {
    if (g.type !== "staaf" || !klopt(rijen.reduce((t, r) => t + r.waarde, 0), c.waarde)) return null;
  } else {
    // Een verhouding per onderdeel hoort alleen bij dit cijfer als de totaalreeks in die maand het cijfer is.
    const t = totaal ? waardeVan(totaal.waarden) : null;
    if (t === null || !klopt(t, c.waarde) || g.eenheid !== c.eenheid) return null;
  }
  const dimensie = dimensieVanGrafiek(g);
  return { dimensie, titel: `${zonderPeriodeWoorden(c.label)} per ${dimensie}`, eenheid: g.eenheid, rijen, optelbaar };
}

/**
 * Alle uitsplitsingen van een cijfer met een periode, de beste eerst (per bedrijf, per kanaal, per website, per
 * functiegroep, per campagne, per pagina), zonder twee keer dezelfde indeling.
 */
export function periodeUitsplitsingen(c: Kerncijfer, b: Bronnen | null, max = 3): Splitsing[] {
  if (!b || typeof c.waarde !== "number" || !Number.isFinite(c.waarde) || c.eenheid === "tekst") return [];
  const cijfer = c as Kerncijfer & { waarde: number };
  const maand = b.maand ?? null;
  const kandidaten: Splitsing[] = [];
  const bronnen = [
    { datasets: b.datasets, grafieken: b.grafieken, eigen: true },
    { datasets: b.overig?.datasets ?? [], grafieken: b.overig?.grafieken ?? [], eigen: false },
  ];
  for (const bron of bronnen) {
    for (const ds of bron.datasets) kandidaten.push(...uitDataset(cijfer, ds, bron.eigen, maand));
    for (const g of bron.grafieken) {
      const s = uitGrafiek(cijfer, g, maand);
      if (s) kandidaten.push(s);
    }
  }
  const gezien = new Set<string>();
  return kandidaten
    .map((s, i) => ({ s, i }))
    .sort((a, b2) => rang(a.s.dimensie) - rang(b2.s.dimensie) || a.i - b2.i)
    .map((x) => x.s)
    .filter((s) => {
      const k = groepVan(s.dimensie);
      if (gezien.has(k)) return false;
      gezien.add(k);
      return true;
    })
    .slice(0, max);
}

/** "2026-10" → "okt 2026"; een datum "2026-10-05" → "5 okt"; anders ongewijzigd. */
export function periodeLabel(x: string): string {
  const m = x.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return x;
  const kort = MAAND_KORT[Number(m[2]) - 1] ?? m[2];
  return m[3] ? `${Number(m[3])} ${kort}` : `${kort} ${m[1]}`;
}
