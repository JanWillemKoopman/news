/**
 * Weken en maanden in de analyses (2 december 2026, verzoek van de eigenaar): een week heet overal naar zijn
 * **ISO-weeknummer** ("wk 48", voluit "Week 48 · 23–29 nov 2026"), niet naar zijn eerste dag ("23 nov"); een maand
 * heet naar zijn **naam** ("november"). De analyse levert een week nog steeds als de maandag (`JJJJ-MM-DD`) en een
 * maand als `JJJJ-MM`; het dashboard zet ze hier om. Getest in `periodeLabels.test.ts`.
 */

import { isoWeek } from "@/lib/kanalen/kubus";

const IS_DATUM = /^\d{4}-\d{2}-\d{2}$/;
const IS_MAAND = /^\d{4}-\d{2}$/;
const DAG = 86_400_000;

const MAAND_KORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MAAND_LANG = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

const ms = (datum: string) => Date.parse(`${datum}T00:00:00Z`);

export const isDatum = (x: string) => IS_DATUM.test(x);
export const isMaand = (x: string) => IS_MAAND.test(x);

/** Het ISO-weeknummer van een datum (maandag is de eerste dag). */
export function weekNummer(datum: string): number {
  return isoWeek(datum).week;
}

/** "2026-11-23" → "wk 48": kort, voor een as of een tabelcel. */
export function weekKort(datum: string): string {
  return `wk ${weekNummer(datum)}`;
}

/** "2026-11-23" → "Week 48 · 23–29 nov 2026" (over de maandgrens: "Week 49 · 30 nov – 6 dec 2026"). */
export function weekLang(datum: string): string {
  const begin = new Date(ms(datum));
  // Altijd vanaf de maandag van die week, ook als de reeks met een andere dag begint.
  begin.setUTCDate(begin.getUTCDate() - ((begin.getUTCDay() + 6) % 7));
  const eind = new Date(begin.getTime() + 6 * DAG);
  const zelfdeMaand = begin.getUTCMonth() === eind.getUTCMonth();
  const van = zelfdeMaand ? `${begin.getUTCDate()}` : `${begin.getUTCDate()} ${MAAND_KORT[begin.getUTCMonth()]}`;
  const tot = `${eind.getUTCDate()} ${MAAND_KORT[eind.getUTCMonth()]} ${eind.getUTCFullYear()}`;
  return `Week ${weekNummer(datum)} · ${van}${zelfdeMaand ? "–" : " – "}${tot}`;
}

/**
 * Is dit een reeks weken? Datums die steeds 7 dagen na elkaar liggen (of één datum op een maandag). Een reeks dagen
 * blijft dagen ("2 okt").
 */
export function isWeekReeks(x: readonly string[]): boolean {
  if (x.length === 0 || !x.every(isDatum)) return false;
  if (x.length === 1) return new Date(ms(x[0])).getUTCDay() === 1;
  for (let i = 1; i < x.length; i++) if (Math.round((ms(x[i]) - ms(x[i - 1])) / DAG) !== 7) return false;
  return true;
}

/** "2026-11" → "november" (of "nov" met `kort`). */
export function maandNaam(maand: string, kort = false): string {
  const m = Number(maand.slice(5, 7)) - 1;
  return (kort ? MAAND_KORT : MAAND_LANG)[m] ?? maand;
}

/** "2026-11" → "november 2026". */
export function maandLang(maand: string): string {
  return `${maandNaam(maand)} ${maand.slice(0, 4)}`;
}

/** Een kolom of dimensie die over weken gaat ("Week", "week", "Week (maandag)", "Weekstart"). */
export const isWeekKolom = (naam: string) => /^week/i.test(naam.trim());
/** Een kolom of dimensie die over maanden gaat. */
export const isMaandKolom = (naam: string) => /^maand/i.test(naam.trim());

/**
 * Een waarde in een tabelcel of een dimensie van de flexibele tabel: een datum in een weekkolom wordt "wk 48", een
 * maand wordt zijn naam (met het jaar als het niet dit jaar is). Anders null: dan beslist de tabel zelf.
 */
export function periodeCel(kolom: string, waarde: string, vandaag = new Date().toISOString().slice(0, 10)): string | null {
  const w = waarde.trim();
  if (isDatum(w) && isWeekKolom(kolom)) return weekKort(w);
  if (isMaand(w)) return w.slice(0, 4) === vandaag.slice(0, 4) ? maandNaam(w) : maandLang(w);
  return null;
}
