/**
 * De scorekaartjes en de verloopgrafiek op de samenvatting van een rapportage (HRM VDU, HRM PGZ, E-mail VDU), in de
 * opmaak van de samenvatting van een Campagne analyse (1 december 2026, op verzoek). Een rapportage heeft geen
 * doel, budget of campagnepagina; de kaartjes komen daarom uit de kerncijfers van de stappen zelf, en het mini
 * grafiekje uit een maand- of weekgrafiek van de analyse met dezelfde naam. Puur rekenwerk, zonder React.
 */

import { maandLang, maandNaam, weekKort, weekLang } from "@/lib/marketingAnalyse/periodeLabels";
import type { AnalyseTab } from "@/lib/marketingAnalyse/rekenen";
import type { Grafiek, Kerncijfer } from "@/lib/marketingAnalyse/types";

export const RAPPORTAGE_KAARTJES = 5;
/** Per opzet onthouden, want elke rapportage heeft andere cijfers. */
export const rapportageKaartjesSleutel = (campagneId: string) => `rapportage-scorekaartjes:${campagneId}`;

export type Korrel = "maand" | "week";

export interface Reeks {
  korrel: Korrel;
  /** "JJJJ-MM" of de maandag "JJJJ-MM-DD". */
  x: string[];
  waarden: (number | null)[];
}

export interface RapportageKaart {
  /** Stabiel binnen een analyse: `<stap>#<plek>`. */
  id: string;
  /** Het label op het kaartje (bij een cijfer buiten de eerste stap met de naam van de stap ervoor). */
  label: string;
  cijfer: Kerncijfer & { waarde: number };
  tab: AnalyseTab;
  reeks: Reeks | null;
  /** De reeks per korrel (8 december 2026): de schakelaar Week / Maand op de samenvatting kiest er een. */
  perKorrel: Record<Korrel, Reeks | null>;
}

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const MAAND = /^\d{4}-\d{2}$/;
const DAG = /^\d{4}-\d{2}-\d{2}$/;
const STOP = new Set(["via", "op", "de", "het", "een", "per", "sinds", "en", "van", "in", "t/m", "tot", "met", "maand", "week", "deze", "vorige", "totaal"]);

/** De woorden die zeggen wát er geteld wordt: zonder maanden, jaartallen, periodewoorden en lidwoorden. */
export function kernwoorden(tekst: string): Set<string> {
  return new Set(
    tekst
      .toLowerCase()
      .replace(/[():,·]/g, " ")
      .split(/\s+/)
      .filter((w) => w && !STOP.has(w) && !MAANDEN.includes(w) && !/^\d+$/.test(w)),
  );
}

/**
 * "Leads via social media oktober" → "Leads via social media"; sinds het weekrapport (8 december 2026) ook "Uitgaven
 * week 49", "Uitgaven vorige week" en "Uitgaven wk 49" → "Uitgaven". "Uitgaven sinds 1 januari" blijft staan.
 */
export function zonderPeriode(label: string): string {
  if (/\bsinds\b|\bt\/m\b/i.test(label)) return label;
  const uit = label
    .replace(new RegExp(`\\s+(${MAANDEN.join("|")})(\\s+\\d{4})?$`, "i"), "")
    .replace(/\s+(\(?(in\s+)?(de\s+)?(vorige\s+week|deze\s+week|focusweek|(week|wk)\.?\s*\d{1,2}(\s+\d{4})?)\)?)$/i, "")
    .trim();
  return uit || label;
}

function korrelVan(x: readonly string[]): Korrel | null {
  if (x.length >= 2 && x.every((d) => MAAND.test(d))) return "maand";
  if (x.length >= 2 && x.every((d) => DAG.test(d))) return "week";
  return null;
}

const TOTAAL_REEKS = /^(groep|totaal|hele groep|alle)$/i;

/**
 * Eén reeks uit een grafiek: de reeks "Groep" of "Totaal" als die er is, anders de som van de reeksen. Een lijn
 * zonder totaalreeks is een verhouding per onderdeel (kosten per lead per bedrijf): die tellen we niet op.
 */
export function reeksUitGrafiek(g: Grafiek): Reeks | null {
  const korrel = korrelVan(g.x);
  if (!korrel || g.reeksen.length === 0) return null;
  const totaal = g.reeksen.find((r) => TOTAAL_REEKS.test(r.naam.trim()));
  if (totaal) return { korrel, x: [...g.x], waarden: g.x.map((_, i) => totaal.waarden[i] ?? null) };
  if (g.type === "lijn" && g.reeksen.length > 1) return null;
  const waarden = g.x.map((_, i) => {
    let som: number | null = null;
    for (const r of g.reeksen) {
      const w = r.waarden[i];
      if (typeof w === "number" && Number.isFinite(w)) som = (som ?? 0) + w;
    }
    return som;
  });
  return { korrel, x: [...g.x], waarden };
}

/**
 * De grafiek die bij een kerncijfer hoort: de grafiek met dezelfde kernwoorden in de titel ("Kosten per lead
 * oktober" ↔ "Kosten per lead per maand"). Eerst in de eigen stap, dan in de andere; een maandreeks gaat voor een
 * weekreeks, want een rapportage loopt per maand. Het eerste woord moet gelijk zijn, zodat "Leads" niet bij
 * "Kosten per lead" terechtkomt.
 */
export function reeksVoor(label: string, eigen: readonly Grafiek[], andere: readonly Grafiek[], alleen?: Korrel): Reeks | null {
  const woorden = kernwoorden(label);
  const eerste = label.toLowerCase().split(/\s+/)[0];
  if (woorden.size === 0) return null;
  let beste: { reeks: Reeks; score: number } | null = null;
  const kandidaten = [...eigen.map((g) => ({ g, eigen: true })), ...andere.map((g) => ({ g, eigen: false }))];
  for (const { g, eigen: inEigen } of kandidaten) {
    if (g.titel.toLowerCase().split(/\s+/)[0] !== eerste) continue;
    const titel = kernwoorden(g.titel);
    const gedeeld = [...woorden].filter((w) => titel.has(w)).length;
    if (gedeeld === 0) continue;
    const reeks = reeksUitGrafiek(g);
    if (!reeks || (alleen && reeks.korrel !== alleen)) continue;
    const score = gedeeld / new Set([...woorden, ...titel]).size + (reeks.korrel === "maand" ? 0.5 : 0) + (inEigen ? 0.25 : 0);
    if (!beste || score > beste.score) beste = { reeks, score };
  }
  return beste?.reeks ?? null;
}

const metGetal = (c: Kerncijfer): c is Kerncijfer & { waarde: number } =>
  c.eenheid !== "tekst" && typeof c.waarde === "number" && Number.isFinite(c.waarde);

/** Het label op het kaartje: een cijfer uit een latere stap krijgt de naam van die stap ervoor, als het die nog niet noemt. */
function kaartLabel(c: Kerncijfer, tab: AnalyseTab, eersteStap: boolean): string {
  if (eersteStap) return c.label;
  const stap = kernwoorden(tab.naam);
  const eigen = kernwoorden(c.label);
  if ([...stap].some((w) => eigen.has(w))) return c.label;
  return `${tab.naam}: ${c.label.charAt(0).toLowerCase()}${c.label.slice(1)}`;
}

/** Alle cijfers die als kaartje kunnen staan, in de volgorde van de stappen. */
export function rapportageKaarten(tabs: readonly AnalyseTab[]): RapportageKaart[] {
  const alleGrafieken = tabs.flatMap((t) => t.secties.flatMap((s) => s.grafieken ?? []));
  const uit: RapportageKaart[] = [];
  tabs.forEach((tab, ti) => {
    const eigen = tab.secties.flatMap((s) => s.grafieken ?? []);
    const andere = alleGrafieken.filter((g) => !eigen.includes(g));
    tab.secties
      .flatMap((s) => s.kerncijfers ?? [])
      .forEach((c, i) => {
        if (!metGetal(c)) return;
        uit.push({
          id: `${tab.sleutel}#${i}`,
          label: kaartLabel(c, tab, ti === 0),
          cijfer: c,
          tab,
          reeks: reeksVoor(c.label, eigen, andere),
          perKorrel: { week: reeksVoor(c.label, eigen, andere, "week"), maand: reeksVoor(c.label, eigen, andere, "maand") },
        });
      });
  });
  return uit;
}

/** Hetzelfde getal onder een andere naam (Uitgaven oktober op het overzicht en bij Investering) telt één keer. */
const dubbelSleutel = (k: RapportageKaart) => `${k.cijfer.eenheid}|${k.cijfer.waarde}`;

/**
 * De standaard: alle cijfers van de eerste stap (bij een rapportage het overzicht), aangevuld met het hoofdcijfer
 * van elke volgende stap, zonder hetzelfde getal twee keer; hoogstens vijf.
 */
export function standaardRapportageKaarten(kaarten: readonly RapportageKaart[], tabs: readonly AnalyseTab[]): string[] {
  const eerste = tabs[0]?.sleutel;
  const kandidaten = [
    ...kaarten.filter((k) => k.tab.sleutel === eerste),
    ...tabs.slice(1).flatMap((t) => kaarten.filter((k) => k.tab.sleutel === t.sleutel).slice(0, 1)),
    ...kaarten,
  ];
  const gezien = new Set<string>();
  const ids: string[] = [];
  for (const k of kandidaten) {
    if (ids.length >= RAPPORTAGE_KAARTJES) break;
    if (ids.includes(k.id) || gezien.has(dubbelSleutel(k))) continue;
    gezien.add(dubbelSleutel(k));
    ids.push(k.id);
  }
  return ids;
}

/** De opgeslagen keuze terug: alleen cijfers die in deze versie bestaan, hoogstens vijf; anders de standaard. */
export function leesRapportageKeuze(tekst: string | null | undefined, kaarten: readonly RapportageKaart[], standaard: string[]): string[] {
  try {
    const data: unknown = tekst ? JSON.parse(tekst) : null;
    if (Array.isArray(data)) {
      const bestaand = new Set(kaarten.map((k) => k.id));
      const ok = [...new Set(data.filter((x): x is string => typeof x === "string" && bestaand.has(x)))].slice(0, RAPPORTAGE_KAARTJES);
      if (ok.length > 0) return ok;
    }
  } catch {
    // Kapotte opslag: de standaard.
  }
  return standaard;
}

export interface VerloopPunt {
  x: string;
  a: number | null;
  b: number | null;
}

export interface Verloop {
  korrel: Korrel;
  a: { naam: string; eenheid: "euro" | "aantal" };
  b: { naam: string; eenheid: "euro" | "aantal" } | null;
  punten: VerloopPunt[];
}

const eenheidVan = (k: RapportageKaart): "euro" | "aantal" => (k.cijfer.eenheid === "euro" ? "euro" : "aantal");

/** Welke korrels het verloop kan tonen: de schakelaar Week / Maand staat er alleen als het er twee zijn. */
export function verloopKorrels(kaarten: readonly RapportageKaart[], standaard: readonly string[]): Korrel[] {
  return (["week", "maand"] as const).filter((k) => verloopVan(kaarten, standaard, k) !== null);
}

/**
 * De verloopgrafiek onder de kaartjes: de eerste twee standaardcijfers met een optelbare reeks (een staafgrafiek)
 * in dezelfde korrel, met elk een eigen schaal, zoals sessies en leads bij een Campagne analyse. Bij HRM zijn
 * dat de uitgaven en de leads via social media. Sinds 8 december 2026 (verzoek van de eigenaar) kies je de korrel
 * met een schakelaar Week / Maand; standaard per week (`korrel` weglaten = eerst week, anders maand).
 */
export function verloopVan(kaarten: readonly RapportageKaart[], standaard: readonly string[], korrel?: Korrel): Verloop | null {
  if (!korrel) return verloopVan(kaarten, standaard, "week") ?? verloopVan(kaarten, standaard, "maand");
  const reeksVan = (k: RapportageKaart) => k.perKorrel?.[korrel] ?? (k.reeks?.korrel === korrel ? k.reeks : null);
  const opVolgorde = [...standaard.map((id) => kaarten.find((k) => k.id === id)), ...kaarten].filter(
    (k): k is RapportageKaart => !!k && !!reeksVan(k) && k.cijfer.eenheid !== "procent" && !/per\s/i.test(k.cijfer.label),
  );
  const eerste = opVolgorde[0];
  const eersteReeks = eerste ? reeksVan(eerste) : null;
  if (!eerste || !eersteReeks) return null;
  const tweede =
    opVolgorde.find((k) => k !== eerste && k.cijfer.eenheid !== eerste.cijfer.eenheid) ??
    opVolgorde.find((k) => k !== eerste && zonderPeriode(k.cijfer.label) !== zonderPeriode(eerste.cijfer.label));
  const tweedeReeks = tweede ? reeksVan(tweede) : null;
  const x = [...new Set([...eersteReeks.x, ...(tweedeReeks?.x ?? [])])].sort();
  const waarde = (r: Reeks | null | undefined, d: string) => {
    if (!r) return null;
    const i = r.x.indexOf(d);
    return i < 0 ? null : (r.waarden[i] ?? null);
  };
  return {
    korrel,
    a: { naam: zonderPeriode(eerste.cijfer.label), eenheid: eenheidVan(eerste) },
    b: tweede ? { naam: zonderPeriode(tweede.cijfer.label), eenheid: eenheidVan(tweede) } : null,
    punten: x.map((d) => ({ x: d, a: waarde(eersteReeks, d), b: waarde(tweedeReeks, d) })),
  };
}

/**
 * Het label op de as. Sinds 2 december 2026 (verzoek van de eigenaar): een maand bij naam ("2026-10" → "oktober"),
 * een week als weeknummer ("2026-10-05" → "wk 41").
 */
export function xLabel(x: string, korrel: Korrel): string {
  return korrel === "maand" ? maandNaam(x) : weekKort(x);
}

/** Hetzelfde voluit, voor de tooltip: "oktober 2026" of "Week 41 · 5–11 okt 2026". */
export function xLabelLang(x: string, korrel: Korrel): string {
  return korrel === "maand" ? maandLang(x) : weekLang(x);
}
