/**
 * De vijf blokken "maatwerk rapportages" boven de tabel op Campagne analyse (1 december 2026, op verzoek):
 * KPI's 2027, Always-on, HRM, E-mail en SEO/GEO. (Op verzoek, 4 december 2026: "Kwartaal analyse" werd
 * "KPI's 2027", een vaste link naar `/?tab=kpi-2027`, en "Maand analyse" werd "Always-on".) Een blok toont geen cijfers, alleen de titel,
 * over welke periode de laatste analyse ging ("Resultaten Q3-2026") en een link naar die analyse.
 *
 * Een blok hoort bij een opzet (soort analyse in Marketing analyse), op naam. Bestaat er (nog) geen
 * analyse voor die opzet, dan staat het blok er wel, zonder link: zo komt de rapportage vanzelf in beeld
 * zodra hij voor het eerst is gemaakt. Een blok toevoegen of aan een andere opzet hangen = één regel in
 * `RAPPORT_BLOKKEN`.
 *
 * De analyses zelf bewaren geen periode; die volgt uit de datum van de analyse: de laatste volle maand
 * of het laatste volle kwartaal vóór die dag (de rapportages gaan over "de afgelopen maand").
 *
 * Een blok kan in twee helften staan (`delen`, 8 december 2026, op verzoek): HRM is links HRM VDU en rechts HRM PGZ,
 * elk met een eigen opzet, periode en link. Beide zijn weekrapporten (periode `tot-en-met-week`).
 */

import { weekNummer } from "./marketingAnalyse/periodeLabels.ts";
import { vandaagNL } from "./marketingAnalyse/rekenen.ts";

/**
 * Over welke periode een rapportage gaat. `tot-en-met-maand`: vanaf het begin van het jaar t/m de vorige maand;
 * `tot-en-met-week`: vanaf het begin van het jaar t/m de laatste volle week (maandag t/m zondag) vóór de analyse.
 */
export type RapportPeriode = "maand" | "kwartaal" | "tot-en-met-maand" | "tot-en-met-week";

/** Een helft van een blok: een eigen titel en een eigen opzet. */
export interface RapportDeel {
  sleutel: string;
  titel: string;
  hoortBij: (opzetNaam: string) => boolean;
}

export type RapportIcoon = "kwartaal" | "maand" | "hrm" | "email" | "seo";

export interface RapportBlok {
  sleutel: string;
  titel: string;
  icoon: RapportIcoon;
  periode: RapportPeriode;
  /** Hoort een opzet (op naam) bij dit blok? */
  hoortBij: (opzetNaam: string) => boolean;
  /** Altijd "Binnenkort beschikbaar" en geen link, ook als er al een analyse is. */
  binnenkort?: boolean;
  /** Een vaste link naar een pagina in het dashboard, los van de analyses (bv. KPI's 2027). */
  vasteLink?: { href: string; label: string };
  /** Het blok in twee helften, elk met een eigen opzet en link (HRM: VDU en PGZ). */
  delen?: readonly RapportDeel[];
}

const schoon = (naam: string) => naam.trim().toLocaleLowerCase("nl");
const precies = (...namen: string[]) => (naam: string) => namen.some((n) => schoon(n) === schoon(naam));

export const RAPPORT_BLOKKEN: readonly RapportBlok[] = [
  {
    sleutel: "kpi-2027",
    titel: "KPI's 2027",
    icoon: "kwartaal",
    periode: "kwartaal",
    hoortBij: () => false,
    vasteLink: { href: "/?tab=kpi-2027", label: "Targets per kanaal" },
  },
  // Always-on: nog geen opzet; een opzet met "always-on" (of "always on") in de naam telt.
  { sleutel: "always-on", titel: "Always-on", icoon: "maand", periode: "maand", hoortBij: (naam) => /\balways[- ]?on\b/i.test(naam) },
  // HRM (8 december 2026, op verzoek): gesplitst in HRM VDU (Van den Udenhout, Instra, Caromi, VELOO) en HRM PGZ
  // (PGZ, Porsche Centrum Brabant, Porsche Centrum Maastricht, Bentley Maastricht); weekrapporten. De oude opzet
  // "HRM campagne" (één maandrapport voor de hele groep) hoort er niet meer bij.
  {
    sleutel: "hrm",
    titel: "HRM",
    icoon: "hrm",
    periode: "tot-en-met-week",
    hoortBij: () => false,
    delen: [
      { sleutel: "hrm-vdu", titel: "HRM VDU", hoortBij: precies("HRM VDU") },
      { sleutel: "hrm-pgz", titel: "HRM PGZ", hoortBij: precies("HRM PGZ") },
    ],
  },
  { sleutel: "email", titel: "E-mail", icoon: "email", periode: "maand", hoortBij: precies("E-mail VDU"), binnenkort: true },
  // E-mail: op verzoek (1 december 2026) nog "Binnenkort beschikbaar" en geen link naar E-mail VDU. Haal
  // `binnenkort` weg om het blok weer naar die rapportage te laten linken.
  // De opzet bestaat nog niet; elke naam met het woord SEO of GEO telt.
  { sleutel: "seo-geo", titel: "SEO/GEO", icoon: "seo", periode: "maand", hoortBij: (naam) => /\b(seo|geo)\b/i.test(naam) },
];

const MAANDEN = [
  "januari",
  "februari",
  "maart",
  "april",
  "mei",
  "juni",
  "juli",
  "augustus",
  "september",
  "oktober",
  "november",
  "december",
];

/**
 * "Resultaten oktober 2026", "Resultaten Q3-2026" of "Resultaten t/m oktober 2026": de laatste volle
 * periode vóór de dag van de analyse (`dag` als JJJJ-MM-DD, Nederlandse kalender).
 */
export function periodeLabel(periode: RapportPeriode, dag: string): string {
  if (periode === "tot-en-met-week") {
    // De zondag vóór de dag van de analyse sluit de laatste volle week af (een analyse op maandag gaat over de week ervoor).
    const d = new Date(`${dag}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() || 7));
    const zondag = d.toISOString().slice(0, 10);
    return `Resultaten t/m week ${weekNummer(zondag)}`;
  }
  const jaar = Number(dag.slice(0, 4));
  const maand = Number(dag.slice(5, 7)); // 1–12
  if (periode === "kwartaal") {
    const kwartaal = Math.ceil(maand / 3) - 1; // het kwartaal ervoor, 0 = vorig jaar
    return kwartaal === 0 ? `Resultaten Q4-${jaar - 1}` : `Resultaten Q${kwartaal}-${jaar}`;
  }
  const vorige = maand === 1 ? { m: 12, j: jaar - 1 } : { m: maand - 1, j: jaar };
  const naam = `${MAANDEN[vorige.m - 1]} ${vorige.j}`;
  return periode === "tot-en-met-maand" ? `Resultaten t/m ${naam}` : `Resultaten ${naam}`;
}

interface Opzet {
  id: string;
  naam: string;
}

interface Regel {
  id: string;
  opzetId: string;
  laatsteAnalyse: { geanalyseerdOp: string } | null;
}

export interface RapportDeelStand {
  sleutel: string;
  titel: string;
  campagneId: string | null;
  href: string | null;
  label: string | null;
}

export interface RapportBlokStand extends RapportBlok {
  /** De helften met hun eigen link; leeg bij een gewoon blok. */
  delenStand: RapportDeelStand[];
  /** De analyse (campagne-id) waar het blok naartoe gaat; null als er nog geen analyse is. */
  campagneId: string | null;
  /** Waar het blok naartoe linkt; null = geen link ("Binnenkort beschikbaar"). */
  href: string | null;
  /** "Resultaten Q3-2026"; null zonder analyse. */
  label: string | null;
}

/** De meest recent geanalyseerde campagne van de opzetten die bij `hoortBij` horen, met link en periodelabel. */
function laatste(
  hoortBij: (naam: string) => boolean,
  periode: RapportPeriode,
  regels: readonly Regel[],
  opzetten: readonly Opzet[],
): { campagneId: string | null; href: string | null; label: string | null } {
  const ids = new Set(opzetten.filter((o) => hoortBij(o.naam)).map((o) => o.id));
  let beste: { id: string; op: string } | null = null;
  for (const r of regels) {
    if (!ids.has(r.opzetId) || !r.laatsteAnalyse) continue;
    if (!beste || r.laatsteAnalyse.geanalyseerdOp > beste.op) beste = { id: r.id, op: r.laatsteAnalyse.geanalyseerdOp };
  }
  if (!beste) return { campagneId: null, href: null, label: null };
  const dag = vandaagNL(new Date(beste.op));
  return {
    campagneId: beste.id,
    href: `/?tab=marketing-analyse&analyse=${encodeURIComponent(beste.id)}`,
    label: periodeLabel(periode, dag),
  };
}

/** Per blok (en per helft) de meest recent geanalyseerde campagne van zijn opzet(ten), met het periodelabel. */
export function rapportBlokken(regels: readonly Regel[], opzetten: readonly Opzet[]): RapportBlokStand[] {
  return RAPPORT_BLOKKEN.map((blok) => {
    if (blok.vasteLink) return { ...blok, delenStand: [], campagneId: null, href: blok.vasteLink.href, label: blok.vasteLink.label };
    if (blok.binnenkort) return { ...blok, delenStand: [], campagneId: null, href: null, label: null };
    if (blok.delen) {
      const delenStand = blok.delen.map((d) => ({ sleutel: d.sleutel, titel: d.titel, ...laatste(d.hoortBij, blok.periode, regels, opzetten) }));
      return { ...blok, delenStand, campagneId: null, href: null, label: null };
    }
    return { ...blok, delenStand: [], ...laatste(blok.hoortBij, blok.periode, regels, opzetten) };
  });
}
