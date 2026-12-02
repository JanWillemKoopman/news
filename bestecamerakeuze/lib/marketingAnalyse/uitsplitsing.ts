/**
 * De uitsplitsing achter de cijfers in Campagne analyse (de hover): per advertentieplatform, per
 * kanaal, per lead-event, per soort lead en per klantgroep.
 *
 * **Betrouwbaarheid is het hele punt.** De uitsplitsing komt van de analyse (`kerncijfers.uitsplitsing`),
 * maar een model schrijft hem, dus het dashboard vertrouwt hem niet blind: een blok wordt alleen
 * getoond als zijn regels precies optellen tot het cijfer waar het bij hoort (zelfde definitie, zelfde
 * periode). Klopt de som niet, of is het cijfer zelf onbekend, dan blijft het blok weg en is er geen
 * hover. Een uitsplitsing die niet optelt is erger dan geen uitsplitsing.
 *
 * Daarnaast staan hier de afgeleide cijfers die het overzicht al uit zijn eigen getallen kan
 * berekenen (kosten per klik, per bezoeker en per lead; prognose bij het huidige tempo).
 */

import type {
  MaKerncijfers,
  MaUitsplitsingBereik,
  MaUitsplitsingEvent,
  MaUitsplitsingKanaalkosten,
  MaUitsplitsingPlatform,
  MaUitsplitsingRegel,
} from "@/lib/marketingAnalyse/types";

/** Hoeveel regels een blok hoogstens toont; meer is niet te lezen in een popover. */
const MAX_REGELS = 12;
/**
 * Hoeveel regels een blok van de analyse mag hebben. Meer dan `MAX_REGELS` mag: na de controle dat ze
 * optellen voegt het dashboard de kleinste samen tot "Overig" (`samenvatten`). Daarboven wantrouwen we
 * het blok.
 */
const MAX_RUW = 60;
const MAX_TEKST = 80;

/** Een bedrag mag een euro afwijken (afronding in de analyse), aantallen niet. */
const EURO_MARGE = 1;

function getal(x: unknown): number | null {
  return typeof x === "number" && Number.isFinite(x) ? x : null;
}

function tekst(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const t = x.trim();
  return t ? t.slice(0, MAX_TEKST) : null;
}

function som(waarden: readonly number[]): number {
  return waarden.reduce((a, b) => a + b, 0);
}

function leesRegels(ruw: unknown): MaUitsplitsingRegel[] | null {
  if (!Array.isArray(ruw)) return null;
  const regels: MaUitsplitsingRegel[] = [];
  for (const r of ruw) {
    const naam = tekst((r as { naam?: unknown })?.naam);
    const aantal = getal((r as { aantal?: unknown })?.aantal);
    if (!naam || aantal === null || aantal < 0) return null;
    regels.push({ naam, detail: tekst((r as { detail?: unknown }).detail), aantal });
  }
  return regels.length > 0 && regels.length <= MAX_RUW ? regels : null;
}

function leesEvents(ruw: unknown): MaUitsplitsingEvent[] | null {
  const regels = leesRegels(ruw);
  // Events worden niet samengevoegd (dan gaat `telt` verloren), dus hier blijft de grens hard.
  if (!regels || !Array.isArray(ruw) || regels.length > MAX_REGELS) return null;
  return regels.map((r, i) => ({ ...r, telt: (ruw[i] as { telt?: unknown })?.telt === true }));
}

function leesPlatforms(ruw: unknown): MaUitsplitsingPlatform[] | null {
  if (!Array.isArray(ruw) || ruw.length === 0 || ruw.length > MAX_REGELS) return null;
  const platforms: MaUitsplitsingPlatform[] = [];
  for (const r of ruw) {
    const naam = tekst((r as { naam?: unknown })?.naam);
    if (!naam) return null;
    platforms.push({
      naam,
      kosten: getal((r as { kosten?: unknown }).kosten),
      vertoningen: getal((r as { vertoningen?: unknown }).vertoningen),
      klikken: getal((r as { klikken?: unknown }).klikken),
    });
  }
  return platforms;
}

function leesKanaalkosten(ruw: unknown): MaUitsplitsingKanaalkosten[] | null {
  if (!Array.isArray(ruw) || ruw.length === 0 || ruw.length > MAX_REGELS) return null;
  const regels: MaUitsplitsingKanaalkosten[] = [];
  for (const r of ruw) {
    const naam = tekst((r as { naam?: unknown })?.naam);
    const kosten = getal((r as { kosten?: unknown })?.kosten);
    if (!naam || kosten === null || kosten < 0) return null;
    const sessies = getal((r as { sessies?: unknown }).sessies);
    regels.push({ naam, detail: tekst((r as { detail?: unknown }).detail), kosten, sessies: sessies !== null && sessies >= 0 ? sessies : null });
  }
  return regels;
}

/**
 * Alleen de mediakosten (Google Ads, Meta Ads, LinkedIn Ads): de teller van kosten per klik en per 1.000
 * vertoningen. Sinds 2 december 2026 is `kosten` mediakosten plus extra kanaalkosten en staat
 * `mediakosten` er apart in; een oudere analyse heeft alleen `kosten`, en dat waren de mediakosten.
 */
export function mediakostenVan(k: MaKerncijfers | null | undefined): number | null {
  if (!k) return null;
  if (typeof k.mediakosten === "number") return k.mediakosten;
  if (typeof k.kosten !== "number") return null;
  return typeof k.kanaalkosten === "number" ? Math.max(0, k.kosten - k.kanaalkosten) : k.kosten;
}

/**
 * Het bereik per platform. Een regel telt alleen als hij klopt in zichzelf (bereik > 0, niet meer mensen
 * dan vertoningen) en niet meer vertoningen heeft dan dat platform in totaal (`platforms`, als die er
 * is); anders valt het hele blok weg, net als bij de andere blokken.
 */
function leesBereik(ruw: unknown, platforms: MaUitsplitsingPlatform[] | null): MaUitsplitsingBereik[] | null {
  if (!Array.isArray(ruw) || ruw.length === 0 || ruw.length > MAX_REGELS) return null;
  const regels: MaUitsplitsingBereik[] = [];
  for (const r of ruw) {
    const naam = tekst((r as { naam?: unknown })?.naam);
    const vertoningen = getal((r as { vertoningen?: unknown })?.vertoningen);
    const bereik = getal((r as { bereik?: unknown })?.bereik);
    if (!naam || vertoningen === null || bereik === null || bereik <= 0 || bereik > vertoningen) return null;
    const platform = platforms?.find((p) => vergelijkNaam(p.naam) === vergelijkNaam(naam));
    if (platform?.vertoningen != null && vertoningen > platform.vertoningen) return null;
    if (regels.some((x) => vergelijkNaam(x.naam) === vergelijkNaam(naam))) return null;
    regels.push({ naam, vertoningen, bereik, toelichting: tekst((r as { toelichting?: unknown }).toelichting) });
  }
  return regels;
}

/** Tellen de regels precies op tot het cijfer? Zonder cijfer is er niets om tegen te controleren. */
function klopt(regels: readonly { aantal: number }[], totaal: number | null | undefined): boolean {
  return typeof totaal === "number" && Number.isFinite(totaal) && som(regels.map((r) => r.aantal)) === totaal;
}

/** Het platform met alle drie de getallen die voor de CTR nodig zijn (klikken ÷ vertoningen). */
export type PlatformRegel = MaUitsplitsingPlatform & { ctr: number | null };

export interface GeldigeUitsplitsing {
  /**
   * Kosten per platform, tegen `kosten`: de advertentieplatformen (tegen de mediakosten) en, als er extra
   * kanaalkosten zijn, per bron/medium een regel zonder vertoningen en klikken (of één regel "Extra
   * kanaalkosten" als de analyse ze niet kloppend uitsplitste).
   */
  kosten: MaUitsplitsingPlatform[] | null;
  /** De extra kanaalkosten per bron/medium, tegen `kanaalkosten`. */
  kanaalkosten: MaUitsplitsingKanaalkosten[] | null;
  /** Klikken en vertoningen per platform, tegen `klikken` en `vertoningenAds`; met de CTR per platform. */
  ctr: PlatformRegel[] | null;
  sessies: MaUitsplitsingRegel[] | null;
  leadsGa4: MaUitsplitsingEvent[] | null;
  /** De leads in Google Analytics per kanaal, tegen `leadsGa4`. */
  leadsKanaal: MaUitsplitsingRegel[] | null;
  leadsInternet: MaUitsplitsingRegel[] | null;
  orders: MaUitsplitsingRegel[] | null;
  /** Het bereik per platform, voor de frequentie. */
  bereik: MaUitsplitsingBereik[] | null;
}

export const GEEN_UITSPLITSING: GeldigeUitsplitsing = {
  kosten: null,
  kanaalkosten: null,
  ctr: null,
  sessies: null,
  leadsGa4: null,
  leadsKanaal: null,
  leadsInternet: null,
  orders: null,
  bereik: null,
};

/**
 * De uitsplitsingen van een analyse die kloppen met haar eigen kerncijfers, grootste eerst. Elk blok
 * dat niet klopt of ontbreekt is `null`.
 */
export function leesUitsplitsing(k: MaKerncijfers | null | undefined): GeldigeUitsplitsing {
  const u = k?.uitsplitsing;
  if (!k || !u || typeof u !== "object") return GEEN_UITSPLITSING;

  const platforms = leesPlatforms(u.platforms);
  const media = mediakostenVan(k);
  const extra = typeof k.kanaalkosten === "number" && k.kanaalkosten > 0 ? k.kanaalkosten : 0;
  // De extra kanaalkosten per bron/medium, alleen als ze optellen tot `kanaalkosten`.
  const kanaalRuw = extra > 0 ? leesKanaalkosten(u.kanaalkosten) : null;
  const kanaalkosten =
    kanaalRuw && Math.abs(som(kanaalRuw.map((r) => r.kosten)) - extra) <= EURO_MARGE
      ? [...kanaalRuw].sort((a, b) => b.kosten - a.kosten)
      : null;
  let kosten: MaUitsplitsingPlatform[] | null = null;
  let ctr: PlatformRegel[] | null = null;
  if (platforms) {
    const metKosten = platforms.every((p) => p.kosten !== null);
    if (
      metKosten &&
      media !== null &&
      typeof k.kosten === "number" &&
      Math.abs(som(platforms.map((p) => p.kosten ?? 0)) - media) <= EURO_MARGE &&
      Math.abs(media + extra - k.kosten) <= EURO_MARGE
    ) {
      const kanaalRegels: MaUitsplitsingPlatform[] =
        extra === 0
          ? []
          : kanaalkosten
            ? kanaalkosten.map((r) => ({ naam: r.naam, kosten: r.kosten, vertoningen: null, klikken: null }))
            : [{ naam: "Extra kanaalkosten", kosten: extra, vertoningen: null, klikken: null }];
      kosten = [...platforms, ...kanaalRegels].sort((a, b) => (b.kosten ?? 0) - (a.kosten ?? 0));
    }
    const metCtr = platforms.every((p) => p.klikken !== null && p.vertoningen !== null);
    if (
      metCtr &&
      typeof k.klikken === "number" &&
      typeof k.vertoningenAds === "number" &&
      som(platforms.map((p) => p.klikken ?? 0)) === k.klikken &&
      som(platforms.map((p) => p.vertoningen ?? 0)) === k.vertoningenAds
    ) {
      ctr = platforms
        .map((p) => ({ ...p, ctr: p.vertoningen ? ((p.klikken ?? 0) / p.vertoningen) * 100 : null }))
        .sort((a, b) => (b.vertoningen ?? 0) - (a.vertoningen ?? 0));
    }
  }

  const sorteer = <T extends { aantal: number }>(regels: T[] | null) =>
    regels ? [...regels].sort((a, b) => b.aantal - a.aantal) : null;
  const kort = (regels: MaUitsplitsingRegel[] | null) => (regels ? samenvatten(regels) : null);

  const sessies = leesRegels(u.sessies);
  const events = leesEvents(u.leadsGa4);
  const telt = events?.filter((e) => e.telt) ?? [];
  // De regels die meetellen moeten optellen tot `leadsGa4`. Staat er ook een cijfer voor alle
  // lead-events (`leadEvents`) en tellen alle regels daar niet toe op, dan houden we alleen de regels
  // die meetellen: dat is dan nog steeds een kloppende uitsplitsing van het getal in het overzicht.
  let leadsGa4: MaUitsplitsingEvent[] | null = null;
  if (events && telt.length > 0 && klopt(telt, k.leadsGa4)) {
    leadsGa4 = k.leadEvents != null && !klopt(events, k.leadEvents) ? telt : events;
  }
  const leadsKanaal = leesRegels(u.leadsKanaal);
  const leadsInternet = leesRegels(u.leadsInternet);
  const orders = leesRegels(u.orders);

  return {
    kosten,
    kanaalkosten,
    ctr,
    sessies: sessies && klopt(sessies, k.sessies) ? kort(sessies) : null,
    leadsGa4: sorteer(leadsGa4),
    leadsKanaal: leadsKanaal && klopt(leadsKanaal, k.leadsGa4) ? kort(leadsKanaal) : null,
    leadsInternet: leadsInternet && klopt(leadsInternet, k.leadsInternet) ? kort(leadsInternet) : null,
    orders: orders && klopt(orders, k.ordersSyntec) ? kort(orders) : null,
    bereik: leesBereik(u.bereik, platforms),
  };
}

/**
 * Grootste eerst, en hooguit `max` regels: de kleinste gaan samen in "Overig" (een regel die al zo heet,
 * ook "Overig (kleine bronnen)", gaat daarin op). De som blijft gelijk, dus de controle blijft gelden.
 */
export function samenvatten(regels: readonly MaUitsplitsingRegel[], max = MAX_REGELS): MaUitsplitsingRegel[] {
  const gesorteerd = [...regels].sort((a, b) => b.aantal - a.aantal);
  if (gesorteerd.length <= max) return gesorteerd;
  const isOverig = (r: MaUitsplitsingRegel) => vergelijkNaam(r.naam).startsWith("overig");
  const echt = gesorteerd.filter((r) => !isOverig(r));
  const houden = echt.slice(0, max - 1);
  const rest = som(gesorteerd.filter((r) => !houden.includes(r)).map((r) => r.aantal));
  const samengevoegd = gesorteerd.length - houden.length;
  return [...houden, { naam: "Overig", detail: `${samengevoegd} kleinere groepen samen`, aantal: rest }];
}

/** Een naam om platform en kanaal mee te vergelijken: zonder hoofdletters en overtollige spaties. */
export function vergelijkNaam(naam: string): string {
  return naam.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Het aandeel van een regel in het totaal, in procenten; null als het totaal nul is. */
export function aandeel(deel: number | null | undefined, totaal: number | null | undefined): number | null {
  if (typeof deel !== "number" || typeof totaal !== "number" || totaal <= 0) return null;
  return (deel / totaal) * 100;
}

/** Kosten per eenheid (klik, bezoeker, lead); null zonder kosten of zonder eenheden. */
export function kostenPer(kosten: number | null | undefined, aantal: number | null | undefined): number | null {
  if (typeof kosten !== "number" || typeof aantal !== "number" || aantal <= 0) return null;
  return kosten / aantal;
}

/**
 * Wat er aan het einde van de looptijd uitkomt als het tempo van tot nu toe gelijk blijft: een
 * rechte lijn (waarde ÷ verstreken dagen × alle dagen), zoals de forecast op Budget beheer.
 * Pas zinvol vanaf een paar dagen; daaronder is één dag te veel van de uitkomst.
 */
export function prognoseBijHuidigTempo(
  waarde: number | null | undefined,
  dag: number | null | undefined,
  dagen: number | null | undefined,
): number | null {
  if (typeof waarde !== "number" || !dag || !dagen || dag < 3 || dagen <= 0) return null;
  return (waarde / dag) * dagen;
}

export type Frequentie = {
  /** Alle vertoningen ÷ alle bereikte mensen, over de platforms met een bekend bereik. */
  gemiddeld: number;
  perPlatform: { naam: string; frequentie: number; vertoningen: number; bereik: number; toelichting: string | null }[];
  /** Welk deel van de advertentievertoningen (`vertoningenAds`) in de frequentie zit, 0–100; null als onbekend. */
  dekking: number | null;
};

/**
 * De frequentie: hoe vaak iemand een advertentie gemiddeld zag. Gewogen over de platforms (besluit van
 * de eigenaar, 29 november 2026): alle vertoningen ÷ alle bereikte mensen. Iemand die op twee platforms
 * zat telt daarbij als twee mensen, dus het echte gemiddelde ligt iets hoger.
 */
export function frequentieUit(
  bereik: readonly MaUitsplitsingBereik[] | null | undefined,
  vertoningenAds: number | null | undefined,
): Frequentie | null {
  if (!bereik || bereik.length === 0) return null;
  const vertoningen = som(bereik.map((r) => r.vertoningen));
  const mensen = som(bereik.map((r) => r.bereik));
  if (mensen <= 0) return null;
  return {
    gemiddeld: vertoningen / mensen,
    perPlatform: [...bereik]
      .map((r) => ({ naam: r.naam, frequentie: r.vertoningen / r.bereik, vertoningen: r.vertoningen, bereik: r.bereik, toelichting: r.toelichting ?? null }))
      .sort((a, b) => b.vertoningen - a.vertoningen),
    dekking: typeof vertoningenAds === "number" && vertoningenAds > 0 ? Math.min(100, (vertoningen / vertoningenAds) * 100) : null,
  };
}
