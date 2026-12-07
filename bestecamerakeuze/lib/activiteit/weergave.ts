/**
 * Het overzicht Activiteit (alleen de eigenaar): namen van subtabbladen, de grenzen van een
 * Nederlandse kalenderdag, tijden en duur in gewone taal, en de optelling per pagina. Geen React,
 * getest in `weergave.test.ts`.
 */

import { KPI_WEBSITES } from "@/lib/kpi2027/definities";
import { SOCIAL_MERKEN } from "@/lib/kpi2027social/definities";
import { ANALYSE_TABBLADEN, ANALYSE_TABBLADEN_V2 } from "@/lib/marketingAnalyse/types";
import type { BezoekDetails } from "@/lib/activiteit/bezoek";

export const TIJDZONE = "Europe/Amsterdam";

/** Eén bezoek zoals de route hem teruggeeft. */
export interface Bezoek {
  id: string;
  gebruikerId: string;
  email: string | null;
  pagina: string;
  details: BezoekDetails;
  begonnenOp: string;
  laatstActiefOp: string;
  actieveSeconden: number;
}

const STAPNAMEN: Record<string, string> = {
  samenvatting: "Samenvatting",
  verantwoording: "Dataverantwoording",
  ...Object.fromEntries([...ANALYSE_TABBLADEN_V2, ...ANALYSE_TABBLADEN].map((t) => [t.sleutel, t.naam])),
};

function alsZin(sleutel: string): string {
  const tekst = sleutel.replace(/[-_]+/g, " ").trim();
  return tekst ? tekst.charAt(0).toUpperCase() + tekst.slice(1) : sleutel;
}

/**
 * Het subtabblad in gewone taal, of null als de pagina er geen heeft.
 *
 * @param analyseNamen naam per analyse-id (de route zoekt ze op)
 */
export function subtabbladNaam(
  pagina: string,
  details: BezoekDetails,
  analyseNamen: Readonly<Record<string, string>> = {},
): string | null {
  if (pagina === "kpi-2027") {
    const sleutel = details.kpisite ?? KPI_WEBSITES[0]?.sleutel;
    return KPI_WEBSITES.find((w) => w.sleutel === sleutel)?.naam ?? alsZin(sleutel ?? "");
  }
  if (pagina === "kpi-2027-social") {
    const sleutel = details.kpimerk ?? SOCIAL_MERKEN[0]?.sleutel;
    return SOCIAL_MERKEN.find((m) => m.sleutel === sleutel)?.naam ?? alsZin(sleutel ?? "");
  }
  if (pagina === "marketing-analyse") {
    if (!details.analyse) return "Overzicht";
    const naam = analyseNamen[details.analyse] ?? "Verwijderde analyse";
    const stap = details.mtab ? (STAPNAMEN[details.mtab] ?? alsZin(details.mtab)) : "Samenvatting";
    return `${naam} · ${stap}`;
  }
  return null;
}

// ---------------------------------------------------------------- tijd

const DELEN = new Intl.DateTimeFormat("en-US", {
  timeZone: TIJDZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Het verschil tussen Nederlandse tijd en UTC op dit moment, in ms. */
function offsetMs(moment: number): number {
  const d: Record<string, number> = {};
  for (const p of DELEN.formatToParts(new Date(moment))) if (p.type !== "literal") d[p.type] = Number(p.value);
  const alsUtc = Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute, d.second);
  return alsUtc - Math.floor(moment / 1000) * 1000;
}

/** Middernacht Nederlandse tijd aan het begin van `datum` (YYYY-MM-DD), als UTC-moment. */
function middernacht(datum: string): number {
  const [j, m, d] = datum.split("-").map(Number);
  const lokaal = Date.UTC(j, m - 1, d);
  const benadering = lokaal - offsetMs(lokaal);
  return lokaal - offsetMs(benadering);
}

/** Begin (inclusief) en eind (exclusief) van een Nederlandse kalenderdag, als ISO-tijden. */
export function dagGrenzen(datum: string): { van: string; tot: string } {
  const [j, m, d] = datum.split("-").map(Number);
  const volgende = new Date(Date.UTC(j, m - 1, d + 1)).toISOString().slice(0, 10);
  return { van: new Date(middernacht(datum)).toISOString(), tot: new Date(middernacht(volgende)).toISOString() };
}

/** Vandaag in Nederland, YYYY-MM-DD. */
export function vandaag(nu: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIJDZONE }).format(nu);
}

/** Een dag erbij of eraf. */
export function verschuifDag(datum: string, dagen: number): string {
  const [j, m, d] = datum.split("-").map(Number);
  return new Date(Date.UTC(j, m - 1, d + dagen)).toISOString().slice(0, 10);
}

const KLOK = new Intl.DateTimeFormat("nl-NL", { timeZone: TIJDZONE, hour: "2-digit", minute: "2-digit" });

/** "14:05", Nederlandse tijd. */
export function klokTijd(iso: string): string {
  return KLOK.format(new Date(iso));
}

/** "1 u 12 min", "4 min 30 s", "40 s". */
export function duurTekst(seconden: number): string {
  const s = Math.max(0, Math.round(seconden));
  const uren = Math.floor(s / 3600);
  const minuten = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  if (uren > 0) return minuten > 0 ? `${uren} u ${minuten} min` : `${uren} u`;
  if (minuten > 0) return rest > 0 && minuten < 10 ? `${minuten} min ${rest} s` : `${minuten} min`;
  return `${rest} s`;
}

// ---------------------------------------------------------------- optellen

export interface PaginaTotaal {
  pagina: string;
  subtabblad: string | null;
  seconden: number;
  bezoeken: number;
}

/** Actieve tijd per pagina en subtabblad, meeste tijd eerst. */
export function totaalPerPagina(
  bezoeken: readonly Bezoek[],
  analyseNamen: Readonly<Record<string, string>> = {},
): PaginaTotaal[] {
  const perSleutel = new Map<string, PaginaTotaal>();
  for (const b of bezoeken) {
    const subtabblad = subtabbladNaam(b.pagina, b.details, analyseNamen);
    const sleutel = `${b.pagina}\u0000${subtabblad ?? ""}`;
    const regel = perSleutel.get(sleutel) ?? { pagina: b.pagina, subtabblad, seconden: 0, bezoeken: 0 };
    regel.seconden += b.actieveSeconden;
    regel.bezoeken += 1;
    perSleutel.set(sleutel, regel);
  }
  return [...perSleutel.values()].sort((a, b) => b.seconden - a.seconden || a.pagina.localeCompare(b.pagina));
}
