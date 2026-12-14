/**
 * Taken verdeling (7 december 2026, op verzoek van de eigenaar): wie welke taak oppakt, op basis van het automerk van de
 * campagne en de stap in de funnel waar de taak bij hoort. Puur rekenwerk, zonder React of database (getest in
 * `regels.test.ts`). De regels zelf staan in `dataloket.taakverdeling` (migratie 0072) en zijn aan te passen op de
 * pagina Taken verdeling; de takenlijst onderaan de samenvatting gebruikt ze om Wie automatisch in te vullen.
 *
 * Eén regel = één persoon met een of meer onderwerpen (automerken, Multimerk, HRM, Aftersales of Alle) en een of meer
 * stappen. Iemand kan meer regels hebben (14 december 2026: Martijn doet Audi, HRM en Aftersales én grafisch alleen bij
 * HRM). Passen er voor een taak meerdere personen, dan wint de meest specifieke regel (de minste combinaties van
 * onderwerp en stap). Zo gaat de uitzondering "Jana doet de Meta-advertenties van Porsche en Bentley" vanzelf voor
 * "Stephanie doet alle advertenties", zonder aparte uitzonderingsregel.
 */

import { merkSleutels } from "@/lib/marketingAnalyse/rekenen";

// ---------------------------------------------------------------------------
// Onderwerpen: de automerken, HRM en "Alle"
// ---------------------------------------------------------------------------

export const ALLE = "alle";
export const HRM = "hrm";
export const MULTIMERK = "multimerk";
export const AFTERSALES = "aftersales";

export const ONDERWERPEN = [
  { sleutel: ALLE, naam: "Alle merken en HRM" },
  { sleutel: "volkswagen", naam: "Volkswagen" },
  { sleutel: "volkswagen bedrijfswagens", naam: "VW Bedrijfswagens (LKW)" },
  { sleutel: "audi", naam: "Audi" },
  { sleutel: "skoda", naam: "Škoda" },
  { sleutel: "seat", naam: "SEAT" },
  { sleutel: "cupra", naam: "CUPRA" },
  { sleutel: "multimerk", naam: "Multimerk" },
  { sleutel: "porsche", naam: "Porsche" },
  { sleutel: "bentley", naam: "Bentley" },
  { sleutel: HRM, naam: "HRM en vacatures" },
  { sleutel: "aftersales", naam: "Aftersales" },
] as const;

export type OnderwerpSleutel = (typeof ONDERWERPEN)[number]["sleutel"];
const ONDERWERP_SLEUTELS = new Set<string>(ONDERWERPEN.map((o) => o.sleutel));
/** Hoeveel onderwerpen "Alle" telt bij de specificiteit: alle andere. */
const AANTAL_ONDERWERPEN = ONDERWERPEN.length - 1;

export function isOnderwerp(x: unknown): x is OnderwerpSleutel {
  return typeof x === "string" && ONDERWERP_SLEUTELS.has(x);
}

// ---------------------------------------------------------------------------
// Stappen in de funnel
// ---------------------------------------------------------------------------

export const STAPPEN = [
  { sleutel: "ads-google", naam: "Google Ads", groep: "Advertenties" },
  { sleutel: "ads-meta", naam: "Meta (Facebook, Instagram)", groep: "Advertenties" },
  { sleutel: "ads-linkedin", naam: "LinkedIn", groep: "Advertenties" },
  { sleutel: "organisch", naam: "Organische social", groep: "Media" },
  { sleutel: "email", naam: "E-mail, eDM en Apostle", groep: "Media" },
  { sleutel: "grafisch", naam: "Grafisch (beelden, banners, opmaak)", groep: "Media" },
  { sleutel: "campagnepagina", naam: "Campagnepagina", groep: "Website" },
  { sleutel: "conversies", naam: "Conversies", groep: "Website" },
  { sleutel: "vervolg", naam: "Vervolg op de website", groep: "Website" },
  { sleutel: "syntec", naam: "Leads in Syntec", groep: "Resultaat" },
  { sleutel: "orders", naam: "Orders in Syntec", groep: "Resultaat" },
  { sleutel: "algemeen", naam: "Algemeen", groep: "Overig" },
] as const;

export type StapSleutel = (typeof STAPPEN)[number]["sleutel"];
const STAP_SLEUTELS = new Set<string>(STAPPEN.map((s) => s.sleutel));
export const ADVERTENTIE_STAPPEN: readonly StapSleutel[] = ["ads-google", "ads-meta", "ads-linkedin"];

export function isStap(x: unknown): x is StapSleutel {
  return typeof x === "string" && STAP_SLEUTELS.has(x);
}

// ---------------------------------------------------------------------------
// Regels
// ---------------------------------------------------------------------------

export interface TaakRegel {
  id: string;
  profielId: string;
  onderwerpen: OnderwerpSleutel[];
  stappen: StapSleutel[];
}

/** Hoe breed een regel is: het aantal combinaties van onderwerp en stap. Kleiner = specifieker. */
export function breedte(r: Pick<TaakRegel, "onderwerpen" | "stappen">): number {
  const o = r.onderwerpen.includes(ALLE) ? AANTAL_ONDERWERPEN : r.onderwerpen.length;
  return o * r.stappen.length;
}

// ---------------------------------------------------------------------------
// Het onderwerp van een campagne
// ---------------------------------------------------------------------------

/** Het vaste id van de opzet HRM campagne (migratie 0053; sinds 8 december 2026 niet meer actief). */
export const HRM_OPZET_ID = "7d0c0000-0000-4000-8000-000000000006";
/** De vaste id's van de opzetten HRM VDU en HRM PGZ (migratie 0074, 8 december 2026). */
export const HRM_VDU_OPZET_ID = "7d0c0000-0000-4000-8000-000000000008";
export const HRM_PGZ_OPZET_ID = "7d0c0000-0000-4000-8000-000000000009";
const HRM_OPZETTEN = new Set([HRM_OPZET_ID, HRM_VDU_OPZET_ID, HRM_PGZ_OPZET_ID]);

const HRM_WOORDEN = /\b(hrm|vacatures?|werving|werven|sollicit\w*|meeloop\w*|personeel|banen|carri[eè]re|stages?|stagiair\w*|werken bij|open dag)\b/i;

/** Een merknaam zoals hij in een briefing kan staan, naar het onderwerp ("vw" → volkswagen). */
const MERK_ALIAS: Record<string, OnderwerpSleutel> = {
  volkswagen: "volkswagen",
  vw: "volkswagen",
  "volkswagen bedrijfswagens": "volkswagen bedrijfswagens",
  lkw: "volkswagen bedrijfswagens",
  "vw bedrijfswagens": "volkswagen bedrijfswagens",
  "volkswagen bedrijfsauto s": "volkswagen bedrijfswagens",
  vwb: "volkswagen bedrijfswagens",
  audi: "audi",
  "audi sport": "audi",
  skoda: "skoda",
  seat: "seat",
  cupra: "cupra",
  porsche: "porsche",
  bentley: "bentley",
  aftersales: "aftersales",
  "after sales": "aftersales",
};

export interface CampagneVoorVerdeling {
  naam: string;
  merk: string | null;
  bedrijven: readonly string[];
  opzetId?: string | null;
  omschrijving?: string | null;
}

/** De merken van Van den Udenhout: twee of meer daarvan in één campagne is Multimerk (14 december 2026). */
const VDU_MERKEN = new Set<OnderwerpSleutel>(["volkswagen", "volkswagen bedrijfswagens", "audi", "skoda", "seat", "cupra"]);

const AFTERSALES_WOORDEN =
  /\b(after ?sales|service\w*|onderhoud\w*|apk|werkplaats\w*|winterbeurt|wintercheck|zomercheck|banden|winterbanden|zomerbanden|bandenwissel\w*|onderdelen|accessoires|schadeherstel)\b/i;

/**
 * Over welk onderwerp een campagne gaat. HRM gaat voor (de opzet HRM campagne, HRM VDU of HRM PGZ, of werving in de naam of omschrijving).
 * Dan de merken uit het merkveld; zonder merk het bedrijf (Porsche Centrum en PGZ = Porsche, Bentley Maastricht =
 * Bentley). Porsche en Bentley houden hun merk, ook bij een werkplaatscampagne. Anders gaat Aftersales (service, APK,
 * werkplaats, banden in naam of omschrijving) voor het merk. Twee of meer merken van Van den Udenhout, of "Alle merken",
 * is Multimerk. Geen merk geeft een lege lijst: dan past alleen een regel met "Alle".
 */
export function campagneOnderwerpen(c: CampagneVoorVerdeling): OnderwerpSleutel[] {
  if ((c.opzetId && HRM_OPZETTEN.has(c.opzetId)) || HRM_WOORDEN.test(c.naam) || HRM_WOORDEN.test(c.omschrijving ?? "")) return [HRM];
  const uit = new Set<OnderwerpSleutel>();
  let alleMerken = false;
  for (const s of merkSleutels(c.merk)) {
    if (s === "alle" || s === "alle merken" || s === "multimerk") alleMerken = true;
    const o = MERK_ALIAS[s];
    if (o) uit.add(o);
  }
  if (uit.size === 0) {
    for (const b of c.bedrijven) {
      if (/porsche|^pgz\b/i.test(b)) uit.add("porsche");
      if (/bentley/i.test(b)) uit.add("bentley");
    }
  }
  const premium = [...uit].filter((o) => o === "porsche" || o === "bentley");
  if (premium.length > 0 && premium.length === uit.size) return premium;
  if (uit.has(AFTERSALES) || AFTERSALES_WOORDEN.test(c.naam) || AFTERSALES_WOORDEN.test(c.omschrijving ?? "")) return [AFTERSALES, ...premium];
  const vdu = [...uit].filter((o) => VDU_MERKEN.has(o));
  if (alleMerken || vdu.length >= 2) return [MULTIMERK, ...premium];
  return [...uit];
}

// ---------------------------------------------------------------------------
// De stap van een taak
// ---------------------------------------------------------------------------

/** De tabbladnamen van de analyse (formaat 2 en 3) naar een stap; advertenties krijgen hun kanaal uit de tekst. */
const TAB_STAP: Record<string, StapSleutel | "ads"> = {
  advertenties: "ads",
  bereik: "ads",
  investering: "ads",
  "organische social": "organisch",
  "organische posts": "organisch",
  "e-mail": "email",
  campagnepagina: "campagnepagina",
  verkeer: "campagnepagina",
  "gedrag op de pagina": "campagnepagina",
  conversies: "conversies",
  "lead-events": "conversies",
  "vervolg op de website": "vervolg",
  "leads in syntec": "syntec",
  "orders in syntec": "orders",
};

const KANAAL_GOOGLE = /\b(google|zoek\w*|search|pmax|performance max|youtube|display|demand gen|sea)\b/i;
const KANAAL_META = /\b(meta|facebook|fb|instagram|ig|reels?)\b/i;
const KANAAL_LINKEDIN = /\blinked ?in\b/i;

function advertentieKanalen(tekst: string): StapSleutel[] {
  const k: StapSleutel[] = [];
  if (KANAAL_GOOGLE.test(tekst)) k.push("ads-google");
  if (KANAAL_META.test(tekst)) k.push("ads-meta");
  if (KANAAL_LINKEDIN.test(tekst)) k.push("ads-linkedin");
  return k.length > 0 ? k : [...ADVERTENTIE_STAPPEN];
}

/** Zonder herkenbaar tabblad (Nu direct, Volgende keer, Meer mogelijk, eigen taken): op trefwoorden, voorzichtig. */
const TREFWOORDEN: { stap: StapSleutel | "ads"; regex: RegExp }[] = [
  { stap: "ads", regex: /\b(advertentie\w*|adverteer\w*|ads|campagnebudget|budget\w*|biedstrategie|bieding\w*|doelgroep\w*|targeting|retargeting|creatives?|cpc|ctr|cpm|zoekwoord\w*|pmax|performance max)\b/i },
  { stap: "email", regex: /\b(e-?mail\w*|e-?dm\w*|apostle|nieuwsbrie\w*|mailing\w*|selligent)\b/i },
  { stap: "organisch", regex: /\b(organisch\w*|posts?|reels?|stories|story|tijdlijn)\b/i },
  { stap: "conversies", regex: /\b(formulier\w*|conversie\w*|lead-?events?|aanvraagknop|offerteknop|proefrit\w*)\b/i },
  { stap: "campagnepagina", regex: /\b(landingspagina\w*|campagnepagina\w*|pagina|website|webpagina|laadtijd|bovenaan de pagina)\b/i },
  { stap: "syntec", regex: /\bsyntec\b/i },
];

/** Grafisch werk (beelden, banners, opmaak) komt bovenop de stap: Stephanie zet de advertentie, Esther maakt het beeld. */
const GRAFISCH_WOORDEN =
  /\b(grafisch\w*|ontwerp\w*|vormgev\w*|opmaak|banners?|visuals?|beeld(en|materiaal|taal)?|artwork|drukwerk|flyers?|posters?|key ?visual)\b/i;

export interface TaakVoorVerdeling {
  taak: string;
  toelichting?: string | null;
  herkomst?: string | null;
}

/**
 * Bij welke stappen een taak hoort. Eerst het tabblad uit de herkomst ("Advertenties · Budgetadvies" → Advertenties),
 * anders de trefwoorden in de taak; niets herkenbaar = Algemeen. Een advertentietaak zonder kanaal in de tekst hoort
 * bij alle drie de advertentiekanalen. Gaat de taak over beelden of opmaak, dan komt Grafisch erbij.
 */
export function taakStappen(t: TaakVoorVerdeling): StapSleutel[] {
  const tekst = `${t.taak} ${t.toelichting ?? ""}`;
  const stappen = basisStappen(t, tekst);
  if (!GRAFISCH_WOORDEN.test(tekst)) return stappen;
  const zonderAlgemeen = stappen.filter((s) => s !== "algemeen");
  return [...zonderAlgemeen, "grafisch"];
}

function basisStappen(t: TaakVoorVerdeling, tekst: string): StapSleutel[] {
  const tab = (t.herkomst ?? "").split("·")[0].trim().toLowerCase();
  const uitTab = TAB_STAP[tab];
  if (uitTab === "ads") return advertentieKanalen(tekst);
  if (uitTab) return [uitTab];
  const raak = TREFWOORDEN.find((w) => w.regex.test(tekst));
  if (!raak) return ["algemeen"];
  return raak.stap === "ads" ? advertentieKanalen(tekst) : [raak.stap];
}

// ---------------------------------------------------------------------------
// Toewijzen
// ---------------------------------------------------------------------------

/**
 * Wie een taak krijgt: per combinatie van onderwerp en stap de passende regels, en daarvan de specifiekste (bij gelijke
 * breedte allemaal). De uitkomst is de vereniging over alle combinaties, in de volgorde van de regels.
 * Een campagne zonder onderwerp past alleen op regels met "Alle".
 */
export function wieKrijgtTaak(regels: readonly TaakRegel[], onderwerpen: readonly OnderwerpSleutel[], stappen: readonly StapSleutel[]): string[] {
  const gekozen = new Set<string>();
  const ow: (OnderwerpSleutel | null)[] = onderwerpen.length > 0 ? [...onderwerpen] : [null];
  for (const o of ow) {
    for (const s of stappen) {
      const passend = regels.filter(
        (r) => r.stappen.includes(s) && (r.onderwerpen.includes(ALLE) || (o !== null && r.onderwerpen.includes(o))),
      );
      if (passend.length === 0) continue;
      const smalst = Math.min(...passend.map(breedte));
      for (const r of passend) if (breedte(r) === smalst) gekozen.add(r.profielId);
    }
  }
  return regels.map((r) => r.profielId).filter((id, i, lijst) => gekozen.has(id) && lijst.indexOf(id) === i);
}

/** Alles in één: de personen voor een taak van een campagne. */
export function toewijzing(regels: readonly TaakRegel[], campagne: CampagneVoorVerdeling, taak: TaakVoorVerdeling): string[] {
  return wieKrijgtTaak(regels, campagneOnderwerpen(campagne), taakStappen(taak));
}

/** Leest een regel uit de database of een verzoek; onbekende onderwerpen en stappen vallen weg. */
export function leesLijsten(onderwerpen: unknown, stappen: unknown): { onderwerpen: OnderwerpSleutel[]; stappen: StapSleutel[] } {
  const o = Array.isArray(onderwerpen) ? onderwerpen.filter(isOnderwerp) : [];
  const s = Array.isArray(stappen) ? stappen.filter(isStap) : [];
  return {
    onderwerpen: ONDERWERPEN.map((x) => x.sleutel).filter((k) => o.includes(k)),
    stappen: STAPPEN.map((x) => x.sleutel).filter((k) => s.includes(k)),
  };
}
