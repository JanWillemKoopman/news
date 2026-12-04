# Plan: benchmarkcijfers apart ophalen (skill "benchmark cijfers ophalen")

Verzoek van de eigenaar, 3 december 2026. Status: **plan, nog niet gebouwd**. Bijgewerkt 3 december 2026: alleen de benchmarkcijfers worden
opgeslagen, geen ruwe data (§4). Bijgewerkt 4 december 2026: benchmarks bij hover op zo veel mogelijk
plekken in het dashboard (§7). Besloten 4 december 2026: het dashboard leest de tabel zelf, oordeel alleen
in de hover, geen benchmark voor advertenties en advertentiegroepen en (nog) geen kosten per GA4-lead (§8).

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
| Wie haalt de vergelijkingsdata op? | Elke analyse zelf, 12 maanden Windsor-historie via de chat | De skill **benchmark-cijfers-ophalen**, handmatig in de chat gestart door de eigenaar (§4) |
| Waar staan de benchmarks? | Nergens; per analyse opnieuw uitgerekend | Tabel `dataloket.marketing_analyse_benchmarks` (per bedrijf × bron × campagnesoort × metric) |
| Wat kost een analyse eraan? | Tientallen Windsor-opvragingen en tienduizenden tokens | **Eén SQL-aanroep** van een paar kB |
| Vergelijkingsgroep | Zelfde accounts, 12 maanden vóór de start | Zelfde bedrijf én zelfde soort campagne, vaste 12 maanden (de campagne zelf kan erin zitten, §4.5) |
| Wat wordt er opgeslagen? | – | **Alleen de benchmarkcijfers** (± 400–800 regels); geen ruwe data |
| Weergave in het dashboard | Alleen op de resultatenpagina's, als de analyse een benchmark meeschreef (17% van de kerncijfers) | Het dashboard leest de tabel zelf: hover met benchmark op de resultatenpagina's, in het overzicht AI analyses en in de tabellen van Social ads, Google Ads, Social organisch en Website (§7) |

De drie belangrijkste uitkomsten van het onderzoek:

1. **Uitsplitsen naar soort campagne is noodzakelijk, niet optioneel.** In Meta kost een klik bij een
   vacaturecampagne € 0,87 en bij een actiecampagne € 0,31; bij werving wordt 6% van de linkklikken
   een paginaweergave (het formulier zit in Meta), bij acties 75%. Eén benchmark voor alles zou elke
   wervingscampagne "slechter" noemen en elke actie "beter".
2. **Alleen de benchmarkcijfers bewaren kan** (besluit eigenaar, 3 dec 2026), en **het vernieuwen
   gebeurt in de chat** (besluit 4 dec 2026). De skill haalt de 12 maanden via Windsor op campagne-, post-
   en paginaniveau op (Meta: 141 regels, geen dagcijfers), een getest script rekent de benchmarks uit en
   schrijft alleen die weg. Er wordt niets aangevuld of extra opgeslagen.
3. **Het dashboard kan de benchmarks zelf opzoeken** (§7). Het oordeel Beter/Gemiddeld/Slechter, de
   balk met middelste helft en de grens van minstens 5 items bestaan sinds 25 november 2026. Als het
   dashboard de tabel zelf leest (bedrijf uit het account, soort uit de campagnenaam), komt de hover
   ook buiten de analyse: op de Kanalen-pagina's per campagne, post en campagnepagina. Voorwaarde: de
   definitie is precies gelijk (Kanalen rekent CTR op alle klikken, de analyse op linkklikken) en een
   regel mengt geen soorten.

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
5. **Instagram per post over een jaar loopt vast.** Per account per kwartaal ophalen.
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

## 4. De aanpak: alleen de benchmarkcijfers bewaren

**Besluit van de eigenaar (3 december 2026): er wordt geen ruwe data opgeslagen.** Geen historie
aanvullen, geen tabel met losse campagnes, posts of pagina's. Er komt één nieuwe tabel met alleen de
uitgerekende benchmarkcijfers; de data waaruit ze komen wordt opgehaald, verwerkt en weer losgelaten.

**Besluit van de eigenaar (4 december 2026): de benchmarks worden in de chat vernieuwd** (manier B),
handmatig, als de eigenaar de skill start. Er komt geen route in het dashboard en geen geheim om die
route te starten.

```
 eigenaar start in een chat met Claude: "benchmark cijfers ophalen"
        │
        ▼
 skill "benchmark-cijfers-ophalen"
        │  1. Claude haalt per bron 12 maanden op via Windsor (MCP), op campagne-, post- en
        │     paginaniveau, zonder datum als dimensie, alleen de kolommen die nodig zijn (§4.2)
        │  2. zet elke opvraging als compact bestand in de scratchpad (niet in de repository)
        │  3. draait scripts/benchmarks-berekenen.mjs: indeling naar bedrijf en soort, verhoudingen
        │     per item, mediaan, p25, p75, min, max, gemiddelden en n (getest TypeScript, lib/benchmarks/)
        │  4. hetzelfde script schrijft de uitkomst via de Supabase REST-API (rpc, één transactie per bron)
        │  5. de bestanden in de scratchpad worden daarna weggegooid
        ▼
 dataloket.marketing_analyse_benchmarks   ← alleen de benchmarkcijfers
        │
        ├──▶ dashboard: GET /api/benchmarks → hover op elke plek uit §7
        └──▶ skill "marketing-analyse": één SQL-query voor haar oordeel en tekst
```

### 4.1 Waarom zo

| | B. In de chat (besloten) | A. Route in het dashboard (vervallen) |
|---|---|---|
| Waar loopt de data door? | Door het gesprek: elke opgehaalde regel is tokens | Alleen door een serverfunctie |
| Tokens per run | ± 50.000–100.000, één keer per vernieuwing (niet per analyse) | Bijna niets |
| Wat er wordt opgeslagen | Alleen de benchmarktabel | Alleen de benchmarktabel |
| Nodig | De skill, het rekenscript en een rpc om te schrijven | Een nieuwe route en een geheim |

Om het in de chat toch betrouwbaar en goedkoop te houden:
- **Claude rekent niet zelf.** Het rekenwerk (indeling, verhoudingen, kwartielen) staat in getest
  TypeScript en draait als script. Zo is de uitkomst elke keer op dezelfde manier berekend, wat de chat
  het die keer ook doet.
- **De uitkomst gaat niet als SQL door het gesprek.** Het script schrijft de ± 300–600 regels zelf weg
  via de REST-API, net als `scripts/bewaar-analyse.mjs` bij een analyse. De Supabase-sleutel staat daar
  al voor op de omgeving "Default".
- **Smal ophalen**: geen datum als dimensie (Meta: 141 regels in plaats van tienduizenden), alleen de
  kolommen uit §4.2, en organisch per account per kwartaal (12 maanden in één keer liep vast).
- **Per bron opnieuw te doen**: faalt één bron (bijvoorbeeld Instagram door een time-out), dan blijven
  de vorige benchmarks van die bron staan en zegt het verslag dat.

### 4.2 Wat de skill ophaalt (de opvragingen uit het onderzoek, §3)

Altijd **zonder datum als dimensie** (dan geeft Windsor één regel per campagne met de totalen over de
hele periode, en is ook het bereik juist), en **zonder filter op metrics** (§3.3).

| Bron | Opvraging | Ongeveer | Tijd |
|---|---|---|---|
| Meta Ads | `account_name, campaign, campaign_objective, spend, impressions, reach, link_clicks, clicks, actions_lead, actions_landing_page_view, actions_post_engagement, actions_video_view` | 141 regels | < 30 s |
| Google Ads | `account_name, campaign, campaign_type, spend, impressions, clicks, conversions` | ± 75 regels | < 15 s |
| LinkedIn Ads | `account_name, campaign, spend, impressions, clicks, total_engagements` (bereik alleen ≤ 92 dagen, dus niet) | ± 20 regels | < 15 s |
| GA4, per property | `landing_page, sessions, engaged_sessions, user_engagement_duration` + per landingspagina × `event_name` de lead-events | ± 200 pagina's per property | ± 20 s per property |
| Facebook / Instagram / LinkedIn organisch | per post de lifetime-cijfers, **per account per kwartaal** (12 maanden in één keer loopt vast) | ± 900 posts | 60–130 s per kanaal |

De skill werkt **per bron**: ophalen, script draaien, wegschrijven, en dan de volgende. Een bron die
faalt laat de vorige benchmarks van die bron staan.

### 4.3 De tabel (migratie 0068)

Eén tabel, plus een kleine logtabel. Geen ruwe data.

```sql
create table dataloket.marketing_analyse_benchmarks (
  bedrijf text not null,          -- een bedrijf, of 'Porsche Brabant en Maastricht' (de enige samenvoeging, §5.3)
  bron text not null,             -- meta_ads | google_ads | linkedin_ads | facebook | instagram | linkedin_organisch | ga4
  soort text not null,            -- actie | werving | branding | always-on | after-sales | verhuur
  subtype text not null default '', -- Google: SEARCH/PMAX/DEMAND_GEN/DISPLAY; post: reel/afbeelding/…; '' = alle
  metric text not null,           -- id uit de metriccatalogus (§5.1), bijv. 'ctr_link'
  label text not null,            -- 'CTR (linkklikken)'
  eenheid text not null,          -- procent | euro | aantal | seconden
  hoger_is_beter boolean not null,
  aantal int not null,            -- aantal campagnes/posts/pagina's in de verdeling (≥ 1; oordeel pas vanaf 5, §5.2)
  eenheid_item text not null,     -- wat er geteld is: campagnes | posts | pagina's (voor de hover)
  mediaan numeric not null, p25 numeric not null, p75 numeric not null,
  min numeric, max numeric,
  gemiddelde numeric,             -- ongewogen: gemiddelde van de items
  gewogen_gemiddelde numeric,     -- totaal/totaal over alle items
  groep_tekst text not null,      -- voor de hover, altijd met aantal: '32 actiecampagnes van Van den Udenhout op Meta'
  periode_van date not null, periode_tot date not null,
  bijgewerkt_op timestamptz not null default now(),
  primary key (bedrijf, bron, soort, subtype, metric)
);

-- Per run: wanneer, welke periode, hoeveel items per bron, wat er misging. Geen data.
create table dataloket.marketing_analyse_benchmark_runs (
  id bigserial primary key, gestart_op timestamptz default now(), deel text,
  periode_van date, periode_tot date, status text, controle jsonb, fout text
);
```

Een run **vervangt** per bron alle regels in één transactie: de rpc
`dataloket.marketing_analyse_benchmarks_vervang(p_bron, p_regels jsonb, p_run jsonb)` wist de regels
van die bron en schrijft de nieuwe, plus een regel in de logtabel. Zo is de tabel nooit half gevuld.
Lezen: elke ingelogde gebruiker, het dashboard en de analyse; schrijven alleen die rpc (met de secret
key).

Omvang: 7 bedrijven + "Porsche Brabant en Maastricht" × 7 bronnen × 6 soorten × ± 10 metrics, alleen
groepen met minstens 1 item: naar verwachting **400–800 regels**.

Waar de indeling in soorten en bedrijven staat: in TypeScript (`lib/benchmarks/indeling.ts`, getest met
de campagnenamen uit §3.2), niet in de database. De metriccatalogus ook (`lib/benchmarks/metrics.ts`).

### 4.4 De skill "benchmark-cijfers-ophalen"

Bestand: `.claude/skills/benchmark-cijfers-ophalen/SKILL.md`. Triggers: "benchmark cijfers ophalen",
"werk de benchmarks bij".

1. **Periode**: de 12 volle maanden vóór de lopende maand (op 4 dec 2026: 1 dec 2025 – 30 nov 2026),
   tenzij de eigenaar iets anders zegt.
2. **Per bron** (Meta Ads, Google Ads, LinkedIn Ads, GA4 per property, Facebook, Instagram, LinkedIn
   organisch):
   - ophalen via Windsor met de opvraging uit §4.2;
   - het antwoord als compact bestand in de scratchpad zetten;
   - `node bestecamerakeuze/scripts/benchmarks-berekenen.mjs <bron> <bestand>` draaien: eerst zonder
     `--schrijf` (het script toont per bedrijf en soort het aantal items en de medianen), dan met
     `--schrijf`.
3. **Controleren** met één SQL-query op de logtabel en de tabel:
   - per bron het aantal items en regels;
   - groepen onder de 5 (die tonen cijfers zonder oordeel);
   - medianen die meer dan 50% afwijken van de vorige run;
   - bronnen zonder data.
4. **Verslag** in de chat: per bedrijf de belangrijkste benchmarks (± 15 regels) en de waarschuwingen.
5. Werkt §10 van dit plan bij (datum, periode, aantallen).

### 4.5 Wat we daarmee opgeven

- **De campagne zelf zit in de vergelijking** als hij in de 12 maanden viel. Zonder de losse regels is
  hij er achteraf niet uit te halen. Bij groepen van 30 campagnes is het effect klein; bij 5–6 merkbaar.
  De analyse zegt het in `datakwaliteit` als haar campagne in de periode van de benchmark valt.
- **Na te rekenen tot op de campagne** is een benchmark niet meer: alleen de verdeling staat er.
  `runs.controle` bewaart per bron hoeveel items er meededen, niet welke.
- **Kosten per sessie** (advertentiekosten ÷ GA4-sessies per campagne) vraagt een koppeling tussen
  campagne en `utm_campaign` in dezelfde run; dat kan, maar komt in fase 2.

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

**Erbij voor de hover in het dashboard** (§7.3 en §7.6): `ctr_alle` en `cpc_alle` (de Kanalen-pagina's
rekenen met alle klikken), `interacties_per_vertoning` (Social organisch deelt op vertoningen) en
`weergaven_per_sessie`; in fase 2 `aandeel_mobiel` (context), `scroll_per_100`, `video_per_100`,
`klik_contact_per_100` en eventueel `key_events_per_100`.

### 5.2 Statistiek

- **Mediaan en middelste helft (p25–p75)** voor het oordeel; dat is wat het dashboard toont.
- **Gemiddelde (ongewogen)** en **gewogen gemiddelde** (totaal/totaal) staan erbij voor de
  verantwoording: de eigenaar vroeg om gemiddelde én mediaan. Het gemiddelde wordt niet gebruikt voor
  het oordeel, omdat één grote campagne het scheeftrekt.
- **min en max** voor de schaal van de balk.
- **Elke groep wordt bewaard, ook met minder dan 5 items** (besluit 4 december 2026: in de hover
  staan altijd benchmarkcijfers, met het aantal erbij). Het **oordeel** Beter/Gemiddeld/Slechter komt
  pas vanaf 5 items; daaronder staan de cijfers er wel, met "maar 3 campagnes" erbij en zonder oordeel.
  `leesBenchmark` gooit een benchmark onder de 5 dus niet meer weg, maar zet `oordeel` uit.
- Uitschieters blijven erin (kwartielen zijn er ongevoelig voor).

### 5.3 Terugvalvolgorde

**Besloten 4 december 2026: elk bedrijf staat op zichzelf. Alleen Porsche Centrum Brabant en Porsche
Centrum Maastricht mogen bij te weinig data worden samengevoegd.** Van den Udenhout zit altijd alleen.
Er is geen stap "alle bedrijven" en geen ander cluster.

Van specifiek naar algemeen; de eerste met ≥ 5 items wint:

1. bedrijf × bron × soort × subtype (bijv. VDU × Google × actie × Demand Gen)
2. bedrijf × bron × soort (VDU × Meta × actie)
3. alleen Porsche Centrum Brabant en Maastricht: **Porsche Brabant en Maastricht samen** × bron × soort
   × subtype, dan zonder subtype
4. geen niveau met ≥ 5 items → het meest specifieke niveau met minstens 1 item, met de cijfers en het
   aantal, zonder oordeel (§5.2)
5. helemaal geen items → de hover zegt dat er in 12 maanden geen vergelijkbare campagnes, posts of
   pagina's waren; de analyse zegt het in `datakwaliteit`

Een benchmark wordt nooit over soorten heen gemengd (werving en actie nooit samen).

De tekst in `groep` noemt **altijd het aantal en wat er geteld is** (campagnes, posts of pagina's) en
op welk niveau: *"18 actiecampagnes van Van den Udenhout op Meta"*, *"7 actiepagina's van Porsche
Brabant en Maastricht samen"*, *"maar 3 vacatureposts van Bentley Maastricht op Instagram"*.

---

## 6. Aanpassingen aan de Marketing analyse

1. **Skill `marketing-analyse`**: het blok `### Geen benchmarks (sinds 2 december 2026)` wordt
   `### Benchmarks uit de tabel (sinds <datum>)`:
   - Haal **geen** historie op. Lees na het ophalen van de campagnedata één keer de benchmarks:
     `select … from dataloket.marketing_analyse_benchmarks where soort = '<soort>' and bedrijf in
     ('<bedrijf>', '<cluster>', 'Alle bedrijven')`, en kies per bron × metric het meest specifieke
     niveau (§5.3). Een paar kB.
   - De soort volgt uit de campagnenamen in de analyse (dezelfde regels als §3.2, die de skill en
     `lib/benchmarks/indeling.ts` delen); een HRM campagne is altijd werving.
   - `groep` van het kerncijfer = `groep_tekst` uit de tabel. Valt de eigen campagne in de periode van
     de benchmark, zeg dan in `datakwaliteit` dat hij in de vergelijking zit.
   - Zet de benchmark op de kerncijfers waar hij bij hoort (tabel §5.1 → kerncijfer), noem hem in de
     bevindingen ("CTR 2,4%, boven de middelste helft van 32 actiecampagnes: 1,3–2,1%") en laat hem
     meewegen in `oordeel`.
   - Geen benchmark (geen run, te oud, < 5 items): zeg het in `datakwaliteit`. Is de laatste run ouder
     dan 45 dagen, meld dat ook, met de tip om "benchmark cijfers ophalen" te draaien.
   - Zet in `bronnen`: "Benchmarks: run van <datum>, periode <van–tot>".
   - Zet bij elk kerncijfer dat een verhouding is een `metric` (id uit `lib/benchmarks/metrics.ts`),
     bij een metric in de dataset een `benchmark` (metric-id), en bij het resultaat de `soort`. Dan zoekt
     het dashboard de benchmark zelf op (§7.2) en hoeven de getallen niet in het resultaat.
2. **Standaard-hoofdprompt** (`standaardPrompt.ts` en de opgeslagen prompt in
   `marketing_analyse_prompts`): "Hoe goed is goed" terug naar een benchmark, nu uit de tabel.
3. **Semantic layer** versie 24: het blok "Benchmark: welke pagina's zijn campagnepagina's" weer
   geldig, uitgebreid met de andere sites; een nieuw blok **Benchmarks** met de campagnesoorten (§3.2),
   de clusters en de terugvalvolgorde.
4. **HRM campagne en rapportages**: HRM mag de werving-benchmarks gebruiken (kosten per lead, CTR,
   sollicitaties per 100 sessies); de maandrapporten blijven zonder benchmarks (besluit eigenaar).

## 7. Benchmarks bij hover in het hele dashboard (onderzoek 4 december 2026)

Vraag van de eigenaar (4 december 2026): zo veel mogelijk statistieken in het dashboard een benchmark
geven, zichtbaar met de muis erover.

### 7.1 Hoe het nu is

Er is op twee plekken iets van een benchmark in beeld:

1. **Resultatenpagina's van Marketing analyse**: de kerncijferkaartjes op de stappen (`CijferInfo`,
   `KerncijferRij`) en de scorekaartjes op de samenvatting (via `BENCHMARK_VOOR`). Dat werkt alleen als de
   analyse zelf een `benchmark` in het resultaat zette.
2. **Social organisch, tabel Posts**: onder de interactieratio een verschilregel tegen "dit account". Dat
   is het gewogen gemiddelde van de posts die op dat moment in beeld zijn, geen historie, en het staat in
   de cel zelf, niet in een hover.

Verder nergens: niet in het overzicht AI analyses, niet op de Kanalen-pagina's (strip en tabellen), niet
in de flexibele tabel van een stap, niet op Online leads.

**Telling in de database** (laatste versie van elk van de 14 analyses, 4 december 2026):

| Kerncijfers met een getal | Aantal | Waarvan met benchmark |
|---|---|---|
| Verhoudingen (kosten per …, CTR, betrokken %, per 100 sessies, tijd per sessie, frequentie) | 146 | 62 (42%), allemaal uit analyses van vóór het besluit van 2 december |
| Aantallen en bedragen (sessies, uitgaven, klikken, vertoningen, leads, Syntec) | 241 | 2 |
| **Totaal** | **387** | **64 (17%)** |

Twee zwakke plekken in de huidige opzet:

- **Labels zijn vrije tekst.** Dezelfde maat heet in de ene analyse "Kosten per klik Meta", in de andere
  "Kosten per klik", en elders "CTR Meta (linkklikken)", "Klik naar sessie Meta" of "Per 100 sessies".
  `BENCHMARK_VOOR` zoekt met regex op het label. Dat is broos.
- **`BENCHMARK_VOOR` bevat ook Sessies en Vertoningen.** Dat zijn aantallen, waarvoor bewust geen
  benchmark bestaat (§5.1).

### 7.2 Het idee: het dashboard leest de benchmarktabel zelf

Zolang een benchmark alleen in beeld komt als de analyse hem meeschrijft, kom je nooit verder dan de
resultatenpagina's. Maar de benchmarks staan straks in een eigen tabel, dus het dashboard kan ze zelf
opzoeken. Dat kan overal waar het dashboard vier dingen weet:

| Wat | Waar het dashboard het vandaan haalt |
|---|---|
| **Bedrijf** | account → bedrijf (dezelfde lijst als de semantic layer, `lib/benchmarks/indeling.ts`) |
| **Bron** | de pagina of het platform: Meta, Google (met campagnetype), LinkedIn, Instagram, Facebook, LinkedIn organisch, GA4 |
| **Soort** | de campagnenaam of het paginapad, met dezelfde regels als het rekenscript (`indeling.ts`, ook in de browser te laden) |
| **Metric** | statistiek-id van het dashboard → metric-id van de benchmark (één koppeltabel, `lib/benchmarks/koppeling.ts`) |

Zo werkt het:

- **`GET /api/benchmarks`** geeft de hele tabel (± 300–600 regels, ± 50 kB) plus de datum en periode van
  de run, gecachet tot de volgende run. Een pagina laadt hem één keer (`useBenchmarks()`). Er komt geen
  Windsor-opvraging aan te pas en het kost geen tokens.
- **`zoekBenchmark({ bedrijf, bron, soort, subtype, metric })`** in `lib/benchmarks/zoeken.ts` loopt de
  terugvalvolgorde van §5.3 af (getest). Het geeft een `KerncijferBenchmark` terug: precies wat
  `benchmarkOordeel`, `benchmarkSchaal` en het hoverkaartje al lezen.
- **Eén hoverblok `BenchmarkBlok`**, het blok "Waar staat het" uit `CijferInfo.tsx` los gemaakt, in een
  `HoverKaart`. `data-tip` is niet genoeg: dat is alleen tekst. Het blok toont:
  - het oordeel (Beter, Gemiddeld of Slechter);
  - de balk met de middelste helft en de mediaan;
  - de groep in woorden, **altijd met het aantal en wat er geteld is** ("32 actiecampagnes van Van den
    Udenhout op Meta", "67 actiepagina's van udenhout.nl", "maar 3 posts": besluit 4 december 2026);
  - **altijd cijfers**: ook onder de 5 items (dan zonder oordeel), en bij 0 items de zin dat er niets
    vergelijkbaars was. Een hover op een cijfer met een benchmark-metric laat het blok dus nooit weg;
  - de periode en datum van de run.
- **De analyse schrijft geen benchmarkgetallen meer in het resultaat.** Ze zet alleen:
  - bij een kerncijfer een `metric` (id uit de catalogus);
  - bij een metric in de dataset een `benchmark` (metric-id);
  - bij de analyse de `soort` (de bedrijven staan al in de briefing).

  Het dashboard zoekt de cijfers zelf op. De analyse leest de tabel wel nog voor haar eigen oordeel en
  tekst (§6). Dit maakt het resultaat kleiner en scheelt dus tokens. Oudere analyses met een eigen
  `benchmark` houden die; een meegeschreven benchmark gaat voor.
- **Geen kleur en geen oordeelwoord in tabelcellen** (besluit 4 december 2026). Het oordeel staat alleen in de hover, net als nu bij de scorekaartjes. Dat het
  er is, zie je aan het stippellijntje onder de cel (`HoverKaart`, al zo in het overzicht AI analyses).

### 7.3 Regels zodat een vergelijking eerlijk is

1. **Zelfde definitie.** Alleen een benchmark als teller en noemer precies gelijk zijn aan wat er in de
   cel staat. Bij het onderzoek gevonden:
   - **Kanalen-pagina's**: CTR en kosten per klik rekenen met *alle* klikken (Ads Manager's "CTR
     (alle)"). De analyse rekent bij Meta met linkklikken. De catalogus heeft daarom allebei nodig:
     `ctr_alle` en `cpc_alle` naast `ctr_link` en `cpc_link`.
   - **Social organisch**: de interactieratio deelt op vertoningen (bereik is daar bewust weg). §5.1 deelt
     op bereik. Erbij komt `interacties_per_vertoning`.
   - **Website**: de conversieratio is *alle key events* per sessie; de benchmark `leads_per_100` telt
     alleen autolead-events. Die twee niet koppelen. Eventueel komt `key_events_per_100` erbij.
   - **Kosten per lead** betekent overal iets anders: Meta-leads, GA4-leads inclusief werkplaatsplanner
     en vacatures, of Syntec. Een benchmark kan alleen bij Meta-campagnes met Meta-leads.
   - Een test controleert elke koppeling: de formule in `lib/windsor/velden.ts` (`afgeleid`) moet gelijk
     zijn aan die in `lib/benchmarks/metrics.ts`.
2. **Eén soort.** Een regel die soorten mengt krijgt geen benchmark. Dat geldt voor:
   - Platform, Plaatsing en Campagnetypes;
   - Kanalen, Bron / medium en Apparaat;
   - de kerncijferstrip zonder filter.

   Een gemiddelde over werving en acties zegt niets.
3. **Zelfde drempel.** Een cel onder de drempel van §5.1 (Meta < € 100 of < 1.000 vertoningen,
   pagina < 200 sessies, post < 14 dagen oud) krijgt "te weinig data om te vergelijken" in plaats van
   een oordeel.
4. **Periode.** De benchmark is per item over de looptijd binnen 12 maanden. Op de Kanalen-pagina's kies
   je zelf een periode. Een verhouding is daar eerlijk tegen te houden, een aantal per post alleen bij
   posts (die tonen hun lifetime-cijfers al). Frequentie krijgt nooit een oordeel, alleen de mediaan als
   context.
5. **Nooit bij aantallen**: sessies, uitgaven, vertoningen, leads, Syntec, volgers en KPI's.

### 7.4 Inventaris: elke plek met cijfers

"Fase 1" kan zodra de tabel, het rekenscript en `GET /api/benchmarks` er zijn. "Fase 2" vraagt nog iets extra (koppeling GA4 ↔
campagne, een keuze, of een nieuwe metric).

**AI analyses (overzicht, `CampagneAnalyse.tsx`, hovers in `hoverKaarten.tsx`)**

| Kolom | Benchmark? | Hoe | Fase |
|---|---|---|---|
| CTR, CTR per platform | Ja | In de bestaande hover per platform een benchmarkregel; de kolom per platform zelf ook | 1 |
| Kosten per klik | Ja | Idem, per platform | 1 |
| CPM | Ja | Idem, per platform (Google per campagnetype) | 1 |
| Frequentie | Alleen context | Mediaan van Meta, zonder oordeel | 1 |
| Kosten per bezoeker | Ja | `kosten_per_sessie`, vraagt de koppeling `utm_campaign` ↔ campagne (§5.1) | 2 |
| Kosten per lead | Deels | Alleen als de leads uit Meta komen; het totaal mengt kanalen en leaddefinities | 2 |
| **Nieuw: Leads per 100 sessies** | Ja | Uit `leadsDoel` ÷ `sessies` (staat al in de kerncijfers), via Kolommen, standaard uit | 1 |
| Uitgaven, Leads, Doel leads, Prognose | Nee | Hebben al een oordeel op de looptijd | – |
| Vertoningen, Bezoekers, lead-events, Syntec, Modellen | Nee | Aantallen | – |

**Resultatenpagina, samenvatting (10 scorekaartjes, `CampagneSamenvatting.tsx`)**

| Kaartje | Benchmark? | Hoe | Fase |
|---|---|---|---|
| CTR, CPC, CPM | Ja | Hover toont elk platform met zijn benchmark; het woord onder het kaartje volgt het platform met de meeste uitgaven | 1 |
| Kosten per bezoeker | Ja | Zie hierboven | 2 |
| Kosten per lead | Deels | Alleen als alle leads uit Meta komen | 2 |
| Sessies, Vertoningen | Nee | Uit `BENCHMARK_VOOR` halen (aantallen) | 1 |
| Uitgaven, Leads, Doel gehaald | Nee | Oordeel op de looptijd (bestaat) | – |

**Resultatenpagina, stappen (`CampagneStap`, `KerncijferRij`)**

| Wat | Benchmark? | Fase |
|---|---|---|
| Alle verhoudingen met een `metric`: CTR Meta (link), kosten per klik, CPM (Meta, Demand Gen, Display), frequentie (context), klik → sessie, betrokken sessies, betrokkenheidstijd per sessie, paginaweergaven per sessie, nog een andere pagina, leads / proefritten per 100 sessies, betrokken sessies e-mail, weergaven per Instagram-post, klikken per Facebook-post | Ja | 1 |
| Kosten per sessie per platform (23 van de 146 verhoudingen) | Ja | 2 |
| Aandeel mobiel, scroll / video / telefoon / WhatsApp per 100 sessies | Ja, met nieuwe metrics (§7.6); aandeel mobiel alleen context | 2 |
| Aantallen (241) | Nee | – |

Bij de huidige 14 analyses gaat het van 64 kerncijfers met benchmark naar orde 120 in fase 1 en ± 146 na
fase 2. Elke nieuwe analyse heeft ze vanzelf, zonder dat de analyse benchmarkgetallen hoeft te schrijven.

**Resultatenpagina, flexibele tabel (`FlexTabel.tsx`)**

| Wat | Benchmark? | Fase |
|---|---|---|
| Cel van een metric met `benchmark`-id, in een regel die één campagne, post of pagina is | Ja | 2 |
| Kolomkop van zo'n metric: de middelste helft van de groep | Ja | 2 |
| Regels per platform, week, kanaal of bedrijf | Nee (mix) | – |

**Rapportages**

| Wat | Benchmark? | Fase |
|---|---|---|
| HRM campagne: kosten per lead (werving, Meta), CTR, sollicitaties per 100 sessies | Ja, werving-benchmarks | 2 |
| VDU- en PGZ-maandrapport, E-mail VDU | Nee (besluit eigenaar, §6) | – |

**Kanalen → Social ads (`SocialAdsPaneel`, `StatistiekTabel`, `KerncijferStrip`)**

| Wat | Benchmark? | Fase |
|---|---|---|
| Tabel Campagnes: CTR, kosten per klik, CPM, kosten per lead (Meta-leads) | **Ja**: bedrijf uit het account, soort uit de naam. De grootste winst: elke Meta- en LinkedIn-campagne | 1 |
| Tabel Advertenties | Nee, nu niet (besluit 4 dec 2026, §8) | – |
| Platform, Plaatsing | Nee (mix) | – |
| Kerncijferstrip | Alleen als het filter op één campagne staat; anders zegt de hover waarom niet | 2 |

**Kanalen → Google Ads**

| Wat | Benchmark? | Fase |
|---|---|---|
| Tabel Campagnes: CTR, kosten per klik, CPM per campagnetype; kosten per conversie alleen bij Search en always-on | Ja | 1 |
| Advertentiegroepen | Nee, nu niet (besluit 4 dec 2026, §8) | – |
| Campagnetypes | Nee (mengt soorten) | – |
| Kerncijferstrip | Zie Social ads | 2 |

**Kanalen → Social organisch**

| Wat | Benchmark? | Fase |
|---|---|---|
| Tabel Posts: interactieratio (per vertoning), vertoningen per post, klikken per post | **Ja**, per kanaal × posttype × soort. De regel "vs dit account" blijft staan; de hover voegt de 12 maanden toe | 1 |
| Per account, Per type post, strip | Nee (dat is de basis zelf) | – |

**Kanalen → Social accounts**: nee. Volgers en groei, één account per bedrijf per kanaal: er is geen
vergelijkingsgroep.

**Kanalen → Website**

| Wat | Benchmark? | Fase |
|---|---|---|
| Landingspagina's: betrokken sessies %, betrokkenheidstijd per sessie, weergaven per sessie | Ja, voor campagnepagina's (soort uit het pad) met ≥ 200 sessies | 1 |
| Campagnes (GA4) | Ja, met een metric per campagne in plaats van per pagina | 2 |
| Pagina's (per weergave), Kanalen, Websites, Bron / medium, Apparaat, Conversies, Events, strip | Nee | – |

**Tools en KPI's**

| Wat | Benchmark? |
|---|---|
| Online leads, kosten per lead per campagne | Nee: andere leaddefinitie (alle GA4-lead-events, ook werkplaatsplanner en vacatures). Een eigen metric "kosten per GA4-lead" komt later, nu niet (besluit 4 dec 2026, §8) |
| Syntec leads, Selligent database | Nee (aantallen) |
| KPI's Google Analytics, Syntec, social media, CRM | Nee: daar is het target de maatstaf |

**Grafieken** (verloop per week, Kanalen-grafiek): een band met de middelste helft achter een lijn met
een verhouding (CTR per week) kan later. Dat is geen hover en valt buiten deze vraag.

### 7.5 Wat het oplevert

| Plek | Nu | Fase 1 | Na fase 2 |
|---|---|---|---|
| Kerncijfers op de stappen (14 analyses) | 64 | ± 120 | ± 146 (alle verhoudingen) |
| Kaartjes samenvatting | alleen als de analyse een benchmark schreef | CTR, CPC, CPM bij elke analyse | + kosten per bezoeker, kosten per lead |
| Overzicht AI analyses | 0 | CTR, CPC, CPM, frequentie, leads per 100 sessies | + kosten per bezoeker, kosten per lead |
| Social ads, Google Ads: tabel Campagnes | 0 | elke campagne (Meta 141, Google ± 70 in 12 maanden) × 3–4 cijfers | + strip met filter op één campagne |
| Social organisch: Posts | alleen "vs dit account" | elke post × 3 cijfers | |
| Website: Landingspagina's | 0 | campagnepagina's (udenhout.nl 67 boven de drempel) | + campagnes |
| Flexibele tabel, HRM | 0 | – | cellen en kolomkoppen |

### 7.6 Wat er extra gebouwd moet worden (bovenop §9)

1. **`lib/benchmarks/indeling.ts`** zonder server-imports, zodat de browser hem kan laden (al gepland;
   nu een eis).
2. **`lib/benchmarks/zoeken.ts`** (terugvalvolgorde §5.3) en **`koppeling.ts`** (statistiek-id →
   metric-id per bron), allebei getest. De test op teller en noemer staat in §7.3.
3. **`GET /api/benchmarks`** en **`useBenchmarks()`**.
4. **`BenchmarkBlok`**, het blok uit `CijferInfo.tsx` los gemaakt, gebruikt in `CijferInfo`, de
   hoverkaarten van het overzicht en een nieuwe `HoverKaart` om tabelcellen.
5. **Inpluggen**:
   - `StatistiekTabel`: de prop `benchmark` uitbreiden met `{ bron, bedrijfVeld, soortVeld }`;
   - `hoverKaarten.tsx`;
   - `CampagneSamenvatting` (`BENCHMARK_VOOR` vervalt);
   - `CampagneStap` en `KerncijferRij`;
   - later `FlexTabel` en `RapportageSamenvatting`.
6. **Types, skill en prompt**:
   - `Kerncijfer.metric?`, `DataMetric.benchmark?`, `MaResultaat.soort?`;
   - de skill zet die ids in plaats van benchmarkgetallen;
   - een lijst met ids in de skill (uit `metrics.ts`).
7. **Catalogus §5.1 uitbreiden**:
   - `ctr_alle` en `cpc_alle` (Meta, LinkedIn);
   - `interacties_per_vertoning` (posts);
   - `weergaven_per_sessie` (GA4);
   - fase 2: `aandeel_mobiel` (context), `scroll_per_100`, `video_per_100`, `klik_contact_per_100`
     (telefoon, WhatsApp, e-mail) en eventueel `key_events_per_100`.
8. **Optioneel**: onder Beheer een pagina **Benchmarks**. Per bedrijf de tabel uit
   `marketing_analyse_benchmarks` (bedrijf en soort kiezen, per bron de metrics met mediaan, middelste
   helft, gemiddelde en n), met de datum van de run. Zo kan het team de benchmarks ook los van een
   analyse inzien.

---

## 8. Keuzes voor de eigenaar

| # | Vraag | Advies |
|---|---|---|
| 1 | Clusters als tussenstap in de terugval? | **Besloten 4 dec 2026**: elk bedrijf alleen; alleen Porsche Brabant en Maastricht mogen samen bij te weinig data (§5.3) |
| 2 | Ophalen via een route in het dashboard (A) of in de chat (B)? (§4.1) | **Besloten 4 dec 2026: in de chat (B)** |
| 3 | Mag de skill de route zelf aanroepen? | **Vervallen** door keuze 2: er komt geen route |
| 4 | Hoe vaak de skill draaien? | **Besloten 4 dec 2026**: handmatig, als de eigenaar de skill in de chat start; de analyse waarschuwt na 45 dagen |
| 5 | Vaste 12 maanden (dec 2025 – nov 2026) of 12 maanden vóór de start van elke campagne? | Vast, per run; dat is wat de skill eenmalig kan klaarzetten |
| 6 | After sales en verhuur als eigen soort, of bij actie? | Eigen soort; ze gedragen zich anders (CPM € 2,20 bij after sales tegen € 5,36 bij acties) |
| 7 | Welke pagina's zijn campagnepagina's op de andere sites (porschecentrumbrabant.nl, pgz.nl, veloo.nl …)? | De skill stelt een lijst voor uit de data; de eigenaar bevestigt hem één keer |
| 8 | Leest het dashboard de benchmarktabel zelf (hover overal waar bedrijf, soort en metric bekend zijn), of alleen via wat de analyse meeschrijft? (§7.2) | **Besloten 4 dec 2026: ja**, het dashboard leest de tabel zelf |
| 9 | Advertenties en advertentiegroepen vergelijken met de benchmark van campagnes van die soort? | **Besloten 4 dec 2026: nee, nu niet** |
| 10 | Een eigen benchmark "kosten per GA4-lead" per soort, voor Online leads en het overzicht? | **Besloten 4 dec 2026: later, nu niet** |
| 11 | Oordeel alleen in de hover, of ook een woordje onder elke tabelcel? | **Besloten 4 dec 2026: alleen in de hover** (stippellijntje onder de cel) |

---

## 9. Bouwvolgorde

| Fase | Wat | Waar | Klaar als |
|---|---|---|---|
| 0 | Keuzes §8 | eigenaar | beantwoord |
| 1 | Indeling (bedrijf, soort) en metriccatalogus in TypeScript, met tests | `lib/benchmarks/indeling.ts`, `metrics.ts`, `rekenen.ts` | tests op de namen uit §3.2 en een handgerekend datasetje |
| 2 | Migratie 0068: `marketing_analyse_benchmarks` en `…_benchmark_runs` | `supabase/migrations/0068_marketing_analyse_benchmarks.sql` | tabellen staan, alleen-lezen voor gebruikers |
| 3 | Rekenscript en rpc: Windsor-bestand → benchmarks → tabel, niets anders opslaan | `scripts/benchmarks-berekenen.mjs` (gebruikt `lib/benchmarks/`), rpc `marketing_analyse_benchmarks_vervang` in migratie 0068 | proefrun geeft dezelfde orde van grootte als §3.4 |
| 4 | Skill `benchmark-cijfers-ophalen` | `.claude/skills/benchmark-cijfers-ophalen/SKILL.md` | eerste echte run, verslag in de chat |
| 5 | Marketing analyse terug op benchmarks (skill, prompt, semantic layer 24) | skill, `standaardPrompt.ts`, database | één nieuwe versie van een lopende analyse (bijv. Audi A2) met benchmarks |
| 6a | Dashboard leest de tabel zelf, fase 1 van §7.4: `GET /api/benchmarks`, `zoeken.ts`, `koppeling.ts`, `BenchmarkBlok`; resultatenpagina's (stappen, samenvatting), overzicht AI analyses, tabellen Campagnes (Social ads, Google Ads), Posts, Landingspagina's | `lib/benchmarks/`, `components/marketingAnalyse/`, `components/campagneAnalyse/`, `components/kanalen/StatistiekTabel.tsx` | hover met benchmark op elke plek uit fase 1; test teller/noemer per koppeling |
| 6b | Fase 2 van §7.4: kosten per sessie, kosten per lead (Meta), strip met filter, flexibele tabel, HRM, nieuwe metrics; optioneel pagina Benchmarks | idem | |
| 7 | Documentatie: `campagne-analyse-tool.md` §20 bijwerken, `CLAUDE.md` | | |

**Stand 4 december 2026**: fase 1–4, 5 en 6a en 7 zijn gebouwd en gepusht (migraties 0068 en 0069 staan in de
database; semantic layer versie 24). Wat nog open is: de eerste echte run van de skill (de tabel is nog leeg, dus
de hovers tonen nog niets), de bevestiging van de campagnepagina's bij de eerste GA4-run, een nieuwe versie van een
lopende analyse met benchmarks als controle, en fase 6b.

Tests: de indeling met de campagnenamen uit §3.2 (inclusief valkuilen: "Werkplaatscampagne",
"4. Vacatures - Branding video's", "T | Branding VDU"); het rekenwerk met een klein vast datasetje
(mediaan en kwartielen met de hand nagerekend); `leesBenchmark` blijft gelden.

---

## 10. Wat er in de benchmarks zit (bij te werken door de skill)

| Run | Periode | Items (campagnes / posts / pagina's) | Opmerkingen |
|---|---|---|---|
| proef 3 dec 2026 (handmatig, §3.4) | 1 dec 2025 – 30 nov 2026 | Meta 141 campagnes (125 boven € 100), Google ± 70, LinkedIn 19, GA4 udenhout.nl 67 pagina's | Instagram per post niet opgehaald (time-out); geen tabel geschreven |
| 4 dec 2026 (skill, via Supabase-koppeling) | 1 dec 2025 – 30 nov 2026 | Meta 141 campagnes (126 meegeteld, 257 regels), Google Ads 125 (119, 242), LinkedIn Ads 19 (18, 24), GA4 318 pagina's (83, 56), Facebook 886 posts (829, 180), Instagram 851 (823, 140), LinkedIn organisch 785 (765, 188) | Eerste volledige run, 1.087 regels. Facebook per paginagroep en Instagram per kwartaal opgehaald. LinkedIn organisch las eerst geen datum en klikken (veldnamen in items.ts aangevuld). Veel groepen onder 5, vooral Meta, Google Ads, LinkedIn Ads en GA4 buiten de actiepagina's van Van den Udenhout. VELOO Facebook en Instagram actieposts hebben mediaan 0 interacties per vertoning |
