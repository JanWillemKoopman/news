/**
 * De takenlijst op de samenvatting van een analyse (2 december 2026, op verzoek van de eigenaar). Vervangt het blok
 * "Verbeteren en aanpassen" met vinkjes: een tabel met per regel een taak, wie en een deadline, aan te vullen met +
 * en weg te halen met −. Puur rekenwerk, zonder React of database (getest in `taken.test.ts`).
 *
 * De lijst hoort bij de **campagne**, niet bij één versie: wie en deadline mogen niet elke week verdwijnen als er een
 * nieuwe analyse komt. De AI-taken komen uit de nieuwste versie (`aiTaken`): eerst wat de samenvatting voorstelt
 * (Nu direct, dan Volgende keer), dan de acties van elke stap in funnelvolgorde, zonder dubbelingen. De route
 * `/api/marketing-analyse/taken` zet ze één keer in de tabel; een AI-taak die niemand heeft aangepast vervalt zodra er
 * een nieuwere versie is, een aangepaste blijft staan.
 */

import { tabbladenVoor } from "@/lib/marketingAnalyse/rekenen";
import { verbeterKolommen } from "@/lib/marketingAnalyse/terugblik";
import type { MaResultaat, Prioriteit } from "@/lib/marketingAnalyse/types";

export interface AiTaak {
  /** Vast per versie: `geheel-<plek>` (gelijk aan het oude vinkje) of `stap-<sectie>-<plek>`. */
  sleutel: string;
  taak: string;
  toelichting: string;
  /** Waar de taak vandaan komt: "Nu direct", "Volgende keer" of de naam van de stap. */
  herkomst: string;
  prioriteit: Prioriteit | null;
}

/** Een taak zoals het dashboard hem toont (een rij uit `marketing_analyse_taken`). */
export interface MaTaak {
  id: string;
  taak: string;
  wie: string;
  /** "JJJJ-MM-DD" of null. */
  deadline: string | null;
  bron: "ai" | "eigen";
  herkomst: string | null;
  toelichting: string | null;
  /** Bij een AI-taak: de versie waaruit hij komt. */
  aiVersie: number | null;
  volgorde: number;
  aangemaaktOp: string;
  /** Afgevinkt als voltooid (migratie 0067); de tekst staat dan doorgestreept. */
  klaar: boolean;
}

const MAX_TAKEN = 40;

/** Vergelijkingssleutel voor dubbelingen: alleen letters en cijfers, zonder hoofdletters, accenten en spaties. */
export function taakSleutel(tekst: string): string {
  return tekst
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Alle taken die de analyse aanbeveelt, in de volgorde van de tabel: de overkoepelende acties van de samenvatting
 * (Nu direct, Volgende keer), dan de acties van elke stap. Een stapactie met dezelfde titel als een eerdere taak
 * staat er één keer.
 */
export function aiTaken(r: Pick<MaResultaat, "formaat" | "secties" | "aanbevelingen">, opties: { rapportage: boolean }): AiTaak[] {
  const taken: AiTaak[] = [];
  const gezien = new Set<string>();
  const voegToe = (t: AiTaak) => {
    const titel = t.taak.trim();
    if (!titel) return;
    const k = taakSleutel(titel);
    if (gezien.has(k)) return;
    gezien.add(k);
    taken.push({ ...t, taak: titel, toelichting: t.toelichting.trim() });
  };

  const { nu, later } = verbeterKolommen(r.aanbevelingen);
  for (const a of nu) voegToe({ sleutel: a.sleutel, taak: a.titel, toelichting: a.toelichting ?? "", herkomst: "Nu direct", prioriteit: a.prioriteit ?? null });
  for (const a of later) voegToe({ sleutel: a.sleutel, taak: a.titel, toelichting: a.toelichting ?? "", herkomst: "Volgende keer", prioriteit: a.prioriteit ?? null });

  // De stappen in funnelvolgorde; de plek van de sectie in de opgeslagen lijst maakt de sleutel vast.
  const plekVan = new Map((r.secties ?? []).map((s, i) => [s, i]));
  const tabs = tabbladenVoor({ formaat: r.formaat, secties: r.secties ?? [] }, { rapportage: opties.rapportage, bedrijven: null });
  for (const tab of tabs) {
    for (const s of tab.secties) {
      const plek = plekVan.get(s);
      if (plek === undefined) continue;
      (s.acties ?? []).forEach((a, i) =>
        voegToe({
          sleutel: `stap-${plek}-${i}`,
          taak: a.titel ?? "",
          toelichting: a.toelichting ?? "",
          herkomst: tab.naam,
          prioriteit: a.prioriteit ?? null,
        }),
      );
    }
  }
  return taken.slice(0, MAX_TAKEN);
}

/**
 * De volgorde in de tabel: bovenaan de AI-taken van de nieuwste versie in hun eigen volgorde (wat de analyse nu
 * voorstelt), daarna de rest (eigen taken en aangepaste AI-taken van eerdere versies) in de volgorde waarin ze
 * erbij kwamen.
 */
export function sorteerTaken(taken: readonly MaTaak[], nieuwsteVersie: number | null): MaTaak[] {
  const nieuw = (t: MaTaak) => t.bron === "ai" && nieuwsteVersie !== null && t.aiVersie === nieuwsteVersie;
  return [...taken].sort((a, b) => {
    const na = nieuw(a) ? 0 : 1;
    const nb = nieuw(b) ? 0 : 1;
    if (na !== nb) return na - nb;
    if (na === 0 && a.volgorde !== b.volgorde) return a.volgorde - b.volgorde;
    if (a.aangemaaktOp !== b.aangemaaktOp) return a.aangemaaktOp < b.aangemaaktOp ? -1 : 1;
    return a.volgorde - b.volgorde;
  });
}

const MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MAAND_NAMEN: Record<string, number> = {
  januari: 1, jan: 1, februari: 2, feb: 2, maart: 3, mrt: 3, mar: 3, april: 4, apr: 4, mei: 5, may: 5, juni: 6, jun: 6,
  juli: 7, jul: 7, augustus: 8, aug: 8, september: 9, sep: 9, sept: 9, oktober: 10, okt: 10, oct: 10, november: 11, nov: 11,
  december: 12, dec: 12,
};

function geldig(j: number, m: number, d: number): string | null {
  if (!Number.isInteger(j) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (j < 2000 || j > 2100 || m < 1 || m > 12 || d < 1) return null;
  const dt = new Date(Date.UTC(j, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${j}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Twee cijfers als jaar: "26" is 2026. */
const jaarVan = (s: string | undefined, standaard: number) => (s === undefined ? standaard : s.length === 2 ? 2000 + Number(s) : Number(s));

/**
 * Een getypte datum lezen, op z'n Nederlands: "12-12-2026", "12/12/26", "12-12" (dit jaar), "12 dec", "12 december
 * 2026" of "2026-12-12". Leeg geeft "" (geen deadline); iets onleesbaars null.
 */
export function leesGetypteDatum(invoer: string, vandaag: string): string | null | "" {
  const t = invoer.trim().toLowerCase().replace(/\.$/, "");
  if (!t) return "";
  const ditJaar = Number(vandaag.slice(0, 4));
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return geldig(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.\s](\d{1,2})(?:[-/.\s](\d{2}|\d{4}))?$/.exec(t);
  if (m) return geldig(jaarVan(m[3], ditJaar), Number(m[2]), Number(m[1]));
  m = /^(?:[a-z]{2,3}\.?\s+)?(\d{1,2})\s+([a-z]+)\.?(?:\s+(\d{2}|\d{4}))?$/.exec(t);
  if (m && MAAND_NAMEN[m[2]]) return geldig(jaarVan(m[3], ditJaar), MAAND_NAMEN[m[2]], Number(m[1]));
  return null;
}

/** "2026-12-12" → "12-12-2026": zo staat een deadline in het veld, makkelijk te overtypen. */
export function datumInVeld(iso: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
}

/** "2026-12-12" → "za 12 dec": de korte vorm naast het veld. */
export function datumKortMetDag(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const dag = ["zo", "ma", "di", "wo", "do", "vr", "za"][d.getUTCDay()];
  return `${dag} ${d.getUTCDate()} ${MAANDEN[d.getUTCMonth()]}`;
}

/** Hoe dringend een deadline is ten opzichte van vandaag: verlopen, vandaag/morgen, of gewoon. */
export function deadlineStand(iso: string | null, vandaag: string): "verlopen" | "binnenkort" | "gewoon" | null {
  if (!iso) return null;
  if (iso < vandaag) return "verlopen";
  const morgen = new Date(`${vandaag}T00:00:00Z`);
  morgen.setUTCDate(morgen.getUTCDate() + 1);
  return iso <= morgen.toISOString().slice(0, 10) ? "binnenkort" : "gewoon";
}
