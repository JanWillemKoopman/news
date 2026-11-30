/**
 * De cijfers achter de totaalkaarten op Campagne analyse, rechtstreeks bij Windsor (en voor de Syntec-leads en de
 * handmatige kosten uit de database), per bedrijf en per dag. Net als bij KPI's 2027 niet uit de tabellen van de
 * nachtelijke sync: die beginnen op 1 juli 2026 en mist dus het begin van het jaar en het vorige jaar.
 *
 * Wat precies telt per kaart staat in `definities.ts`. Het ophalen en het omzetten van rijen naar dagreeksen zijn
 * gescheiden (`*UitRijen`), zodat het omzetten te testen is zonder Windsor.
 */

import type { Client } from "pg";
import { getal, haalOp, type Connector, type WindsorRij } from "@/lib/windsor/api";
import { dagwaardenVoor, type KpiStand } from "@/lib/kpi2027/rekenen";
import { KPI_JAAR, vindWebsite } from "@/lib/kpi2027/definities";
import { haalWebsiteStand } from "@/lib/kpi2027/ophalen";
import { SOCIAL_MERKEN, isGekoppeld } from "@/lib/kpi2027social/definities";
import { datumVan, inStukken, somPerDag } from "@/lib/kpi2027social/ophalen";
import {
  ADS_ACCOUNTS,
  BEDRIJVEN,
  LEAD_WEBSITES,
  SOCIAL_MERK_NAAR_BEDRIJF,
  type AdsConnector,
} from "@/lib/totaaloverzicht/definities";
import type { Dagreeks } from "@/lib/totaaloverzicht/rekenen";

export type PerBedrijf = Record<string, Dagreeks>;

const leegPerBedrijf = (): PerBedrijf => Object.fromEntries(BEDRIJVEN.map((b) => [b.sleutel, {}]));

/** Account-id's vergelijken zonder streepjes of spaties: Google schrijft "210-769-6929", soms "2107696929". */
export function schoonId(id: unknown): string {
  return String(id ?? "").replace(/\D/g, "");
}

const optellen = (reeks: Dagreeks, datum: string, n: number) => {
  reeks[datum] = (reeks[datum] ?? 0) + n;
};

// ---------------------------------------------------------------------------
// Uitgaven
// ---------------------------------------------------------------------------

/** Advertentierijen (`date`, `account_id`, `spend`) → uitgaven per bedrijf per dag. */
export function uitgavenUitRijen(rijen: readonly WindsorRij[], connector: AdsConnector, van: string, tot: string, uit: PerBedrijf = leegPerBedrijf()): PerBedrijf {
  const bedrijfVan = new Map(ADS_ACCOUNTS.filter((a) => a.connector === connector).map((a) => [schoonId(a.accountId), a.bedrijf]));
  for (const r of rijen) {
    const bedrijf = bedrijfVan.get(schoonId(r.account_id));
    const datum = datumVan(r.date);
    if (!bedrijf || !datum || datum < van || datum > tot) continue;
    optellen(uit[bedrijf], datum, getal(r.spend));
  }
  return uit;
}

/** De uitgaven van Google Ads, Meta en LinkedIn per bedrijf, van `van` t/m `tot`. Een connector die faalt laat de fout doorgaan. */
export async function haalAdvertentieUitgaven(van: string, tot: string, haal: typeof haalOp = haalOp): Promise<PerBedrijf> {
  const uit = leegPerBedrijf();
  for (const connector of ["google_ads", "facebook", "linkedin"] as const) {
    const accounts = ADS_ACCOUNTS.filter((a) => a.connector === connector).map((a) => a.accountId);
    for (const stuk of inStukken(van, tot, 92)) {
      const rijen = await haal(connector as Connector, ["date", "account_id", "spend"], stuk.van, stuk.tot, undefined, accounts);
      uitgavenUitRijen(rijen, connector, van, tot, uit);
    }
  }
  return uit;
}

const dagenInMaand = (jaar: number, maand: number) => new Date(Date.UTC(jaar, maand, 0)).getUTCDate();

/**
 * De handmatige kosten (Kostenverdeling op Online leads: Gaspedaal, Bing, DPG …) als dagbedragen: een maandbedrag
 * gelijk over de dagen van die maand, dezelfde verdeling als in `lib/leads/kanaalkosten.ts`. Alleen dagen t/m `tot`.
 * Deze kosten horen bij Van den Udenhout; de lijst is er alleen voor udenhout.nl.
 */
export function handmatigeKostenUitRijen(rijen: readonly { maand: string; bedrag: number }[], van: string, tot: string): Dagreeks {
  const uit: Dagreeks = {};
  for (const { maand, bedrag } of rijen) {
    const jaar = Number(maand.slice(0, 4));
    const m = Number(maand.slice(5, 7));
    if (!(bedrag > 0) || !jaar || !m) continue;
    const dagen = dagenInMaand(jaar, m);
    for (let d = 1; d <= dagen; d++) {
      const datum = `${maand.slice(0, 7)}-${String(d).padStart(2, "0")}`;
      if (datum >= van && datum <= tot) optellen(uit, datum, bedrag / dagen);
    }
  }
  return uit;
}

export async function haalHandmatigeKosten(client: Client, van: string, tot: string): Promise<Dagreeks> {
  const res = await client.query(
    `select maand::text as maand, bedrag from dataloket.lead_kanaalkosten where maand >= date_trunc('month', $1::date) and maand <= $2::date and bedrag > 0`,
    [van, tot],
  );
  return handmatigeKostenUitRijen(res.rows.map((r) => ({ maand: String(r.maand), bedrag: Number(r.bedrag) })), van, tot);
}

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

/** Van den Udenhout: Syntec-leads met kanaalgroep Internet, per dag van "Aangelegd" (Nederlandse kalender). */
export async function haalSyntecInternetLeads(client: Client, van: string, tot: string): Promise<Dagreeks> {
  const res = await client.query(
    `select (aangelegd at time zone 'Europe/Amsterdam')::date::text as d, count(*)::int as n
       from dataloket.v_leads
      where kanaalgroep = 'Internet'
        and (aangelegd at time zone 'Europe/Amsterdam')::date between $1::date and $2::date
      group by 1`,
    [van, tot],
  );
  const uit: Dagreeks = {};
  for (const r of res.rows) uit[String(r.d)] = Number(r.n);
  return uit;
}

/**
 * De lead-KPI's van een website (alle KPI's met events: aanvragen, afspraken …; niet sessies, gebruikers of aankopen)
 * per dag. Voor 2026 telt de vervangende bron (Porsche-werkplaats uit de planning) net als op KPI's Google Analytics;
 * voor een ander jaar bestaat die bron niet en telt GA4.
 */
export function websiteLeadsUitStand(stand: KpiStand): Dagreeks {
  const website = vindWebsite(stand.website);
  const uit: Dagreeks = {};
  for (const kpi of website?.kpis ?? []) {
    if (kpi.bron.soort !== "events") continue;
    const definitie = stand.jaar === KPI_JAAR ? kpi : { ...kpi, externeBron: undefined };
    for (const [d, n] of Object.entries(dagwaardenVoor(definitie, stand))) optellen(uit, d, n);
  }
  return uit;
}

export async function haalWebsiteLeads(websiteSleutel: string, jaar: number, tot: string): Promise<Dagreeks> {
  const website = vindWebsite(websiteSleutel);
  if (!website) throw new Error(`Website ${websiteSleutel} is onbekend.`);
  const opgehaald = await haalWebsiteStand(website, tot, jaar);
  return websiteLeadsUitStand({ website: website.sleutel, jaar, peildatum: tot, berekendOp: "", definitief: false, dagen: opgehaald.dagen, gebruikers: opgehaald.gebruikers });
}

/** Alle leads per bedrijf voor één jaar; een website die faalt komt in `fouten` en blijft leeg. */
export async function haalLeads(client: Client, jaar: number, van: string, tot: string): Promise<{ perBedrijf: PerBedrijf; fouten: string[] }> {
  const uit = leegPerBedrijf();
  const fouten: string[] = [];
  uit.udenhout = await haalSyntecInternetLeads(client, van, tot);
  for (const [bedrijf, website] of Object.entries(LEAD_WEBSITES)) {
    try {
      uit[bedrijf] = await haalWebsiteLeads(website, jaar, tot);
    } catch (err) {
      fouten.push(`leads ${bedrijf} ${jaar}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { perBedrijf: uit, fouten };
}

// ---------------------------------------------------------------------------
// Onbetaalde social impressies
// ---------------------------------------------------------------------------

/** Per kanaal het Windsor-veld met de onbetaalde impressies per dag, de connector en de stukgrootte in dagen. */
const IMPRESSIES: Record<string, { connector: Connector; veld: string; dagen: number }> = {
  facebook: { connector: "facebook_organic", veld: "page_impressions_organic", dagen: 90 },
  instagram: { connector: "instagram", veld: "views", dagen: 180 },
  linkedin: { connector: "linkedin_organic", veld: "account_analytics_impression_count", dagen: 180 },
};

/** Alle gekoppelde organische accounts, elk met zijn bedrijf. Bentley en PGZ hebben er (nog) geen. */
export function impressieAccounts(): { kanaal: string; accountId: string; bedrijf: string }[] {
  const uit: { kanaal: string; accountId: string; bedrijf: string }[] = [];
  for (const merk of SOCIAL_MERKEN) {
    const bedrijf = SOCIAL_MERK_NAAR_BEDRIJF[merk.sleutel];
    if (!bedrijf) continue;
    for (const a of merk.accounts) if (isGekoppeld(a) && IMPRESSIES[a.kanaal]) uit.push({ kanaal: a.kanaal, accountId: a.accountId, bedrijf });
  }
  return uit;
}

export async function haalImpressies(van: string, tot: string, haal: typeof haalOp = haalOp): Promise<{ perBedrijf: PerBedrijf; fouten: string[] }> {
  const uit = leegPerBedrijf();
  const fouten: string[] = [];
  for (const a of impressieAccounts()) {
    const { connector, veld, dagen } = IMPRESSIES[a.kanaal];
    try {
      for (const stuk of inStukken(van, tot, dagen)) {
        const rijen = await haal(connector, ["date", "account_id", veld], stuk.van, stuk.tot, undefined, [a.accountId]);
        for (const [d, n] of Object.entries(somPerDag(rijen, veld, van, tot))) optellen(uit[a.bedrijf], d, n);
      }
    } catch (err) {
      fouten.push(`impressies ${a.kanaal} ${a.accountId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { perBedrijf: uit, fouten };
}

