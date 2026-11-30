/**
 * Het rekenwerk achter de drie totaalkaarten op Campagne analyse: jaar tot nu toe (YTD), het verschil met
 * dezelfde periode vorig jaar, en de laatste vier weken tegen de vier weken ervoor, over alle bedrijven en per
 * bedrijf. Puur, zonder React en zonder database, zodat het na te rekenen is.
 *
 * De cijfers staan per dag per bedrijf (`Overzicht`); wat een bedrijf of jaar niet heeft, is `null` en nooit 0:
 * een vergelijking met een jaar zonder cijfers zegt niets.
 */

import { BEDRIJVEN, type MetricId } from "@/lib/totaaloverzicht/definities";

export type Dagreeks = Record<string, number>;

export interface JaarCijfers {
  /** Laatste dag met cijfers per metric ("JJJJ-MM-DD"); null = niets opgehaald. */
  tot: Record<MetricId, string | null>;
  /** Metric → bedrijf → datum → aantal. */
  dagen: Record<MetricId, Record<string, Dagreeks>>;
  /** Het jaar is afgelopen en volledig opgehaald; hij wordt niet opnieuw opgehaald. */
  definitief?: boolean;
}

export interface Overzicht {
  berekendOp: string;
  jaren: Record<string, JaarCijfers>;
  /** Wat er bij de laatste ophaalactie misging, per onderdeel. */
  fouten: string[];
}

const DAG_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const tekstVan = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Dezelfde dag een jaar eerder; 29 februari wordt 28 februari. */
export function eenJaarTerug(datum: string): string {
  const jaar = Number(datum.slice(0, 4)) - 1;
  const rest = datum.slice(5);
  return `${jaar}-${rest === "02-29" ? "02-28" : rest}`;
}

export function somTussen(reeks: Dagreeks | undefined, van: string, tot: string): number | null {
  if (!reeks) return null;
  let som = 0;
  let gezien = false;
  for (const [d, n] of Object.entries(reeks)) {
    if (d >= van && d <= tot) {
      som += n;
      gezien = true;
    }
  }
  return gezien ? som : null;
}

/** Verschil in procenten van `nu` ten opzichte van `ervoor`; null bij ontbrekende of nul-basis. */
export function verschilPct(nu: number | null, ervoor: number | null): number | null {
  if (nu === null || ervoor === null || ervoor <= 0) return null;
  return ((nu - ervoor) / ervoor) * 100;
}

export interface Perioden {
  ytdVan: string;
  ytdTot: string;
  vorigVan: string;
  vorigTot: string;
  vierVan: string;
  vierTot: string;
  ervoorVan: string;
  ervoorTot: string;
}

/** De vier vergelijkingsperioden bij een laatste dag `tot`: YTD, dezelfde periode vorig jaar, 4 weken en de 4 weken ervoor. */
export function perioden(tot: string): Perioden {
  const jaar = tot.slice(0, 4);
  return {
    ytdVan: `${jaar}-01-01`,
    ytdTot: tot,
    vorigVan: `${Number(jaar) - 1}-01-01`,
    vorigTot: eenJaarTerug(tot),
    vierVan: tekstVan(ms(tot) - 27 * DAG_MS),
    vierTot: tot,
    ervoorVan: tekstVan(ms(tot) - 55 * DAG_MS),
    ervoorTot: tekstVan(ms(tot) - 28 * DAG_MS),
  };
}

export interface Cijfer {
  ytd: number | null;
  ytdVorig: number | null;
  ytdVerschil: number | null;
  vier: number | null;
  vierErvoor: number | null;
  vierVerschil: number | null;
}

/** De cijfers van één reeks (één bedrijf, of een optelling) bij de gegeven perioden. */
export function cijfersVan(reeks: Dagreeks | undefined, p: Perioden): Cijfer {
  const ytd = somTussen(reeks, p.ytdVan, p.ytdTot);
  const ytdVorig = somTussen(reeks, p.vorigVan, p.vorigTot);
  const vier = somTussen(reeks, p.vierVan, p.vierTot);
  const vierErvoor = somTussen(reeks, p.ervoorVan, p.ervoorTot);
  return { ytd, ytdVorig, ytdVerschil: verschilPct(ytd, ytdVorig), vier, vierErvoor, vierVerschil: verschilPct(vier, vierErvoor) };
}

export interface BedrijfCijfer extends Cijfer {
  sleutel: string;
  naam: string;
}

export interface Totaalkaart {
  metric: MetricId;
  /** Laatste dag waarop de cijfers staan; null = geen cijfers. */
  tot: string | null;
  totaal: Cijfer;
  perBedrijf: BedrijfCijfer[];
  /** Hoeveel bedrijven er in het vorige jaar cijfers hebben, tegen hoeveel er dit jaar zijn: bij minder is het verschil een vergelijking over een deel. */
  vergelijkDeel: { met: number; van: number } | null;
}

function telOp(reeksen: (Dagreeks | undefined)[]): Dagreeks {
  const som: Dagreeks = {};
  for (const r of reeksen) for (const [d, n] of Object.entries(r ?? {})) som[d] = (som[d] ?? 0) + n;
  return som;
}

/**
 * Eén kaart: het totaal over alle bedrijven en de verdeling per bedrijf.
 *
 * Het verschil met vorig jaar rekent alleen over bedrijven die in beide jaren cijfers hebben: een bedrijf
 * waarvan het vorige jaar niet is bijgehouden zou anders elk verschil naar boven trekken. Zijn dat er minder
 * dan er dit jaar zijn, dan zegt `vergelijkDeel` dat, zodat de kaart het erbij kan zetten.
 */
export function totaalkaart(overzicht: Overzicht | null, metric: MetricId, jaar: number): Totaalkaart | null {
  const dit = overzicht?.jaren[String(jaar)];
  const tot = dit?.tot[metric] ?? null;
  if (!overzicht || !dit || !tot) return null;
  const vorig = overzicht.jaren[String(jaar - 1)];
  const p = perioden(tot);

  // Voor het vorige jaar tellen de dagen t/m dezelfde datum; hun reeks staat in het vorige jaar.
  const reeks = (bedrijf: string): Dagreeks => ({ ...(vorig?.dagen[metric]?.[bedrijf] ?? {}), ...(dit.dagen[metric]?.[bedrijf] ?? {}) });
  const perBedrijf: BedrijfCijfer[] = BEDRIJVEN.map((b) => ({ sleutel: b.sleutel, naam: b.naam, ...cijfersVan(reeks(b.sleutel), p) }));

  const metCijfers = perBedrijf.filter((b) => b.ytd !== null);
  const metVorig = metCijfers.filter((b) => b.ytdVorig !== null);
  const som = (lijst: (number | null)[]) => lijst.reduce<number>((t, n) => t + (n ?? 0), 0);
  const metVierErvoor = perBedrijf.filter((b) => b.vier !== null && b.vierErvoor !== null);

  const totaalReeks = telOp(BEDRIJVEN.map((b) => reeks(b.sleutel)));
  const basis = cijfersVan(totaalReeks, p);
  const totaal: Cijfer = {
    ...basis,
    ytdVerschil: verschilPct(som(metVorig.map((b) => b.ytd)), som(metVorig.map((b) => b.ytdVorig))),
    vierVerschil: verschilPct(som(metVierErvoor.map((b) => b.vier)), som(metVierErvoor.map((b) => b.vierErvoor))),
  };
  return {
    metric,
    tot,
    totaal,
    perBedrijf,
    vergelijkDeel: metVorig.length < metCijfers.length ? { met: metVorig.length, van: metCijfers.length } : null,
  };
}
