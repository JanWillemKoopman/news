/**
 * De nachtelijke sync van Windsor.ai naar Postgres.
 *
 * ## Waarom een voortschrijdend venster en geen "alleen gisteren"
 *
 * Meta en Google herzien hun cijfers nog dagen na dato: een conversie die vandaag wordt
 * toegeschreven aan een klik van vorige week, verandert het getal van vorige week. Wie
 * alleen gisteren ophaalt, bevriest die eerste, te lage schatting voor altijd. Daarom
 * haalt de sync standaard de laatste dertig dagen opnieuw op en overschrijft wat er
 * stond. Dat kost een paar minuten per nacht en scheelt een dashboard dat structureel
 * te weinig conversies laat zien.
 *
 * ## Waarom organische posts niet op datum maar op post-id
 *
 * Een organische post levert lifetime-cijfers op zijn publicatiedatum. Een post van
 * vorige maand pikt nog bereik op; dat hoort bij die post, niet bij vandaag. De upsert
 * gaat daarom op post_id, en de rij blijft op zijn oorspronkelijke datum staan.
 *
 * ## Waarom Instagram apart wordt behandeld
 *
 * `followers_count` negeert de opgegeven periode en geeft altijd precies één rij met de
 * stand van vandaag. Historie bestaat dus niet — wij maken hem, door elke nacht die ene
 * stand weg te schrijven op de datum van vandaag. Die rijen krijgen
 * `volgers_geschat = true`, zodat de grafiek eerlijk kan tonen dat de reeks bij ons
 * begint en niet bij het platform.
 */

import type { Client } from "pg";
import {
  getal,
  haalOp,
  haalVeldcatalogus,
  tekst,
  type Connector,
  type WindsorFilter,
  type WindsorRij,
} from "@/lib/windsor/api";
import {
  GA4_EVENT_RUIS,
  GA4_EVENTPAGINAVELDEN,
  GA4_EVENTVELDEN,
  GA4_LANDINGSVELDEN,
  GA4_LEADVELDEN,
  GA4_PAGINAVELDEN,
  GA4_VERKEERVELDEN,
  OPHAALVELDEN,
  PAGINAVELDEN,
  isConversieActie,
  isMetaPixelEvent,
  labelVoorConversie,
} from "@/lib/windsor/velden";
import {
  LEADS_EXTRA_EVENTS,
  LEADS_GA4_PROPERTY,
  LEADS_VANAF,
  leadsVenster,
  verschuifDatum,
} from "@/lib/leads/bereik";
import { leadRijenUitWindsor, type LeadRij } from "@/lib/leads/normaliseer";

/** Hoeveel dagen terug de sync standaard opnieuw ophaalt. */
export const VENSTER_DAGEN = 30;

/**
 * Hoeveel dagen één opvraging bij Windsor maximaal mag beslaan.
 *
 * Dit getal is geen voorzichtigheid maar de uitkomst van drie gemeten grenzen die alle
 * drie hard zijn, en die alle drie pas zichtbaar worden als je een jaar ineens opvraagt:
 *
 *  1. **Meta breekt op de omvang van het antwoord.** Bij een jaar advertentiedata
 *     (±300.000 rijen × ruim honderd velden, waaronder lange URL's) is het JSON-antwoord
 *     groter dan een JavaScript-string mag zijn. De fout die je krijgt is
 *     "Cannot create a string longer than 0x1fffffe8 characters" — en die valt bij het
 *     lezen van het antwoord, dus er komt géén enkele rij binnen.
 *  2. **Google geeft bij zo'n vraag een 500.** Windsor rekent de hele periode in één
 *     keer uit; bij een jaar op advertentieniveau loopt dat aan hún kant vast.
 *  3. **LinkedIn weigert boven de 92 dagen.** `approximate_unique_impressions` (bereik)
 *     is niet verder terug beschikbaar, en die ene kolom laat de hele opvraging falen
 *     met "'Approximate Unique Impressions(reach)' are only available for up to 92 days".
 *
 * Dertig dagen is precies het venster dat elke nacht probleemloos draait. Een langere
 * periode wordt daarom in stukken van dertig dagen geknipt en stuk voor stuk opgehaald
 * én weggeschreven — zo staat wat binnen is meteen vast, ook als het stuk daarna misgaat.
 */
export const STUK_DAGEN = 30;

export interface SyncResultaat {
  onderdeel: string;
  gelezen: number;
  geschreven: number;
  duurMs: number;
  fout?: string;
}

function datumTekst(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export interface Periode {
  van: string;
  tot: string;
}

/** Een datum een aantal dagen verschuiven, in dezelfde YYYY-MM-DD-notatie. */
function verschuif(datum: string, dagen: number): string {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dagen);
  return datumTekst(d);
}

/**
 * Het venster dat de sync ophaalt.
 *
 * `terug` schuift het hele venster naar het verleden: `dagen = 60, terug = 60` levert de
 * periode van 120 tot 60 dagen geleden. Zo is de wekelijkse inhaalronde in `vercel.json`
 * op te knippen in stukken die elk binnen de looptijd van een functie passen, zonder dat
 * de nachtelijke ronde iets anders gaat doen.
 */
export function standaardVenster(dagen = VENSTER_DAGEN, terug = 0): Periode {
  const tot = new Date();
  tot.setUTCDate(tot.getUTCDate() - terug);
  const van = new Date(tot);
  van.setUTCDate(van.getUTCDate() - dagen);
  return { van: datumTekst(van), tot: datumTekst(tot) };
}

/**
 * Knipt een periode in stukken van hoogstens `stukDagen`, **nieuwste stuk eerst**.
 *
 * De volgorde is een bewuste keuze. Een lange inhaalronde haalt het niet altijd binnen
 * één functie-aanroep; wat er dan al staat, hoort het stuk te zijn waar iedereen morgen
 * naar kijkt. Oudste-eerst leverde precies het omgekeerde op: een afgekapte jaarronde die
 * dertien dagen uit september vorig jaar had weggeschreven en verder niets.
 */
export function splitsPeriode(van: string, tot: string, stukDagen = STUK_DAGEN): Periode[] {
  if (tot < van) return [];
  const stap = Math.max(1, Math.floor(stukDagen));
  const stukken: Periode[] = [];
  let eind = tot;
  while (eind >= van) {
    const begin = verschuif(eind, -(stap - 1));
    stukken.push({ van: begin < van ? van : begin, tot: eind });
    eind = verschuif(begin, -1);
  }
  return stukken;
}

// ---------------------------------------------------------------------------
// Maatwerkconversies ontdekken
// ---------------------------------------------------------------------------

/**
 * Leest de veldcatalogus van Windsor en houdt `windsor_conversie_acties` bij.
 *
 * Nieuwe acties komen erbij met een automatisch label; bestaande rijen waar iemand het
 * label of de standaard-vlag met de hand heeft bijgesteld (`gewijzigd = true`) worden
 * met rust gelaten. Zo kan marketing morgen een conversie aanzetten in Google Ads en
 * staat hij overmorgen in het dashboard, zonder dat iemand code hoeft aan te raken —
 * en zonder dat een handmatig gecorrigeerd label weer wordt overschreven.
 */
export async function syncConversieActies(client: Client): Promise<{
  velden: Record<"facebook" | "google_ads", string[]>;
  nieuw: number;
}> {
  const catalogus = await haalVeldcatalogus();
  const velden: Record<"facebook" | "google_ads", string[]> = {
    facebook: [],
    google_ads: [],
  };

  const vandaag = datumTekst(new Date());
  let nieuw = 0;

  for (const veld of catalogus) {
    for (const connector of veld.available_in_connectors ?? []) {
      if (connector !== "facebook" && connector !== "google_ads") continue;
      if (!isConversieActie(veld.id, connector)) continue;

      velden[connector].push(veld.id);
      const res = await client.query(
        // Een eigen pixel-event van Meta telt standaard als lead (`isMetaPixelEvent`). Dat
        // geldt alleen bij de eerste keer: wie hem op de Koppeltabel uitvinkt, houdt dat.
        `insert into dataloket.windsor_conversie_acties (veld, bron, label, laatst_gezien, telt_als_lead)
         values ($1, $2, $3, $4, $5)
         on conflict (veld) do update
           set laatst_gezien = excluded.laatst_gezien,
               label = case when dataloket.windsor_conversie_acties.gewijzigd
                            then dataloket.windsor_conversie_acties.label
                            else excluded.label end
         returning (xmax = 0) as is_nieuw`,
        [
          veld.id,
          connector === "facebook" ? "meta" : "google",
          labelVoorConversie(veld.id),
          vandaag,
          connector === "facebook" && isMetaPixelEvent(veld.id),
        ],
      );
      if (res.rows[0]?.is_nieuw) nieuw++;
    }
  }

  return { velden, nieuw };
}

/** Plukt de maatwerkconversies met een waarde uit een rij; nullen laten we weg. */
function conversiesUit(rij: WindsorRij, velden: string[]): Record<string, number> {
  const uit: Record<string, number> = {};
  for (const veld of velden) {
    const waarde = getal(rij[veld]);
    if (waarde) uit[veld] = waarde;
  }
  return uit;
}

// ---------------------------------------------------------------------------
// Schrijven
// ---------------------------------------------------------------------------

/**
 * Schrijft rijen weg in batches van één multi-row insert.
 *
 * Rij voor rij insert'en zoals de sheet-sync doet werkt daar prima (duizenden rijen),
 * maar hier gaat het om tienduizenden per nacht en dan is één round-trip per rij de
 * traagste schakel van de hele job.
 */
/**
 * `alleenNieuw`: rijen die er al staan blijven ongemoeid (`on conflict do nothing`), en
 * het teruggegeven aantal is dan het aantal rijen dat er werkelijk bij kwam. Zie migratie
 * 0032 — de knop "Data ophalen" op de pagina Website mag nooit iets overschrijven.
 */
async function schrijfBatch(
  client: Client,
  tabel: string,
  kolommen: string[],
  rijen: unknown[][],
  conflictSleutel: string,
  alleenNieuw = false,
): Promise<number> {
  if (rijen.length === 0) return 0;

  // De rijen zijn arrays op positie, niet objecten op naam. Eén vergeten waarde
  // verschuift alles erna een plek op, en dan landt het uitgavenbedrag stilletjes in de
  // kolom "bereik" — een fout die je pas maanden later in een grafiek terugziet. Deze
  // controle kost niets en maakt er een harde, meteen zichtbare fout van.
  const scheef = rijen.findIndex((rij) => rij.length !== kolommen.length);
  if (scheef !== -1) {
    throw new Error(
      `${tabel}: rij ${scheef} heeft ${rijen[scheef].length} waarden, ` +
        `maar er zijn ${kolommen.length} kolommen`,
    );
  }

  const BATCH = 500;
  const bijwerken = kolommen
    .filter((k) => !conflictSleutel.includes(k))
    .map((k) =>
      // De Instagram-volgers zijn een momentopname per nacht: de rij van gisteren komt de
      // volgende nacht terug met een lege volgerskolom (de API kent alleen vandaag). Een
      // bekende stand laten staan, anders blijft er nooit meer dan één dag historie over.
      tabel === "windsor_account_dag" && k === "volgers"
        ? `${k} = coalesce(excluded.${k}, dataloket.${tabel}.${k})`
        : `${k} = excluded.${k}`,
    )
    .join(", ");

  let geschreven = 0;
  for (let i = 0; i < rijen.length; i += BATCH) {
    const deel = rijen.slice(i, i + BATCH);
    const waarden: unknown[] = [];
    const groepen = deel.map((rij) => {
      const plaatshouders = rij.map((waarde) => {
        waarden.push(waarde);
        return `$${waarden.length}`;
      });
      return `(${plaatshouders.join(", ")})`;
    });

    const res = await client.query(
      `insert into dataloket.${tabel} (${kolommen.join(", ")})
       values ${groepen.join(", ")}
       on conflict (${conflictSleutel}) ${alleenNieuw ? "do nothing" : `do update set ${bijwerken}`}`,
      waarden,
    );
    geschreven += alleenNieuw ? (res.rowCount ?? 0) : deel.length;
  }
  return geschreven;
}

// ---------------------------------------------------------------------------
// Advertenties
// ---------------------------------------------------------------------------

const ADVERTENTIE_KOLOMMEN = [
  "datum",
  "bron",
  "account_id",
  "account_naam",
  "platform",
  "plaatsing",
  "campagne_id",
  "campagne",
  "campagne_doel",
  "campagne_status",
  "adgroep_id",
  "adgroep",
  "advertentie_id",
  "advertentie",
  "advertentie_status",
  "thumbnail_url",
  "preview_url",
  "bestemming_url",
  "meta_post_id",
  "instagram_permalink",
  "uitgaven",
  "vertoningen",
  "bereik",
  "klikken",
  "link_klikken",
  "interacties",
  "videoweergaven",
  "leads",
  "conversies",
  "conversiewaarde",
  "conversie_acties",
];

const ADVERTENTIE_SLEUTEL =
  "datum, bron, account_id, platform, plaatsing, campagne_id, advertentie_id";

/**
 * De creative gaat naar een eigen tabel, de rest naar de feitentabel.
 *
 * `thumbnail_url` staat hierboven nog gewoon in de rij, want zo leveren de platforms hem
 * aan en zo blijft de opbouw per platform één lijst. Hij wordt er hier uit gelicht,
 * vlak voor het schrijven.
 *
 * Waarom: die kolom hoort bij de advertentie en niet bij de dag. Hij bevatte 935
 * verschillende waarden, weggeschreven in zo'n 180.000 rijen, en was daarmee tweederde
 * van het gewicht van `windsor_advertenties` (537 van de 785 bytes per rij). Zo zwaar
 * dat de tabel niet meer in het werkgeheugen van de database paste en elke jaaroptelling
 * hem van schijf moest halen — dat was de "canceling statement due to statement
 * timeout" op Social ads. Zie migratie 0023.
 */
const THUMBNAIL_INDEX = ADVERTENTIE_KOLOMMEN.indexOf("thumbnail_url");
const BRON_INDEX = ADVERTENTIE_KOLOMMEN.indexOf("bron");
const ADVERTENTIE_ID_INDEX = ADVERTENTIE_KOLOMMEN.indexOf("advertentie_id");

/** De kolommen zoals ze werkelijk in `windsor_advertenties` staan. */
const FEIT_KOLOMMEN = ADVERTENTIE_KOLOMMEN.filter((k) => k !== "thumbnail_url");

/**
 * Ontdubbelt, schrijft de creatives weg en dan de feiten.
 *
 * Eén plek voor alle drie de advertentiebronnen: het uitlichten van de thumbnail is
 * positiewerk op een array, en dat hoort niet drie keer overgeschreven te staan.
 */
async function schrijfAdvertenties(client: Client, rijen: unknown[][]): Promise<number> {
  const ontdubbeld = ontdubbel(rijen);

  // Eén rij per advertentie, de laatste die we in deze batch tegenkwamen. Rijen zonder
  // thumbnail slaan we over in plaats van er null te schrijven: Google levert er nooit
  // een, en die zouden anders elke nacht 700 lege rijen aanmaken.
  const creatives = new Map<string, unknown[]>();
  for (const rij of ontdubbeld) {
    const thumbnail = rij[THUMBNAIL_INDEX];
    const advertentieId = String(rij[ADVERTENTIE_ID_INDEX] ?? "");
    if (!thumbnail || !advertentieId) continue;
    const bron = String(rij[BRON_INDEX]);
    creatives.set(`${bron}\u0000${advertentieId}`, [bron, advertentieId, thumbnail]);
  }
  await schrijfBatch(
    client,
    "windsor_advertentie_creatives",
    ["bron", "advertentie_id", "thumbnail_url"],
    [...creatives.values()],
    "bron, advertentie_id",
  );

  const feiten = ontdubbeld.map((rij) => rij.filter((_, i) => i !== THUMBNAIL_INDEX));
  return schrijfBatch(client, "windsor_advertenties", FEIT_KOLOMMEN, feiten, ADVERTENTIE_SLEUTEL);
}

/**
 * Meta Ads.
 *
 * Let op het verschil tussen `bron` en `platform`: alles hieronder heeft bron 'meta',
 * maar het platform kan facebook, instagram of threads zijn. Het dashboard filtert op
 * platform, want dáár draaide de advertentie. De Instagram-connector bevat géén
 * advertenties — die is puur organisch.
 */
export async function syncMetaAds(
  client: Client,
  van: string,
  tot: string,
  conversieVelden: string[],
): Promise<SyncResultaat> {
  const start = Date.now();
  const velden = [...OPHAALVELDEN.facebook, ...conversieVelden];
  const rijen = await haalOp("facebook", velden, van, tot);

  const uit = rijen.map((r) => [
    r.date,
    "meta",
    tekst(r.account_id) ?? "",
    tekst(r.account_name),
    // Géén terugval op 'facebook': een rij zónder publisher_platform is een rij waarvan
    // we niet weten waar hij draaide, en die onder Facebook schuiven maakt het
    // platformtotaal stilletjes te hoog. 'unknown' is bovendien wat Meta zelf teruggeeft
    // als het netwerk niet te bepalen is, dus die rijen vallen samen in één herkenbare
    // emmer in plaats van in twee.
    tekst(r.publisher_platform) ?? "unknown",
    tekst(r.platform_position) ?? "",
    tekst(r.campaign_id) ?? "",
    tekst(r.campaign) ?? "(zonder naam)",
    tekst(r.campaign_objective),
    tekst(r.campaign_effective_status),
    tekst(r.adset_id),
    tekst(r.adset_name),
    tekst(r.ad_id) ?? "",
    tekst(r.ad_name),
    tekst(r.effective_status),
    tekst(r.thumbnail_url),
    tekst(r.ad_preview_shareable_link),
    tekst(r.website_destination_url),
    tekst(r.effective_object_story_id),
    tekst(r.instagram_permalink_url),
    getal(r.spend),
    getal(r.impressions),
    getal(r.reach),
    getal(r.clicks),
    getal(r.actions_link_click),
    getal(r.actions_post_engagement),
    getal(r.actions_video_view),
    getal(r.actions_lead),
    // Meta kent geen kaal "conversions"-veld, en de som van álle maatwerkacties is geen
    // bruikbaar substituut: die acties overlappen elkaar (één formulier dat zowel een
    // pixelconversie als een leadactie afvuurt telt twee keer), en het getal dat eruit
    // rolt staat in Ads Manager nergens. Dus schrijven we hier niets, net als bij leads
    // voor Google: welke acties samen "conversies" zijn, wijst het team aan op de
    // Koppeltabel en telt `bron.ts` bij het lezen op uit de jsonb hieronder.
    0,
    0,
    JSON.stringify(conversiesUit(r, conversieVelden)),
  ]);

  const geschreven = await schrijfAdvertenties(client, uit);
  return { onderdeel: "meta-ads", gelezen: rijen.length, geschreven, duurMs: Date.now() - start };
}

export async function syncGoogleAds(
  client: Client,
  van: string,
  tot: string,
  conversieVelden: string[],
): Promise<SyncResultaat> {
  const start = Date.now();
  const velden = [...OPHAALVELDEN.google_ads, ...conversieVelden];
  const rijen = await haalOp("google_ads", velden, van, tot);

  const uit = rijen.map((r) => [
    r.date,
    "google",
    tekst(r.account_id) ?? "",
    tekst(r.account_name),
    "google",
    "",
    tekst(r.campaign_id) ?? "",
    tekst(r.campaign) ?? "(zonder naam)",
    tekst(r.campaign_type),
    tekst(r.campaign_status),
    tekst(r.ad_group_id),
    tekst(r.ad_group_name),
    tekst(r.ad_id) ?? "",
    tekst(r.ad_group_ad_ad_type),
    null,
    null,
    null,
    tekst(r.ad_group_ad_ad_final_urls),
    null,
    null,
    getal(r.spend),
    getal(r.impressions),
    0, // Google Ads levert geen bereik op advertentieniveau.
    getal(r.clicks),
    getal(r.clicks),
    getal(r.engagements),
    getal(r.video_trueview_views),
    0, // Leads zitten bij Google in de conversie-acties, niet in een apart veld.
    getal(r.conversions),
    getal(r.conversions_value),
    JSON.stringify(conversiesUit(r, conversieVelden)),
  ]);

  const geschreven = await schrijfAdvertenties(client, uit);
  return { onderdeel: "google-ads", gelezen: rijen.length, geschreven, duurMs: Date.now() - start };
}

/** Boven zoveel dagen weigert LinkedIn het bereikveld — zie `LINKEDIN_BEREIK`. */
const LINKEDIN_BEREIK_MAX_DAGEN = 92;

/** Het veld dat die grens oplegt; zonder dit veld mag de opvraging wél verder terug. */
const LINKEDIN_BEREIK = "approximate_unique_impressions";

/**
 * LinkedIn Ads.
 *
 * Let op het bereikveld: LinkedIn levert `approximate_unique_impressions` alleen over de
 * laatste 92 dagen, en weigert bij een langer venster de **hele** opvraging in plaats van
 * alleen die kolom ("'Approximate Unique Impressions(reach)' are only available for up to
 * 92 days"). Eén kolom die niet mag, kostte zo alle LinkedIn-cijfers van de ronde. Bij een
 * langer venster laten we het veld daarom vallen: liever de uitgaven, vertoningen en
 * kliks van vorig jaar zonder bereik dan helemaal niets.
 */
export async function syncLinkedInAds(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const teLang =
    (new Date(`${tot}T00:00:00Z`).getTime() - new Date(`${van}T00:00:00Z`).getTime()) /
      86400000 +
      1 >
    LINKEDIN_BEREIK_MAX_DAGEN;
  const velden = teLang
    ? OPHAALVELDEN.linkedin.filter((v) => v !== LINKEDIN_BEREIK)
    : OPHAALVELDEN.linkedin;
  const rijen = await haalOp("linkedin", velden, van, tot);

  const uit = rijen.map((r) => [
    r.date,
    "linkedin",
    tekst(r.account_id) ?? "",
    tekst(r.account_name),
    "linkedin",
    "",
    tekst(r.campaign_id) ?? "",
    tekst(r.campaign) ?? "(zonder naam)",
    // LinkedIn draait de begrippen om: wat de UI een campagne noemt heet in de API een
    // campaign group, en wat de API een campaign noemt is in de UI een ad set. De
    // groepsnaam is dus wat een marketeer als doel/thema herkent.
    tekst(r.campaign_group_name),
    null,
    null,
    tekst(r.campaign_group_name),
    tekst(r.creative_id) ?? "",
    null,
    null,
    tekst(r.creative_thumbnail),
    null,
    null,
    null,
    null,
    getal(r.spend),
    getal(r.impressions),
    getal(r.approximate_unique_impressions),
    getal(r.clicks),
    getal(r.landingpageclicks),
    getal(r.total_engagements),
    getal(r.video_views),
    getal(r.oneclickleads),
    getal(r.externalwebsiteconversions),
    getal(r.conversionvalueinlocalcurrency),
    "{}",
  ]);

  const geschreven = await schrijfAdvertenties(client, uit);
  return {
    onderdeel: "linkedin-ads",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

/** De meetkolommen van windsor_advertenties, op positie in ADVERTENTIE_KOLOMMEN. */
const METING_INDEXEN = [
  "uitgaven",
  "vertoningen",
  "bereik",
  "klikken",
  "link_klikken",
  "interacties",
  "videoweergaven",
  "leads",
  "conversies",
  "conversiewaarde",
].map((kolom) => ADVERTENTIE_KOLOMMEN.indexOf(kolom));

const ACTIES_INDEX = ADVERTENTIE_KOLOMMEN.indexOf("conversie_acties");

/** De sleutelkolommen van windsor_advertenties, op positie in ADVERTENTIE_KOLOMMEN. */
const SLEUTEL_INDEXEN = [0, 1, 2, 4, 5, 6, 12];

/**
 * Voegt rijen met dezelfde sleutel binnen één batch samen, door ze **op te tellen**.
 *
 * `insert … on conflict do update` mag binnen één statement dezelfde rij niet twee keer
 * raken ("ON CONFLICT DO UPDATE command cannot affect row a second time"). Windsor kan
 * twee rijen met dezelfde sleutel leveren zodra een breakdown-veld leeg terugkomt, en
 * dan sneuvelt de hele batch. Samenvoegen vóór het schrijven is goedkoper dan per rij
 * insert'en.
 *
 * LET OP — dit hield eerder simpelweg de láátste rij per sleutel over, en dat is precies
 * het soort fout dat je nooit terugziet: de uitgaven van de rij die sneuvelde verdwenen
 * zonder melding, waardoor het dashboard láger uitkwam dan Ads Manager. Twee rijen met
 * dezelfde sleutel zijn twee stukjes van hetzelfde cijfer, geen correctie op elkaar —
 * de database telt met `sum()` de rijen die hier los blijven staan ook gewoon op, en
 * deze functie hoort daarmee overeen te komen.
 */
export function ontdubbel(rijen: unknown[][]): unknown[][] {
  const gezien = new Map<string, unknown[]>();
  for (const rij of rijen) {
    // Een NUL-byte als scheidingsteken: een spatie zou twee verschillende sleutels
    // kunnen laten samenvallen zodra een campagne- of advertentie-id er zelf een bevat.
    const sleutel = SLEUTEL_INDEXEN.map((i) => String(rij[i])).join("\u0000");
    const eerdere = gezien.get(sleutel);
    if (!eerdere) {
      gezien.set(sleutel, rij);
      continue;
    }
    for (const i of METING_INDEXEN) {
      eerdere[i] = getal(eerdere[i]) + getal(rij[i]);
    }
    eerdere[ACTIES_INDEX] = JSON.stringify(
      telActiesOp(eerdere[ACTIES_INDEX], rij[ACTIES_INDEX]),
    );
  }
  return [...gezien.values()];
}

/** Telt twee jsonb-blokjes met maatwerkconversies bij elkaar op, op veldnaam. */
function telActiesOp(a: unknown, b: unknown): Record<string, number> {
  const uit: Record<string, number> = {};
  for (const blok of [a, b]) {
    if (typeof blok !== "string") continue;
    let geparsed: unknown;
    try {
      geparsed = JSON.parse(blok);
    } catch {
      continue;
    }
    if (typeof geparsed !== "object" || geparsed === null) continue;
    for (const [veld, waarde] of Object.entries(geparsed as Record<string, unknown>)) {
      uit[veld] = (uit[veld] ?? 0) + getal(waarde);
    }
  }
  return uit;
}

// ---------------------------------------------------------------------------
// Organische posts
// ---------------------------------------------------------------------------

const POST_KOLOMMEN = [
  "post_id",
  "bron",
  "account_id",
  "account_naam",
  "gepubliceerd_op",
  "datum",
  "post_type",
  "tekst",
  "permalink",
  "afbeelding_url",
  "vertoningen",
  "vertoningen_organisch",
  "vertoningen_betaald",
  "bereik",
  "interacties",
  "likes",
  "reacties",
  "opgeslagen",
  "gedeeld",
  "klikken",
  "nieuwe_volgers",
  "videoweergaven",
  "kijktijd_ms",
];

/** Houdt de laatste rij per post-id over; zie de toelichting bij `ontdubbel`. */
function ontdubbelPosts(rijen: unknown[][]): unknown[][] {
  const gezien = new Map<string, unknown[]>();
  for (const rij of rijen) gezien.set(String(rij[0]), rij);
  return [...gezien.values()];
}

/** De datum waarop een post in de grafiek hoort: zijn publicatiemoment. */
function postDatum(tijdstip: unknown, terugval: unknown): string | null {
  const t = tekst(tijdstip);
  if (t && t.length >= 10) return t.slice(0, 10);
  return tekst(terugval);
}

export async function syncFacebookPosts(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("facebook_organic", OPHAALVELDEN.facebook_organic, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.post_id))
    .map((r) => [
      tekst(r.post_id),
      "facebook",
      tekst(r.page_id) ?? tekst(r.account_id) ?? "",
      tekst(r.account_name),
      tekst(r.post_created_time),
      postDatum(r.post_created_time, r.date),
      tekst(r.type),
      tekst(r.post_message_oneline),
      tekst(r.permalink_url),
      tekst(r.full_picture),
      getal(r.post_impressions),
      getal(r.post_impressions_organic),
      getal(r.post_impressions_paid),
      getal(r.post_impressions_unique),
      getal(r.post_engagements),
      getal(r.post_reactions_like_total),
      0, // Reacties en opslagen levert deze connector niet per post.
      0,
      getal(r.post_activity_by_action_type_share),
      0,
      getal(r.post_video_followers),
      getal(r.post_video_views_organic),
      0,
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_posts",
    POST_KOLOMMEN,
    ontdubbelPosts(uit),
    "post_id",
  );
  return {
    onderdeel: "facebook-posts",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

export async function syncInstagramPosts(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("instagram", OPHAALVELDEN.instagram, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.media_id))
    .map((r) => [
      tekst(r.media_id),
      "instagram",
      tekst(r.account_id) ?? "",
      tekst(r.account_name) ?? tekst(r.username),
      tekst(r.timestamp),
      postDatum(r.timestamp, r.date),
      (tekst(r.media_product_type) ?? "").toLowerCase() || null,
      tekst(r.media_caption),
      tekst(r.media_permalink),
      tekst(r.media_url),
      getal(r.media_views),
      // Instagram Insights kent geen betaalde/organische splitsing per post; alles wat
      // hier binnenkomt is de organische weergave van de post.
      getal(r.media_views),
      0,
      getal(r.media_reach),
      getal(r.media_engagement),
      getal(r.media_like_count),
      getal(r.media_comments_count),
      getal(r.media_saved),
      getal(r.media_shares),
      0,
      getal(r.media_follows),
      0,
      getal(r.media_reel_total_watch_time),
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_posts",
    POST_KOLOMMEN,
    ontdubbelPosts(uit),
    "post_id",
  );
  return {
    onderdeel: "instagram-posts",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

export async function syncLinkedInPosts(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("linkedin_organic", OPHAALVELDEN.linkedin_organic, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.post_id) && tekst(r.date))
    .map((r) => [
      tekst(r.post_id),
      "linkedin",
      tekst(r.account_id) ?? "",
      tekst(r.organization_name) ?? tekst(r.account_name),
      null,
      tekst(r.date),
      tekst(r.share_post_type),
      tekst(r.share_text),
      tekst(r.share_url),
      null,
      getal(r.share_impression_count),
      getal(r.share_impression_count),
      0,
      getal(r.share_unique_impressions_count),
      getal(r.share_total_engagements),
      // Een unlike op een gesponsorde post telt LinkedIn als organisch: dan kan dit
      // negatief worden. Negatieve likes bestaan niet, dus nul.
      Math.max(0, getal(r.share_like_count)),
      0,
      0,
      0, // Doorsturen levert LinkedIn niet per post.
      0,
      0,
      0,
      0,
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_posts",
    POST_KOLOMMEN,
    ontdubbelPosts(uit),
    "post_id",
  );
  return {
    onderdeel: "linkedin-posts",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

/**
 * Markeert welke organische posts ook als advertentie zijn ingezet, en hoeveel daaraan
 * is uitgegeven.
 *
 * Dit is de koppeling die geen enkel platform zelf toont. Meta levert bij elke
 * advertentie `effective_object_story_id` in precies het formaat van het Facebook
 * post-id, en een `instagram_permalink_url` die de permalink uit Instagram Insights
 * matcht. Draait één keer na het schrijven van beide kanten, zodat de organische pagina
 * per post kan laten zien wat er organisch gebeurde en wat het geld eraan toevoegde.
 */
export async function koppelPostsAanAdvertenties(client: Client): Promise<SyncResultaat> {
  const start = Date.now();

  // Eerst alles terugzetten: een post die vorige maand werd opgehoogd en nu niet meer,
  // hoort niet voor altijd als "betaald" gemarkeerd te blijven staan. Alleen de posts
  // die in dit venster opnieuw gekoppeld worden, krijgen de vlag weer.
  await client.query(
    `update dataloket.windsor_posts
        set opgehoogd = false, advertentie_uitgaven = 0
      where opgehoogd = true`,
  );

  // Facebook: het advertentieveld is letterlijk het post-id van de organische post.
  const facebook = await client.query(`
    update dataloket.windsor_posts p
       set opgehoogd = true,
           advertentie_uitgaven = b.uitgaven
      from (
        select meta_post_id, sum(uitgaven) as uitgaven
          from dataloket.windsor_advertenties
         where bron = 'meta' and meta_post_id is not null
         group by meta_post_id
      ) b
     where p.bron = 'facebook'
       and p.post_id = b.meta_post_id
  `);

  // Instagram: de permalink van de advertentie is die van de post. De Instagram-
  // permalink staat op elke Meta-advertentierij, ook op de rijen met platform
  // 'facebook' — vandaar de som over álle meta-rijen met deze permalink, niet alleen
  // die met platform 'instagram'.
  const instagram = await client.query(`
    update dataloket.windsor_posts p
       set opgehoogd = true,
           advertentie_uitgaven = b.uitgaven
      from (
        select instagram_permalink, sum(uitgaven) as uitgaven
          from dataloket.windsor_advertenties
         where bron = 'meta' and instagram_permalink is not null
         group by instagram_permalink
      ) b
     where p.bron = 'instagram'
       and p.permalink = b.instagram_permalink
  `);

  const geraakt = (facebook.rowCount ?? 0) + (instagram.rowCount ?? 0);
  return {
    onderdeel: "post-advertentie-koppeling",
    gelezen: geraakt,
    geschreven: geraakt,
    duurMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// Accountontwikkeling
// ---------------------------------------------------------------------------

const ACCOUNT_KOLOMMEN = [
  "datum",
  "bron",
  "account_id",
  "account_naam",
  "volgers",
  "volgers_geschat",
  "volgers_erbij",
  "volgers_eraf",
  "volgers_erbij_betaald",
  "vertoningen",
  "vertoningen_organisch",
  "bereik",
  "interacties",
  "paginaweergaven",
  "aantal_posts",
];

const ACCOUNT_SLEUTEL = "datum, bron, account_id";

/** Houdt per (datum, bron, account) de laatste rij over; zie `ontdubbel`. */
function ontdubbelAccount(rijen: unknown[][]): unknown[][] {
  const gezien = new Map<string, unknown[]>();
  for (const rij of rijen) gezien.set(`${rij[0]} ${rij[1]} ${rij[2]}`, rij);
  return [...gezien.values()];
}

export async function syncFacebookPagina(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const velden = PAGINAVELDEN.facebook_organic ?? [];
  const rijen = await haalOp("facebook_organic", velden, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.date))
    .map((r) => [
      tekst(r.date),
      "facebook",
      tekst(r.account_id) ?? "",
      tekst(r.page_name) ?? tekst(r.account_name),
      // page_follows is het aantal volgers, page_fans het aantal pagina-likes. Volgers
      // is wat de rest van het dashboard "volgers" noemt; bij pagina's die nooit zijn
      // omgezet zijn de twee gelijk.
      getal(r.page_follows) || getal(r.page_fans) || null,
      false,
      getal(r.page_daily_follows),
      getal(r.page_daily_unfollows),
      null,
      getal(r.page_impressions),
      getal(r.page_impressions_organic),
      getal(r.page_impressions_unique),
      getal(r.page_post_engagements),
      getal(r.page_views_total),
      0,
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_account_dag",
    ACCOUNT_KOLOMMEN,
    ontdubbelAccount(uit),
    ACCOUNT_SLEUTEL,
  );
  return {
    onderdeel: "facebook-pagina",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

/**
 * LinkedIn-bedrijfspagina's.
 *
 * Windsor levert hier twee soorten rijen voor dezelfde dag: één met de paginaweergaven
 * en lege volgercijfers, één met de volgercijfers en lege paginaweergaven. Ze moeten dus
 * worden samengevoegd vóór het schrijven — anders overschrijft de tweede rij de eerste
 * en verdwijnt telkens de helft van de cijfers.
 */
export async function syncLinkedInPagina(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const velden = PAGINAVELDEN.linkedin_organic ?? [];
  const rijen = await haalOp("linkedin_organic", velden, van, tot);

  interface Samengevoegd {
    naam: string | null;
    volgers: number | null;
    erbij: number;
    erbijBetaald: number;
    vertoningen: number;
    interacties: number;
    paginaweergaven: number;
  }
  const perDag = new Map<string, Samengevoegd>();

  for (const r of rijen) {
    const datum = tekst(r.date);
    const account = tekst(r.account_id);
    if (!datum || !account) continue;

    const sleutel = `${datum}|${account}`;
    const huidig: Samengevoegd = perDag.get(sleutel) ?? {
      naam: null,
      volgers: null,
      erbij: 0,
      erbijBetaald: 0,
      vertoningen: 0,
      interacties: 0,
      paginaweergaven: 0,
    };

    huidig.naam = huidig.naam ?? tekst(r.organization_name) ?? tekst(r.account_name);
    const volgers = getal(r.organization_follower_count);
    if (volgers) huidig.volgers = volgers;
    huidig.erbij += getal(r.followers_gain_organic);
    huidig.erbijBetaald += getal(r.followers_gain_paid);
    huidig.vertoningen += getal(r.account_analytics_impression_count);
    huidig.interacties += getal(r.account_analytics_total_engagements);
    huidig.paginaweergaven += getal(r.all_page_views);

    perDag.set(sleutel, huidig);
  }

  const uit = [...perDag.entries()].map(([sleutel, w]) => {
    const [datum, account] = sleutel.split("|");
    return [
      datum,
      "linkedin",
      account,
      w.naam,
      w.volgers,
      false,
      w.erbij,
      // LinkedIn rapporteert alleen aanwas, geen vertrek. Nul in plaats van null zou
      // suggereren dat er niemand vertrok; null zegt eerlijk "niet gemeten".
      null,
      w.erbijBetaald,
      w.vertoningen,
      w.vertoningen,
      0,
      w.interacties,
      w.paginaweergaven,
      0,
    ];
  });

  const geschreven = await schrijfBatch(
    client,
    "windsor_account_dag",
    ACCOUNT_KOLOMMEN,
    ontdubbelAccount(uit),
    ACCOUNT_SLEUTEL,
  );
  return {
    onderdeel: "linkedin-pagina",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

/**
 * Instagram — de momentopname die de historie moet worden.
 *
 * Twee opvragingen, want de API laat ze niet combineren:
 *
 *  1. `followers_count` negeert de periode volledig en geeft één rij per account met de
 *     stand van vandaag. Die schrijven we weg op de datum van vandaag. Draait de sync
 *     een nacht niet, dan ontbreekt die dag voorgoed — de grafiek moet dus tegen gaten
 *     kunnen, en dat is precies waarom `volgers_geschat` bestaat.
 *  2. De dagcijfers (bereik, interacties, nieuwe volgers) werken wél over een periode,
 *     maar niet verder terug dan dertig dagen. Het venster van de sync valt daar precies
 *     binnen; een langere handmatige run wordt hier afgekapt in plaats van te falen.
 */
export async function syncInstagramAccount(
  client: Client,
  van: string,
  tot: string,
): Promise<SyncResultaat> {
  const start = Date.now();
  const vandaag = datumTekst(new Date());

  // Het venster van deze connector is dertig dagen; verder terug weigert de API.
  const vroegst = new Date();
  vroegst.setUTCDate(vroegst.getUTCDate() - 29);
  const vanBeperkt = van < datumTekst(vroegst) ? datumTekst(vroegst) : van;

  const dagcijfers = await haalOp(
    "instagram",
    [
      "date",
      "account_id",
      "account_name",
      "username",
      "follower_count_1d",
      "reach",
      "accounts_engaged",
      "total_interactions",
    ],
    vanBeperkt,
    tot,
  );

  const standen = await haalOp(
    "instagram",
    ["date", "account_id", "account_name", "username", "followers_count", "media_count"],
    vandaag,
    vandaag,
  );

  const volgersNu = new Map<string, number>();
  const naamVan = new Map<string, string | null>();
  for (const r of standen) {
    const account = tekst(r.account_id);
    if (!account) continue;
    volgersNu.set(account, getal(r.followers_count));
    naamVan.set(account, tekst(r.account_name) ?? tekst(r.username));
  }

  const uit = dagcijfers
    .filter((r) => tekst(r.date) && tekst(r.account_id))
    .map((r) => {
      const account = tekst(r.account_id) as string;
      const datum = tekst(r.date) as string;
      return [
        datum,
        "instagram",
        account,
        naamVan.get(account) ?? tekst(r.account_name) ?? tekst(r.username),
        // Alleen op vandaag kennen we de echte stand; voor eerdere dagen laten we
        // volgers leeg in plaats van terug te rekenen. Terugrekenen uit de dagelijkse
        // aanwas klopt niet — dat cijfer telt alleen nieuwe volgers, geen vertrokken.
        datum === vandaag ? (volgersNu.get(account) ?? null) : null,
        true,
        getal(r.follower_count_1d),
        null,
        null,
        0,
        0,
        getal(r.reach),
        getal(r.total_interactions),
        // Instagram heeft geen werkend profielbezoek-cijfer meer: zowel `profile_views`
        // als `profile_views_1d` zijn door Meta afgevoerd en leveren altijd leeg op.
        // Een nul is hier eerlijker dan een vervangend cijfer dat iets anders meet.
        0,
        0,
      ];
    });

  // Accounts die vandaag geen dagcijfers hadden, krijgen alsnog hun momentopname —
  // anders ontbreekt die dag in de reeks zodra een account even stil is.
  for (const [account, volgers] of volgersNu) {
    if (uit.some((rij) => rij[0] === vandaag && rij[2] === account)) continue;
    uit.push([
      vandaag,
      "instagram",
      account,
      naamVan.get(account) ?? null,
      volgers,
      true,
      0,
      null,
      null,
      0,
      0,
      0,
      0,
      0,
      0,
    ]);
  }

  const geschreven = await schrijfBatch(
    client,
    "windsor_account_dag",
    ACCOUNT_KOLOMMEN,
    ontdubbelAccount(uit),
    ACCOUNT_SLEUTEL,
  );
  return {
    onderdeel: "instagram-account",
    gelezen: dagcijfers.length + standen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

/**
 * Telt per dag en account hoeveel er is gepubliceerd.
 *
 * Draait ná de posts, uit de posttabel zelf: het aantal posts is een eigenschap van wat
 * we hebben opgeslagen, niet iets dat de API apart levert.
 */
export async function telPostsPerDag(client: Client, van: string): Promise<SyncResultaat> {
  const start = Date.now();
  const res = await client.query(
    `update dataloket.windsor_account_dag a
        set aantal_posts = t.aantal
       from (
         select datum, bron, account_id, count(*) as aantal
           from dataloket.windsor_posts
          where datum >= $1
          group by datum, bron, account_id
       ) t
      where a.datum = t.datum and a.bron = t.bron and a.account_id = t.account_id`,
    [van],
  );
  return {
    onderdeel: "posts-per-dag",
    gelezen: res.rowCount ?? 0,
    geschreven: res.rowCount ?? 0,
    duurMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// Website — Google Analytics 4
// ---------------------------------------------------------------------------

/**
 * Vier opvragingen, vier tabellen — en één gedeelde manier van ontdubbelen.
 *
 * GA4 levert per dag per property een rij per combinatie van dimensies. Net als bij de
 * advertenties kan dezelfde sleutel twee keer binnenkomen zodra een dimensie leeg
 * terugkomt ("(not set)" naast een lege string), en `insert … on conflict do update` mag
 * dezelfde rij binnen één statement niet twee keer raken. Samenvoegen gebeurt daarom
 * vóór het schrijven, en door **op te tellen**: twee rijen met dezelfde sleutel zijn twee
 * stukjes van hetzelfde cijfer, geen correctie op elkaar. Dat is dezelfde afweging — en
 * dezelfde eerder gemaakte fout — als bij `ontdubbel` hierboven.
 */
export function telSamen(
  rijen: unknown[][],
  sleutelIndexen: number[],
  metingIndexen: number[],
): unknown[][] {
  const gezien = new Map<string, unknown[]>();
  for (const rij of rijen) {
    // NUL-byte als scheidingsteken, want een pagina-pad of campagnenaam mag zelf een
    // spatie of streepje bevatten zonder dat twee sleutels samenvallen.
    const sleutel = sleutelIndexen.map((i) => String(rij[i])).join("\u0000");
    const eerdere = gezien.get(sleutel);
    if (!eerdere) {
      gezien.set(sleutel, rij);
      continue;
    }
    for (const i of metingIndexen) eerdere[i] = getal(eerdere[i]) + getal(rij[i]);
  }
  return [...gezien.values()];
}

/**
 * Een dimensiewaarde uit GA4.
 *
 * Leeg en "(not set)" worden allebei een lege string: het is dezelfde toestand, en twee
 * schrijfwijzen voor "onbekend" leveren twee regels in de tabel op die niemand uit elkaar
 * kan houden. De kolommen zijn `not null default ''`, dus een lege string is hier de
 * enige veilige waarde — een NULL in de primary key telt in Postgres als uniek en zou de
 * upsert laten verdubbelen.
 */
function dimensie(waarde: unknown): string {
  const t = tekst(waarde);
  if (!t) return "";
  if (t === "(not set)") return "";
  // Afkappen op duizend tekens. Niet uit zuinigheid maar omdat deze waarden in een
  // primary key belanden, en een btree-indexregel in Postgres maximaal ~2.700 bytes mag
  // zijn: één absurd lang pad zou anders niet die ene rij maar de hele batch van
  // vijfhonderd laten omvallen, met een foutmelding waar niemand iets aan heeft. Duizend
  // is ruim boven elk werkelijk voorkomend pad of event, dus in de praktijk gebeurt dit
  // nooit — en gebeurt het tóch, dan verliezen we het staartje van één pad in plaats van
  // een nacht aan data.
  return t.length > 1000 ? t.slice(0, 1000) : t;
}

const GA4_VERKEER_KOLOMMEN = [
  "datum",
  "account_id",
  "website",
  "kanaalgroep",
  "bron_medium",
  "campagne",
  "apparaat",
  "sessies",
  "gebruikers",
  "nieuwe_gebruikers",
  "betrokken_sessies",
  "weergaven",
  "conversies",
  "betrokkenheidstijd",
];

export async function syncGa4Verkeer(
  client: Client,
  van: string,
  tot: string,
  alleenNieuw = false,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("googleanalytics4", GA4_VERKEERVELDEN, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.date) && tekst(r.account_id))
    .map((r) => [
      tekst(r.date),
      tekst(r.account_id) as string,
      tekst(r.account_name),
      dimensie(r.session_default_channel_group),
      dimensie(r.session_source_medium),
      dimensie(r.campaign),
      dimensie(r.devicecategory),
      getal(r.sessions),
      getal(r.totalusers),
      getal(r.newusers),
      getal(r.engaged_sessions),
      getal(r.screen_page_views),
      getal(r.conversions),
      // GA4 levert de betrokkenheidstijd in seconden; wij bewaren hem zo en delen pas in
      // de browser. Een gemiddelde opslaan zou betekenen dat het over een periode niet
      // meer opnieuw te berekenen is.
      Math.round(getal(r.user_engagement_duration)),
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_ga4_verkeer",
    GA4_VERKEER_KOLOMMEN,
    telSamen(uit, [0, 1, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12, 13]),
    "datum, account_id, kanaalgroep, bron_medium, campagne, apparaat",
    alleenNieuw,
  );
  return { onderdeel: "ga4-verkeer", gelezen: rijen.length, geschreven, duurMs: Date.now() - start };
}

const GA4_LANDINGS_KOLOMMEN = [
  "datum",
  "account_id",
  "website",
  "landingspagina",
  "kanaalgroep",
  "campagne",
  "sessies",
  "gebruikers",
  "nieuwe_gebruikers",
  "betrokken_sessies",
  "conversies",
];

export async function syncGa4Landingspaginas(
  client: Client,
  van: string,
  tot: string,
  alleenNieuw = false,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("googleanalytics4", GA4_LANDINGSVELDEN, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.date) && tekst(r.account_id))
    .map((r) => [
      tekst(r.date),
      tekst(r.account_id) as string,
      tekst(r.account_name),
      dimensie(r.landing_page),
      dimensie(r.session_default_channel_group),
      dimensie(r.campaign),
      getal(r.sessions),
      getal(r.totalusers),
      getal(r.newusers),
      getal(r.engaged_sessions),
      getal(r.conversions),
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_ga4_landingspaginas",
    GA4_LANDINGS_KOLOMMEN,
    telSamen(uit, [0, 1, 3, 4, 5], [6, 7, 8, 9, 10]),
    "datum, account_id, landingspagina, kanaalgroep, campagne",
    alleenNieuw,
  );
  return {
    onderdeel: "ga4-landingspaginas",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

const GA4_PAGINA_KOLOMMEN = [
  "datum",
  "account_id",
  "website",
  "pagina",
  "kanaalgroep",
  "weergaven",
  "gebruikers",
  "sessies",
  "events",
  "conversies",
  "betrokkenheidstijd",
];

export async function syncGa4Paginas(
  client: Client,
  van: string,
  tot: string,
  alleenNieuw = false,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("googleanalytics4", GA4_PAGINAVELDEN, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.date) && tekst(r.account_id))
    .map((r) => [
      tekst(r.date),
      tekst(r.account_id) as string,
      tekst(r.account_name),
      dimensie(r.page_path),
      dimensie(r.session_default_channel_group),
      getal(r.screen_page_views),
      getal(r.totalusers),
      getal(r.sessions),
      getal(r.event_count),
      getal(r.conversions),
      Math.round(getal(r.user_engagement_duration)),
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_ga4_paginas",
    GA4_PAGINA_KOLOMMEN,
    telSamen(uit, [0, 1, 3, 4], [5, 6, 7, 8, 9, 10]),
    "datum, account_id, pagina, kanaalgroep",
    alleenNieuw,
  );
  return { onderdeel: "ga4-paginas", gelezen: rijen.length, geschreven, duurMs: Date.now() - start };
}

/**
 * Hoeveel dagen `windsor_ga4_paginas` en `windsor_ga4_landingspaginas` bewaren (vandaag
 * meegeteld als dag 0). Besluit van de eigenaar, 9 december 2026: de database zat op het
 * gratis Supabase-plan ruim over de 500 MB en Supabase weigerde daarop elke inlog (HTTP 402).
 * Deze twee tabellen waren samen 330 MB; met vijf dagen zijn ze een paar MB.
 */
export const GA4_PAGINAS_BEWAARDAGEN = 5;

/**
 * Snoeit de twee paginatabellen terug tot de laatste `GA4_PAGINAS_BEWAARDAGEN` dagen. Draait
 * na de website-sync, ook na "Data ophalen": wat die eerder ophaalt, verdwijnt hier weer.
 */
export async function ruimGa4PaginasOp(client: Client): Promise<SyncResultaat> {
  const start = Date.now();
  let verwijderd = 0;
  for (const tabel of ["windsor_ga4_paginas", "windsor_ga4_landingspaginas"]) {
    const res = await client.query(
      `delete from dataloket.${tabel} where datum < current_date - $1::int`,
      [GA4_PAGINAS_BEWAARDAGEN],
    );
    verwijderd += res.rowCount ?? 0;
  }
  return { onderdeel: "ga4-paginas-opruimen", gelezen: 0, geschreven: verwijderd, duurMs: Date.now() - start };
}

const GA4_EVENT_KOLOMMEN = [
  "datum",
  "account_id",
  "website",
  "event_naam",
  "kanaalgroep",
  "events",
  "gebruikers",
  "conversies",
];

export async function syncGa4Events(
  client: Client,
  van: string,
  tot: string,
  alleenNieuw = false,
): Promise<SyncResultaat> {
  const start = Date.now();
  const rijen = await haalOp("googleanalytics4", GA4_EVENTVELDEN, van, tot);

  const uit = rijen
    .filter((r) => tekst(r.date) && tekst(r.account_id) && tekst(r.event_name))
    .map((r) => [
      tekst(r.date),
      tekst(r.account_id) as string,
      tekst(r.account_name),
      dimensie(r.event_name),
      dimensie(r.session_default_channel_group),
      getal(r.event_count),
      getal(r.totalusers),
      getal(r.conversions),
    ]);

  const geschreven = await schrijfBatch(
    client,
    "windsor_ga4_events",
    GA4_EVENT_KOLOMMEN,
    telSamen(uit, [0, 1, 3, 4], [5, 6, 7]),
    "datum, account_id, event_naam, kanaalgroep",
    alleenNieuw,
  );
  return { onderdeel: "ga4-events", gelezen: rijen.length, geschreven, duurMs: Date.now() - start };
}

// ---------------------------------------------------------------------------
// Website — events × pagina, voor de GA-conversies per campagne
// ---------------------------------------------------------------------------

/**
 * Parameters die per klik of per verzending uniek zijn en niets over de pagina zeggen.
 *
 * Ze moeten eruit vóór het schrijven, niet bij het lezen: `fbclid` alleen al maakte op
 * udenhout.nl van 116 bezoeken aan dezelfde pagina 116 verschillende sleutels op één dag.
 * De utm-parameters staan erbij omdat de utm-campagne al een eigen kolom heeft
 * (`campagne`) — in de querystring zijn ze alleen een tweede, rommeliger kopie daarvan.
 * Vergeleken wordt zonder hoofdlettergevoeligheid (`M_BT` en `m_bt` komen allebei voor).
 */
const TRACKINGPARAMETERS = new Set([
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "dclid",
  "gclsrc",
  "msclkid",
  "ttclid",
  "li_fat_id",
  "twclid",
  "srsltid",
  "_gl",
  "_ga",
  "m_bt",
  "mc_cid",
  "mc_eid",
  "email_id",
]);

function isTrackingParameter(naam: string): boolean {
  const n = naam.toLowerCase();
  return n.startsWith("utm_") || TRACKINGPARAMETERS.has(n);
}

/**
 * Een querystring zonder trackingparameters, in de oorspronkelijke volgorde en
 * schrijfwijze. Niet gedecodeerd: wie filtert op "merk=audi" moet precies zien wat er in
 * de adresbalk stond, en een decode-fout op een half gecodeerde URL mag geen rij kosten.
 */
export function schoonQuerystring(querystring: string): string {
  return querystring
    .split("&")
    .filter((deel) => {
      if (!deel) return false;
      const naam = deel.split("=")[0];
      return !isTrackingParameter(naam);
    })
    .join("&");
}

/** `/auto?merk=audi&fbclid=x` → `["/auto", "merk=audi"]`. Een `#…` valt weg. */
export function splitsPaginaPad(padMetQuery: string): [string, string] {
  const zonderAnker = padMetQuery.split("#")[0];
  const vraagteken = zonderAnker.indexOf("?");
  if (vraagteken === -1) return [zonderAnker, ""];
  return [zonderAnker.slice(0, vraagteken), schoonQuerystring(zonderAnker.slice(vraagteken + 1))];
}

const GA4_EVENTPAGINA_KOLOMMEN = [
  "datum",
  "account_id",
  "website",
  "event_naam",
  "pagina",
  "querystring",
  "kanaalgroep",
  "campagne",
  "events",
  "conversies",
];

/**
 * Events × pagina's, zonder de events die op elke pagina vuren.
 *
 * Het filter gaat mee naar Windsor (`GA4_EVENT_RUIS`), zodat page_view en consorten niet
 * eens over de lijn komen — met querystring erbij zou dat per property per dag ruim
 * honderdduizend rijen zijn. Hier wordt nog eens gefilterd, als vangnet: valt het filter
 * aan Windsors kant ooit stilletjes weg, dan wordt de sync trager maar de tabel niet
 * ineens dertig keer zo groot.
 *
 * Na het splitsen en opschonen van de querystring vallen er rijen samen (dezelfde pagina,
 * ander fbclid); `telSamen` telt die op, net als bij de andere GA4-tabellen.
 */
export async function syncGa4EventPaginas(
  client: Client,
  van: string,
  tot: string,
  alleenNieuw = false,
): Promise<SyncResultaat> {
  const start = Date.now();
  const filter: WindsorFilter = [];
  for (const event of GA4_EVENT_RUIS) {
    if (filter.length > 0) filter.push("and");
    filter.push(["event_name", "neq", event]);
  }
  const rijen = await haalOp("googleanalytics4", GA4_EVENTPAGINAVELDEN, van, tot, filter);
  const ruis = new Set(GA4_EVENT_RUIS);

  const uit = rijen
    .filter((r) => tekst(r.date) && tekst(r.account_id) && tekst(r.event_name))
    .filter((r) => !ruis.has(tekst(r.event_name) as string))
    .map((r) => {
      const [pagina, querystring] = splitsPaginaPad(dimensie(r.page_path_plus_query_string));
      return [
        tekst(r.date),
        tekst(r.account_id) as string,
        tekst(r.account_name),
        dimensie(r.event_name),
        dimensie(pagina),
        dimensie(querystring),
        dimensie(r.session_default_channel_group),
        dimensie(r.campaign),
        getal(r.event_count),
        getal(r.conversions),
      ];
    });

  const geschreven = await schrijfBatch(
    client,
    "windsor_ga4_event_paginas",
    GA4_EVENTPAGINA_KOLOMMEN,
    telSamen(uit, [0, 1, 3, 4, 5, 6, 7], [8, 9]),
    "datum, account_id, event_naam, pagina, querystring, kanaalgroep, campagne",
    alleenNieuw,
  );
  return {
    onderdeel: "ga4-event-paginas",
    gelezen: rijen.length,
    geschreven,
    duurMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// Leads van udenhout.nl — het tabblad Leads (migratie 0033)
// ---------------------------------------------------------------------------

const LEAD_KOLOMMEN = [
  "datum",
  "event",
  "bron_medium",
  "campagne",
  "merk",
  "model",
  "formulier",
  "aantal",
];

/**
 * Schrijft de leadrijen met één multi-row insert per batch.
 *
 * Bewust een kale `insert` en geen upsert: de tabel heeft geen primary key (zie de kop van
 * migratie 0033) en wordt vlak ervoor leeggemaakt. `leadRijenUitWindsor` heeft de rijen
 * al op hun sleutel samengevoegd, dus er kunnen geen dubbelen binnenkomen.
 */
async function schrijfLeads(client: Client, leads: LeadRij[]): Promise<number> {
  const BATCH = 500;
  for (let i = 0; i < leads.length; i += BATCH) {
    const deel = leads.slice(i, i + BATCH);
    const waarden: unknown[] = [];
    const groepen = deel.map((r) => {
      const rij = [r.datum, r.event, r.bronMedium, r.campagne, r.merk, r.model, r.formulier, r.aantal];
      const plaatshouders = rij.map((waarde) => {
        waarden.push(waarde);
        return `$${waarden.length}`;
      });
      return `(${plaatshouders.join(", ")})`;
    });
    await client.query(
      `insert into dataloket.windsor_ga4_leads (${LEAD_KOLOMMEN.join(", ")}) values ${groepen.join(", ")}`,
      waarden,
    );
  }
  return leads.length;
}

/**
 * Het filter dat de lead-events bij Windsor vraagt: alles met "lead" in de naam, of een van
 * de events die het team zelf als lead aanwees (`LEADS_EXTRA_EVENTS`).
 *
 * Aan Windsors kant gefilterd, zodat wat geen lead is niet eens over de lijn komt.
 * `leadRijenUitWindsor` filtert daarna nog eens met dezelfde regel, als vangnet.
 */
export function leadEventFilter(): WindsorFilter {
  const filter: WindsorFilter = [["event_name", "contains", "lead"]];
  for (const event of LEADS_EXTRA_EVENTS) {
    filter.push("or", ["event_name", "eq", event]);
  }
  return filter;
}

export interface LeadsSyncOpties {
  /** Voor tests: een andere opvraging dan de echte Windsor-aanroep. */
  haal?: typeof haalOp;
  /** Voor tests: een vast "nu", zodat het venster niet met de klok meeschuift. */
  nu?: Date;
}

/**
 * De lead-events van udenhout.nl: vanaf 1 juni 2026 bewaard, de laatste dertig dagen elke
 * nacht vervangen.
 *
 * De tabel is een archief vanaf `LEADS_VANAF`; alleen de laatste dertig dagen
 * (`leadsVenster`) worden elke nacht opnieuw opgehaald en vervangen, zodat late toeschrijving
 * van GA4 meekomt. Mist het begin (de eerste keer, of na een lege tabel), dan haalt hij
 * eenmalig alles vanaf 1 juni op, in stukken van een maand (`AANVUL_STUK_DAGEN`).
 *
 * Twee dingen houden dat veilig:
 *
 *  1. **Eerst ophalen, dan pas wissen.** Faalt Windsor, dan staat gisteren's data er nog.
 *  2. **Een leeg antwoord is een fout, geen nul.** Dertig dagen zonder één lead op
 *     udenhout.nl bestaat niet; een leeg antwoord is een storing aan Windsors kant of een
 *     verkeerd veld, en dan hoort de tabel ongemoeid te blijven.
 *
 * Wissen en schrijven staan in één transactie: een lezer ziet de oude of de nieuwe stand,
 * nooit een halve. Er wordt alleen gewist wat opnieuw is opgehaald (plus eventuele rijen
 * van vóór 1 juni, die er niet horen).
 *
 * Staat buiten de stukken van `draai`: het venster hangt niet af van de periode die de
 * aanroeper vroeg — zie `lib/windsor/uitvoeren.ts`.
 */
export async function syncGa4Leads(
  client: Client,
  opties: LeadsSyncOpties = {},
): Promise<SyncResultaat> {
  const start = Date.now();
  const recent = leadsVenster(opties.nu);
  const tot = recent.tot;
  const haal = opties.haal ?? haalOp;

  // Staat het begin er al? Een week speling: een dag zonder lead mag niet elke nacht een
  // volledige aanvulronde veroorzaken.
  const stand = await client.query(
    "select min(datum)::text as eerste from dataloket.windsor_ga4_leads",
  );
  const eerste: string | null = stand.rows?.[0]?.eerste ?? null;
  const aanvullen = eerste === null || eerste > verschuifDatum(LEADS_VANAF, 7);
  const van = aanvullen ? LEADS_VANAF : [recent.van, LEADS_VANAF].sort()[1];

  // Ophalen in stukken van een maand: één opvraging over een half jaar met zeven dimensies
  // is groter dan nodig, en een stuk dat faalt is opnieuw te proberen zonder de rest.
  const rijen: WindsorRij[] = [];
  for (let stukVan = van; stukVan <= tot; stukVan = verschuifDatum(stukVan, AANVUL_STUK_DAGEN)) {
    const stukTot = [verschuifDatum(stukVan, AANVUL_STUK_DAGEN - 1), tot].sort()[0];
    rijen.push(
      ...(await haal("googleanalytics4", GA4_LEADVELDEN, stukVan, stukTot, leadEventFilter(), [
        LEADS_GA4_PROPERTY,
      ])),
    );
  }
  const leads = leadRijenUitWindsor(rijen);

  if (leads.length === 0) {
    return {
      onderdeel: "ga4-leads",
      gelezen: rijen.length,
      geschreven: 0,
      duurMs: Date.now() - start,
      fout: `geen lead-events ontvangen voor ${van} t/m ${tot}; de tabel is ongemoeid gelaten`,
    };
  }

  await client.query("begin");
  try {
    await client.query(
      "delete from dataloket.windsor_ga4_leads where datum >= $1::date or datum < $2::date",
      [van, LEADS_VANAF],
    );
    await schrijfLeads(client, leads);
    await client.query("commit");
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  }

  return {
    onderdeel: "ga4-leads",
    gelezen: rijen.length,
    geschreven: leads.length,
    duurMs: Date.now() - start,
  };
}

/** Hoeveel dagen één opvraging bij Windsor beslaat als de sync aanvult vanaf 1 juni. */
const AANVUL_STUK_DAGEN = 31;
