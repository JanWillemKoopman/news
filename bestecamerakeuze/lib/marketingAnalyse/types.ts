/**
 * Marketing analyse — de vormen die Claude Code wegschrijft en het dashboard toont.
 *
 * De verdeling van werk (zie campagne-analyse-tool.md):
 *  - De **analyse opzet** (`marketing_analyse_opzetten`) is de soort analyse: Campagne analyse
 *    (de standaard) of bijv. een maandrapportage. Hij bepaalt het briefingformulier en de prompt.
 *    Vanuit het dashboard maak je alleen een Campagne analyse; rapportages komen via Claude Code.
 *  - De **prompt** van de opzet (`marketing_analyse_prompts`) zegt hoe er geanalyseerd en
 *    geoordeeld wordt; bij Campagne analyse met een hoofdstuk per label.
 *  - De **semantic layer** (`marketing_analyse_semantiek`) zegt per databron hoe de data te
 *    lezen is, en in het blok Algemeen welke accounts bij welk bedrijf horen.
 *  - De **Data correctie** (per campagne) zegt wat er bij een vorige analyse niet klopte.
 *  - Dit bestand is het **formaat** van het resultaat: generiek, zodat de hoofdprompt de
 *    analyse anders kan opzetten zonder dat het dashboard hoeft te veranderen.
 *  - De werkwijze voor Claude Code staat in de skill `.claude/skills/marketing-analyse/`.
 *
 * Verander je hier iets, pas dan de skill in dezelfde wijziging aan.
 */

/** Het enige bedrijf waarvoor de leads en orders uit Syntec ("Data leads", "Data orders") van toepassing zijn. */
export const BEDRIJF_MET_SYNTEC = "Van den Udenhout";

export type Label = "tussentijds" | "eind";

export const LABEL_NAAM: Record<Label, string> = {
  tussentijds: "Tussentijdse evaluatie",
  eind: "Eindevaluatie",
};

/** Het id van de standaardopzet Campagne analyse (vast, migratie 0044). */
export const STANDAARD_OPZET_ID = "7d0c0000-0000-4000-8000-000000000001";

/**
 * Welk briefingformulier een opzet heeft. `campagne`: de volledige briefing, met funnel en
 * kosten in het overzicht en een label. `rapportage`: naam, open periode, omschrijving.
 */
export type Formulier = "campagne" | "rapportage";

export const FORMULIER_NAAM: Record<Formulier, string> = {
  campagne: "Campagne (volledige briefing, funnel en kosten)",
  rapportage: "Rapportage (naam, periode en omschrijving)",
};

/**
 * Hoe vaak de analyseronde een analyse maakt (migratie 0049, plan §17). Uit = nooit, ook geen
 * eindevaluatie; een losse analyse kan nog wel. De rekenregel staat in `planning.ts`.
 */
export type Planning = "uit" | "week" | "maand" | "kwartaal";

export const PLANNINGEN: readonly Planning[] = ["uit", "week", "maand", "kwartaal"];

export const PLANNING_NAAM: Record<Planning, string> = {
  uit: "Uit",
  week: "Wekelijks",
  maand: "Maandelijks",
  kwartaal: "Per kwartaal",
};

export function isPlanning(x: unknown): x is Planning {
  return typeof x === "string" && (PLANNINGEN as readonly string[]).includes(x);
}

/** Een analyse opzet (analysetype), elk met een eigen prompt. */
export interface MaOpzet {
  id: string;
  naam: string;
  formulier: Formulier;
  /** Vaste bedrijven; leeg = de gebruiker kiest ze in de briefing. */
  bedrijven: string[];
  volgorde: number;
  actief: boolean;
  standaard: boolean;
  /** De planning die een nieuwe analyse met deze opzet krijgt. */
  standaardPlanning: Planning;
  /** Er staat een prompt voor deze opzet (Campagne analyse heeft altijd de standaardtekst). */
  heeftPrompt: boolean;
  aantalCampagnes: number;
}

/** De briefing die het team invult. */
export interface MaCampagne {
  id: string;
  opzetId: string;
  naam: string;
  /** Voor welke van onze bedrijven de analyse is; minstens één. */
  bedrijven: string[];
  merk: string | null;
  modellen: string[];
  startdatum: string | null;
  einddatum: string | null;
  /** De open periode van een rapportage ("Afgelopen 3 maanden"); Claude legt hem bij elke analyse uit. */
  periodeTekst: string | null;
  doel: string | null;
  budget: number | null;
  omschrijving: string | null;
  /** De campagnepagina('s), volledige URL's. Leeg bij een rapportage. */
  campagnePaginas: string[];
  dataCorrectie: string | null;
  dataCorrectieBijgewerktOp: string | null;
  /** Hoe vaak de analyseronde deze analyse maakt. */
  planning: Planning;
  /** Loopt mee met de planning (planning ≠ uit); lees `planning`. */
  analyseRonde: boolean;
  /** Uit welk voorstel de campagne kwam (migratie 0046); null als hij met de hand is aangemaakt. */
  voorstelId: string | null;
  aangemaaktOp: string;
  bijgewerktOp: string;
}

/** Wat de gebruiker in het briefingformulier invult. */
export type MaCampagneInvoer = Pick<
  MaCampagne,
  | "opzetId"
  | "naam"
  | "bedrijven"
  | "merk"
  | "modellen"
  | "startdatum"
  | "einddatum"
  | "periodeTekst"
  | "doel"
  | "budget"
  | "omschrijving"
  | "campagnePaginas"
  | "dataCorrectie"
>;

export type DoelStatus = "voor" | "op-koers" | "achter" | "onbekend";

export const DOEL_STATUS_NAAM: Record<DoelStatus, string> = {
  voor: "Voor op schema",
  "op-koers": "Op koers",
  achter: "Achter op schema",
  onbekend: "Niet te beoordelen",
};

/** Het oordeel van de analyse over het doel uit de briefing (het doel is vrije tekst). */
export interface DoelOordeel {
  status: DoelStatus;
  /** Eén of twee zinnen: waarom. */
  toelichting: string;
}

/**
 * Waar het leadcijfer van een Campagne analyse vandaan komt (besluit van de eigenaar,
 * 25 november 2026): standaard Google Analytics; Syntec alleen als het doel in de briefing dat
 * expliciet zegt, en dan alleen leads met Kanaalgroep "Internet" én "udenhout.nl" in Kanaal of
 * Onderwerp (view `marketing_analyse_leads_website`). Nooit opgeteld of gemengd.
 */
export type LeadBron = "syntec" | "ga4";

/**
 * De vaste cijfers per analyse voor de overzichtstabel. Null als de analyse het niet kon
 * bepalen; `leadsSyntec` is bij elk ander bedrijf dan Van den Udenhout altijd null (n.v.t.).
 */
export interface MaKerncijfers {
  /**
   * De kosten van de campagne in euro, die tegen het budget staan. Sinds 2 december 2026 (besluit van de
   * eigenaar) de mediakosten plus de extra kanaalkosten (`kanaalkosten`); daarvóór alleen de mediakosten.
   */
  kosten?: number | null;
  /**
   * Alleen de mediakosten uit de advertentieplatformen (Google Ads, Meta Ads, LinkedIn Ads): de teller van
   * kosten per klik en per 1.000 vertoningen. Ontbreekt bij analyses van vóór 2 december 2026; dan is
   * `kosten` de mediakosten (`mediakostenVan`).
   */
  mediakosten?: number | null;
  /**
   * De extra kanaalkosten uit `lead_kanaalkosten` (Gaspedaal, Bing, DPG …), per maand verdeeld over de
   * sessies van die bron/medium op de campagnepagina('s); alleen Van den Udenhout. 0 als er geen waren,
   * null of weg als het niet van toepassing is (ander bedrijf, oudere analyse).
   */
  kanaalkosten?: number | null;
  /** Vertoningen betaald + organisch. */
  vertoningen?: number | null;
  /** Alleen de vertoningen van de advertenties (Google Ads, Meta Ads, LinkedIn Ads samen); noemer van de CTR. */
  vertoningenAds?: number | null;
  /** Klikken op advertenties (Google Ads clicks, Meta link clicks, LinkedIn clicks samen); teller van de CTR. */
  klikken?: number | null;
  /** Sessies die op de campagnepagina('s) begonnen (GA4). */
  sessies?: number | null;
  /** Alle lead-events in sessies die op de campagnepagina begonnen (GA4); context. */
  leadEvents?: number | null;
  /**
   * Leads in Syntec voor merk/model in de periode, alleen websiteleads van udenhout.nl
   * (Kanaalgroep "Internet" én "udenhout.nl" in Kanaal of Onderwerp); alleen Van den Udenhout.
   */
  leadsSyntec?: number | null;
  /** Vervallen sinds 25 november 2026 (alles in `leadsSyntec` is al Internet); oude versies hebben hem nog. */
  leadsSyntecInternet?: number | null;
  /**
   * De drie cijfers in de leadkolom van het overzicht (besluit van de eigenaar, 27 november 2026).
   * `leadsGa4`: de lead-events van de soort uit het doel in sessies die op de campagnepagina
   * begonnen (GA4), altijd, ook als het leadcijfer tegen het doel uit Syntec komt.
   */
  leadsGa4?: number | null;
  /**
   * Internetleads in Syntec (Kanaalgroep "Internet", alle kanalen daarbinnen) voor merk en
   * modellen in de periode, van de soort die de briefing noemt (anders alle soorten). Alleen als
   * Van den Udenhout in de briefing staat (bij meer bedrijven alleen dat deel) én de briefing een
   * merk en minstens één model heeft; anders null.
   */
  leadsInternet?: number | null;
  /** Wat er in `leadsInternet` is geteld, in gewone taal ("proefritten", "alle soorten"). */
  leadsInternetSoort?: string | null;
  /**
   * Orders in Syntec voor merk en modellen in de periode. Standaard alle klantgroepen van Nieuw
   * en Gebruikt; de briefing kan dat beperken ("alleen koop particulier"). Zelfde voorwaarden als
   * `leadsInternet`; anders null.
   */
  ordersSyntec?: number | null;
  /** Welke orders er in `ordersSyntec` zijn geteld, in gewone taal ("alle orders, nieuw en gebruikt"). */
  ordersSoort?: string | null;
  /** Uit welke bron `leadsDoel` komt. */
  leadBron?: LeadBron | null;
  /**
   * HET leadcijfer van de campagne, dat het overzicht tegen het doel zet: de leads van de soort
   * uit het doel ("20 proefritten" → alleen proefritten), uit `leadBron`. Bij GA4 de lead-events
   * van die soort in sessies die op de campagnepagina begonnen; bij Syntec de websiteleads van
   * die soort.
   */
  leadsDoel?: number | null;
  /** Welke soort er in `leadsDoel` is geteld, in gewone taal ("proefritten", "alle autoleads"). */
  leadsDoelSoort?: string | null;
  /**
   * Het aantal leads uit het doel van de briefing (vrije tekst, bijv. "20 proefritten" → 20),
   * zoals de analyse het las. Null als het doel niet over een aantal leads gaat.
   */
  doelLeads?: number | null;
  doel?: DoelOordeel | null;
  /**
   * De uitsplitsing achter de cijfers hierboven, voor de hover in Campagne analyse (28 november 2026).
   * De analyse levert hem mee; het dashboard toont een blok alleen als de rijen precies optellen
   * tot het cijfer waar ze bij horen (`leesUitsplitsing` in `uitsplitsing.ts`), anders niet.
   */
  uitsplitsing?: MaUitsplitsing | null;
}

/** Eén regel van een uitsplitsing: een naam, eventueel een technische naam erbij, en een aantal. */
export interface MaUitsplitsingRegel {
  naam: string;
  /** Bijv. de eventnaam `generate_lead_proefrit` bij de naam "Proefrit". */
  detail?: string | null;
  aantal: number;
}

/** Eén advertentieplatform: dezelfde definities als `kosten`, `vertoningenAds` en `klikken`. */
export interface MaUitsplitsingPlatform {
  /** "Google Ads", "Meta Ads" of "LinkedIn Ads". */
  naam: string;
  kosten: number | null;
  vertoningen: number | null;
  klikken: number | null;
}

/**
 * Eén bron/medium met extra kanaalkosten (`lead_kanaalkosten`): het deel van de maandbedragen dat op de
 * sessies op de campagnepagina valt. `naam` is precies de naam van het kanaal in `sessies` en
 * `leadsKanaal`, zodat het dashboard de kosten per bezoeker en per lead van dat kanaal kan uitrekenen.
 */
export interface MaUitsplitsingKanaalkosten {
  /** Bijv. "Gaspedaal" of "gaspedaal.nl / referral". */
  naam: string;
  /** De GA4-sessiebron/medium(s), bijv. "gaspedaal.nl / referral". */
  detail?: string | null;
  kosten: number;
  /** Sessies van die bron/medium op de campagnepagina('s) in de periode. */
  sessies?: number | null;
}

/**
 * Het bereik van één advertentieplatform over de hele periode in één opvraging (unieke mensen, niet per
 * dag opgeteld), voor de frequentie (29 november 2026). `vertoningen` zijn alleen de vertoningen van de
 * campagnes waarvan het platform het bereik levert (Google Ads niet bij Search en Performance Max), dus
 * hoogstens de vertoningen van dat platform in `platforms`.
 */
export interface MaUitsplitsingBereik {
  /** "Google Ads", "Meta Ads" of "LinkedIn Ads", net als in `platforms`. */
  naam: string;
  vertoningen: number;
  /** Unieke mensen (Meta `reach`, Google `unique_users`, LinkedIn `approximate_unique_impressions`). */
  bereik: number;
  /** Wat er niet in zit of anders is, in gewone taal ("zonder Search en Performance Max"). */
  toelichting?: string | null;
}

/** Een lead-event in GA4; `telt` = hoort bij de soort uit het doel, dus bij `leadsGa4`. */
export interface MaUitsplitsingEvent extends MaUitsplitsingRegel {
  telt: boolean;
}

export interface MaUitsplitsing {
  /** Per advertentieplatform; kosten, vertoningen en klikken tellen op tot `mediakosten`, `vertoningenAds` en `klikken`. */
  platforms?: MaUitsplitsingPlatform[] | null;
  /** Per bron/medium met extra kanaalkosten; de kosten tellen op tot `kanaalkosten`. */
  kanaalkosten?: MaUitsplitsingKanaalkosten[] | null;
  /** Per kanaal; de sessies tellen op tot `sessies`. */
  sessies?: MaUitsplitsingRegel[] | null;
  /** De lead-events op de campagnepagina; de regels met `telt` tellen op tot `leadsGa4`, alle regels tot `leadEvents`. */
  leadsGa4?: MaUitsplitsingEvent[] | null;
  /**
   * De leads in Google Analytics (`leadsGa4`, dus van de soort uit het doel) per kanaal, ook organisch en
   * direct; tellen op tot `leadsGa4`. Een kanaal van betaald verkeer heet precies zoals het platform in
   * `platforms`, zodat het dashboard de mediakosten per lead per platform kan uitrekenen.
   */
  leadsKanaal?: MaUitsplitsingRegel[] | null;
  /**
   * Per platform het bereik over de hele periode, voor de kolom Frequentie (vertoningen ÷ bereik). Tellen
   * niet op tot iets: iemand op twee platforms is twee keer bereikt, en Google levert niet alles.
   */
  bereik?: MaUitsplitsingBereik[] | null;
  /** De Syntec-internetleads per soort; tellen op tot `leadsInternet`. */
  leadsInternet?: MaUitsplitsingRegel[] | null;
  /** De Syntec-orders per klantgroep; tellen op tot `ordersSyntec`. */
  orders?: MaUitsplitsingRegel[] | null;
}

export type Eenheid = "aantal" | "euro" | "procent" | "seconden" | "tekst";

/**
 * Hoe een kerncijfer zich verhoudt tot soortgelijke campagnes of posts uit onze eigen historie
 * (besluit van de eigenaar, 25 november 2026; plan §20). De analyse rekent het cijfer per
 * vergelijkbaar item uit en geeft de verdeling mee; het dashboard bepaalt zelf het oordeel
 * (`benchmarkOordeel`): onder het eerste kwart is slechter, boven het derde kwart beter.
 */
export interface KerncijferBenchmark {
  /** Waarmee vergeleken is, in gewone taal: "18 organische posts van dezelfde accounts, afgelopen 12 maanden". */
  groep: string;
  /**
   * Hoeveel campagnes, posts of pagina's in de vergelijking zitten. Vanaf 4 december 2026 wordt hij altijd getoond
   * (met dit aantal); een oordeel (beter, gemiddeld, slechter) pas vanaf 5.
   */
  aantal: number;
  mediaan: number;
  /** Eerste en derde kwartiel: de middelste helft van de vergelijkingsgroep. */
  p25: number;
  p75: number;
  /** Laagste en hoogste waarde in de groep, voor de schaal van de balk. */
  min?: number;
  max?: number;
  /** False bij kosten (kosten per klik, per sessie, per lead): dan is lager beter. Standaard true. */
  hogerIsBeter?: boolean;
  /** Geen oordeel, alleen de verdeling (bijv. frequentie: hoger is niet beter of slechter). */
  zonderOordeel?: boolean;
  /** Ongewogen gemiddelde over de items (uit de benchmarktabel). */
  gemiddelde?: number;
  /** Over welke periode de benchmark gaat, bijv. "dec 2025 – nov 2026". */
  periode?: string;
}

export interface Kerncijfer {
  label: string;
  waarde: number | string | null;
  eenheid: Eenheid;
  toelichting?: string;
  /**
   * Hetzelfde cijfer over een eerdere periode (bij een maandrapport: de maand ervoor). Het dashboard
   * rekent het verschil zelf uit (`vergelijkingVerschil`). `hogerIsBeter` kleurt het verschil:
   * true = stijging is gunstig, false = daling is gunstig (kosten per lead), weglaten = geen oordeel
   * (uitgaven).
   */
  vergelijking?: { label: string; waarde: number | null; hogerIsBeter?: boolean };
  benchmark?: KerncijferBenchmark;
  /**
   * Vanaf 4 december 2026: welke benchmark bij dit cijfer hoort, als "bron.metric" (bijv. "meta_ads.ctr_link", zie
   * `lib/benchmarks/metrics.ts`). Het dashboard zoekt hem dan zelf op in `marketing_analyse_benchmarks`, met het
   * bedrijf en de soort van de analyse; `bedrijf`, `soort` en `subtype` gaan daar voor als ze er staan.
   */
  metric?: string;
  bedrijf?: string;
  soort?: string;
  subtype?: string;
  /**
   * Vanaf 30 november 2026: waaruit dit cijfer bestaat, voor de hover op het kaartje (bijvoorbeeld de sessies per
   * kanaal bij "Sessies"). Ontbreekt hij, dan zoekt het dashboard zelf een uitsplitsing in de data en grafieken van de
   * stap (`lib/marketingAnalyse/cijferUitsplitsing.ts`).
   */
  uitsplitsing?: KerncijferUitsplitsing[];
}

export interface KerncijferUitsplitsing {
  /** Bijv. "Sessies per kanaal". */
  titel: string;
  rijen: { label: string; waarde: number }[];
  /** Standaard de eenheid van het kerncijfer. */
  eenheid?: Exclude<Eenheid, "tekst">;
  /** Staat het aandeel (%) bij elke rij? Standaard ja als de rijen optellen tot het cijfer. */
  aandeel?: boolean;
}

export interface TabelKolom {
  label: string;
  eenheid?: Eenheid;
}

/**
 * Een dataset voor de flexibele tabel op een stap van een Campagne analyse (30 november 2026): rijen met
 * dimensies (platform, campagne, week, advertentie …) en metrics (uitgaven, klikken …), waaruit de lezer zelf kiest
 * wat er in de tabel staat en waarop er wordt gegroepeerd. Zie `lib/marketingAnalyse/stapTabel.ts`.
 */
export interface DataDimensie {
  id: string;
  label: string;
}

export interface DataMetric {
  id: string;
  label: string;
  eenheid: Exclude<Eenheid, "tekst">;
  /**
   * Een verhouding (CTR, kosten per klik): `teller` ÷ `noemer` × `factor` (standaard 1; CTR 100), beide ids van andere
   * metrics. Zo blijft hij kloppen als de rijen worden samengevoegd. Zonder teller en noemer telt de metric op.
   */
  teller?: string;
  noemer?: string;
  factor?: number;
  /** Kleurt het verschil of de balk: true = hoger is beter, false = lager is beter, weglaten = geen oordeel. */
  hogerIsBeter?: boolean;
}

export interface DataRij {
  /** Dimensie-id → waarde ("Meta Ads", "Audi A2 | Leads", "2026-10-05"). */
  d: Record<string, string>;
  /** Metric-id → waarde; null als het niet gemeten is. */
  m: Record<string, number | null>;
}

export interface DataSet {
  titel?: string;
  dimensies: DataDimensie[];
  metrics: DataMetric[];
  rijen: DataRij[];
  /** Wat er standaard in de tabel staat; zonder: de eerste twee dimensies en de eerste vijf metrics. */
  standaard?: { dimensies: string[]; metrics: string[] };
}

export interface Tabel {
  titel?: string;
  kolommen: TabelKolom[];
  rijen: (string | number | null)[][];
  totaal?: (string | number | null)[];
  voetnoot?: string;
}

/**
 * C3: een moment uit de campagne dat de grafieken verklaart (roadshow, start van de video's,
 * introductie). Staat als verticale stippellijn in elke grafiek met datums op de x-as.
 */
export interface Gebeurtenis {
  /** "JJJJ-MM-DD". */
  datum: string;
  /** Kort, bijv. "Roadshow" of "Introductie". */
  label: string;
  /**
   * Vanaf 2 december 2026: wat voor gebeurtenis het is (campagne of advertentie aan/uit, organische post,
   * mailing, eerste videoweergave, budgetwijziging, wijziging van de pagina …). Oudere analyses hebben hem niet.
   */
  soort?: GebeurtenisSoort;
  /** Vanaf 2 december 2026: één zin met wat er gebeurde en waar (platform, campagne, advertentie of post). */
  toelichting?: string;
}

export type GebeurtenisSoort = "campagne" | "advertentie" | "post" | "email" | "video" | "budget" | "pagina" | "overig";

export const GEBEURTENIS_SOORT_NAAM: Record<GebeurtenisSoort, string> = {
  campagne: "Campagne",
  advertentie: "Advertentie",
  post: "Organische post",
  email: "E-mail",
  video: "Video",
  budget: "Budget",
  pagina: "Campagnepagina",
  overig: "Overig",
};

/**
 * Vanaf 2 december 2026: een adviestabel bij een stap, getoond als vaste tabel onder de flexibele tabel
 * (CampagneStap). Voor advies in woorden, dat niet in de flexibele tabel past: de paginabeoordeling (CRO) bij
 * Campagnepagina, het beeldadvies, het tekstadvies en het budgetadvies bij Advertenties.
 */
export interface AdviesTabel {
  /** "doelgroep" (Advertenties) sinds 2 december 2026: wie de advertenties bereiken en hoe dat beter kan. */
  soort: "pagina" | "doelgroep" | "beeld" | "tekst" | "budget" | "overig";
  titel: string;
  /** Eén of twee zinnen: wat er beoordeeld is en hoe. */
  uitleg?: string;
  kolommen: string[];
  rijen: (string | number | null)[][];
  /** Alleen bij budgetadvies: de totaalregel. */
  totaal?: (string | number | null)[];
}

/**
 * De vaste regels van de samenvatting van een Campagne analyse (vanaf 2 december 2026), in deze volgorde. Sinds
 * 4 december 2026 staat er een zesde regel `benchmark` onder Doel; oudere analyses hebben hem niet en tonen er vijf.
 */
export interface SamenvattingOnderdelen {
  /** Doelstatus met prognose tot de einddatum (bij een eindevaluatie: de uitkomst tegen het doel). */
  doel: string;
  /** Hoe de campagne presteert tegen de benchmarkcijfers (soortgelijke campagnes van hetzelfde bedrijf, 12 maanden). */
  benchmark?: string;
  /** Het grootste knelpunt in de funnel, met het cijfer. */
  knelpunt: string;
  /** De belangrijkste actie (bij een eindevaluatie: de belangrijkste les). */
  actie: string;
  /** Budgetstatus: besteed tegen budget en looptijd, en het budgetadvies in één zin. */
  budget: string;
  /** Wat goed ging, met het cijfer. */
  goed: string;
}

export const SAMENVATTING_ONDERDELEN: { sleutel: keyof SamenvattingOnderdelen; naam: string }[] = [
  { sleutel: "doel", naam: "Doel" },
  { sleutel: "benchmark", naam: "Benchmark" },
  { sleutel: "knelpunt", naam: "Grootste knelpunt" },
  { sleutel: "actie", naam: "Belangrijkste actie" },
  { sleutel: "budget", naam: "Budget" },
  { sleutel: "goed", naam: "Wat goed ging" },
];

export interface Grafiek {
  titel: string;
  type: "lijn" | "staaf";
  x: string[];
  /** Hoogstens zes reeksen, allemaal in dezelfde eenheid (één as). */
  reeksen: { naam: string; waarden: (number | null)[] }[];
  eenheid: Exclude<Eenheid, "tekst">;
  voetnoot?: string;
}

/**
 * De vaste stappen van een campagne-analyse, in funnelvolgorde en in groepen. Een sectie hoort bij
 * een stap via `tab`. De volgorde en de groepen zijn een besluit van de eigenaar; verander ze samen
 * met de prompt en de skill.
 *
 * Formaat 3 (25 november 2026, opzet A, plan §21): de funnel zoals de eigenaar hem beschreef.
 * Advertenties (met bereik en investering), organische social en e-mail brengen verkeer naar de
 * campagnepagina; daar kijken we wat bezoekers doen, welke conversies ze doen en waar ze daarna
 * heen gaan op de website; daarna leads en orders in Syntec.
 */
export const TAB_GROEPEN = ["Media", "Content", "Website", "Resultaat"] as const;
export type TabGroep = (typeof TAB_GROEPEN)[number];

export const ANALYSE_TABBLADEN = [
  { sleutel: "advertenties", naam: "Advertenties", groep: "Media" },
  { sleutel: "organisch", naam: "Organische social", groep: "Media" },
  { sleutel: "email", naam: "E-mail", groep: "Media" },
  { sleutel: "campagnepagina", naam: "Campagnepagina", groep: "Website" },
  { sleutel: "conversies", naam: "Conversies", groep: "Website" },
  { sleutel: "vervolg", naam: "Vervolg op de website", groep: "Website" },
  { sleutel: "syntec", naam: "Leads in Syntec", groep: "Resultaat" },
  { sleutel: "orders", naam: "Orders in Syntec", groep: "Resultaat" },
] as const satisfies readonly { sleutel: string; naam: string; groep: TabGroep }[];

/** Formaat 2 (24 november 2026, plan §14): de tabbladen van de versies van vóór formaat 3. */
export const ANALYSE_TABBLADEN_V2 = [
  { sleutel: "bereik", naam: "Bereik", groep: "Media" },
  { sleutel: "investering", naam: "Investering", groep: "Media" },
  { sleutel: "advertenties", naam: "Advertenties", groep: "Media" },
  { sleutel: "organisch", naam: "Organische posts", groep: "Content" },
  { sleutel: "email", naam: "E-mail", groep: "Content" },
  { sleutel: "verkeer", naam: "Verkeer", groep: "Website" },
  { sleutel: "gedrag", naam: "Gedrag op de pagina", groep: "Website" },
  { sleutel: "lead-events", naam: "Lead-events", groep: "Resultaat" },
  { sleutel: "syntec", naam: "Leads in Syntec", groep: "Resultaat" },
  { sleutel: "orders", naam: "Orders in Syntec", groep: "Resultaat" },
] as const satisfies readonly { sleutel: string; naam: string; groep: TabGroep }[];

export type TabSleutel = (typeof ANALYSE_TABBLADEN)[number]["sleutel"] | (typeof ANALYSE_TABBLADEN_V2)[number]["sleutel"];

/** Het oordeel over één tabblad: het stipje in de tabbalk. */
export type TabOordeel = "goed" | "aandacht" | "probleem" | "geen-data";

export const TAB_OORDEEL_NAAM: Record<TabOordeel, string> = {
  goed: "Goed",
  aandacht: "Aandacht",
  probleem: "Probleem",
  "geen-data": "Geen data",
};

export interface Sectie {
  stap: number;
  titel: string;
  ondertitel?: string;
  /** Formaat 2: bij welk tabblad de sectie hoort. Ontbreekt hij, dan wordt de sectie een eigen tabblad. */
  tab?: TabSleutel | string;
  /**
   * Alleen bij een rapportage: de groep in de navigatie links (bijv. "E-mail", "Website",
   * "Resultaat"). Opeenvolgende stappen met dezelfde groep staan onder één kopje.
   */
  groep?: string;
  /** Het eerste kerncijfer is het hoofdgetal dat in de tabbalk staat. */
  kerncijfers?: Kerncijfer[];
  /** Links: alleen hoe je de cijfers leest (twee of drie zinnen). Oordelen staan rechts. */
  tekst?: string;
  tabellen?: Tabel[];
  grafieken?: Grafiek[];
  /** Formaat 2, rechterkolom: één zin met het oordeel over dit onderdeel. */
  kop?: string;
  oordeel?: TabOordeel;
  /** Formaat 2, rechterkolom: twee tot vijf korte bevindingen, elk met het cijfer erbij. */
  bevindingen?: string[];
  /** Formaat 2, rechterkolom: nul tot drie acties voor dit onderdeel. */
  acties?: Aanbeveling[];
  /** Vanaf 30 november 2026: de data voor de flexibele tabel onder de grafiek. Ontbreekt hij, dan komt die uit `tabellen`. */
  data?: DataSet[];
  /** Vanaf 30 november 2026: wat goed ging en wat beter kan op deze stap, 2 tot 4 zinnen met een cijfer elk. */
  goed?: string[];
  beter?: string[];
  /** Vanaf 2 december 2026: adviestabellen (paginabeoordeling, beeld-, tekst- en budgetadvies). */
  adviezen?: AdviesTabel[];
}

export interface FunnelStap {
  label: string;
  waarde: number | null;
  eenheid: Exclude<Eenheid, "tekst">;
  toelichting?: string;
}

export type InzichtSoort = "sterk" | "zwak" | "kans" | "risico";
export type Prioriteit = "hoog" | "middel" | "laag";

export interface Inzicht {
  soort: InzichtSoort;
  titel: string;
  toelichting: string;
}

export interface Aanbeveling {
  titel: string;
  toelichting: string;
  prioriteit: Prioriteit;
  /**
   * Formaat 2, alleen bij de overkoepelende acties (`MaResultaat.aanbevelingen`): de tabbladen
   * waar de onderbouwing staat.
   */
  tabs?: TabSleutel[];
}

/** Een cijfer bij een datapunt in de Dataverantwoording (uitgaven, bereik, sessies, opens …). */
export interface HerkenningCijfer {
  label: string;
  waarde: number;
  eenheid: Eenheid;
}

/**
 * Wat de analyse aan de campagne heeft toegerekend, en waarom: één datapunt per rij in de
 * Dataverantwoording (plan §25). Alles behalve bron, soort, naam en reden is optioneel, zodat
 * versies van vóór 28 november 2026 gewoon blijven werken.
 */
export interface Herkenning {
  bron: string;
  /** campagne | advertentie | post | pagina | event | mailing | filter … */
  soort: string;
  naam: string;
  reden: string;
  zekerheid?: "zeker" | "waarschijnlijk" | "twijfel";
  /** Stabiel tussen versies: `<bron>:<soort>:<extern id, pad of naam>`. Zonder: `herkenningSleutel`. */
  sleutel?: string;
  /** Standaard true. false = mogelijk touchpoint dat de analyse bekeek maar niet meenam. */
  opgenomen?: boolean;
  /** Het belangrijkste cijfer eerst; bij een mailing bijv. verzonden, opens en klikken. */
  cijfers?: HerkenningCijfer[];
  /** Post of mailing: de datum; campagne: de start. JJJJ-MM-DD. */
  datum?: string;
  /** Campagne: het einde van de looptijd binnen de analyse. */
  tot?: string;
  url?: string;
  account?: string;
  /** Meegenomen of weggelaten door een regel uit de Data correctie. */
  viaCorrectie?: "meenemen" | "weglaten";
}

/** Hoe er per bron is gefilterd (de kop boven de rijen van die bron in de Dataverantwoording). */
export interface BronFilter {
  bron: string;
  accounts?: string[];
  /** In gewone taal: "campagnenaam bevat A2". */
  filter: string;
  periode?: string;
}

/** Wat de analyse met een regel uit de Data correctie heeft gedaan. */
export interface CorrectieVerwerking {
  correctie: string;
  verwerking: string;
}

/** Een correctie die voor alle campagnes lijkt te gelden: voorstel voor de semantic layer. */
export interface SemantiekVoorstel {
  /** Het blok, bijv. "Google Analytics 4" of "Algemeen". */
  blok: string;
  voorstel: string;
  reden: string;
}

/**
 * Formaat 4: het Maandrapport (opzet "Maandrapport Jana", 27 november 2026). Een eigen weergave
 * met één tabblad per bedrijf en alleen resultaten: geen samenvatting, oordelen, benchmarks of
 * acties. Elk cijfer van de rapportmaand staat naast dat van de maand ervoor; het dashboard rekent
 * het verschil en de forecast zelf uit (`maandrapportForecast` in `maandrapport.ts`).
 */
export const MAANDRAPPORT_OPZET_ID = "7d0c0000-0000-4000-8000-000000000007";

/** De tabbladen van het Maandrapport, in vaste volgorde; het eerste staat open. */
export const MAANDRAPPORT_BEDRIJVEN = [
  "Porsche Centrum Brabant",
  "Porsche Centrum Maastricht",
  "Bentley Maastricht",
  "PGZ",
] as const;

/** Een waarde van de rapportmaand met dezelfde waarde van de maand ervoor. */
export interface MrWaarde {
  waarde: number | null;
  vorige?: number | null;
}

/** Een regel van een uitsplitsing die bij hover getoond wordt (leadsoort, betaald/organisch, platform). */
export interface MrUitsplitsing extends MrWaarde {
  label: string;
}

/** Een tegel bovenaan: groot cijfer, vergelijking met de vorige maand, maandreeks en uitsplitsing. */
export interface MrTegel extends MrWaarde {
  /** Per kalendermaand (x = JJJJ-MM), t/m de rapportmaand; de sparkline en, bij leads, de trendgrafiek. */
  reeks?: { x: string[]; waarden: (number | null)[] };
  uitsplitsing?: MrUitsplitsing[];
  /** Gewone taal: hoe dit cijfer gemeten is (hoogstens één regel). */
  toelichting?: string;
  /** Staat er een tekst, dan is er geen cijfer ("niet gemeten") en toont de tegel die tekst. */
  nietGemeten?: string;
}

export interface MrUitgaven extends MrWaarde {
  /** Uitgaven van 1 januari t/m de rapportmaand. */
  jaarTotaal: number | null;
  /** Tijdelijk: `jaarTotaal` × 1,22, tot het echte jaarbudget er is (semantic layer, blok Maandrapport). */
  jaarbudget: number | null;
  /** Per platform: Google Ads, Meta Ads, LinkedIn Ads. */
  uitsplitsing?: MrUitsplitsing[];
  nietGemeten?: string;
}

export interface MrKanaal extends MrWaarde {
  kanaal: string;
}

export interface MrTopContent {
  kanaal: string;
  account: string;
  datum?: string | null;
  /** De (ingekorte) tekst van de post. */
  titel: string;
  url?: string | null;
  /** Een data-URL (het beeld is bij het maken van het rapport opgehaald) of een https-adres. */
  afbeelding?: string | null;
  /** De maat waarop gekozen is, bijv. "Engagement rate" 4,1%. */
  metriek: { label: string; waarde: number | null; eenheid: Eenheid };
  /** Wat de lezer erbij leest: de post tegen het gemiddelde van het account. Het enige oordeel in het rapport. */
  waarom: string;
}

export interface MrCampagne {
  campagne: string;
  /** Google Ads, Meta Ads of LinkedIn Ads. */
  platform: string;
  uitgaven: MrWaarde;
  /** Wat het platform zelf als lead telt; null = het platform levert geen leads ("n.v.t."). */
  leads: MrWaarde;
  /** Kosten per lead: uitgaven ÷ leads; null zonder leads. */
  cpl: MrWaarde;
}

export interface MrSocialKanaal {
  kanaal: string;
  account: string;
  volgers: MrWaarde;
  bereik: MrWaarde;
  vertoningen?: MrWaarde;
  likes: MrWaarde;
  reacties: MrWaarde;
  posts?: MrWaarde;
}

export interface MrBedrijf {
  naam: string;
  leads: MrTegel;
  sessies: MrTegel;
  bereik: MrTegel;
  uitgaven: MrUitgaven;
  /** Sessies per kanaal (de cirkel); het dashboard rekent de percentages uit. */
  kanalen: MrKanaal[];
  topContent?: MrTopContent | null;
  /** Waarom er geen top content is ("geen organisch account gekoppeld"). */
  topContentReden?: string;
  /** Alle advertentiecampagnes van de maand; het dashboard sorteert op uitgaven, hoog naar laag. */
  campagnes: MrCampagne[];
  socialKanalen: MrSocialKanaal[];
  /** Waarom er geen socialkanalen zijn ("geen organisch account gekoppeld"). */
  socialReden?: string;
  /**
   * De analyse van dit tabblad voor de mail bij een nieuw rapport (`mailMaandrapport.ts`): vijf tot zeven
   * zinnen, hoogstens zeven punten, die verklaren wat de cijfers doen (welk soort lead, uit welke kanalen,
   * welke campagnes). Alleen in de mail; het dashboard toont ze niet en blijft puur beschrijvend.
   */
  mailPunten?: string[];
}

export interface MaMaandrapport {
  /** De rapportmaand, JJJJ-MM. */
  maand: string;
  /** De maand ervoor, JJJJ-MM. */
  vorigeMaand: string;
  bedrijven: MrBedrijf[];
}

export interface MaResultaat {
  /**
   * 1: secties onder elkaar, inzichten en aanbevelingen onderaan (versies tot 24 november 2026).
   * 2: secties per tabblad met bevindingen en acties; `aanbevelingen` zijn de acties voor de
   * campagne als geheel en `inzichten` vervallen (`ANALYSE_TABBLADEN_V2`).
   * 3: hetzelfde, met de stappen van `ANALYSE_TABBLADEN` (vanaf 25 november 2026, plan §21).
   * 4: het Maandrapport: alleen `maandrapport`, geen stappen, samenvatting of oordelen.
   */
  formaat: 1 | 2 | 3 | 4;
  /**
   * Vanaf 4 december 2026: de soort campagne voor de benchmarks (actie, werving, branding, always-on, after-sales,
   * verhuur, overig; `lib/benchmarks/indeling.ts`). Ontbreekt hij, dan leidt het dashboard hem af uit de naam.
   */
  soort?: string;
  samenvatting: {
    /** Eén zin: het oordeel. */
    kop: string;
    /** Hoogstens vijf korte regels, ook leesbaar voor het management. */
    regels: string[];
    /**
     * Vanaf 2 december 2026 (Campagne analyse): de vijf vaste regels, elk met een eigen kop. Staan ze er,
     * dan toont het dashboard deze in plaats van `regels`.
     */
    onderdelen?: SamenvattingOnderdelen | null;
    /** Optioneel: verdere toelichting (Markdown). */
    tekst?: string;
  };
  /** Alleen formaat 4. */
  maandrapport?: MaMaandrapport;
  doel?: DoelOordeel;
  /** Niet meer getoond (de hoofdgetallen staan in de tabbalk); blijft voor oudere versies. */
  funnel: FunnelStap[];
  /** C3: momenten uit de campagne, als lijn in de grafieken (vanaf 28 november 2026). */
  gebeurtenissen?: Gebeurtenis[];
  secties: Sectie[];
  /** Alleen formaat 1. */
  inzichten?: Inzicht[];
  /** Formaat 1: alle aanbevelingen. Formaat 2 en 3: de acties voor de campagne als geheel. */
  aanbevelingen?: Aanbeveling[];
  /**
   * Vanaf 30 november 2026 (kolom Signaal op Campagne analyse): het belangrijkste positieve punt en het
   * belangrijkste verbeterpunt van de campagne, die met de meeste impact. Zie `kernpunten.ts`.
   */
  /**
   * Vanaf 30 november 2026: de cijfers per week (maandag van de week), voor de mini weekgrafiekjes en de
   * staafgrafiek op de samenvatting. Ontbreekt hij, dan haalt het dashboard ze uit de weekgrafieken van de stappen.
   */
  weekcijfers?: {
    start: string;
    /** Totale kosten van de week: mediakosten plus extra kanaalkosten. */
    uitgaven?: number | null;
    /** Alleen de mediakosten van de week (teller van CPC en CPM); sinds 2 december 2026. */
    mediakosten?: number | null;
    leads?: number | null;
    sessies?: number | null;
    klikken?: number | null;
    vertoningen?: number | null;
  }[];
  /** Vanaf 30 november 2026: de blokken "Wat ging goed" en "Wat kan beter" op de samenvatting, elk 3 tot 6 zinnen met een cijfer. */
  terugblik?: { goed: string[]; beter: string[] };
  /**
   * Vanaf 2 december 2026 (Campagne analyse, op verzoek): wat de analist als marketeer aanraadt buiten wat de campagne nu
   * doet: andere middelen en kanalen die de groep heeft of kan inzetten om het doel te halen. Op de samenvatting als
   * blok "Meer mogelijk", elk idee met één klik op de takenlijst.
   */
  ideeen?: MaIdee[];
  kernpunten?: { plus: { titel: string; toelichting: string } | null; min: { titel: string; toelichting: string } | null };
  herkenning: Herkenning[];
  /** Welke bronnen er gebruikt zijn (bijv. "Windsor · Meta Ads · Van den Udenhout"). */
  bronnen?: string[];
  /** Per bron hoe er gefilterd is (plan §25); oudere versies hebben alleen `bronnen`. */
  bronFilters?: BronFilter[];
  correcties?: CorrectieVerwerking[];
  semantiekVoorstellen?: SemantiekVoorstel[];
  datakwaliteit?: string[];
}

/** Een idee buiten de huidige campagne (`MaResultaat.ideeen`). */
export interface MaIdee {
  /** Kort en concreet: wat zet je in ("Mailing naar de CRM-lijst van A1-rijders"). */
  titel: string;
  /** Wat het is en waarom het hier past, met het cijfer of de waarneming die het onderbouwt. */
  toelichting: string;
  /** Het middel of kanaal (e-mail, Google Bedrijfsprofiel, showroom-event, TikTok …). */
  middel?: string;
  /** Hoeveel werk het kost. */
  inspanning?: "laag" | "middel" | "hoog";
  /** Wat het naar verwachting oplevert, liefst in leads of bereik. */
  effect?: string;
}

/**
 * De nachtelijke cijferupdate van een live Campagne analyse (11 december 2026; `cijferUpdate.ts`): de kerncijfers en
 * weekcijfers zijn die van de analyse plus de dagen erna t/m `tot`. Tekst, conclusie en stappen blijven van de analyse.
 */
export interface MaCijferUpdate {
  /** T/m welke dag de cijfers nu gaan. */
  tot: string;
  /** T/m welke dag de analyse zelf ging. */
  basisTot: string;
  bijgewerktOp: string;
  /** Of de GA4-cijfers (sessies, leads) zijn bijgewerkt; anders alleen de advertenties. */
  ga4: boolean;
  advertenties: boolean;
}

export interface MaOverzichtRegel extends MaCampagne {
  laatsteAnalyse: {
    id: string;
    versie: number;
    /** Null bij een rapportage. */
    label: Label | null;
    geanalyseerdOp: string;
    kerncijfers: MaKerncijfers;
    /** Wat de analyse als kernpunten schreef (`resultaat.kernpunten`); ontbreekt bij oudere analyses. */
    kernpunten: unknown;
    /** De acties voor de campagne als geheel (`resultaat.aanbevelingen`), voor de terugval van de min. */
    aanbevelingen: Aanbeveling[];
    /** Staat er een nachtelijke cijferupdate op, dan zijn `kerncijfers` al bijgewerkt. */
    cijferUpdate?: MaCijferUpdate | null;
  } | null;
  aantalAnalyses: number;
  /** Hoeveel adressen een mail krijgen bij een nieuwe versie. */
  aantalVolgers: number;
}

/** Iemand die een mail krijgt bij een nieuwe analyse van een campagne. */
export interface MaVolger {
  id: string;
  email: string;
  toegevoegdOp: string;
  /** Het adres van de ingelogde gebruiker zelf. */
  ikZelf: boolean;
  magVerwijderen: boolean;
  /** Het merk via E-mailinstellingen waardoor dit adres erbij kwam; leeg als iemand het zelf toevoegde. */
  viaMerk: string | null;
}

/** Een adres dat standaard volger wordt van elke nieuwe analyse voor een merk (E-mailinstellingen). */
export interface MaMerkMail {
  id: string;
  /** Het merk zoals het in de lijst staat ("Škoda"). */
  merk: string;
  email: string;
  toegevoegdOp: string;
  ikZelf: boolean;
  magVerwijderen: boolean;
}

export interface MaVersie {
  id: string;
  versie: number;
  label: Label | null;
  geanalyseerdOp: string;
}

export interface MaAnalyse {
  id: string;
  campagneId: string;
  versie: number;
  label: Label | null;
  geanalyseerdOp: string;
  periodeVan: string | null;
  periodeTot: string | null;
  /** `bedrijf` (één tekst) staat in versies van vóór migratie 0045. */
  briefing: Partial<MaCampagneInvoer> & { opzet?: string; formulier?: Formulier; bedrijf?: string };
  promptVersie: number | null;
  semantiekVersie: number | null;
  model: string | null;
  kerncijfers: MaKerncijfers;
  resultaat: MaResultaat;
  /** Staat er een nachtelijke cijferupdate op, dan zijn `kerncijfers` en `resultaat.weekcijfers` al bijgewerkt. */
  cijferUpdate?: MaCijferUpdate | null;
}

export interface MaPrompt {
  id: string | null;
  opzetId: string;
  versie: number;
  inhoud: string;
  opgeslagenOp: string | null;
  opgeslagenDoorNaam: string | null;
  /** Nog niets opgeslagen: de standaardtekst uit de code geldt (bij een andere opzet dan Campagne analyse: leeg). */
  standaard: boolean;
}

/** De blokken van de semantic layer, in vaste volgorde. */
export const SEMANTIEK_BLOKKEN = [
  { sleutel: "algemeen", naam: "Algemeen" },
  { sleutel: "google_ads", naam: "Google Ads" },
  { sleutel: "meta_ads", naam: "Meta Ads" },
  { sleutel: "linkedin_ads", naam: "LinkedIn Ads" },
  { sleutel: "facebook", naam: "Facebook (organisch)" },
  { sleutel: "instagram", naam: "Instagram (organisch)" },
  { sleutel: "linkedin_organisch", naam: "LinkedIn (organisch)" },
  { sleutel: "ga4", naam: "Google Analytics 4" },
  { sleutel: "kanaalgroepering", naam: "Kanaalgroepering (GA4)" },
  { sleutel: "data_leads", naam: "Data leads (Syntec)" },
  { sleutel: "data_orders", naam: "Syntec orders" },
  { sleutel: "kanaalkosten", naam: "Extra kanaalkosten" },
  { sleutel: "benchmarks", naam: "Benchmarks" },
  { sleutel: "werving", naam: "Werving (HRM VDU en HRM PGZ)" },
  { sleutel: "maandrapport", naam: "Maandrapport Jana" },
  { sleutel: "maandrapport_kirsten", naam: "Maandrapport Kirsten" },
  { sleutel: "verdieping", naam: "Verdieping (ChatGPT en Claude)" },
  // Per bedrijf (15 december 2026, op verzoek): wat het team van dat bedrijf meegeeft over advies — waar ze
  // wel en geen invloed op hebben. Floor en Jana zien en bewerken alleen deze twee (semantiekToegang.ts).
  { sleutel: "porsche", naam: "Porsche" },
  { sleutel: "bentley", naam: "Bentley" },
] as const;

export type SemantiekSleutel = (typeof SEMANTIEK_BLOKKEN)[number]["sleutel"];

export interface SemantiekInhoud {
  /** De bedrijven voor de keuzelijst in de briefing. */
  bedrijven: string[];
  blokken: Record<SemantiekSleutel, string>;
}

export interface MaSemantiek {
  id: string | null;
  versie: number;
  inhoud: SemantiekInhoud;
  opgeslagenOp: string | null;
  opgeslagenDoorNaam: string | null;
  standaard: boolean;
}

// ---------------------------------------------------------------------------
// Voorgestelde campagne analyses (migratie 0046, campagne-voorstellen-plan.md)
// ---------------------------------------------------------------------------

export type VoorstelStatus = "open" | "toegevoegd" | "genegeerd" | "verlopen";
export type Zekerheid = "zeker" | "waarschijnlijk" | "twijfel";

export const ZEKERHEID_NAAM: Record<Zekerheid, string> = {
  zeker: "Zeker",
  waarschijnlijk: "Waarschijnlijk",
  twijfel: "Twijfel",
};

/** Een platformcampagne die bij het voorstel hoort, uit het bewijs. */
export interface VoorstelPlatformCampagne {
  platform: string;
  campagne: string;
  uitgaven?: number | null;
  laatsteUitgave?: string | null;
}

/** Een organische post over hetzelfde onderwerp, uit het bewijs. */
export interface VoorstelPost {
  kanaal: string;
  datum?: string | null;
  tekst?: string | null;
  url?: string | null;
}

/** Wat de skill heeft gevonden; alles optioneel, want het komt uit vrije JSON. */
export interface VoorstelBewijs {
  platformCampagnes?: VoorstelPlatformCampagne[];
  ga4?: { sessies?: number | null; leadEvents?: number | null; periode?: string | null; toelichting?: string | null } | null;
  posts?: VoorstelPost[];
  kanttekeningen?: string[];
}

export interface MaVoorstel {
  id: string;
  status: VoorstelStatus;
  naam: string;
  bedrijven: string[];
  merk: string | null;
  modellen: string[];
  startdatum: string | null;
  einddatum: string | null;
  budget: number | null;
  doel: string | null;
  omschrijving: string | null;
  campagnePaginas: string[];
  zekerheid: Zekerheid;
  reden: string | null;
  kanalen: string[];
  uitgavenTotNu: number | null;
  laatsteUitgaveOp: string | null;
  bewijs: VoorstelBewijs;
  gevondenOp: string;
  laatstGezienOp: string;
}

export interface MaZoekronde {
  gezochtOp: string;
  aantalNieuw: number;
  aantalBijgewerkt: number;
  aantalOvergeslagen: number;
  aantalVerlopen: number;
}

/** Een afgevinkte actie uit "Wat nu te doen" van een versie (migratie 0051). */
export interface MaActieKlaar {
  /** `geheel-<plek in MaResultaat.aanbevelingen>` */
  actie: string;
  afgevinktOp: string;
  /** Naam uit het profiel van wie afvinkte; null als die geen naam heeft. */
  door: string | null;
}
