# Plan: benchmarkcijfers apart ophalen (skill "benchmark cijfers ophalen")

Verzoek van de eigenaar, 3 december 2026. Status: **plan, nog niet gebouwd**.

> Voor de analyse van de campagnes en de visualisatie in het rapport. Sinds 2 december worden geen
> benchmarkcijfers meer opgehaald, omdat dat bij elke analyse te veel tokens kostte. Ik wil een skill
> **benchmark cijfers ophalen** die ik zelf start. Die maakt uit alle Windsor-data van de afgelopen
> 12 maanden gemiddelden en medianen van alle statistieken die de analyse gebruikt, **per bedrijf**, en
> waar mogelijk uitgesplitst naar soort campagne (vacatures, acties, branding). De analyse leest
> daarna alleen die tabel en haalt zelf geen benchmarkcijfers meer op.

---

## 1. Samenvatting

| | Nu (t/m 2 dec 2026) | Straks |
| --- | --- | --- |
| Wie haalt de vergelijkingsdata op? | Elke analyse zelf, 12 maanden Windsor-historie via de chat | De skill **benchmark-cijfers-ophalen**, eenmalig op commando (advies: maandelijks) |
| Waar staan de benchmarks? | Nergens; per analyse opnieuw uitgerekend | Tabel `dataloket.marketing_analyse_benchmarks` (per bedrijf × bron × campagnesoort × metric) |
| Wat kost een analyse eraan? | Tientallen Windsor-opvragingen en tienduizenden tokens | **Eén SQL-aanroep** van een paar kB |
| Vergelijkingsgroep | Zelfde accounts, 12 maanden vóór de start | Zelfde bedrijf én zelfde soort campagne, vaste 12 maanden, zonder de campagne zelf |
| Weergave in het dashboard | `kerncijfer.benchmark` (label + balk) | Ongewijzigd: het dashboard kan dit al (`BenchmarkRegel`, `leesBenchmark`) |

De drie belangrijkste uitkomsten van het onderzoek:

1. **Uitsplitsen naar soort campagne is noodzakelijk, niet optioneel.** In Meta kost een klik bij een
   vacaturecampagne € 0,87 en bij een actiecampagne € 0,31; bij werving wordt 6% van de linkklikken
   een paginaweergave (het formulier zit in Meta), bij acties 75%. Eén benchmark voor alles zou elke
   wervingscampagne "slechter" noemen en elke actie "beter".
2. **De data staat al voor de helft in onze eigen database.** De nachtelijke Windsor-sync van het
   dashboard (`windsor_advertenties`, `windsor_posts`, `windsor_ga4_*`) bevat 127.000 advertentieregels,
   913 posts en 260.000 regels landingspagina's, maar pas vanaf **juli/augustus 2026**. Eén keer
   aanvullen tot 1 december 2025 en de benchmarks zijn daarna met SQL te berekenen, zonder dat er
   Windsor-data door de chat gaat.
3. **Het dashboard hoeft (bijna) niet te veranderen.** Het veld `benchmark` op een kerncijfer, het
   oordeel Beter/Gemiddeld/Slechter, de balk met middelste helft en de grens van minstens 5 items
   bestaan sinds 25 november 2026 en werken nog.

---

## 2. Hoe het nu werkt (stand 3 december 2026)

- **Plan §20 (25 nov 2026)**: benchmark = eigen historie, zelfde accounts, 12 maanden vóór de start,
  zonder de campagne zelf; label + bandbreedte; het dashboard rekent het oordeel (boven p75 beter,
  onder p25 slechter, omgekeerd bij kosten); minstens 5 items.
- **Besluit 2 dec 2026** (commit b7460e4, "Marketing analyse zuiniger"): geen historie meer ophalen,
  geen veld `benchmark`. Staat in de skill (`### Geen benchmarks`), in `standaardPrompt.ts` ("Hoe goed
  is goed") en in de opgeslagen prompt in de database. Het blok benchmarkpagina's in de semantic layer
  (GA4) geldt sindsdien niet.
- **Code die er al is** (`lib/marketingAnalyse/`):
  - `types.ts` → `KerncijferBenchmark { groep, aantal, mediaan, p25, p75, min?, max?, hogerIsBeter? }`
  - `rekenen.ts` → `leesBenchmark` (weg bij < 5 items of niet-oplopende kwartielen),
    `benchmarkOordeel`, `benchmarkSchaal`, `BENCHMARK_MIN_AANTAL = 5`
  - `SectieBlok.tsx` → `BenchmarkRegel` onder het kerncijfer; `CijferInfo.tsx` → uitleg in de hover
  - `CampagneSamenvatting.tsx` → `BENCHMARK_VOOR`: welk kerncijfer met benchmark bij welk kaartje
    van de samenvatting hoort
  - Getest in `rekenen.test.ts` en `dossier.test.ts`

### Kerncijfers die de analyse nu toont, per stap

Uit de standaard-hoofdprompt (formaat 3). Dit is de lijst waarvoor een benchmark zinvol kan zijn.

| Stap | Cijfers in de analyse | Benchmark zinvol? |
| --- | --- | --- |
| Advertenties | uitgaven t.o.v. budget, vertoningen, bereik, klikken, CTR, kosten per klik, kosten per 1.000 vertoningen, frequentie, kosten per sessie, aandeel klikken dat een sessie wordt, leads, kosten per lead, conversies, kosten per conversie | Ja, behalve uitgaven/budget/tempo (dat is geen vergelijking) en absolute aantallen |
| Organische social | vertoningen, bereik, interacties, klikken per post; sessies uit social | Ja, per post (verhoudingen en per-post-mediaan) |
| E-mail | sessies uit e-mail, gedrag en conversies van e-mailbezoekers | Ja, het gedrag (betrokken %, tijd, conversie per 100 sessies) |
| Campagnepagina | sessies, betrokken sessies %, betrokkenheidstijd, scroll, video, klikken | Ja, de verhoudingen |
| Conversies | lead-events per soort (proefrit, offerte, private lease …) | Ja, per 100 sessies |
| Vervolg op de website | aandeel sessies met nog een andere pagina | Ja |
| Leads/Orders in Syntec | aantallen | Nee (aantallen hangen af van looptijd en model; zo besloten in §20) |

---

## 3. Onderzoek naar de Windsor-data (3 december 2026)

Gemeten tegen de live Windsor-koppeling, periode **1 december 2025 t/m 30 november 2026**.

### 3.1 Wat er is

| Bron | Accounts in Windsor | Wat er in 12 maanden zat |
| --- | --- | --- |
| Meta Ads (`facebook`) | 6: Van den Udenhout, Porsche Groep Zuid (→ PCB), PCM, Bentley, VELOO, PGZ | **141 campagnes**; PGZ-account had geen uitgaven |
| Google Ads | 7: Udenhout, VDU Lease, PCB, PCM, PGZ, Bentley, VELOO | ± 70 campagnes; Search, Pmax, Demand Gen, Display |
| LinkedIn Ads | 5 | **19 campagnes**, waarvan 16 van VDU (allemaal zakelijke lease); 0 leads uit formulieren |
| Facebook organisch | 6 pagina's | posts per pagina (lifetime-cijfers per post) |
| Instagram | 5 accounts | posts per account; **12 maanden per post liep twee keer vast (time-out > 60 s)** |
| LinkedIn organisch | 4 pagina's | posts per pagina |
| GA4 | 16 properties, 7 in gebruik (semantic layer) | udenhout.nl: **209 landingspagina's onder /acties/**, 67 met ≥ 200 sessies |

### 3.2 Hoe campagnes heten (basis voor de indeling in soorten)

| Soort | Herkenning in de naam (voorbeelden uit de data) | Aantal Meta-campagnes |
| --- | --- | ---: |
| **Werving** | "Vacature(s)", "Werving", "Meeloopdag", begint met "LL14--" (regels blok Werving) — "4. Vacatures - Werkplaats - Leads", "T \| Vacature - Monteur" | 54 |
| **Actie** | "Actie(s)", "1. Acties - …", "GD \| Acties - …", "Demand Gen \| Acties - …", "Zakelijk(e) Lease - …" (LinkedIn), "Promotie - <model>" | 50 |
| **Branding / bekendheid** | "Branding", "Bekendheid", "Promotie organische berichten", "Events_traffic"; Meta-doel `OUTCOME_AWARENESS` zonder andere treffer | 6 |
| **Always-on / voorraad** | "Marketing_traffic_Occasions/nieuw", "Vehicle Ads", "Pmax \| Shopping", "T \| Sales - …", "T \| Modellen", "Dealer", "Occasions", "DSA", "Dynamic Catalog" | 8 (Meta), het grootste deel van Google |
| **After sales** | "After Sales", "Werkplaatscampagne" (zonder Vacature), "Onderhoud", "Service", "VDU Schade" | 5 |
| **Verhuur** | "Verhuur" | 4 |

Werving wint altijd (een "Werkplaats"-vacature is werving, de "Werkplaatscampagne" van Porsche is after
sales). Branding van werving ("4. Vacatures - Branding video's") blijft werving.

### 3.3 Valkuilen die we hebben gevonden

1. **Een filter op een metric werkt per dag, niet per campagne.** `spend > 50` gaf voor
   "GD | Acties - Eindejaarsdeals" € 53 in plaats van € 1.191 (alleen de dagen boven € 50).
   Filter dus nooit op metrics in Windsor; drempels pas toepassen ná het optellen.
2. **Google-conversies zijn niet vergelijkbaar tussen campagnes.** "T | Branding VDU" telt 59.179
   conversies op 281.884 klikken (alles wat op de site gebeurt), Display- en Demand Gen-acties 0.
   Geen benchmark op Google-conversies, behalve eventueel binnen Search (zelfde conversie-acties).
3. **GA4 `conversions` (key events) is niet het leadcijfer.** Op de /acties/-pagina's is de mediaan
   0,24 key events per 100 sessies; de lead-events (`generate_lead_*`) moeten apart, per event, zoals
   de semantic layer zegt.
4. **Bereik is niet op te tellen.** De sync-tabel heeft bereik per dag per advertentie; frequentie en
   kosten per 1.000 bereikte mensen vragen het bereik per campagne over de hele looptijd (één
   opvraging zonder datum als dimensie).
5. **Instagram per post over een jaar loopt vast.** Per account per kwartaal ophalen, of uit de
   sync-tabel `windsor_posts` (die doet het al in stukken).
6. **Weinig items bij kleine bedrijven.** Bentley, PCM en VELOO hebben per soort vaak 1–6 campagnes in
   12 maanden; PGZ en Instra hebben er bijna geen. Daarom een terugvalvolgorde (§5.3).
7. **Accounts ≠ bedrijven.** "Porsche Groep Zuid" (Meta) en "Porsche Centrum Brabant B.V." (Google)
   horen volledig bij Porsche Centrum Brabant (behalve bij werving: eigen regel Porsche Groep Zuid);
   Instra- en Caromi-werving loopt via het Meta-account van Van den Udenhout. Alles volgens de semantic
   layer, blok Algemeen en Werving.

### 3.4 Eerste proefberekening (indicatief)

Zelfde rekenwijze als in dit plan: per campagne de verhouding uit de eigen totalen, daarvan de mediaan
en de middelste helft [p25–p75]; alleen campagnes met ≥ € 100 uitgaven. Tussen haakjes: minder dan 5
campagnes, dan geldt de terugval. Bron: Windsor live, 1 dec 2025 – 30 nov 2026.

**Meta Ads, per bedrijf × soort**

| Bedrijf | Soort | n | CTR link % | Kosten per linkklik € | CPM € | Frequentie | Linkklik → paginaweergave % | Kosten per paginaweergave € | Interacties per vertoning % | Kosten per lead € |
|---|---|---|---|---|---|---|---|---|---|---|
| Van den Udenhout | actie | 32 | 1,77 [1,33–2,13] | 0,33 [0,25–0,42] | 5,36 [4,52–7,39] | 2,86 [2,43–3,87] | 75 [68–82] | 0,44 [0,29–0,63] | 8,7 [2,2–17,3] | 65 [43–117] |
| Van den Udenhout | werving | 31 | 1,35 [0,82–1,73] | 1,11 [0,70–1,72] | 12,93 [9,61–15,87] | 3,02 [2,62–3,84] | 5,8 [4,1–7,5] | 23,63 [9,92–33,52] | 2,3 [1,5–8,4] | 13,71 [9,73–19,20] |
| Van den Udenhout | after sales | 4 | (0,88) | (0,23) | (2,20) | (3,87) | (51) | (0,48) | (1,9) | – |
| Van den Udenhout | verhuur | 4 | (1,84) | (0,24) | (4,36) | (2,09) | (83) | (0,28) | (2,2) | – |
| Porsche Centrum Brabant | actie | 6 | 2,01 [1,46–2,32] | 0,29 [0,24–0,33] | 4,92 [4,57–5,29] | 1,79 [1,64–2,10] | 75 [69–75] | 0,42 [0,33–0,43] | 2,3 [1,6–3,4] | – |
| Porsche Centrum Brabant | werving | 15 | 1,67 [0,67–2,28] | 0,42 [0,23–1,02] | 5,59 [4,92–7,21] | 2,66 [2,30–3,09] | 5,9 [4,6–34] | 10,78 [1,48–17,43] | 3,3 [2,2–11,3] | 8,13 [3,81–10,82] |
| Porsche Centrum Maastricht | actie | 6 | 1,62 [1,26–1,97] | 0,34 [0,25–0,51] | 4,49 [3,82–6,66] | 2,14 [2,11–2,36] | 69 [61–72] | 0,54 [0,36–0,76] | 1,8 [1,4–2,3] | – |
| VELOO | actie | 6 | 1,76 [1,52–2,59] | 0,24 [0,17–0,30] | 4,77 [4,17–5,23] | 3,55 [3,10–4,19] | 87 [79–87] | 0,28 [0,19–0,35] | 3,6 [2,1–7,5] | – |
| *Alle bedrijven* | actie | 50 | 1,77 [1,35–2,14] | 0,31 [0,24–0,41] | 5,09 [4,33–6,73] | 2,76 [2,16–3,62] | 75 [68–82] | 0,41 [0,29–0,65] | 4,0 [1,9–12,5] | 65 [43–117] |
| *Alle bedrijven* | werving | 54 | 1,35 [0,84–2,02] | 0,87 [0,44–1,34] | 9,85 [5,70–14,49] | 2,93 [2,56–3,74] | 5,8 [4,1–7,9] | 16,13 [4,86–28,74] | 2,5 [1,6–9,9] | 11,32 [6,81–18,05] |
| *Alle bedrijven* | always-on | 8 | 3,23 [3,01–3,34] | 0,13 [0,10–0,16] | 4,32 [3,34–4,75] | 4,12 [2,71–4,16] | 71 [63–73] | 0,17 [0,14–0,23] | 6,5 [4,0–7,6] | – |
| *Alle bedrijven* | branding | 6 | 1,13 [0,31–1,49] | 0,26 [0,24–0,97] | 2,66 [1,59–3,66] | 2,10 [1,81–2,25] | 68 [24–83] | 0,33 [0,29–0,38] | 1,5 [0,9–1,8] | – |

Kosten per lead bij acties alleen waar Meta ≥ 5 leads telde (leadformulier-acties zoals Groeilease,
Multimerk, Crafter), dus voorzichtig te gebruiken.

**Google Ads, actiecampagnes van Van den Udenhout, per campagnetype**

| Type | n | CTR % | Kosten per klik € | CPM € |
|---|---|---|---|---|
| Display (GD \| Acties) | 13 | 0,72 [0,52–0,93] | 0,23 [0,20–0,31] | 1,83 [1,28–2,00] |
| Demand Gen (Acties) | 9 | 1,15 [0,82–2,46] | 0,32 [0,14–0,71] | 4,10 [2,09–7,20] |

**Campagnepagina's udenhout.nl** (/acties/, ≥ 200 sessies, zonder after sales en service; n = 67)

| Cijfer | Mediaan [p25–p75] |
|---|---|
| Betrokken sessies | 85,3% [79,2–90,7] |
| Betrokkenheidstijd per sessie | 86 s [67–115] |
| Key events per 100 sessies | 0,24 [0,06–0,67] → niet bruikbaar, lead-events apart (§3.3) |

Deze getallen zijn een proef om te laten zien wat de skill gaat maken; de echte tabel komt uit de skill.

---

## 4. De aanpak: drie lagen

```
 Windsor ──(nachtelijke sync, al gebouwd; eenmalig aangevuld tot 12 mnd)──▶ windsor_* tabellen
                                                                              │
          skill "benchmark-cijfers-ophalen" (op commando, ± maandelijks)      │ SQL, in de database
                                                                              ▼
                                   marketing_analyse_benchmark_items  (één regel per campagne/post/pagina)
                                                                              │
                                                                              ▼
                                   marketing_analyse_benchmarks       (per bedrijf × bron × soort × metric)
                                                                              │
          skill "marketing-analyse": één SQL-aanroep  ◀─────────────────────────┘
                     │
                     ▼
          kerncijfer.benchmark  ──▶  dashboard (BenchmarkRegel, oordeel, balk) — bestaat al
```

**Waarom zo**: het rekenwerk gebeurt in Postgres, niet in de chat. De skill stuurt alleen opdrachten
en leest een korte controle terug; de analyse leest alleen de paar regels die bij haar campagne
horen. Windsor-data gaat nooit meer door het gesprek, dus het tokenverbruik is klein en voorspelbaar.

### 4.1 Laag 1 — de data: sync-tabellen aanvullen tot 12 maanden

| Tabel (bestaat al) | Nu vanaf | Nodig | Wat er nog bij moet |
| --- | --- | --- | --- |
| `windsor_advertenties` (Meta, Google, LinkedIn per advertentie per dag) | 5 jul 2026 | 1 dec 2025 | Eenmalig aanvullen (zie hieronder) |
| `windsor_posts` (FB, IG, LinkedIn per post) | 4 jul 2026 | 1 dec 2025 | Eenmalig aanvullen |
| `windsor_ga4_landingspaginas` (sessies, betrokken sessies per landingspagina per kanaal) | 1 aug 2026 | 1 dec 2025 | Aanvullen **én** kolom betrokkenheidstijd toevoegen |
| `windsor_ga4_leads` (lead-events per dag) | 1 jun 2026 | 1 dec 2025 | Aanvullen **én** landingspagina en property toevoegen (nu niet te koppelen aan een campagnepagina) |
| nieuw: campagnebereik | – | – | Bereik per campagne over de looptijd (Meta, LinkedIn ≤ 92 dagen) |

**Aanvullen**: de route `/api/windsor-sync` kan het al: `?deel=advertenties&van=2025-12-01&tot=2026-07-04`
knipt de periode in stukken van 30 dagen en stopt netjes als de 5 minuten op zijn (keten/opdrachten).
Dat draait op de server met de Windsor-sleutel van het dashboard: **nul tokens**. Wat nodig is: de
route aanroepen met `CRON_SECRET`. Twee opties (keuze eigenaar, §8):
- **A (advies)**: de eigenaar zet het geheim eenmalig als network secret op de omgeving voor de host
  van het dashboard; de skill roept de route zelf aan.
- **B**: de skill geeft de eigenaar de URL's om één keer zelf aan te roepen (of een knop "Historie
  aanvullen" onder Beheer).

Daarna houdt de nachtelijke sync de tabellen bij; de 12 maanden schuiven vanzelf mee.

**Uitbreiding sync GA4** (code, `lib/windsor/sync.ts`): landingspagina × `user_engagement_duration`, en
lead-events per landingspagina (`event_name` × `landing_page` × property). Daarmee zijn conversies per
100 sessies per campagnepagina uit te rekenen, op elke property (niet alleen udenhout.nl).

**Bereik per campagne**: een kleine extra opvraging in het deel `advertenties` van de sync (één keer per
week): `campaign` × `reach` × `impressions` zonder datum, per maand of over de looptijd. Zonder dit
geen benchmark voor frequentie en kosten per 1.000 bereik.

### 4.2 Laag 2 — de berekening in de database (migratie 0068)

**Campagnesoort als SQL-functie**, zodat de indeling op één plek staat en na te rekenen is:
`dataloket.marketing_analyse_campagnesoort(bron, account_id, campagne, campagne_doel) → soort`
met de regels van §3.2, plus een tabel `marketing_analyse_campagnesoort_correctie (bron, campagne,
soort, reden)` voor uitzonderingen die de eigenaar handmatig vastlegt.

**Bedrijf als SQL-functie**: `marketing_analyse_bedrijf_van(bron, account_id, campagne)` volgens de
semantic layer (Algemeen en Werving), inclusief Instra/Caromi in de naam.

**Tabellen**:

```sql
-- Eén regel per run van de skill (voor de historie en de controle).
create table dataloket.marketing_analyse_benchmark_runs (
  id uuid primary key default gen_random_uuid(),
  gestart_op timestamptz not null default now(),
  periode_van date not null,           -- standaard: 12 maanden terug vanaf de 1e van deze maand
  periode_tot date not null,
  status text not null default 'bezig', -- bezig | klaar | fout
  controle jsonb,                       -- aantallen per bron, ontbrekende data, waarschuwingen
  notitie text
);

-- Eén regel per campagne, post of campagnepagina: de totalen waaruit de verhoudingen komen.
create table dataloket.marketing_analyse_benchmark_items (
  run_id uuid references dataloket.marketing_analyse_benchmark_runs on delete cascade,
  bedrijf text not null,          -- zoals de semantic layer ze noemt
  bron text not null,             -- meta_ads | google_ads | linkedin_ads | facebook | instagram | linkedin_organisch | ga4
  soort text not null,            -- actie | werving | branding | always-on | after-sales | verhuur | overig
  subtype text not null default '', -- Google: SEARCH/PMAX/DEMAND_GEN/DISPLAY; Meta: doel; post: reel/afbeelding/carrousel/video; ga4: kanaal of ''
  item_soort text not null,       -- campagne | post | pagina
  item_id text not null,
  item_naam text,
  account_id text,
  eerste_dag date, laatste_dag date,
  uitgaven numeric, vertoningen bigint, bereik bigint, klikken bigint, link_klikken bigint,
  paginaweergaven bigint, interacties bigint, videoweergaven bigint, leads numeric, conversies numeric,
  sessies bigint, betrokken_sessies bigint, betrokkenheidstijd bigint, lead_events numeric,
  sessies_met_vervolg bigint,
  primary key (run_id, bron, item_soort, item_id, subtype)
);

-- De benchmarks zelf: per bedrijf (of 'Alle bedrijven' / cluster) × bron × soort × subtype × metric.
create table dataloket.marketing_analyse_benchmarks (
  run_id uuid references dataloket.marketing_analyse_benchmark_runs on delete cascade,
  bedrijf text not null,          -- een bedrijf, een cluster of 'Alle bedrijven'
  bron text not null, soort text not null, subtype text not null default '',
  metric text not null,           -- id uit de metriccatalogus (§5.1), bijv. 'ctr_link'
  label text not null,            -- 'CTR (linkklikken)'
  eenheid text not null,          -- procent | euro | aantal | seconden
  hoger_is_beter boolean not null,
  aantal int not null,            -- items in de verdeling
  mediaan numeric, p25 numeric, p75 numeric, min numeric, max numeric,
  gemiddelde numeric,             -- ongewogen: gemiddelde van de items
  gewogen_gemiddelde numeric,     -- totaal/totaal over alle items (zoals een platform het zou tonen)
  primary key (run_id, bedrijf, bron, soort, subtype, metric)
);

-- Wat de analyse leest: alleen de laatste geslaagde run.
create view dataloket.marketing_analyse_benchmarks_actueel as …;
```

**Rekenfunctie**: `dataloket.marketing_analyse_benchmarks_bereken(p_van date, p_tot date) returns uuid`
1. maakt een run;
2. vult `benchmark_items` uit de sync-tabellen (optellen per campagne/post/pagina; drempels ná het
   optellen);
3. rekent per metric de verhouding per item, dan `percentile_cont(0.25/0.5/0.75)`, min, max,
   gemiddelde en gewogen gemiddelde, op vier niveaus: bedrijf, cluster, alle bedrijven (en per subtype
   en zonder subtype);
4. schrijft alleen groepen met ≥ 5 items; zet de controle (aantallen per bron, lege bronnen) in
   `runs.controle` en de status op `klaar`.

**Leesfunctie voor de analyse** (de campagne zelf eruit, zonder extra data):
`dataloket.marketing_analyse_benchmark_voor(p_bedrijven text[], p_soort text, p_uitsluiten text[])`
→ per bron × metric de meest specifieke groep met ≥ 5 items (terugval §5.3), opnieuw berekend uit
`benchmark_items` zónder de items van de campagne zelf (`p_uitsluiten` = campagnenamen, post-id's en
campagnepagina's uit de analyse). Uitvoer kant-en-klaar in de vorm van `KerncijferBenchmark`
(`groep`, `aantal`, `mediaan`, `p25`, `p75`, `min`, `max`, `hogerIsBeter`), met in `groep` de tekst
voor het dashboard, bijv. *"32 actiecampagnes van Van den Udenhout op Meta, dec 2025 – nov 2026"*.

### 4.3 Laag 3 — de skill "benchmark-cijfers-ophalen"

Bestand: `.claude/skills/benchmark-cijfers-ophalen/SKILL.md`. Triggers: "benchmark cijfers ophalen",
"werk de benchmarks bij", "haal de benchmarkcijfers op".

Stappen:
1. **Periode** bepalen: de 12 volle maanden vóór de lopende maand (op 3 dec 2026: 1 dec 2025 – 30 nov
   2026), tenzij de eigenaar iets anders zegt.
2. **Dekking controleren** met één SQL-query: eerste en laatste dag per sync-tabel en per account.
   Ontbreekt historie → aanvullen via de sync-route (optie A) of de eigenaar vragen het te doen (B), en
   wachten tot het klaar is (de route zegt of er nog werk open staat).
3. **Berekenen**: `select dataloket.marketing_analyse_benchmarks_bereken('<van>', '<tot>')`.
4. **Controleren** (één query op de nieuwe run): aantal items per bedrijf × bron × soort; groepen onder
   de 5; uitschieters (een mediaan die meer dan 50% afwijkt van de vorige run); bronnen zonder data.
5. **Verslag** in de chat: een korte tabel met de belangrijkste benchmarks per bedrijf (hoogstens ±15
   regels) en de waarschuwingen. Geen ruwe data.
6. **Vastleggen**: de run staat in de database; de skill werkt de tabel "Wat er in de benchmarks zit"
   onderaan dit plan bij als de metriccatalogus of de indeling veranderde.

Wat de skill **niet** doet: Windsor zelf bevragen via de chat (alleen als noodgreep wanneer de sync
niet werkt, en dan per bron één opvraging op campagneniveau zonder datum, zoals in §3.4), en geen
benchmarks in oude analyses wijzigen.

Kosten: een paar SQL-aanroepen met kleine antwoorden; verwacht < 30.000 tokens per run. Een run
duurt vooral zo lang als het aanvullen (eenmalig).

---

## 5. Welke benchmarks

### 5.1 Metriccatalogus

Per item (campagne, post of pagina) eerst de verhouding uit de eigen totalen, dan de verdeling. Alleen
items boven de drempel tellen mee.

**Advertenties — Meta Ads** (item = campagne, drempel ≥ € 100 uitgaven en ≥ 1.000 vertoningen)

| id | Label | Formule | Eenheid | Hoger is beter |
|---|---|---|---|---|
| `ctr_link` | CTR (linkklikken) | linkklikken / vertoningen × 100 | procent | ja |
| `ctr_alle` | CTR (alle klikken) | klikken / vertoningen × 100 | procent | ja |
| `cpc_link` | Kosten per linkklik | uitgaven / linkklikken | euro | nee |
| `cpm` | Kosten per 1.000 vertoningen | uitgaven / vertoningen × 1000 | euro | nee |
| `frequentie` | Frequentie | vertoningen / bereik (looptijd) | aantal | – (geen oordeel, alleen context) |
| `kosten_per_1000_bereik` | Kosten per 1.000 bereikte mensen | uitgaven / bereik × 1000 | euro | nee |
| `lpv_per_linkklik` | Linkklik wordt paginaweergave | paginaweergaven / linkklikken × 100 | procent | ja |
| `kosten_per_lpv` | Kosten per paginaweergave | uitgaven / paginaweergaven | euro | nee |
| `interactie_ratio` | Interacties per vertoning | interacties / vertoningen × 100 | procent | ja |
| `video_ratio` | Videoweergaven per vertoning | videoweergaven / vertoningen × 100 | procent | ja (alleen items met video) |
| `kosten_per_lead` | Kosten per lead (Meta) | uitgaven / leads (items met ≥ 5 leads) | euro | nee |
| `lead_per_linkklik` | Leads per 100 linkklikken | leads / linkklikken × 100 | procent | ja |
| `kosten_per_sessie` | Kosten per sessie (GA4) | uitgaven / GA4-sessies uit Meta op de campagnepagina | euro | nee — fase 2, vraagt koppeling `utm_campaign` ↔ campagne |

**Advertenties — Google Ads** (item = campagne, per `campaign_type`, drempel ≥ € 100)

| id | Label | Formule | Opmerking |
|---|---|---|---|
| `ctr` | CTR | klikken / vertoningen × 100 | per type: Search, Pmax, Demand Gen, Display apart |
| `cpc` | Kosten per klik | uitgaven / klikken | bij Demand Gen liever kosten per sessie (semantic layer) |
| `cpm` | Kosten per 1.000 vertoningen | uitgaven / vertoningen × 1000 | |
| `kosten_per_conversie` | Kosten per conversie | uitgaven / conversies | **alleen Search, alleen always-on**; niet bij branding (telt alles) |
| `kosten_per_sessie` | Kosten per sessie (GA4) | | fase 2 |

**Advertenties — LinkedIn Ads**: `ctr`, `cpc`, `cpm`, `interactie_ratio`. Te weinig campagnes per
bedrijf; in de praktijk alleen "Van den Udenhout × actie (zakelijke lease)" en "Alle bedrijven".

**Organische social** (item = post, per kanaal en per posttype; drempel: post ≥ 14 dagen oud, niet
opgehoogd met advertentiebudget — `opgehoogd = false`)

| id | Label | Formule |
|---|---|---|
| `vertoningen_per_post` | Vertoningen per post | vertoningen |
| `bereik_per_post` | Bereik per post | bereik |
| `interacties_per_post` | Interacties per post | interacties |
| `engagement_rate` | Engagement rate | interacties / bereik × 100 (IG/FB); interacties / vertoningen × 100 (LinkedIn, geen bereik per post) |
| `klikken_per_post` | Klikken per post | klikken (FB, LinkedIn; IG heeft geen linkklik per post) |
| `opgeslagen_gedeeld` | Opgeslagen + gedeeld per 1.000 bereik | (opgeslagen + gedeeld) / bereik × 1000 (IG) |

Soort bij posts: dezelfde indeling op de posttekst waar mogelijk (bijv. "vacature" → werving,
"actie"/"voordeel"/"private lease" → actie), anders `overig`. Dit is minder zeker dan bij advertenties;
de skill rapporteert het aandeel `overig`.

**Campagnepagina, conversies, vervolg en e-mail (GA4)** (item = campagnepagina = landingspagina die
voldoet aan het blok GA4 van de semantic layer; drempel ≥ 200 sessies; zonder after sales en service
bij soort actie)

| id | Label | Formule |
|---|---|---|
| `betrokken_pct` | Betrokken sessies | betrokken sessies / sessies × 100 |
| `tijd_per_sessie` | Betrokkenheidstijd per sessie | betrokkenheidstijd / sessies (seconden) |
| `leads_per_100` | Lead-events per 100 sessies | autolead-events in sessies die op de pagina begonnen / sessies × 100 |
| `leads_per_100_<soort>` | Per soort: proefrit, offerte, private lease, inruil | idem, per soort (alleen waar ≥ 5 pagina's die soort hebben) |
| `vervolg_pct` | Nog een andere pagina bekeken | sessies met > 1 pagina / sessies × 100 |
| `email_betrokken_pct`, `email_leads_per_100` | Idem voor alleen e-mailverkeer | kanaal E-mail uit het blok Kanaalgroepering |
| `sollicitaties_per_100` | Sollicitaties per 100 sessies op vacaturepagina's | `generate_lead_vacature` (alleen udenhout.nl vanaf 10 jun 2026, pgz.nl vanaf 27 mei 2026) |

Campagnepagina's per bedrijf: udenhout.nl `/acties/…`; Porsche Brabant en Maastricht, Bentley, PGZ en
VELOO hun eigen actiepagina's (de herkenning per site staat in het blok GA4; daar is nog een regel
nodig voor de andere sites, §8).

**Bewust geen benchmark**: uitgaven tegen budget en tempo, absolute aantallen (sessies, leads,
vertoningen van een hele campagne), Syntec-leads en -orders, Google-conversies buiten Search.

### 5.2 Statistiek

- **Mediaan en middelste helft (p25–p75)** voor het oordeel; dat is wat het dashboard toont.
- **Gemiddelde (ongewogen)** en **gewogen gemiddelde** (totaal/totaal) staan erbij voor de
  verantwoording: de eigenaar vroeg om gemiddelde én mediaan. Het gemiddelde wordt niet gebruikt voor
  het oordeel, omdat één grote campagne het scheeftrekt.
- **min en max** voor de schaal van de balk.
- **Minstens 5 items**, anders geen benchmark op dat niveau (zelfde regel als `leesBenchmark`).
- Uitschieters blijven erin (kwartielen zijn er ongevoelig voor).

### 5.3 Terugvalvolgorde

Van specifiek naar algemeen; de eerste met ≥ 5 items wint:

1. bedrijf × bron × soort × subtype (bijv. VDU × Google × actie × Demand Gen)
2. bedrijf × bron × soort (VDU × Meta × actie)
3. cluster × bron × soort × subtype
4. cluster × bron × soort
5. alle bedrijven × bron × soort (× subtype)
6. geen benchmark → de analyse zegt in `datakwaliteit` waarom

Voorstel clusters (keuze eigenaar): **Porsche en Bentley** (Porsche Centrum Brabant, Porsche Centrum
Maastricht, PGZ, Bentley Maastricht) · **Van den Udenhout** (incl. Audi Sport) · **VELOO en Instra**.
Een benchmark wordt nooit over soorten heen gemengd (werving en actie nooit samen).

De tekst in `groep` zegt altijd op welk niveau het is: *"6 actiecampagnes van Porsche en Bentley op
Meta"*, zodat de lezer ziet dat het niet het eigen bedrijf is.

---

## 6. Aanpassingen aan de Marketing analyse

1. **Skill `marketing-analyse`**: het blok `### Geen benchmarks (sinds 2 december 2026)` wordt
   `### Benchmarks uit de tabel (sinds <datum>)`:
   - Haal **geen** historie op. Roep na het ophalen van de campagnedata één keer
     `marketing_analyse_benchmark_voor(<bedrijven>, <soort>, <eigen campagnes, posts, pagina's>)` aan.
   - De soort volgt uit de campagnenamen in de analyse (dezelfde functie
     `marketing_analyse_campagnesoort`); een HRM campagne is altijd werving.
   - Zet de benchmark op de kerncijfers waar hij bij hoort (tabel §5.1 → kerncijfer), noem hem in de
     bevindingen ("CTR 2,4%, boven de middelste helft van 32 actiecampagnes: 1,3–2,1%") en laat hem
     meewegen in `oordeel`.
   - Geen benchmark (geen run, te oud, < 5 items): zeg het in `datakwaliteit`. Is de laatste run ouder
     dan 45 dagen, meld dat ook, met de tip om "benchmark cijfers ophalen" te draaien.
   - Zet in `bronnen`: "Benchmarks: run van <datum>, periode <van–tot>".
2. **Standaard-hoofdprompt** (`standaardPrompt.ts` en de opgeslagen prompt in
   `marketing_analyse_prompts`): "Hoe goed is goed" terug naar een benchmark, nu uit de tabel.
3. **Semantic layer** versie 24: het blok "Benchmark: welke pagina's zijn campagnepagina's" weer
   geldig, uitgebreid met de andere sites; een nieuw blok **Benchmarks** met de campagnesoorten (§3.2),
   de clusters en de terugvalvolgorde.
4. **HRM campagne en rapportages**: HRM mag de werving-benchmarks gebruiken (kosten per lead, CTR,
   sollicitaties per 100 sessies); de maandrapporten blijven zonder benchmarks (besluit eigenaar).

## 7. Aanpassingen aan het dashboard (klein)

- **Niets nodig voor de weergave**: `benchmark` op een kerncijfer werkt al.
- `BENCHMARK_VOOR` in `CampagneSamenvatting.tsx` controleren tegen de nieuwe labels, zodat de
  kaartjes op de samenvatting (CTR, kosten per klik, kosten per sessie, betrokken sessies, leads per
  100 sessies) hun benchmark ook tonen.
- **Optioneel**: onder Beheer een pagina **Benchmarks**: per bedrijf de tabel uit
  `marketing_analyse_benchmarks_actueel` (bedrijf kiezen, soort kiezen, per bron de metrics met
  mediaan, middelste helft, gemiddelde en n), met de datum van de run. Zo kan het team de
  benchmarks ook los van een analyse inzien.

---

## 8. Keuzes voor de eigenaar

| # | Vraag | Advies |
|---|---|---|
| 1 | Clusters als tussenstap in de terugval (Porsche en Bentley / VDU / VELOO en Instra)? | Ja; anders hebben Bentley, PCM en VELOO bijna nooit een eigen benchmark |
| 2 | De campagne zelf uit de vergelijking laten? | Ja (via de leesfunctie, kost niets extra) |
| 3 | Historie aanvullen: geheim als network secret zodat de skill het zelf kan (A), of eenmalig zelf aanroepen (B)? | A |
| 4 | Hoe vaak de skill draaien? | Begin van elke maand; de analyse waarschuwt na 45 dagen |
| 5 | Vaste 12 maanden (dec 2025 – nov 2026) of 12 maanden vóór de start van elke campagne? | Vast, per run; dat is wat de skill eenmalig kan klaarzetten |
| 6 | After sales en verhuur als eigen soort, of bij actie? | Eigen soort; ze gedragen zich anders (CPM € 2,20 bij after sales tegen € 5,36 bij acties) |
| 7 | Welke pagina's zijn campagnepagina's op de andere sites (porschecentrumbrabant.nl, pgz.nl, veloo.nl …)? | De skill stelt een lijst voor uit de data; de eigenaar bevestigt hem één keer |

---

## 9. Bouwvolgorde

| Fase | Wat | Waar | Klaar als |
|---|---|---|---|
| 0 | Keuzes §8 | eigenaar | beantwoord |
| 1 | Sync uitbreiden: GA4 betrokkenheidstijd en lead-events per landingspagina; campagnebereik | `lib/windsor/sync.ts`, migratie | nachtelijke run vult de nieuwe kolommen |
| 2 | Historie aanvullen tot 1 dec 2025 | `/api/windsor-sync?van=…&tot=…` per deel | elke sync-tabel begint op of vóór 1 dec 2025 |
| 3 | Migratie 0068: soort- en bedrijfsfunctie, drie tabellen, view, reken- en leesfunctie | `supabase/migrations/0068_marketing_analyse_benchmarks.sql` | proefrun geeft dezelfde orde van grootte als §3.4 |
| 4 | Skill `benchmark-cijfers-ophalen` | `.claude/skills/benchmark-cijfers-ophalen/SKILL.md` | eerste echte run, verslag in de chat |
| 5 | Marketing analyse terug op benchmarks (skill, prompt, semantic layer 24) | skill, `standaardPrompt.ts`, database | één nieuwe versie van een lopende analyse (bijv. Audi A2) met benchmarks |
| 6 | Dashboard: `BENCHMARK_VOOR` nalopen; optioneel pagina Benchmarks | `components/marketingAnalyse/` | kaartjes tonen hun benchmark |
| 7 | Documentatie: `campagne-analyse-tool.md` §20 bijwerken, `CLAUDE.md` | | |

Tests: de soortfunctie met de campagnenamen uit §3.2 (inclusief valkuilen: "Werkplaatscampagne",
"4. Vacatures - Branding video's", "T | Branding VDU"); de rekenfunctie met een klein vast datasetje
(mediaan en kwartielen met de hand nagerekend); `leesBenchmark` blijft gelden.

---

## 10. Wat er in de benchmarks zit (bij te werken door de skill)

| Run | Periode | Items (campagnes / posts / pagina's) | Opmerkingen |
|---|---|---|---|
| proef 3 dec 2026 (handmatig, §3.4) | 1 dec 2025 – 30 nov 2026 | Meta 141 campagnes (125 boven € 100), Google ± 70, LinkedIn 19, GA4 udenhout.nl 67 pagina's | Instagram per post niet opgehaald (time-out); geen tabel geschreven |
