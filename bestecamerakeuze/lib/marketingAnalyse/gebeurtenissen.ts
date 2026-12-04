import type { AdviesTabel, Gebeurtenis, GebeurtenisSoort, MaIdee, SamenvattingOnderdelen } from "@/lib/marketingAnalyse/types";

/**
 * Gebeurtenissen, de vaste regels van de samenvatting en de adviestabellen van een Campagne analyse
 * (2 december 2026): inlezen zonder dat een kapot veld de pagina breekt, en de gebeurtenissen per week
 * voor de grafiek "Verloop per week" op de samenvatting.
 */

const SOORTEN: readonly GebeurtenisSoort[] = ["campagne", "advertentie", "post", "email", "video", "budget", "pagina", "overig"];
const ADVIES_SOORTEN: readonly AdviesTabel["soort"][] = ["pagina", "doelgroep", "beeld", "tekst", "budget", "overig"];

/** Zoveel gebeurtenissen houdt het dashboard er hoogstens van over; de rest valt weg. */
export const MAX_GEBEURTENISSEN = 80;

const tekst = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);

/** De gebeurtenissen van een analyse: geldige datum en label, gesorteerd op datum, dubbele weg. */
export function leesGebeurtenissen(ruw: unknown): Gebeurtenis[] {
  if (!Array.isArray(ruw)) return [];
  const gezien = new Set<string>();
  const uit: Gebeurtenis[] = [];
  for (const g of ruw) {
    if (!g || typeof g !== "object") continue;
    const r = g as Record<string, unknown>;
    const datum = String(r.datum ?? "");
    const label = tekst(r.label);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || !label) continue;
    const sleutel = `${datum}|${label.toLowerCase()}`;
    if (gezien.has(sleutel)) continue;
    gezien.add(sleutel);
    const soort = SOORTEN.includes(r.soort as GebeurtenisSoort) ? (r.soort as GebeurtenisSoort) : undefined;
    const toelichting = tekst(r.toelichting);
    uit.push({ datum, label, ...(soort ? { soort } : {}), ...(toelichting ? { toelichting } : {}) });
  }
  return uit.sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, MAX_GEBEURTENISSEN);
}

/**
 * De vaste regels van de samenvatting; alleen als de vijf verplichte er (als tekst) zijn. `benchmark` (sinds
 * 4 december 2026) is optioneel, zodat oudere analyses hun vijf regels houden.
 */
export function leesOnderdelen(ruw: unknown): SamenvattingOnderdelen | null {
  if (!ruw || typeof ruw !== "object") return null;
  const r = ruw as Record<string, unknown>;
  const doel = tekst(r.doel);
  const knelpunt = tekst(r.knelpunt);
  const actie = tekst(r.actie);
  const budget = tekst(r.budget);
  const goed = tekst(r.goed);
  const benchmark = tekst(r.benchmark);
  return doel && knelpunt && actie && budget && goed ? { doel, ...(benchmark ? { benchmark } : {}), knelpunt, actie, budget, goed } : null;
}

/** De adviestabellen van een stap: met titel, kolommen en minstens één rij; cellen als tekst, getal of leeg. */
export function leesAdviezen(ruw: unknown): AdviesTabel[] {
  if (!Array.isArray(ruw)) return [];
  const cel = (x: unknown): string | number | null => (typeof x === "number" && Number.isFinite(x) ? x : typeof x === "string" ? x : null);
  const uit: AdviesTabel[] = [];
  for (const a of ruw) {
    if (!a || typeof a !== "object") continue;
    const r = a as Record<string, unknown>;
    const titel = tekst(r.titel);
    const kolommen = Array.isArray(r.kolommen) ? r.kolommen.map((k) => (typeof k === "string" ? k : String(k ?? ""))) : [];
    const rijen = Array.isArray(r.rijen) ? r.rijen.filter(Array.isArray).map((rij) => kolommen.map((_, i) => cel((rij as unknown[])[i]))) : [];
    if (!titel || kolommen.length === 0 || rijen.length === 0) continue;
    const soort = ADVIES_SOORTEN.includes(r.soort as AdviesTabel["soort"]) ? (r.soort as AdviesTabel["soort"]) : "overig";
    const uitleg = tekst(r.uitleg);
    const totaal = Array.isArray(r.totaal) ? kolommen.map((_, i) => cel((r.totaal as unknown[])[i])) : null;
    uit.push({ soort, titel, kolommen, rijen, ...(uitleg ? { uitleg } : {}), ...(totaal ? { totaal } : {}) });
  }
  return uit;
}

export interface WeekGebeurtenissen {
  /** De maandag van de week ("JJJJ-MM-DD"), gelijk aan de start van de staaf. */
  start: string;
  /** Volgnummer van de week met gebeurtenissen (1, 2, 3 …), voor het label op de lijn en de lijst eronder. */
  nr: number;
  items: Gebeurtenis[];
}

/**
 * Welke gebeurtenissen in welke week van de grafiek vallen: van de maandag t/m de zondag erna. Een gebeurtenis
 * buiten de weken van de grafiek valt weg. De weken zijn genummerd in volgorde van datum.
 */
export function gebeurtenissenPerWeek(weekStarts: readonly string[], gebeurtenissen: readonly Gebeurtenis[]): WeekGebeurtenissen[] {
  const DAG = 86_400_000;
  const perWeek = new Map<string, Gebeurtenis[]>();
  for (const g of gebeurtenissen) {
    const t = Date.parse(`${g.datum}T00:00:00Z`);
    const week = weekStarts.find((s) => {
      const b = Date.parse(`${s}T00:00:00Z`);
      return t >= b && t < b + 7 * DAG;
    });
    if (week) perWeek.set(week, [...(perWeek.get(week) ?? []), g]);
  }
  return weekStarts
    .filter((s) => perWeek.has(s))
    .map((start, i) => ({ start, nr: i + 1, items: perWeek.get(start)!.slice().sort((a, b) => a.datum.localeCompare(b.datum)) }));
}

/** Soorten die in de korte lijst onder "Verloop per week" alleen geteld worden ("4 posts"), niet met naam. */
const GETELDE_SOORTEN: readonly GebeurtenisSoort[] = ["post", "advertentie", "video"];
const TELWOORD: Partial<Record<GebeurtenisSoort, [string, string]>> = {
  post: ["post", "posts"],
  advertentie: ["advertentie", "advertenties"],
  video: ["video", "video's"],
};

export interface KorteWeek {
  /** Met naam: campagne, budget, e-mail, pagina, overig en gebeurtenissen zonder soort. */
  benoemd: Gebeurtenis[];
  /** Per getelde soort het aantal, in de volgorde van GETELDE_SOORTEN; bijv. "4 posts". */
  geteld: { soort: GebeurtenisSoort; tekst: string; items: Gebeurtenis[] }[];
}

/**
 * De korte regel per week onder "Verloop per week" (2 december 2026, op verzoek "veel simpeler"): de belangrijke
 * gebeurtenissen met naam, kleine dingen (posts, losse advertenties, video's) per soort geteld.
 */
export function korteWeek(items: readonly Gebeurtenis[]): KorteWeek {
  const benoemd = items.filter((g) => !g.soort || !GETELDE_SOORTEN.includes(g.soort));
  const geteld = GETELDE_SOORTEN.flatMap((soort) => {
    const van = items.filter((g) => g.soort === soort);
    if (van.length === 0) return [];
    const [een, meer] = TELWOORD[soort]!;
    return [{ soort, tekst: `${van.length} ${van.length === 1 ? een : meer}`, items: van }];
  });
  return { benoemd, geteld };
}

/** Het korte label boven een lijn in een stapgrafiek: het eerste label, en "+n" als er meer in hetzelfde punt vallen. */
export function kortGebeurtenisLabel(labels: readonly string[], max = 28): string {
  if (labels.length === 0) return "";
  const eerste = labels[0].length > max ? `${labels[0].slice(0, max - 1)}…` : labels[0];
  return labels.length > 1 ? `${eerste} +${labels.length - 1}` : eerste;
}

const INSPANNING: readonly NonNullable<MaIdee["inspanning"]>[] = ["laag", "middel", "hoog"];

/** De ideeën buiten de campagne (2 december 2026): met titel en toelichting, hoogstens acht. */
export function leesIdeeen(ruw: unknown): MaIdee[] {
  if (!Array.isArray(ruw)) return [];
  const uit: MaIdee[] = [];
  for (const i of ruw) {
    if (!i || typeof i !== "object") continue;
    const r = i as Record<string, unknown>;
    const titel = tekst(r.titel);
    const toelichting = tekst(r.toelichting);
    if (!titel || !toelichting) continue;
    const middel = tekst(r.middel);
    const effect = tekst(r.effect);
    const inspanning = INSPANNING.includes(r.inspanning as NonNullable<MaIdee["inspanning"]>) ? (r.inspanning as MaIdee["inspanning"]) : undefined;
    uit.push({ titel, toelichting, ...(middel ? { middel } : {}), ...(inspanning ? { inspanning } : {}), ...(effect ? { effect } : {}) });
  }
  return uit.slice(0, 8);
}
