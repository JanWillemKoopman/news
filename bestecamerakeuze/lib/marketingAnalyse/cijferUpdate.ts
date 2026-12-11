import { mediakostenVan } from "./uitsplitsing";
import type { Herkenning, MaKerncijfers, MaResultaat } from "./types";

/**
 * De nachtelijke cijferupdate van een live Campagne analyse (11 december 2026, besluit van de eigenaar): de volledige
 * analyse draait op zondag (de analysereeks), en elke nacht komen de dagen erna bij de cijfers, zonder Claude.
 *
 * ## Zo werkt het
 *
 * Basis = de cijfers van de laatste analyse (t/m `periode_tot`). Daar komt de **delta** bij: wat de advertenties en
 * GA4 sindsdien opleverden, met precies de afbakening uit de Dataverantwoording van die analyse (`herkenning`):
 * - **Advertenties** (Google, Meta, LinkedIn): de campagnes en advertenties met een `sleutel` en `opgenomen` ≠ false,
 *   min de advertenties die bewust niet zijn meegenomen. Kosten, vertoningen en klikken (Meta: linkklikken, zoals de
 *   analyse ze telt; nagerekend op Audi A2 v11: zelfde cijfers).
 * - **GA4**: sessies die begonnen op de campagnepagina('s) (`ga4:pagina`), en de lead-events in die sessies. Welke events
 *   meetellen voor `leadsGa4` komt uit de uitsplitsing van de analyse (`telt`), anders uit de herkenning.
 *
 * Niet bijgewerkt (blijft van de analyse): organische vertoningen, extra kanaalkosten, Syntec-leads en -orders, het
 * doeloordeel, de tekst en de stappen. Het dashboard zegt dat erbij.
 *
 * Dit bestand rekent alleen; ophalen en wegschrijven staat in `cijferUpdateBron.ts`.
 */

export type AdBron = "google" | "meta" | "linkedin";
export const AD_BRONNEN: AdBron[] = ["google", "meta", "linkedin"];
export const PLATFORM_NAAM: Record<AdBron, string> = { google: "Google Ads", meta: "Meta Ads", linkedin: "LinkedIn Ads" };
const PREFIX_BRON: Record<string, AdBron> = { "google-ads": "google", "meta-ads": "meta", "linkedin-ads": "linkedin" };

export interface AdSleutels {
  campagnes: Record<AdBron, string[]>;
  advertenties: Record<AdBron, string[]>;
  /** Advertenties die de analyse bewust niet meenam (ook binnen een meegenomen campagne). */
  uitgesloten: Record<AdBron, string[]>;
}

export interface Afbakening {
  ads: AdSleutels;
  /** GA4-property → de landingspagina's (paden). */
  paginas: Record<string, string[]>;
  /** Lead-events die meetellen voor `leadsGa4` (de soort uit het doel). */
  leadsTelt: string[];
  /** Alle lead-events (voor `leadEvents`). */
  leadsAlle: string[];
}

const leeg = (): Record<AdBron, string[]> => ({ google: [], meta: [], linkedin: [] });

/** `meta-ads:campagne:526…` → ["meta-ads", "campagne", "526…"]; het id mag zelf dubbele punten hebben. */
export function leesSleutel(sleutel: string | undefined | null): { prefix: string; soort: string; id: string } | null {
  if (!sleutel) return null;
  const delen = sleutel.split(":");
  if (delen.length < 3) return null;
  const [prefix, soort, ...rest] = delen;
  const id = rest.join(":").trim();
  return id ? { prefix: prefix.trim().toLowerCase(), soort: soort.trim().toLowerCase(), id } : null;
}

/** De GA4-property uit "udenhout.nl (255949462)". */
export function propertyUit(account: string | undefined | null): string | null {
  const m = account?.match(/\((\d{6,})\)\s*$/);
  return m ? m[1] : null;
}

/** Een event uit de uitsplitsing: de technische naam (`detail`) als die er is, anders de naam. */
function eventNaam(r: { naam: string; detail?: string | null }): string {
  return (r.detail ?? r.naam).trim();
}

export function afbakeningUit(herkenning: Herkenning[] | null | undefined, kerncijfers: MaKerncijfers | null | undefined): Afbakening {
  const ads: AdSleutels = { campagnes: leeg(), advertenties: leeg(), uitgesloten: leeg() };
  const paginas: Record<string, string[]> = {};
  const herkendeEvents: string[] = [];
  let property: string | null = null;

  for (const h of herkenning ?? []) {
    const s = leesSleutel(h.sleutel);
    if (!s) continue;
    const opgenomen = h.opgenomen !== false;
    const bron = PREFIX_BRON[s.prefix];
    if (bron) {
      if (!opgenomen) {
        if (s.soort === "advertentie") ads.uitgesloten[bron].push(s.id);
        continue;
      }
      if (s.soort === "campagne") ads.campagnes[bron].push(s.id);
      else if (s.soort === "advertentie") ads.advertenties[bron].push(s.id);
      continue;
    }
    if (s.prefix === "ga4" && opgenomen) {
      if (s.soort === "pagina") {
        const p: string | null = propertyUit(h.account) ?? property;
        if (!p) continue;
        property = p;
        (paginas[p] ??= []).push(s.id);
      } else if (s.soort === "event") {
        herkendeEvents.push(s.id);
      }
    }
  }

  const uit = kerncijfers?.uitsplitsing?.leadsGa4;
  let leadsTelt: string[];
  let leadsAlle: string[];
  if (Array.isArray(uit) && uit.length > 0) {
    leadsAlle = uit.map(eventNaam);
    leadsTelt = uit.filter((r) => r.telt).map(eventNaam);
  } else {
    leadsAlle = herkendeEvents;
    leadsTelt = herkendeEvents;
  }

  for (const b of AD_BRONNEN) {
    ads.campagnes[b] = [...new Set(ads.campagnes[b])];
    ads.advertenties[b] = [...new Set(ads.advertenties[b])];
    ads.uitgesloten[b] = [...new Set(ads.uitgesloten[b])];
  }
  for (const p of Object.keys(paginas)) paginas[p] = [...new Set(paginas[p])];
  return { ads, paginas, leadsTelt: [...new Set(leadsTelt)], leadsAlle: [...new Set(leadsAlle)] };
}

export function heeftAds(a: Afbakening): boolean {
  return AD_BRONNEN.some((b) => a.ads.campagnes[b].length > 0 || a.ads.advertenties[b].length > 0);
}

export function heeftGa4(a: Afbakening): boolean {
  return Object.values(a.paginas).some((l) => l.length > 0);
}

// ---------------------------------------------------------------------------
// Datums
// ---------------------------------------------------------------------------

const DAG_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const datum = (t: number) => new Date(t).toISOString().slice(0, 10);

export function plusDagen(d: string, n: number): string {
  return datum(ms(d) + n * DAG_MS);
}

/** De maandag van de ISO-week van een datum. */
export function weekStart(d: string): string {
  const dag = new Date(ms(d)).getUTCDay(); // 0 = zondag
  return plusDagen(d, -((dag + 6) % 7));
}

export function minDatum(...d: (string | null | undefined)[]): string | null {
  const l = d.filter((x): x is string => typeof x === "string" && x.length >= 10);
  return l.length ? l.reduce((a, b) => (a < b ? a : b)) : null;
}

/** De dagen die de update moet aanvullen: de dag na de analyse t/m gisteren (en niet na de einddatum). */
export function deltaPeriode(basisTot: string, gisteren: string, einddatum: string | null): { van: string; tot: string } | null {
  const van = plusDagen(basisTot, 1);
  const tot = minDatum(gisteren, einddatum);
  return tot && van <= tot ? { van, tot } : null;
}

// ---------------------------------------------------------------------------
// De delta optellen
// ---------------------------------------------------------------------------

export interface AdDagRij {
  bron: AdBron;
  datum: string;
  kosten: number;
  vertoningen: number;
  klikken: number;
}

export interface Ga4SessieRij {
  datum: string;
  sessies: number;
}

export interface Ga4EventRij {
  datum: string;
  event: string;
  aantal: number;
}

export type Weekcijfer = NonNullable<MaResultaat["weekcijfers"]>[number];

export interface Delta {
  ads?: AdDagRij[];
  ga4?: { sessies: Ga4SessieRij[]; events: Ga4EventRij[] };
}

const rond2 = (x: number) => Math.round(x * 100) / 100;

function plus(a: number | null | undefined, d: number, decimalen = false): number | null | undefined {
  if (typeof a !== "number") return a;
  return decimalen ? rond2(a + d) : a + d;
}

export function pasDeltaToe(
  basis: MaKerncijfers,
  basisWeken: Weekcijfer[] | null | undefined,
  afbakening: Afbakening,
  delta: Delta,
): { kerncijfers: MaKerncijfers; weekcijfers: Weekcijfer[] | null } {
  const k: MaKerncijfers = structuredClone(basis ?? {});
  const weken = new Map<string, Weekcijfer>();
  for (const w of basisWeken ?? []) weken.set(w.start, { ...w });
  const week = (d: string): Weekcijfer => {
    const s = weekStart(d);
    let w = weken.get(s);
    if (!w) {
      w = { start: s };
      weken.set(s, w);
    }
    return w;
  };
  const telOp = (w: Weekcijfer, veld: keyof Omit<Weekcijfer, "start">, n: number, decimalen = false) => {
    const nu = (w[veld] as number | null | undefined) ?? 0;
    (w as Record<string, unknown>)[veld] = decimalen ? rond2(nu + n) : nu + n;
  };

  if (delta.ads) {
    const perBron = new Map<AdBron, { kosten: number; vertoningen: number; klikken: number }>();
    for (const r of delta.ads) {
      const t = perBron.get(r.bron) ?? { kosten: 0, vertoningen: 0, klikken: 0 };
      t.kosten += r.kosten;
      t.vertoningen += r.vertoningen;
      t.klikken += r.klikken;
      perBron.set(r.bron, t);
      const w = week(r.datum);
      telOp(w, "uitgaven", r.kosten, true);
      telOp(w, "mediakosten", r.kosten, true);
      telOp(w, "vertoningen", r.vertoningen);
      telOp(w, "klikken", r.klikken);
    }
    const tot = [...perBron.values()].reduce(
      (a, b) => ({ kosten: a.kosten + b.kosten, vertoningen: a.vertoningen + b.vertoningen, klikken: a.klikken + b.klikken }),
      { kosten: 0, vertoningen: 0, klikken: 0 },
    );
    const media = mediakostenVan(basis);
    if (media !== null) k.mediakosten = rond2(media + tot.kosten);
    k.kosten = plus(k.kosten, tot.kosten, true);
    k.vertoningenAds = plus(k.vertoningenAds, tot.vertoningen);
    k.vertoningen = plus(k.vertoningen, tot.vertoningen);
    k.klikken = plus(k.klikken, tot.klikken);

    const platforms = k.uitsplitsing?.platforms;
    if (k.uitsplitsing && Array.isArray(platforms)) {
      const nieuw = platforms.map((p) => ({ ...p }));
      for (const [bron, t] of perBron) {
        const naam = PLATFORM_NAAM[bron];
        const p = nieuw.find((x) => x.naam === naam);
        if (p) {
          p.kosten = plus(p.kosten, t.kosten, true) ?? null;
          p.vertoningen = plus(p.vertoningen, t.vertoningen) ?? null;
          p.klikken = plus(p.klikken, t.klikken) ?? null;
        } else if (t.kosten || t.vertoningen || t.klikken) {
          nieuw.push({ naam, kosten: rond2(t.kosten), vertoningen: t.vertoningen, klikken: t.klikken });
        }
      }
      k.uitsplitsing = { ...k.uitsplitsing, platforms: nieuw };
    }
  }

  if (delta.ga4) {
    const telt = new Set(afbakening.leadsTelt);
    const alle = new Set([...afbakening.leadsAlle, ...afbakening.leadsTelt]);
    let sessies = 0;
    for (const r of delta.ga4.sessies) {
      sessies += r.sessies;
      telOp(week(r.datum), "sessies", r.sessies);
    }
    let leadEvents = 0;
    let leadsGa4 = 0;
    const perEvent = new Map<string, number>();
    for (const r of delta.ga4.events) {
      if (!alle.has(r.event)) continue;
      leadEvents += r.aantal;
      perEvent.set(r.event, (perEvent.get(r.event) ?? 0) + r.aantal);
      if (telt.has(r.event)) {
        leadsGa4 += r.aantal;
        if (basis.leadBron === "ga4") telOp(week(r.datum), "leads", r.aantal);
      }
    }
    k.sessies = plus(k.sessies, sessies);
    k.leadEvents = plus(k.leadEvents, leadEvents);
    k.leadsGa4 = plus(k.leadsGa4, leadsGa4);
    if (basis.leadBron === "ga4") k.leadsDoel = plus(k.leadsDoel, leadsGa4);

    const lijst = k.uitsplitsing?.leadsGa4;
    if (k.uitsplitsing && Array.isArray(lijst)) {
      k.uitsplitsing = {
        ...k.uitsplitsing,
        leadsGa4: lijst.map((r) => ({ ...r, aantal: r.aantal + (perEvent.get(eventNaam(r)) ?? 0) })),
      };
    }
  }

  const wekenLijst = [...weken.values()].sort((a, b) => a.start.localeCompare(b.start));
  return { kerncijfers: k, weekcijfers: basisWeken || wekenLijst.length ? wekenLijst : null };
}
