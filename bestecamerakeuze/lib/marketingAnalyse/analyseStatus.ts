/**
 * De pagina Status (11 december 2026, op verzoek): per analyse een balletje per gepland moment.
 * Grijs = gepland (of nog bezig), groen = gelukt, rood = mislukt of niet gelukt binnen de tijd.
 *
 * Het schema (besluit van de eigenaar):
 * - **Zondag** 12:00, 17:30 en 23:00: de analysereeks (alle analyses die aan de beurt zijn, één keer per reeks).
 * - **Maandag** 06:00: de HRM-weekrapporten.
 * - **Elke nacht**: de cijferupdate van de live campagne-analyses (cron, zonder Claude).
 * - **Woensdag en vrijdag** ochtend: nieuwe campagnes zoeken (campagnevoorstellen).
 *
 * Puur rekenwerk, getest; de route leest de tabellen en de component tekent.
 */

export type Kleur = "grijs" | "groen" | "rood";

const DAG_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const datum = (t: number) => new Date(t).toISOString().slice(0, 10);
export const plusDagen = (d: string, n: number) => datum(ms(d) + n * DAG_MS);
/** 1 = maandag … 7 = zondag. */
export const isoDag = (d: string) => ((new Date(ms(d)).getUTCDay() + 6) % 7) + 1;

/** De laatste `aantal` dagen met deze weekdag(en) t/m vandaag, plus de eerstvolgende erna; oud → nieuw. */
export function dagenRond(vandaag: string, weekdagen: number[], aantal: number): string[] {
  const verleden: string[] = [];
  for (let d = vandaag; verleden.length < aantal; d = plusDagen(d, -1)) if (weekdagen.includes(isoDag(d))) verleden.push(d);
  let volgende = plusDagen(vandaag, 1);
  while (!weekdagen.includes(isoDag(volgende))) volgende = plusDagen(volgende, 1);
  return [...verleden.reverse(), volgende];
}

/** Uur:minuut in Nederland, als "HH:MM". */
export function tijdInNederland(nu: Date): string {
  return new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit", hour12: false }).format(nu);
}

export interface ReeksCel {
  status: "gepland" | "bezig" | "klaar" | "mislukt";
  pogingen: number;
  fout?: string | null;
  versie?: number | null;
}

/**
 * De kleur van een analyse in de reeks van `reeksDatum`. Wat na de laatste run nog niet klaar is, is rood, ook als de
 * run zelf stopte voordat hij dat kon opschrijven: zondag na maandag 08:00, HRM (maandag 06:00) na 12:00.
 */
export function reeksKleur(cel: ReeksCel | null, reeksDatum: string, soort: "zondag" | "hrm", vandaag: string, tijd: string): Kleur | null {
  const voorbij = soort === "zondag"
    ? vandaag > plusDagen(reeksDatum, 1) || (vandaag === plusDagen(reeksDatum, 1) && tijd >= "08:00")
    : vandaag > reeksDatum || (vandaag === reeksDatum && tijd >= "12:00");
  if (!cel) return reeksDatum >= vandaag && !voorbij ? "grijs" : null;
  if (cel.status === "klaar") return "groen";
  if (cel.status === "mislukt") return "rood";
  return voorbij ? "rood" : "grijs";
}

export function reeksUitleg(cel: ReeksCel | null, kleur: Kleur | null, verwacht: boolean): string {
  if (!cel) return verwacht ? "Gepland: deze analyse is dan aan de beurt." : "Niet aan de beurt.";
  if (cel.status === "klaar") return `Gelukt${cel.versie ? `: versie ${cel.versie}` : ""}${cel.pogingen > 1 ? ` (poging ${cel.pogingen})` : ""}.`;
  const fout = cel.fout ? ` ${cel.fout}` : "";
  if (kleur === "rood") return `Niet gelukt${cel.pogingen ? ` na ${cel.pogingen} poging${cel.pogingen === 1 ? "" : "en"}` : ""}.${fout}`;
  if (cel.status === "bezig") return `Bezig (poging ${cel.pogingen}).${fout}`;
  return cel.pogingen ? `Gepland voor de volgende run (${cel.pogingen} poging${cel.pogingen === 1 ? "" : "en"} gedaan).${fout}` : "Gepland.";
}

export interface CijferCel {
  status: "klaar" | "deels" | "mislukt" | "niet-nodig";
  tot?: string | null;
  melding?: string | null;
}

/** De nachtelijke cijferupdate draait rond 05:45; daarvóór is vandaag nog gepland. */
export function cijferKleur(cel: CijferCel | null, dag: string, vandaag: string, tijd: string): Kleur | null {
  if (!cel) return dag > vandaag || (dag === vandaag && tijd < "07:00") ? "grijs" : null;
  if (cel.status === "klaar" || cel.status === "niet-nodig") return "groen";
  return "rood";
}

export function cijferUitleg(cel: CijferCel | null, kleur: Kleur | null): string {
  if (!cel) return kleur === "grijs" ? "Gepland: de cijfers worden vannacht bijgewerkt." : "Niet bijgewerkt (geen live analyse of niet gedraaid).";
  if (cel.status === "niet-nodig") return "Niets bij te werken: de analyse was al bij.";
  if (cel.status === "klaar") return `Bijgewerkt t/m ${cel.tot ?? "?"}.`;
  if (cel.status === "deels") return `Deels bijgewerkt t/m ${cel.tot ?? "?"}. ${cel.melding ?? ""}`.trim();
  return `Mislukt. ${cel.melding ?? ""}`.trim();
}

/** Campagnevoorstellen (woensdag en vrijdag in de ochtend): gelukt als er die dag een zoekronde is opgeslagen. */
export function voorstelKleur(gezocht: boolean, dag: string, vandaag: string, tijd: string): Kleur {
  if (gezocht) return "groen";
  return dag > vandaag || (dag === vandaag && tijd < "12:00") ? "grijs" : "rood";
}

// ---------------------------------------------------------------------------
// Het antwoord van /api/marketing-analyse/status
// ---------------------------------------------------------------------------

export interface StatusCel {
  kleur: Kleur | null;
  uitleg: string;
}
export interface StatusRegel {
  id: string;
  naam: string;
  opzet: string | null;
  cellen: Record<string, StatusCel>;
}
export interface StatusRun {
  moment: string;
  gestartOp: string;
  klaarOp: string | null;
  openBijStart: number;
}
export interface StatusAntwoord {
  vandaag: string;
  tijd: string;
  zondag: { dagen: string[]; runs: Record<string, StatusRun[]>; regels: StatusRegel[] };
  hrm: { dagen: string[]; runs: Record<string, StatusRun[]>; regels: StatusRegel[] };
  cijfers: { dagen: string[]; regels: StatusRegel[] };
  voorstellen: { dagen: string[]; cellen: Record<string, StatusCel> };
  fouten: string[];
}
