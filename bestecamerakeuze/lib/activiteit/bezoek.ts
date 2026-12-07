/**
 * Paginabezoeken (7 december 2026, op verzoek van de eigenaar): wat er gemeten wordt en hoe een
 * bezoek wordt afgebakend. Geen React en geen database, zodat de meter in de browser
 * (`components/activiteit/BezoekMeter.tsx`) en de route (`app/api/activiteit/route.ts`) dezelfde
 * regels gebruiken. Getest in `bezoek.test.ts`.
 *
 * - Een **bezoek** is één pagina met één subtabblad. Een andere pagina of een ander subtabblad
 *   begint een nieuw bezoek, net als terugkomen na een half uur zonder activiteit.
 * - **Actieve tijd** telt alleen als het dashboard in beeld is (zichtbaar tabblad) en er in de
 *   laatste vijf minuten met muis of toetsenbord iets gebeurde. Op de achtergrond of onbeheerd
 *   stopt de klok. Keuze van de eigenaar: alleen actieve tijd.
 * - **Subtabbladen** staan in de URL. Alleen de parameters hieronder tellen; filters, periodes en
 *   zoektermen worden nooit bewaard. Een nieuw subtabblad dat in de URL staat = één regel hier.
 */

/** Per pagina de URL-parameters die het subtabblad aanwijzen, in volgorde. */
export const SUBTABBLAD_PARAMETERS: Readonly<Record<string, readonly string[]>> = {
  // KPI's Google Analytics: één tab per website.
  "kpi-2027": ["kpisite"],
  // KPI's social media: één tab per merk.
  "kpi-2027-social": ["kpimerk"],
  // Rapportages en de resultatenpagina's van AI analyses: welke analyse en welke stap.
  "marketing-analyse": ["analyse", "mtab"],
};

/** Na zoveel tijd zonder muis of toetsenbord telt een open pagina niet meer als actief. */
export const INACTIEF_NA_MS = 5 * 60 * 1000;

/** Wie na zoveel tijd zonder actieve seconde terugkomt, begint een nieuw bezoek. */
export const NIEUW_BEZOEK_NA_MS = 30 * 60 * 1000;

/** Hoe vaak een lopend bezoek wordt bijgewerkt (en bij wisselen, wegklikken en sluiten meteen). */
export const BEWAAR_ELKE_MS = 60 * 1000;

/** Een bezoek korter dan dit (doorklikken) wordt niet bewaard. */
export const MIN_ACTIEVE_SECONDEN = 2;

/** Eén tik van de klok telt hoogstens zoveel: een laptop die slaapt, telt niet mee. */
export const MAX_TIK_MS = 5000;

const MAX_WAARDE = 120;

export type BezoekDetails = Record<string, string>;

/** De subtabbladparameters van deze pagina uit de zoekregel (alleen die van de lijst). */
export function detailsVoor(pagina: string, zoek: string | URLSearchParams): BezoekDetails {
  const params = typeof zoek === "string" ? new URLSearchParams(zoek) : zoek;
  const details: BezoekDetails = {};
  for (const sleutel of SUBTABBLAD_PARAMETERS[pagina] ?? []) {
    const waarde = params.get(sleutel)?.trim();
    if (waarde) details[sleutel] = waarde.slice(0, MAX_WAARDE);
  }
  return details;
}

/** Dezelfde pagina met hetzelfde subtabblad? */
export function zelfdeBezoek(
  a: { pagina: string; details: BezoekDetails },
  b: { pagina: string; details: BezoekDetails },
): boolean {
  return a.pagina === b.pagina && JSON.stringify(a.details) === JSON.stringify(b.details);
}

/**
 * Hoeveel milliseconden van deze tik meetellen als actieve tijd.
 *
 * @param sindsVorigeTik tijd sinds de vorige tik
 * @param zichtbaar of het dashboard in beeld is
 * @param sindsInteractie tijd sinds de laatste muis- of toetsenbordactie
 */
export function actieveMs(sindsVorigeTik: number, zichtbaar: boolean, sindsInteractie: number): number {
  if (!zichtbaar || sindsInteractie >= INACTIEF_NA_MS || sindsVorigeTik <= 0) return 0;
  return Math.min(sindsVorigeTik, MAX_TIK_MS);
}

/** Wat de browser per bezoek naar `/api/activiteit` stuurt. */
export interface BezoekInvoer {
  id: string;
  pagina: string;
  details: BezoekDetails;
  begonnenOp: string;
  laatstActiefOp: string;
  actieveSeconden: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGINA = /^[a-z0-9-]{1,40}$/;

function geldigMoment(waarde: unknown, nu: number): string | null {
  if (typeof waarde !== "string") return null;
  const ms = Date.parse(waarde);
  // Niet verder dan vijf minuten in de toekomst (klok van de browser) en niet ouder dan twee dagen.
  if (Number.isNaN(ms) || ms > nu + 5 * 60 * 1000 || ms < nu - 2 * 24 * 3600 * 1000) return null;
  return new Date(ms).toISOString();
}

/** Controleert wat de browser stuurt; null als het niet klopt. */
export function leesBezoekInvoer(body: unknown, nu: number = Date.now()): BezoekInvoer | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (typeof b.id !== "string" || !UUID.test(b.id)) return null;
  if (typeof b.pagina !== "string" || !PAGINA.test(b.pagina)) return null;

  const toegestaan = SUBTABBLAD_PARAMETERS[b.pagina] ?? [];
  const details: BezoekDetails = {};
  if (b.details && typeof b.details === "object") {
    for (const [sleutel, waarde] of Object.entries(b.details as Record<string, unknown>)) {
      if (!toegestaan.includes(sleutel) || typeof waarde !== "string" || !waarde.trim()) continue;
      details[sleutel] = waarde.trim().slice(0, MAX_WAARDE);
    }
  }

  const begonnenOp = geldigMoment(b.begonnenOp, nu);
  const laatstActiefOp = geldigMoment(b.laatstActiefOp, nu);
  if (!begonnenOp || !laatstActiefOp || laatstActiefOp < begonnenOp) return null;

  const sec = b.actieveSeconden;
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 0) return null;
  // Nooit meer actieve tijd dan er tussen begin en laatste activiteit zat (plus één tik speling).
  const ruimte = Math.ceil((Date.parse(laatstActiefOp) - Date.parse(begonnenOp)) / 1000) + 5;
  const actieveSeconden = Math.min(Math.round(sec), ruimte, 86400);

  return { id: b.id.toLowerCase(), pagina: b.pagina, details, begonnenOp, laatstActiefOp, actieveSeconden };
}
