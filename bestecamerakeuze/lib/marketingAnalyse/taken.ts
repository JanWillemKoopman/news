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
import type { AdviesTabel, MaResultaat, Prioriteit } from "@/lib/marketingAnalyse/types";

export interface AiTaak {
  /** Vast per versie: `geheel-<plek>` (gelijk aan het oude vinkje), `stap-<sectie>-<plek>` of `advies-<sectie>-<tabel>-<rij>`. */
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
  /** Afgevinkt als voltooid (migratie 0067); de taak staat dan op het tabblad Voltooid. */
  klaar: boolean;
  /** Wanneer hij is afgevinkt (ISO), anders null. Optioneel: niet elke bron van taken kent hem. */
  klaarOp?: string | null;
  /** Wanneer hij is weggehaald (ISO): dan staat hij op het tabblad Verwijderd. */
  verwijderdOp?: string | null;
  /** Weggehaald door de ordening omdat hij dubbel was (dubbel_van, migratie 0072). */
  dubbel?: boolean;
  /**
   * Plek op volgorde van verwachte impact (0 = meeste impact, migratie 0072). Gezet door de ordening na een nieuwe
   * versie (`takenOrdenen.ts`); null bij een taak die er later bij kwam: die staat onderaan.
   */
  impactRang: number | null;
}

const MAX_TAKEN = 80;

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
  const woordenVan: Set<string>[] = [];
  const voegToe = (t: AiTaak) => {
    const titel = t.taak.trim();
    if (!titel) return;
    const k = taakSleutel(titel);
    if (gezien.has(k)) return;
    // Een stapactie of adviesregel is vaak dezelfde handeling als een taak die er al staat, in andere woorden
    // ("Dagbudget Meta op € 20 vastzetten" naast "Dagbudget Meta op € 20 en verdeling 15/5"): dan geen tweede taak
    // (geen dubbele taken, eis van de eigenaar). Ook stapacties sinds 7 december 2026; de ordening met Claude
    // (`takenOrdenen.ts`) vangt daarna wat in andere woorden staat.
    if (!t.sleutel.startsWith("geheel-") && lijktOpEerdere(woorden(titel), woordenVan)) return;
    gezien.add(k);
    woordenVan.push(woorden(`${titel} ${t.toelichting}`));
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
    // Daarna de aanbevelingen uit de adviestabellen van dezelfde stap (4 december 2026, op verzoek).
    for (const s of tab.secties) {
      const plek = plekVan.get(s);
      if (plek === undefined) continue;
      (s.adviezen ?? []).forEach((tabel, ti) =>
        adviesTaken(tabel).forEach((a, ri) =>
          voegToe({ sleutel: `advies-${plek}-${ti}-${a.rij ?? ri}`, taak: a.taak, toelichting: a.toelichting, herkomst: `${tab.naam} · ${tabel.titel}`, prioriteit: a.prioriteit }),
        ),
      );
    }
  }
  return sorteerOpImpact(taken).slice(0, MAX_TAKEN);
}

const PRIO_GEWICHT: Record<string, number> = { hoog: 0, middel: 1, laag: 3 };

/**
 * De terugvalvolgorde op verwachte impact, als de ordening met Claude niet lukt: eerst op prioriteit (hoog, middel,
 * zonder, laag), waarbij Nu direct een trede zwaarder telt en Volgende keer een halve trede lichter. Gelijke taken
 * houden hun plek (samenvatting, dan funnelvolgorde).
 */
export function sorteerOpImpact<T extends Pick<AiTaak, "herkomst" | "prioriteit">>(taken: readonly T[]): T[] {
  const gewicht = (t: T) =>
    (t.prioriteit ? (PRIO_GEWICHT[t.prioriteit] ?? 2) : 2) + (t.herkomst === "Nu direct" ? -1 : t.herkomst === "Volgende keer" ? 0.5 : 0);
  return taken
    .map((t, i) => ({ t, i, g: gewicht(t) }))
    .sort((a, b) => a.g - b.g || a.i - b.i)
    .map((x) => x.t);
}

const STOPWOORDEN = new Set(
  "alle alleen andere bij daar daarna dan dat de deze die dit door een eerste elke en er geen het hier hun in is je jouw kan maak maken meer met na naar niet nog nu of om onder ook op over per tot uit van voor wat we wel worden zet zijn zo zodat".split(" "),
);

/** De inhoudswoorden van een tekst: kleine letters, zonder accenten, stopwoorden en meervoud op -en/-s. */
export function woorden(tekst: string): Set<string> {
  const uit = new Set<string>();
  for (const w of tekst.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/)) {
    if (!w || STOPWOORDEN.has(w) || (w.length < 3 && !/^\d+$/.test(w))) continue;
    uit.add(w.length > 5 ? w.replace(/(en|s)$/, "") : w);
  }
  return uit;
}

/**
 * Een aanbeveling lijkt op een eerdere taak als minstens de helft van zijn woorden (en minstens twee) in die taak staat;
 * een woord telt ook als het deel is van een samengesteld woord ("knop" in "offerteknop").
 */
function lijktOpEerdere(nieuw: Set<string>, eerdere: readonly Set<string>[]): boolean {
  if (nieuw.size === 0) return false;
  return eerdere.some((e) => {
    let raak = 0;
    for (const w of nieuw) if (e.has(w) || (w.length >= 4 && [...e].some((x) => x.length >= 4 && (x.includes(w) || w.includes(x))))) raak++;
    return raak >= 2 && raak / nieuw.size >= 0.5;
  });
}

const leeg = (w: string) => !w || /^[—–-]+$/.test(w) || /^n\.?v\.?t\.?$/i.test(w);
/** "Laten staan", "Laten zoals het is", "Geen wijziging": geen taak. */
const geenActie = (w: string) => leeg(w) || /^(laten|laat\b|geen\b|behouden|houden)/i.test(w);
const zin = (w: string) => (w && !/[.!?]$/.test(w) ? `${w}.` : w);
const PRIORITEITEN: readonly string[] = ["hoog", "middel", "laag"];

/**
 * De regels van een adviestabel die een handeling vragen, als taak. De kolommen worden op naam gelezen (zie de
 * skill `marketing-analyse`): paginabeoordeling (Verbetering), budgetadvies (een voorstel dat afwijkt van nu),
 * doelgroepadvies (Concreet), beeld- en tekstadvies (Advies, zonder "Laten staan"). `rij` is de plek in de tabel.
 */
export function adviesTaken(tabel: AdviesTabel): { taak: string; toelichting: string; prioriteit: Prioriteit | null; rij: number }[] {
  const kol = (tabel.kolommen ?? []).map((k) => String(k).trim().toLowerCase());
  const uit: { taak: string; toelichting: string; prioriteit: Prioriteit | null; rij: number }[] = [];
  (tabel.rijen ?? []).forEach((rij, i) => {
    const v = (...namen: string[]) => {
      for (const n of namen) {
        const k = kol.indexOf(n);
        if (k >= 0 && rij[k] !== null && rij[k] !== undefined) return String(rij[k]).trim();
      }
      return "";
    };
    const voeg = (taak: string, delen: string[], prioriteit: Prioriteit | null = null) => {
      if (!taak.trim()) return;
      uit.push({ taak: taak.trim(), toelichting: delen.filter((d) => !leeg(d)).map(zin).join(" "), prioriteit, rij: i });
    };
    const waar = [v("platform"), v("campagne")].filter((d) => !leeg(d)).join(", ");
    switch (tabel.soort) {
      case "pagina": {
        const taak = v("verbetering", "advies");
        if (geenActie(taak)) return;
        const p = v("prioriteit").toLowerCase();
        const onderdeel = [v("onderdeel"), v("apparaat")].filter((d) => !leeg(d)).join(", ");
        voeg(taak, [onderdeel && v("wat we zien") ? `${onderdeel}: ${v("wat we zien")}` : v("wat we zien"), v("waarom"), v("verwacht effect") && `Verwacht effect: ${v("verwacht effect")}`], PRIORITEITEN.includes(p) ? (p as Prioriteit) : null);
        return;
      }
      case "budget": {
        const nu = v("nu per dag");
        const voorstel = v("voorstel per dag");
        const verschil = v("verschil");
        if (leeg(voorstel) || nu === voorstel || /^[+±]?\s*€?\s*0([,.]0+)?$/.test(verschil.replace(/\s/g, " ").trim())) return;
        voeg(`Dagbudget ${v("campagne") || "campagne"}${v("platform") ? ` (${v("platform")})` : ""} van ${nu || "—"} naar ${voorstel}`, [v("reden")]);
        return;
      }
      case "doelgroep": {
        const advies = v("advies");
        const concreet = v("concreet");
        if (geenActie(advies) || leeg(concreet)) return;
        voeg(concreet, [`${advies}${v("kenmerk") ? ` (${v("kenmerk")})` : ""}${waar ? `, ${waar}` : ""}`, v("wie we nu bereiken") && `Nu: ${v("wie we nu bereiken")}`, v("reden")]);
        return;
      }
      case "beeld": {
        const advies = v("advies");
        if (geenActie(advies)) return;
        voeg(`${advies}: ${v("advertentie") || v("beeld") || "advertentie"}`, [waar, v("reden"), v("briefing nieuw beeld") && `Briefing nieuw beeld: ${v("briefing nieuw beeld")}`]);
        return;
      }
      case "tekst": {
        const advies = v("advies");
        if (geenActie(advies)) return;
        const voorstel = v("voorstel");
        const wat = [v("onderdeel"), v("advertentie")].filter((d) => !leeg(d)).join(" bij ");
        voeg(`${advies} ${wat || "tekst"}${leeg(voorstel) ? "" : `: “${voorstel}”`}`, [waar, v("huidige tekst") && `Nu: “${v("huidige tekst")}”`, v("reden")]);
        return;
      }
      default:
        return;
    }
  });
  return uit;
}

/**
 * De volgorde in de tabel (sinds 7 december 2026, op verzoek): op verwachte impact. Bovenaan de taken met een
 * impactplek (`impactRang`, gezet door de ordening na een nieuwe versie), daarna wat er later bij kwam in de volgorde
 * waarin het erbij kwam. Een taak die je afvinkt blijft op zijn plek staan.
 */
export function sorteerTaken(taken: readonly MaTaak[]): MaTaak[] {
  return [...taken].sort((a, b) => {
    const ra = a.impactRang ?? Number.POSITIVE_INFINITY;
    const rb = b.impactRang ?? Number.POSITIVE_INFINITY;
    if (ra !== rb) return ra - rb;
    if (a.aangemaaktOp !== b.aangemaaktOp) return a.aangemaaktOp < b.aangemaaktOp ? -1 : 1;
    return a.volgorde - b.volgorde;
  });
}

/** De deadline van een taak die de AI erbij zet: precies 7 dagen na het toevoegen ("JJJJ-MM-DD"). */
export const AI_DEADLINE_DAGEN = 7;
export function aiDeadline(toegevoegdOp: string): string {
  const d = new Date(`${toegevoegdOp.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + AI_DEADLINE_DAGEN);
  return d.toISOString().slice(0, 10);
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
