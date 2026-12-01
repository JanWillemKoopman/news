/**
 * Het rekenwerk achter de flexibele tabel op een stap van een Campagne analyse (30 november 2026, op verzoek): de lezer
 * kiest zelf dimensies (waarop wordt gegroepeerd) en metrics (wat er in de kolommen staat). Puur, zonder React.
 *
 * Een dataset komt van de analyse zelf (`sectie.data`, zie de skill). Analyses van vóór deze tabel hebben alleen vaste
 * tabellen (`sectie.tabellen`); daar maken we er een dataset van: tekstkolommen worden dimensies, getalkolommen metrics.
 * Een kolom die geen som is (CTR, kosten per klik, gemiddelden) kunnen we niet uit gegroepeerde rijen herberekenen; die
 * toont dan alleen een waarde als de groep uit één rij bestaat, en anders een streepje. Nooit een som of gemiddelde van
 * verhoudingen: dat zou een getal geven dat nergens op slaat.
 */

import type { DataDimensie, DataMetric, DataRij, DataSet, Eenheid, Sectie, Tabel } from "@/lib/marketingAnalyse/types";

export type Waarde = number | null;

const NIET_ADDITIEF = /\bper\b|ctr|cpc|cpm|cpl|%|gemiddeld|frequentie|ratio|\brate\b|aandeel|duur|verschil|sinds|score/i;

/** Is dit een kolom die je mag optellen? Aantallen en bedragen wel; verhoudingen, gemiddelden en duren niet. */
export function isOptelbaar(label: string, eenheid: Eenheid | undefined): boolean {
  if (eenheid === "procent" || eenheid === "seconden") return false;
  return !NIET_ADDITIEF.test(label);
}

/** De dataset van een tabel: tekstkolommen als dimensies, getalkolommen als metrics. Geen bruikbare kolommen: null. */
export function datasetUitTabel(t: Tabel): DataSet | null {
  if (t.rijen.length === 0) return null;
  const dimensies: DataDimensie[] = [];
  const metrics: DataMetric[] = [];
  const dimIndex: number[] = [];
  const metricIndex: number[] = [];
  t.kolommen.forEach((k, i) => {
    const waarden = t.rijen.map((r) => r[i]).filter((w) => w !== null && w !== undefined && w !== "");
    const alleGetal = waarden.length > 0 && waarden.every((w) => typeof w === "number");
    if (alleGetal) {
      metrics.push({ id: `m${i}`, label: k.label, eenheid: (k.eenheid && k.eenheid !== "tekst" ? k.eenheid : "aantal") as DataMetric["eenheid"] });
      metricIndex.push(i);
    } else if (i === 0 || waarden.every((w) => typeof w === "string")) {
      dimensies.push({ id: `d${i}`, label: k.label });
      dimIndex.push(i);
    }
  });
  if (metrics.length === 0) return null;
  // Een regel die zelf al een optelling is ("Subtotaal PGZ", "Totaal groep") telt anders dubbel bij het groeperen.
  const rijen: DataRij[] = t.rijen.filter((r) => !(typeof r[0] === "string" && /^\s*(sub)?totaal\b/i.test(r[0]))).map((r) => ({
    d: Object.fromEntries(dimIndex.map((i) => [`d${i}`, String(r[i] ?? "")])),
    m: Object.fromEntries(metricIndex.map((i) => [`m${i}`, typeof r[i] === "number" ? (r[i] as number) : null])),
  }));
  return { titel: t.titel, dimensies, metrics, rijen };
}

/** Een dataset zoals de analyse hem schreef, opgeschoond; wat niet klopt valt weg. */
export function leesDataSet(ruw: unknown): DataSet | null {
  if (!ruw || typeof ruw !== "object") return null;
  const r = ruw as Partial<DataSet>;
  const dimensies = (Array.isArray(r.dimensies) ? r.dimensies : []).filter((d): d is DataDimensie => !!d && typeof d.id === "string" && typeof d.label === "string");
  const metrics = (Array.isArray(r.metrics) ? r.metrics : []).filter(
    (m): m is DataMetric => !!m && typeof m.id === "string" && typeof m.label === "string",
  ).map((m) => ({ ...m, eenheid: (m.eenheid && m.eenheid !== ("tekst" as Eenheid) ? m.eenheid : "aantal") as DataMetric["eenheid"] }));
  const rijen = (Array.isArray(r.rijen) ? r.rijen : [])
    .filter((x): x is DataRij => !!x && typeof x.d === "object" && x.d !== null && typeof x.m === "object" && x.m !== null)
    .map((x) => ({
      d: Object.fromEntries(Object.entries(x.d).map(([k, v]) => [k, String(v ?? "")])),
      m: Object.fromEntries(Object.entries(x.m).map(([k, v]) => [k, typeof v === "number" && Number.isFinite(v) ? v : null])),
    }));
  if (metrics.length === 0 || rijen.length === 0) return null;
  return { titel: typeof r.titel === "string" ? r.titel : undefined, dimensies, metrics, rijen, standaard: r.standaard };
}

/** Alle datasets van een stap: de uitdrukkelijke `data` van de secties, anders een dataset per tabel. */
export function datasetsVan(secties: readonly Pick<Sectie, "data" | "tabellen" | "titel">[]): DataSet[] {
  const eigen = secties.flatMap((s) => (s.data ?? []).map(leesDataSet).filter((d): d is DataSet => d !== null));
  if (eigen.length > 0) return eigen;
  return secties
    .flatMap((s) => (s.tabellen ?? []).map((t) => datasetUitTabel(t.titel ? t : { ...t, titel: s.titel })))
    .filter((d): d is DataSet => d !== null);
}

export interface Keuze {
  dimensies: string[];
  metrics: string[];
}

/** De standaardkeuze: wat de dataset zegt, anders de eerste twee dimensies en de eerste vijf metrics. */
export function standaardKeuze(ds: DataSet): Keuze {
  const dimOk = new Set(ds.dimensies.map((d) => d.id));
  const metOk = new Set(ds.metrics.map((m) => m.id));
  const dimensies = (ds.standaard?.dimensies ?? ds.dimensies.slice(0, 2).map((d) => d.id)).filter((d) => dimOk.has(d));
  const metrics = (ds.standaard?.metrics ?? ds.metrics.slice(0, 5).map((m) => m.id)).filter((m) => metOk.has(m));
  return { dimensies, metrics: metrics.length > 0 ? metrics : ds.metrics.slice(0, 5).map((m) => m.id) };
}

/** Een opgeslagen keuze terug, beperkt tot wat de dataset kent; leeg of kapot: de standaard. */
export function leesKeuze(tekst: string | null | undefined, ds: DataSet): Keuze {
  try {
    const data: unknown = tekst ? JSON.parse(tekst) : null;
    if (data && typeof data === "object") {
      const k = data as Partial<Keuze>;
      const dimOk = new Set(ds.dimensies.map((d) => d.id));
      const metOk = new Set(ds.metrics.map((m) => m.id));
      const metrics = (Array.isArray(k.metrics) ? k.metrics : []).filter((m): m is string => typeof m === "string" && metOk.has(m));
      if (metrics.length > 0) {
        return { dimensies: (Array.isArray(k.dimensies) ? k.dimensies : []).filter((d): d is string => typeof d === "string" && dimOk.has(d)), metrics };
      }
    }
  } catch {
    // Kapotte opslag: de standaard.
  }
  return standaardKeuze(ds);
}

export interface Resultaatrij {
  sleutel: string;
  /** Per gekozen dimensie de waarde, in de volgorde van de dataset. */
  dims: string[];
  waarden: Record<string, Waarde>;
  /** Uit hoeveel rijen deze groep bestaat. */
  aantal: number;
}

function berekenGroep(ds: DataSet, rijen: readonly DataRij[], metricIds: readonly string[]): Record<string, Waarde> {
  const som: Record<string, Waarde> = {};
  const vindM = new Map(ds.metrics.map((m) => [m.id, m]));
  const optel = (id: string): Waarde => {
    let t = 0;
    let gezien = false;
    for (const r of rijen) {
      const w = r.m[id];
      if (typeof w === "number") {
        t += w;
        gezien = true;
      }
    }
    return gezien ? t : null;
  };
  for (const id of metricIds) {
    const m = vindM.get(id);
    if (!m) continue;
    if (m.teller && m.noemer) {
      const a = optel(m.teller);
      const b = optel(m.noemer);
      som[id] = a !== null && b !== null && b > 0 ? (a / b) * (m.factor ?? 1) : null;
    } else if (isOptelbaar(m.label, m.eenheid)) {
      som[id] = optel(id);
    } else {
      // Geen som en geen formule: alleen een waarde als er niets samengevoegd is.
      som[id] = rijen.length === 1 ? (rijen[0].m[id] ?? null) : null;
    }
  }
  return som;
}

/** Groepeert de rijen op de gekozen dimensies en rekent de gekozen metrics per groep uit; zonder dimensies is er één groep. */
export function groepeer(ds: DataSet, keuze: Keuze): { rijen: Resultaatrij[]; totaal: Record<string, Waarde> } {
  const dims = ds.dimensies.filter((d) => keuze.dimensies.includes(d.id));
  const groepen = new Map<string, { dims: string[]; rijen: DataRij[] }>();
  for (const r of ds.rijen) {
    const waarden = dims.map((d) => r.d[d.id] ?? "");
    const sleutel = waarden.join("\u0000");
    const g = groepen.get(sleutel) ?? { dims: waarden, rijen: [] };
    g.rijen.push(r);
    groepen.set(sleutel, g);
  }
  const rijen = [...groepen.entries()].map(([sleutel, g]) => ({ sleutel, dims: g.dims, waarden: berekenGroep(ds, g.rijen, keuze.metrics), aantal: g.rijen.length }));
  return { rijen, totaal: berekenGroep(ds, ds.rijen, keuze.metrics) };
}

export type Sortering = { id: string; richting: "op" | "af" } | null;

/** Sorteert op een metric (id) of een dimensie ("dim:<id>"); lege waarden altijd onderaan. */
export function sorteer(rijen: readonly Resultaatrij[], dims: readonly DataDimensie[], s: Sortering): Resultaatrij[] {
  if (!s) return [...rijen];
  const maal = s.richting === "af" ? -1 : 1;
  const dimPlek = s.id.startsWith("dim:") ? dims.findIndex((d) => `dim:${d.id}` === s.id) : -1;
  return [...rijen].sort((a, b) => {
    if (dimPlek >= 0) return maal * (a.dims[dimPlek] ?? "").localeCompare(b.dims[dimPlek] ?? "", "nl", { numeric: true });
    const x = a.waarden[s.id] ?? null;
    const y = b.waarden[s.id] ?? null;
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return maal * (x - y);
  });
}
