/**
 * Alle rekenregels van Tools → Selligent mail, los van React zodat ze getest worden
 * (`berekening.test.ts`). De pagina rekent in de browser: het bestand is klein.
 *
 * ## Welke ratio's, en waarop ze rusten
 *
 * Alles is uitgerekend op de **verzonden** mails (`Sends`), niet op de registraties: een
 * adres dat niet aankwam kon ook niet openen of klikken.
 *
 * - Afleverratio = verzonden ÷ verzendregistraties. Wat er niet aankwam (bounce, geblokkeerd).
 * - Open rate = unieke opens ÷ verzonden.
 * - CTR (click-through rate) = unieke klikken ÷ verzonden.
 * - CTOR (click-to-open rate) = unieke klikken ÷ unieke opens. Zegt iets over de inhoud van
 *   de mail: van wie opende, hoeveel klikten er door.
 * - Klikken per klikker = klikken ÷ unieke klikken.
 * - Afmeldsignaal = afmelders ÷ verzonden. Hoeveel ontvangers zich via deze mail afmeldden;
 *   lager is beter. Onbekend (null) zolang het bestand geen afmeldkolom heeft.
 *
 * Een ratio over een selectie is altijd de som van de tellers gedeeld door de som van de
 * noemers, nooit het gemiddelde van de ratio's per mail: anders weegt een testmail met
 * twee ontvangers even zwaar als een actieshow met 46.000.
 *
 * ## Testverzendingen en doorlopende mails
 *
 * - Een rij met `CampagneId` 0 is een verzending buiten een campagne: proefmails naar
 *   collega's ("Test Philine", "testeb"). Ze hebben in dit bestand nooit opens of kliks en
 *   staan standaard uit, anders drukken ze elke ratio.
 * - Een mail die over meer dan `DOORLOPEND_NA_DAGEN` dagen verzendingen heeft, is een
 *   doorlopende (getriggerde) mail: APK-uitnodiging, Sunsetting, Klantenvertellen,
 *   Autoverjaardag. Die vergelijk je niet met een nieuwsbrief, dus er is een filter op.
 */

import type { MailRij } from "./data";
import { merkVanMail } from "./merk";

export const DOORLOPEND_NA_DAGEN = 30;

export type Soort = "eenmalig" | "doorlopend" | "test";

export interface Telling {
  registraties: number;
  verzonden: number;
  opens: number;
  uniekeOpens: number;
  klikken: number;
  uniekeKlikken: number;
  /** Null als geen enkele rij een afmeldcijfer heeft (kolom ontbreekt). */
  afmelders: number | null;
}

export interface Ratios {
  afleverRatio: number | null;
  openRatio: number | null;
  ctr: number | null;
  ctor: number | null;
  klikkenPerKlikker: number | null;
  afmeldSignaal: number | null;
}

export type Totaal = Telling & Ratios;

export const LEGE_TELLING: Telling = {
  registraties: 0,
  verzonden: 0,
  opens: 0,
  uniekeOpens: 0,
  klikken: 0,
  uniekeKlikken: 0,
  afmelders: null,
};

function deel(teller: number, noemer: number): number | null {
  return noemer > 0 ? teller / noemer : null;
}

export function ratiosVan(t: Telling): Ratios {
  return {
    afleverRatio: deel(t.verzonden, t.registraties),
    openRatio: deel(t.uniekeOpens, t.verzonden),
    ctr: deel(t.uniekeKlikken, t.verzonden),
    ctor: deel(t.uniekeKlikken, t.uniekeOpens),
    klikkenPerKlikker: deel(t.klikken, t.uniekeKlikken),
    afmeldSignaal: t.afmelders === null ? null : deel(t.afmelders, t.verzonden),
  };
}

export function telOp(rijen: readonly Telling[]): Totaal {
  const t = { ...LEGE_TELLING };
  for (const r of rijen) {
    t.registraties += r.registraties;
    t.verzonden += r.verzonden;
    t.opens += r.opens;
    t.uniekeOpens += r.uniekeOpens;
    t.klikken += r.klikken;
    t.uniekeKlikken += r.uniekeKlikken;
    if (r.afmelders !== null) t.afmelders = (t.afmelders ?? 0) + r.afmelders;
  }
  return { ...t, ...ratiosVan(t) };
}

// ---------------------------------------------------------------------------------------
// Datums (alles als `YYYY-MM-DD`, gerekend in UTC zodat zomertijd geen dag verschuift)
// ---------------------------------------------------------------------------------------

const DAG_MS = 86_400_000;

export function naarDag(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

export function naarIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function plusDagen(iso: string, dagen: number): string {
  return naarIso(naarDag(iso) + dagen * DAG_MS);
}

/** De maandag van de week waarin deze dag valt. */
export function maandagVan(iso: string): string {
  const ms = naarDag(iso);
  const weekdag = (new Date(ms).getUTCDay() + 6) % 7; // 0 = maandag
  return naarIso(ms - weekdag * DAG_MS);
}

/** ISO-weeknummer (de week met de eerste donderdag van het jaar is week 1). */
export function weeknummer(iso: string): { jaar: number; week: number } {
  const ms = naarDag(maandagVan(iso)) + 3 * DAG_MS; // donderdag van die week
  const jaar = new Date(ms).getUTCFullYear();
  const eersteDonderdag = naarDag(maandagVan(`${jaar}-01-04`)) + 3 * DAG_MS;
  return { jaar, week: Math.round((ms - eersteDonderdag) / (7 * DAG_MS)) + 1 };
}

export interface Periode {
  /** Inclusief. */
  van: string;
  /** Inclusief. */
  tot: string;
}

/** De even lange periode direct ervoor, om mee te vergelijken. */
export function vorigePeriode(p: Periode): Periode {
  const lengte = Math.round((naarDag(p.tot) - naarDag(p.van)) / DAG_MS) + 1;
  return { van: plusDagen(p.van, -lengte), tot: plusDagen(p.van, -1) };
}

// ---------------------------------------------------------------------------------------
// Soort per mail
// ---------------------------------------------------------------------------------------

/**
 * De soort per mailnaam, bepaald over het hele bestand (niet over de gekozen periode):
 * anders wordt de APK-uitnodiging "eenmalig" zodra je één week kiest.
 */
export function soortenVan(rijen: readonly MailRij[]): Map<string, Soort> {
  const bereik = new Map<string, { eerste: string; laatste: string; echt: boolean }>();
  // Alleen de echte verzendingen bepalen het bereik: een proefmail weken eerder maakt van
  // een nieuwsbrief nog geen doorlopende mail.
  for (const r of rijen) {
    const echt = r.campagneId !== "0";
    const b = bereik.get(r.mail);
    if (!b) {
      bereik.set(r.mail, { eerste: r.datum, laatste: r.datum, echt });
      continue;
    }
    if (!echt) continue;
    if (!b.echt) {
      bereik.set(r.mail, { eerste: r.datum, laatste: r.datum, echt: true });
      continue;
    }
    if (r.datum < b.eerste) b.eerste = r.datum;
    if (r.datum > b.laatste) b.laatste = r.datum;
  }
  const soorten = new Map<string, Soort>();
  for (const [mail, b] of bereik) {
    if (!b.echt) soorten.set(mail, "test");
    else if ((naarDag(b.laatste) - naarDag(b.eerste)) / DAG_MS > DOORLOPEND_NA_DAGEN)
      soorten.set(mail, "doorlopend");
    else soorten.set(mail, "eenmalig");
  }
  return soorten;
}

// ---------------------------------------------------------------------------------------
// Filteren
// ---------------------------------------------------------------------------------------

export interface MailFilter {
  periode: Periode | null;
  /** Mailnamen; leeg = alle mails. */
  mails: string[];
  /** Campagnenamen; leeg = alle campagnes. */
  campagnes?: string[];
  /** Automerken, afgeleid uit de mailnaam (`merk.ts`); leeg = alle merken. */
  merken?: string[];
  /** Leeg = alle soorten. */
  soorten: Soort[];
  /** Testverzendingen (CampagneId 0) meetellen. */
  metTests: boolean;
}

/**
 * Rijen die bij de filters horen. Een testverzending wordt per rij herkend (CampagneId 0),
 * niet per mailnaam: van "20260522_Pinksteren" bestaat zowel de echte verzending als een
 * proef met dezelfde naam.
 */
export function filterRijen(
  rijen: readonly MailRij[],
  filter: MailFilter,
  soorten: Map<string, Soort>,
  periode: Periode | null = filter.periode,
): MailRij[] {
  const mails = filter.mails.length ? new Set(filter.mails) : null;
  const soortSet = filter.soorten.length ? new Set(filter.soorten) : null;
  const campagnes = filter.campagnes?.length ? new Set(filter.campagnes) : null;
  const merken = filter.merken?.length ? new Set(filter.merken) : null;
  return rijen.filter((r) => {
    if (merken && !merken.has(merkVanMail(r.mail))) return false;
    if (campagnes && !campagnes.has(r.campagne)) return false;
    if (!filter.metTests && r.campagneId === "0") return false;
    if (periode && (r.datum < periode.van || r.datum > periode.tot)) return false;
    if (mails && !mails.has(r.mail)) return false;
    if (soortSet) {
      const soort = r.campagneId === "0" ? "test" : (soorten.get(r.mail) ?? "eenmalig");
      if (soort === "test" ? !filter.metTests : !soortSet.has(soort)) return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------------------
// Groeperen
// ---------------------------------------------------------------------------------------

export type Korrel = "dag" | "week" | "maand";

export interface TijdPunt extends Totaal {
  korrel: Korrel;
  /** Eerste dag van het vak (de dag zelf, de maandag of de eerste van de maand). */
  start: string;
  /** Laatste dag van het vak, inclusief. */
  eind: string;
  /** Valt het hele vak binnen de gekozen periode? Een half vak tekent de grafiek lichter. */
  volledig: boolean;
  /** Aantal verschillende mails dat in dit vak is verzonden. */
  mails: number;
}

/** Eerste dag van het vak waarin deze dag valt. */
export function vakStart(iso: string, korrel: Korrel): string {
  if (korrel === "dag") return iso;
  if (korrel === "week") return maandagVan(iso);
  return `${iso.slice(0, 7)}-01`;
}

/** Eerste dag van het volgende vak. */
function volgendVak(start: string, korrel: Korrel): string {
  if (korrel === "dag") return plusDagen(start, 1);
  if (korrel === "week") return plusDagen(start, 7);
  const jaar = Number(start.slice(0, 4));
  const maand = Number(start.slice(5, 7));
  return maand === 12 ? `${jaar + 1}-01-01` : `${jaar}-${String(maand + 1).padStart(2, "0")}-01`;
}

/**
 * Per dag, week (maandag t/m zondag) of kalendermaand, met lege vakken ertussen als nul:
 * een periode zonder mail is informatie, en een lijn die er overheen springt verbergt dat.
 */
export function perTijdvak(
  rijen: readonly MailRij[],
  periode: Periode | null,
  korrel: Korrel,
): TijdPunt[] {
  if (rijen.length === 0 && !periode) return [];
  const groepen = new Map<string, { rijen: MailRij[]; mails: Set<string> }>();
  let eerste = periode?.van ?? rijen[0]?.datum;
  let laatste = periode?.tot ?? rijen[0]?.datum;
  for (const r of rijen) {
    const s = vakStart(r.datum, korrel);
    const g = groepen.get(s) ?? { rijen: [], mails: new Set<string>() };
    g.rijen.push(r);
    if (r.verzonden > 0) g.mails.add(r.mail);
    groepen.set(s, g);
    if (!periode) {
      if (r.datum < eerste) eerste = r.datum;
      if (r.datum > laatste) laatste = r.datum;
    }
  }
  const punten: TijdPunt[] = [];
  for (let s = vakStart(eerste, korrel); s <= laatste; s = volgendVak(s, korrel)) {
    const eind = plusDagen(volgendVak(s, korrel), -1);
    const g = groepen.get(s);
    punten.push({
      korrel,
      start: s,
      eind,
      volledig: s >= eerste && eind <= laatste,
      mails: g?.mails.size ?? 0,
      ...telOp(g?.rijen ?? []),
    });
  }
  return punten;
}

export interface MailRegel extends Totaal {
  mail: string;
  campagnes: string[];
  soort: Soort;
  eerste: string;
  laatste: string;
  /** Aantal verzenddagen in de selectie. */
  dagen: number;
  /** Eerste verzendtijdstip op de eerste verzenddag (`HH:MM:SS`), null als onbekend. */
  eersteTijd: string | null;
  /** Laatste verzendtijdstip op de eerste verzenddag. */
  eersteTijdLaatste: string | null;
  /** Verzendduur op de eerste verzenddag: van het eerste tot het laatste tijdstip, in seconden. */
  eersteDuur: number | null;
}

function seconden(tijd: string): number {
  return Number(tijd.slice(0, 2)) * 3600 + Number(tijd.slice(3, 5)) * 60 + Number(tijd.slice(6, 8));
}

/** Eén regel per mailnaam, over de rijen in de selectie. */
export function perMail(rijen: readonly MailRij[], soorten: Map<string, Soort>): MailRegel[] {
  const groepen = new Map<string, MailRij[]>();
  for (const r of rijen) {
    const g = groepen.get(r.mail);
    if (g) g.push(r);
    else groepen.set(r.mail, [r]);
  }
  const regels: MailRegel[] = [];
  for (const [mail, g] of groepen) {
    const echte = g.filter((r) => r.campagneId !== "0");
    const datums = (echte.length ? echte : g).map((r) => r.datum).sort();
    const campagnes = [...new Set(echte.map((r) => r.campagne).filter((c) => c.trim()))];
    // Het verzendmoment van de eerste dag: het vroegste begin en het laatste eind over alle
    // rijen van die dag (een mail kan op één dag in meer campagnes of mailversies staan).
    const eersteDag = (echte.length ? echte : g).filter((r) => r.datum === datums[0]);
    const begin = eersteDag.map((r) => r.tijd).filter((t): t is string => t !== null).sort();
    const eind = eersteDag
      .map((r) => r.tijdLaatste ?? r.tijd)
      .filter((t): t is string => t !== null)
      .sort();
    const eersteTijd = begin[0] ?? null;
    const eersteTijdLaatste = eind[eind.length - 1] ?? null;
    const eersteDuur =
      eersteTijd && eersteTijdLaatste
        ? Math.max(0, seconden(eersteTijdLaatste) - seconden(eersteTijd))
        : eersteDag.length === 1
          ? eersteDag[0].duurSeconden
          : null;
    regels.push({
      mail,
      campagnes,
      soort: echte.length ? (soorten.get(mail) ?? "eenmalig") : "test",
      eerste: datums[0],
      laatste: datums[datums.length - 1],
      dagen: new Set(datums).size,
      eersteTijd,
      eersteTijdLaatste,
      eersteDuur,
      ...telOp(g),
    });
  }
  return regels;
}

export const WEEKDAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"] as const;

export interface WeekdagPunt extends Totaal {
  dag: (typeof WEEKDAGEN)[number];
  /** Aantal verschillende mails dat op deze weekdag is verzonden. */
  mails: number;
}

/** Per verzenddag van de week. Sinds december 2026 heeft het bestand een tijdstip; per uur is (nog) niet gebouwd. */
export function perWeekdag(rijen: readonly MailRij[]): WeekdagPunt[] {
  const groepen = WEEKDAGEN.map(() => ({ rijen: [] as MailRij[], mails: new Set<string>() }));
  for (const r of rijen) {
    const i = (new Date(naarDag(r.datum)).getUTCDay() + 6) % 7;
    groepen[i].rijen.push(r);
    if (r.verzonden > 0) groepen[i].mails.add(r.mail);
  }
  return WEEKDAGEN.map((dag, i) => ({ dag, mails: groepen[i].mails.size, ...telOp(groepen[i].rijen) }));
}
