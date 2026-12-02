/**
 * Rekenwerk voor het tabblad **Campagne analyse** (Campagnes → Campagne analyse): de Campagne
 * analyses uit Marketing analyse, als campagnes naast elkaar. Los van het component zodat het
 * getest kan worden (`campagneAnalyseOverzicht.test.ts`).
 *
 * De cijfers zelf komen uit dezelfde bron en dezelfde functie als het overzicht in Marketing
 * analyse (`overzichtCijfers`), zodat beide pagina's altijd hetzelfde getal tonen.
 */

import { looptijdDagen, verstrekenPct } from "@/lib/campagneTimeline";
import { isLive, overzichtCijfers } from "@/lib/marketingAnalyse/rekenen";
import { STANDAARD_OPZET_ID, type MaKerncijfers } from "@/lib/marketingAnalyse/types";

/** "Online" = de campagne is nu live (vandaag binnen de looptijd), "offline" = niet. */
export type OnlineFilter = "online" | "offline";

export const ONLINE_FILTERS: readonly { id: OnlineFilter | null; naam: string }[] = [
  { id: null, naam: "Alle" },
  { id: "online", naam: "Online" },
  { id: "offline", naam: "Offline" },
];

/** Een Campagne analyse = een analyse met een opzet met het formulier "campagne" (geen rapportage). */
export function isCampagneAnalyse(
  c: { opzetId: string },
  opzetPerId: ReadonlyMap<string, { formulier: string }>,
): boolean {
  const opzet = opzetPerId.get(c.opzetId);
  return opzet ? opzet.formulier === "campagne" : c.opzetId === STANDAARD_OPZET_ID;
}

/** Alleen de online of offline campagnes; `null` laat alles door. */
export function filterOpOnline<T extends { startdatum: string | null; einddatum: string | null }>(
  campagnes: readonly T[],
  filter: OnlineFilter | null,
  vandaag: string,
): T[] {
  if (filter === null) return [...campagnes];
  return campagnes.filter((c) => isLive(c, vandaag) === (filter === "online"));
}

/** Hoeveel campagnes er online en offline zijn. */
export function telOnline(
  campagnes: readonly { startdatum: string | null; einddatum: string | null }[],
  vandaag: string,
): { online: number; offline: number } {
  const online = campagnes.filter((c) => isLive(c, vandaag)).length;
  return { online, offline: campagnes.length - online };
}

/** Waar een campagne in de looptijd staat: dag x van y en het verstreken deel in procenten. */
export type TijdVoortgang = { dag: number; dagen: number; pct: number };

export function tijdVoortgang(start: string | null, eind: string | null, vandaag: string): TijdVoortgang | null {
  const dagen = looptijdDagen(start, eind);
  const pct = verstrekenPct(start, eind, vandaag);
  if (dagen === null || pct === null) return null;
  return { dag: Math.min(dagen, Math.max(0, Math.round((pct / 100) * dagen))), dagen, pct };
}

type SamenvattingInvoer = {
  bedrijven: readonly string[];
  budget: number | null;
  doel: string | null;
  merk: string | null;
  modellen: readonly string[];
  startdatum: string | null;
  einddatum: string | null;
  laatsteAnalyse: { kerncijfers: MaKerncijfers } | null;
};

export type Samenvatting = {
  aantal: number;
  online: number;
  /** Uitgaven (media en extra kanaalkosten) opgeteld over de campagnes met een analyse; null als geen enkele er een heeft. */
  kosten: number | null;
  /** Het budget van precies de campagnes die in `kosten` zitten, zodat beide sommen vergelijkbaar zijn. */
  budget: number | null;
  besteedPct: number | null;
  bezoekers: number | null;
  /** De leads in Google Analytics, opgeteld. De soort lead verschilt per campagne. */
  leads: number | null;
};

function som(waarden: readonly (number | null)[]): number | null {
  const gevuld = waarden.filter((w): w is number => w !== null);
  return gevuld.length === 0 ? null : gevuld.reduce((a, b) => a + b, 0);
}

/** De totalen boven de vergelijking, over de campagnes die op dat moment in beeld zijn. */
export function samenvatting(campagnes: readonly SamenvattingInvoer[], vandaag: string): Samenvatting {
  const cijfers = campagnes.map((c) => overzichtCijfers(c, c.laatsteAnalyse?.kerncijfers));
  const metKosten = cijfers.filter((o) => o.kosten !== null);
  const kosten = som(cijfers.map((o) => o.kosten));
  const budget = som(metKosten.map((o) => o.budget));
  return {
    aantal: campagnes.length,
    online: campagnes.filter((c) => isLive(c, vandaag)).length,
    kosten,
    budget,
    besteedPct: kosten !== null && budget ? (kosten / budget) * 100 : null,
    bezoekers: som(cijfers.map((o) => o.bezoekers)),
    leads: som(cijfers.map((o) => o.ga4Leads)),
  };
}

// ---------------------------------------------------------------------------
// Weergave: campagnes als kolommen (verticaal) of als rijen (horizontaal)
// ---------------------------------------------------------------------------

/**
 * Verticaal = campagnes als kolommen naast elkaar, de cijfers als rijen (de standaard).
 * Horizontaal = elke campagne één rij, de cijfers als kolommen (29 november 2026, op verzoek).
 */
export type Weergave = "verticaal" | "horizontaal";

export const WEERGAVE_SLEUTEL = "campagne-analyse-weergave";

/**
 * Een opgeslagen keuze terug naar een weergave; alles wat geen geldige keuze is, is horizontaal (de
 * standaard sinds 30 november 2026: één rij per campagne). Wie zelf Verticaal koos, houdt dat.
 */
export function leesWeergave(waarde: string | null | undefined): Weergave {
  return waarde === "verticaal" ? "verticaal" : "horizontaal";
}

export type Sortering = { sleutel: string; richting: "af" | "op" } | null;

/**
 * Klik op een kolomkop: eerst hoog naar laag, dan laag naar hoog, dan weer de standaardvolgorde.
 * Een andere kolom begint opnieuw bij hoog naar laag.
 */
export function volgendeSortering(huidig: Sortering, sleutel: string): Sortering {
  if (!huidig || huidig.sleutel !== sleutel) return { sleutel, richting: "af" };
  return huidig.richting === "af" ? { sleutel, richting: "op" } : null;
}

/**
 * Sorteer op een getal. Zonder waarde (nog geen analyse, n.v.t.) altijd onderaan, in welke richting
 * ook: een streepje is geen nul. Gelijke waarden houden hun volgorde (dus live eerst).
 */
export function sorteerOpWaarde<T>(
  lijst: readonly T[],
  waarde: (x: T) => number | null,
  richting: "af" | "op",
): T[] {
  return lijst
    .map((x, i) => ({ x, i, w: waarde(x) }))
    .sort((a, b) => {
      const aLeeg = a.w === null || !Number.isFinite(a.w);
      const bLeeg = b.w === null || !Number.isFinite(b.w);
      if (aLeeg || bLeeg) return aLeeg === bLeeg ? a.i - b.i : aLeeg ? 1 : -1;
      const verschil = richting === "af" ? (b.w as number) - (a.w as number) : (a.w as number) - (b.w as number);
      return verschil !== 0 ? verschil : a.i - b.i;
    })
    .map((r) => r.x);
}

// ---------------------------------------------------------------------------
// Kolommen tonen of verbergen (knop Kolommen, 29 november 2026, op verzoek)
// ---------------------------------------------------------------------------

/**
 * v2 sinds 30 november 2026: de standaard is veranderd (alleen Uitgaven en Leads in beeld, de rest via
 * de knop Kolommen), dus de oude keuzes (toen stond alles aan) zijn niet meer te lezen als wat iemand zelf wilde.
 */
export const KOLOMMEN_SLEUTEL = "campagne-analyse-kolommen-v2";

/**
 * Wat de gebruiker heeft aangezet of uitgezet, per kolomsleutel. Alleen afwijkingen van de standaard
 * staan erin: een kolom die later standaard aan of uit komt te staan, volgt dan vanzelf de nieuwe
 * standaard bij iedereen die hem niet zelf heeft omgezet.
 */
export type KolomKeuzes = Readonly<Record<string, boolean>>;

/** De opgeslagen keuzes terug; alles wat geen geldig object met ja/nee-waarden is, telt niet. */
export function leesKolomKeuzes(tekst: string | null | undefined): KolomKeuzes {
  if (!tekst) return {};
  try {
    const data: unknown = JSON.parse(tekst);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const uit: Record<string, boolean> = {};
    for (const [sleutel, waarde] of Object.entries(data)) if (typeof waarde === "boolean") uit[sleutel] = waarde;
    return uit;
  } catch {
    return {};
  }
}

export function kolomZichtbaar(keuzes: KolomKeuzes, sleutel: string, standaard: boolean): boolean {
  return keuzes[sleutel] ?? standaard;
}

/** Zet één kolom aan of uit; valt de keuze samen met de standaard, dan verdwijnt hij uit de keuzes. */
export function zetKolom(keuzes: KolomKeuzes, sleutel: string, standaard: boolean, zichtbaar: boolean): KolomKeuzes {
  const uit: Record<string, boolean> = { ...keuzes };
  if (zichtbaar === standaard) delete uit[sleutel];
  else uit[sleutel] = zichtbaar;
  return uit;
}

// ---------------------------------------------------------------------------
// Extra kolommen: vertoningen betaald/organisch en alle lead-events tegen Doel leads
// ---------------------------------------------------------------------------

export type VertoningenVerdeling = { totaal: number; betaald: number | null; organisch: number | null };

/**
 * Vertoningen totaal (betaald + organisch, `vertoningen`) met het betaalde deel (`vertoningenAds`,
 * Google Ads, Meta Ads en LinkedIn Ads) en het organische deel als verschil. Klopt het verschil niet
 * (betaald groter dan totaal), dan geen uitsplitsing: liever geen getal dan een negatief.
 */
export function vertoningenVerdeling(
  totaal: number | null | undefined,
  betaald: number | null | undefined,
): VertoningenVerdeling | null {
  if (typeof totaal !== "number") return null;
  if (typeof betaald !== "number" || betaald > totaal) return { totaal, betaald: null, organisch: null };
  return { totaal, betaald, organisch: totaal - betaald };
}

export type LeadEventsVerdeling = {
  alle: number;
  /** Hoeveel er meetellen in Doel leads; null als dat niet te zeggen is. */
  voorDoel: number | null;
  /** Hoeveel er niet meetellen in Doel leads. */
  nietVoorDoel: number | null;
  /** Doel leads wordt in Syntec gemeten: geen enkel lead-event telt mee. */
  doelUitSyntec: boolean;
};

/**
 * Alle lead-events op de campagnepagina (`leadEvents`), en welk deel daarvan in Doel leads zit. Bij
 * een doel in Google Analytics zijn dat de leads van de soort uit het doel (`leads`); bij een doel in
 * Syntec telt geen enkel event mee; bij een oude analyse (vóór 25 november 2026) waren de leads tegen
 * het doel juist alle lead-events.
 */
export function leadEventsVerdeling(
  alle: number | null | undefined,
  o: { bron: "ga4" | "syntec"; leads: number | null; oudeTelling: boolean },
): LeadEventsVerdeling | null {
  if (typeof alle !== "number") return null;
  if (o.bron === "syntec") return { alle, voorDoel: 0, nietVoorDoel: alle, doelUitSyntec: true };
  if (o.oudeTelling) return { alle, voorDoel: alle, nietVoorDoel: 0, doelUitSyntec: false };
  if (o.leads === null || o.leads > alle) return { alle, voorDoel: null, nietVoorDoel: null, doelUitSyntec: false };
  return { alle, voorDoel: o.leads, nietVoorDoel: alle - o.leads, doelUitSyntec: false };
}
