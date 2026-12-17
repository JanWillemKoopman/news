/**
 * Benchmarks: Windsor-regels → items (één per campagne, post of landingspagina), met bedrijf, soort en subtype.
 *
 * De skill `benchmark-cijfers-ophalen` haalt per bron 12 maanden op zonder datum als dimensie en zet het antwoord
 * zoals het komt in een bestand; dit bestand leest de Windsor-veldnamen (en een paar eigen namen) en telt regels met
 * dezelfde sleutel op. Niets hiervan wordt bewaard: alleen de benchmarks uit `rekenen.ts` gaan de database in.
 */
import {
  bedrijfVanAccount,
  googleSubtype,
  postSubtype,
  soortVanCampagne,
  soortVanPagina,
  soortVanPost,
  type Bedrijf,
  type Bron,
  type Soort,
} from "./indeling";
import type { Veld } from "./metrics";
import { isMetaPixelLead } from "@/lib/windsor/velden";

export interface Item {
  bron: Bron;
  bedrijf: Bedrijf;
  soort: Soort;
  subtype: string;
  sleutel: string;
  naam: string;
  /** Publicatiedatum van een post (JJJJ-MM-DD); voor de drempel "minstens 14 dagen oud". */
  datum?: string;
  /** Een post die met advertentiebudget is opgehoogd telt niet mee. */
  betaald?: boolean;
  v: Partial<Record<Veld, number>>;
}

export type WindsorRij = Record<string, unknown>;

/** Windsor-veldnamen per genormaliseerd veld. Bron-afhankelijke namen staan in `BRON_VELDEN`. */
const VELDEN: Partial<Record<Veld, string[]>> = {
  uitgaven: ["spend", "cost", "uitgaven"],
  vertoningen: ["impressions", "post_impressions", "media_views", "share_impression_count", "vertoningen"],
  bereik: ["reach", "post_impressions_unique", "media_reach", "bereik"],
  klikken: ["clicks", "post_clicks", "share_click_count", "klikken"],
  linkklikken: ["actions_link_click", "link_clicks", "inline_link_clicks", "linkklikken"],
  paginaweergaven: ["actions_landing_page_view", "landing_page_views", "paginaweergaven"],
  interacties: [
    "actions_post_engagement", "total_engagements", "post_engagements", "media_engagement", "share_total_engagements",
    "engagements", "interacties",
  ],
  videoweergaven: ["actions_video_view", "video_views", "video_trueview_views", "videoweergaven"],
  leads: ["actions_lead", "oneclickleads", "leads"],
  sessies: ["sessions", "sessies"],
  betrokken_sessies: ["engaged_sessions", "betrokken_sessies"],
  betrokkenheidstijd: ["user_engagement_duration", "betrokkenheidstijd"],
  lead_events: ["lead_events"],
  sollicitaties: ["sollicitaties"],
};

const BRON_VELDEN: Partial<Record<Bron, Partial<Record<Veld, string[]>>>> = {
  google_ads: { conversies: ["conversions", "conversies"] },
  ga4: { weergaven: ["screen_page_views", "views", "weergaven"], key_events: ["conversions", "key_events"] },
};

function getal(x: unknown): number | null {
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x === "string" && x.trim() !== "") {
    const n = Number(x.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function tekst(r: WindsorRij, ...namen: string[]): string {
  for (const n of namen) {
    const w = r[n];
    if (w !== null && w !== undefined && String(w).trim() !== "") return String(w).trim();
  }
  return "";
}

/** Een autolead-event op de website: `generate_lead_*`, behalve vacature, nieuwsbrief en "houd me op de hoogte". */
export function isAutoleadEvent(naam: string): boolean {
  const n = naam.toLowerCase();
  return n.startsWith("generate_lead") && !/vacature|nieuwsbrief|newsletter|hoogte|sollicit/.test(n);
}
export function isSollicitatieEvent(naam: string): boolean {
  const n = naam.toLowerCase();
  return n.startsWith("generate_lead") && /vacature|sollicit/.test(n);
}

export interface ItemsUitkomst {
  items: Item[];
  /** Regels die niet bij een bekend bedrijf horen of (GA4) geen campagnepagina zijn, met een paar voorbeelden. */
  overgeslagen: { aantal: number; voorbeelden: string[] };
}

/** Zet de Windsor-regels van één bron om in items; regels met dezelfde sleutel worden opgeteld. */
export function naarItems(bron: Bron, rijen: WindsorRij[]): ItemsUitkomst {
  const items = new Map<string, Item>();
  const eventRijen: WindsorRij[] = [];
  const overgeslagen = { aantal: 0, voorbeelden: [] as string[] };
  const sla = (wat: string) => {
    overgeslagen.aantal++;
    if (overgeslagen.voorbeelden.length < 8 && !overgeslagen.voorbeelden.includes(wat)) overgeslagen.voorbeelden.push(wat);
  };
  const velden: Partial<Record<Veld, string[]>> = { ...VELDEN, ...BRON_VELDEN[bron] };
  const isPost = bron === "facebook" || bron === "instagram" || bron === "linkedin_organisch";

  for (const r of rijen) {
    if (bron === "ga4" && tekst(r, "event_name")) {
      eventRijen.push(r);
      continue;
    }
    const account = [tekst(r, "account_id", "page_id"), tekst(r, "account_name", "username", "organization_name", "page_name", "property")];
    const bedrijf = bedrijfVanAccount(...account);
    if (!bedrijf) {
      sla(account.filter(Boolean).join(" / ") || "(geen account)");
      continue;
    }
    let sleutel: string;
    let naam: string;
    let soort: Soort | null;
    let subtype = "";
    let datum: string | undefined;
    let betaald = false;
    if (bron === "ga4") {
      naam = tekst(r, "landing_page", "landingspagina", "page_path");
      sleutel = naam;
      soort = soortVanPagina(naam);
      if (!soort) {
        sla(naam || "(geen pagina)");
        continue;
      }
    } else if (isPost) {
      sleutel = tekst(r, "post_id", "media_id", "id");
      naam = tekst(r, "post_message_oneline", "media_caption", "share_text", "tekst", "message");
      soort = soortVanPost(naam);
      subtype = postSubtype(tekst(r, "media_product_type", "type", "share_post_type", "post_type", "media_type"));
      const d = tekst(r, "post_created_time", "timestamp", "created_time", "datum");
      datum = d ? d.slice(0, 10) : undefined;
      betaald = (getal(r.post_impressions_paid) ?? 0) > 0;
    } else {
      naam = tekst(r, "campaign", "campaign_name", "campagne");
      sleutel = tekst(r, "campaign_id") || naam;
      soort = soortVanCampagne(naam, tekst(r, "campaign_objective"));
      if (bron === "google_ads") subtype = googleSubtype(tekst(r, "campaign_type"));
    }
    if (!sleutel || !soort) {
      sla(naam || "(geen sleutel)");
      continue;
    }
    const k = `${bedrijf}|${sleutel}`;
    let item = items.get(k);
    if (!item) {
      item = { bron, bedrijf, soort, subtype, sleutel, naam, v: {} };
      if (datum) item.datum = datum;
      items.set(k, item);
    } else if (datum && (!item.datum || datum < item.datum)) {
      item.datum = datum;
    }
    if (betaald) item.betaald = true;
    for (const [veld, namen] of Object.entries(velden) as [Veld, string[]][]) {
      for (const n of namen) {
        const w = getal(r[n]);
        if (w !== null) {
          item.v[veld] = (item.v[veld] ?? 0) + w;
          break;
        }
      }
    }
    // Meta: de eigen pixel-events (`conversions_offsite_conversion_fb_pixel_custom_*`, behalve contactLink en PageView4Plus) tellen als lead bovenop
    // `actions_lead`, net als op Social ads en in de analyse.
    if (bron === "meta_ads") {
      for (const [n, x] of Object.entries(r)) {
        if (!isMetaPixelLead(n)) continue;
        const w = getal(x);
        if (w) item.v.leads = (item.v.leads ?? 0) + w;
      }
    }
  }

  // GA4: lead-events per landingspagina (tweede opvraging: landing_page × event_name × event_count).
  if (eventRijen.length > 0) {
    const perPagina = new Map<string, Item[]>();
    for (const it of items.values()) {
      const lijst = perPagina.get(it.naam) ?? [];
      lijst.push(it);
      perPagina.set(it.naam, lijst);
    }
    for (const r of eventRijen) {
      const event = tekst(r, "event_name");
      const aantal = getal(r.event_count ?? r.aantal) ?? 0;
      const veld: Veld | null = isAutoleadEvent(event) ? "lead_events" : isSollicitatieEvent(event) ? "sollicitaties" : null;
      if (!veld || aantal === 0) continue;
      const bedrijf = bedrijfVanAccount(tekst(r, "account_id"), tekst(r, "account_name", "property"));
      for (const it of perPagina.get(tekst(r, "landing_page", "landingspagina")) ?? []) {
        if (bedrijf && it.bedrijf !== bedrijf) continue;
        it.v[veld] = (it.v[veld] ?? 0) + aantal;
      }
    }
    // Een pagina zonder lead-event heeft er nul (niet "onbekend"): de opvraging gaf ze allemaal.
    for (const it of items.values()) {
      it.v.lead_events ??= 0;
      if (it.soort === "werving") it.v.sollicitaties ??= 0;
    }
  }

  return { items: [...items.values()], overgeslagen };
}
