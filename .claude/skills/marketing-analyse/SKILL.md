---
name: marketing-analyse
description: Maak een Marketing analyse (full-funnel campagne-analyse of een rapportage zoals de VDU- of PGZ-maand- en kwartaalrapportage) van de groep Van den Udenhout en zet het resultaat in het campagnedashboard (Campagnes → Marketing analyse). Gebruik dit als de gebruiker vraagt om een (marketing) analyse, campagne-analyse, funnelanalyse of rapportage ("maak een marketing analyse van de Audi A2", "maak de VDU maandrapportage", "voer de analyseronde uit", "nieuwe versie van de A2-analyse"), of om een campagne of rapportage voor Marketing analyse aan te maken.
---

# Marketing analyse — een analyse maken

Het dashboard (`bestecamerakeuze/`, tabblad **Campagnes → Marketing analyse**) toont de
analyses; jij maakt ze. Het plan en alle besluiten van de eigenaar staan in
`bestecamerakeuze/campagne-analyse-tool.md`. Supabase-project `pzpoptfljgrskebnuggt`
("MMM"), schema `dataloket`.

## Wie bepaalt wat
- **Analyse opzet** (`marketing_analyse_opzetten`, kolom `opzet_id` op de campagne): de soort
  analyse. **Campagne analyse** is de standaard (formulier `campagne`: volledige briefing,
  funnel, kosten, label). Andere opzetten, zoals VDU/PGZ maand- en kwartaalrapportage, hebben
  formulier `rapportage`: naam, bedrijf, een **open periode** (`periode_tekst`) en
  omschrijving, geen label. De eigenaar kan zelf opzetten toevoegen. Vanuit het dashboard maakt het
  team alleen Campagne analyses (geen keuze voor de opzet in de briefing, sinds 28 november 2026);
  een rapportage maak je hier, in Claude Code, als de eigenaar daarom vraagt.
- **Prompt van de opzet** (`marketing_analyse_prompts`, per `opzet_id`): hoe je analyseert en
  oordeelt; bij Campagne analyse met een hoofdstuk per label. Volg hem; hij gaat vóór deze
  skill waar het om inhoud gaat. **Altijd geldend, welke opzet ook** (besluit van de eigenaar):
  de harde dataregel hieronder, schrijven voor de marketeer, en een managementsamenvatting van
  hoogstens vijf regels. Een opzetprompt hoeft die niet te herhalen. **Enige uitzondering: Maandrapport
  Jana** (formaat 4, besluit van de eigenaar, 27 november 2026): daar staat geen samenvatting, geen
  oordeel en geen advies in, alleen resultaten (zie die paragraaf).
- **Semantic layer** (`marketing_analyse_semantiek`): per databron hoe je de data leest. In
  het blok Algemeen: welke accounts en GA4-properties bij welk bedrijf horen en welke bronnen
  per bedrijf van toepassing zijn. Volg hem altijd.
- **Data correctie** (op de campagne): wat er bij een vorige analyse niet klopte. Pas elke
  regel toe en meld per regel wat je ermee deed.
- **Deze skill**: hoe je de data ophaalt en wegschrijft. Het formaat ligt vast in
  `bestecamerakeuze/lib/marketingAnalyse/types.ts` (`MaResultaat`, `MaKerncijfers`). Wijk
  daar nooit van af, anders breekt de pagina.

## Harde regel: alleen deze bronnen
1. **Windsor, live** (`get_data`, eerst `get_fields`): `google_ads`, `facebook` (Meta Ads),
   `linkedin`, `facebook_organic`, `instagram`, `linkedin_organic`, `googleanalytics4`.
   Alleen de accounts en properties van de bedrijven uit de briefing (`bedrijven`, kan er meer
   dan één zijn; semantic layer, Algemeen). Bij meerdere bedrijven: alle accounts van elk
   bedrijf, en splits de belangrijkste cijfers per bedrijf uit.
2. **`dataloket.marketing_analyse_leads`**: de leads-kopie van "Data leads" (zeven kolommen,
   met Kanaal), en de view **`dataloket.marketing_analyse_leads_website`** daarop (alleen
   Kanaalgroep "Internet" én "udenhout.nl" in Kanaal of Onderwerp, met een kolom `soort`).
   Voor het overzicht van alle leads de view **`dataloket.marketing_analyse_leads_soort`** (alle
   leads met `soort`, `internet`, `website`, `kanaalgroep_naam`).
   **Alleen voor Van den Udenhout**; voor elk ander bedrijf niet gebruiken. `leadsSyntec` alleen
   invullen als de analyse uitsluitend over Van den Udenhout gaat, anders null. `leadsInternet`
   en `ordersSyntec` ook bij Van den Udenhout naast een ander bedrijf (alleen dat deel; zie
   "Leads en orders in het overzicht").
3. **`dataloket.marketing_analyse_orders`** (bron **Syntec orders**): de orders-kopie van
   "Data orders" (vijf kolommen: Ordersoort, Klantgroep, Merk, Model, Orderdatum, plus
   `orderdatum_op`; één rij is één verkochte auto), en de view
   **`dataloket.marketing_analyse_orders_klant`** daarop (alleen Nieuw en Gebruikt, met
   `klantgroep_naam`), en voor het totaal van alle orders de view
   **`dataloket.marketing_analyse_orders_type`** (alle orders met `ordertype` en `klantorder`).
   **Alleen voor Van den Udenhout**, net als de leads.
4. **`dataloket.lead_kanaalkosten`**: extra maandkosten per GA4-bron/medium die niet in een
   advertentieaccount staan (Gaspedaal, Bing, DPG, optout …). Ingevuld in de Kostenverdeling op
   Online leads; ze horen bij **udenhout.nl** (de tabel heeft geen bedrijfskolom), dus **alleen
   bij Van den Udenhout**. **Bij een campagne-analyse tellen ze mee** (besluit van de eigenaar,
   2 december 2026; daarvóór niet): kosten = mediakosten uit Google Ads, Meta Ads en LinkedIn Ads
   plus deze kanaalkosten, verdeeld over de sessies op de campagnepagina (zie "Kosten bij een
   campagne-analyse"). Een rapportage gebruikt ze alleen als de prompt erom vraagt, en noemt ze
   dan apart.

**Niet gebruiken**: alle andere tabellen in Supabase, ook niet `windsor_*`, `leads_raw` of
`v_leads`. De tabellen van de tool zelf (`marketing_analyse_campagnes`, `_prompts`,
`_semantiek`) lees en schrijf je wel; dat is geen analysedata. `_versies` schrijf je alleen
(via `marketing_analyse_bewaar`); eerdere versies lees je niet.

## Harde regel: het leadcijfer komt uit één bron (Campagne analyse)
Besluit van de eigenaar, 25 november 2026; ook in de semantic layer (Algemeen, GA4, Data leads).
- **Standaard Google Analytics.** Zegt het veld `doel` niet expliciet dat het uit Syntec komt,
  dan is het leadcijfer het aantal lead-events **van de soort uit het doel** in sessies die op de
  campagnepagina('s) begonnen. "20 proefritten" = 20× `generate_lead_proefrit` op de website.
- **Syntec alleen als het doel dat expliciet zegt** (het woord Syntec staat erin) **én** de
  analyse uitsluitend over Van den Udenhout gaat. Tel dan in de view, nooit in de kale kopie:
  ```sql
  select soort, count(*) from dataloket.marketing_analyse_leads_website
  where aangelegd_op >= '<start>' and aangelegd_op < '<eind + 1 dag>'
    and merk ilike '%<merk>%' and model ilike '%<model>%'
  group by soort;   -- de view eist al Kanaalgroep = 'Internet' en udenhout.nl in Kanaal of Onderwerp
  ```
  Noemt het doel Syntec bij een ander bedrijf: tel in GA4 en meld het in `datakwaliteit`.
- Nooit opgeteld, nooit gemengd. De andere bron mag als context in zijn eigen stap, maar niet
  in `leadsDoel` en niet in het doeloordeel. Het dashboard rekent de bron zelf ook na
  (`leadBron` in `rekenen.ts`: het woord Syntec in het doel én alleen Van den Udenhout) en toont
  niets als `kerncijfers.leadBron` daarvan afwijkt.

## Harde regel: orders altijd per klantgroep (Syntec orders)
Verzoek van de eigenaar, 25 november 2026; ook in de semantic layer (Algemeen, Syntec orders) en
in de hoofdprompt.
- Alleen als **Van den Udenhout in de briefing** staat (bij meer bedrijven alleen dat deel, en
  dan overal "alleen Van den Udenhout"; besluit van de eigenaar, 27 november 2026) **én** de
  briefing een merk en minstens één model heeft. Anders geen orders en geen sectie `orders`;
  ontbreekt merk of model bij Van den Udenhout, meld dat dan in `datakwaliteit`.
- **Welke orders tellen, zegt de briefing** (besluit van de eigenaar, 27 november 2026; semantic
  layer versie 12, blok Syntec orders, "Welke orders tellen: de verdeling"). Zegt de briefing
  (doel of omschrijving) niets: alle klantgroepen van Nieuw én Gebruikt, dus de hele view
  hieronder. Noemt de briefing een deel ("alleen koop particulier", "alleen nieuw"): filter dan
  op die klantgroepen of die ordersoort. Handel alleen als de briefing erom vraagt. Zeg in
  `ordersSoort` en in de sectie `orders` welke orders je telde.
- Tel in de view, voor merk, modellen en periode, en **splits altijd uit per klantgroep**:
  ```sql
  select klantgroep_naam, ordersoort, count(*) as orders
  from dataloket.marketing_analyse_orders_klant
  where orderdatum_op between '<start>' and '<eind>'
    and merk ilike '%<merk>%' and model ilike '%<model>%'
  group by klantgroep_naam, ordersoort order by orders desc;
  -- Handel apart (geen verkoop aan klanten):
  -- select count(*) from dataloket.marketing_analyse_orders where ordersoort = 'Handel' and …
  select max(orderdatum_op) from dataloket.marketing_analyse_orders;  -- tot wanneer de orders lopen
  ```
- De uitsplitsing per klantgroep (aantal, aandeel, totaalregel) en Nieuw tegen Gebruikt staan
  **altijd** in de sectie `orders`; noem de grootste klantgroepen ook in de bevindingen.
- Orders zijn nooit het leadcijfer (`leadsDoel`), en het doel gaat altijd over leads (besluit
  van de eigenaar, 27 november 2026). Er is geen koppeling lead → order: schrijf "orders voor
  <model> in de periode", niet "orders uit de campagne".

## Harde regel: leads en orders in het overzicht (kerncijfers)
Besluit van de eigenaar, 27 november 2026; ook in de semantic layer (versie 12: Algemeen, Data
leads, Syntec orders). De regel in het overzicht toont onder elkaar drie cijfers. Vul ze altijd:
- `leadsGa4`: de lead-events van de soort uit het doel in sessies die op de campagnepagina('s)
  begonnen (GA4). Bij elk bedrijf, ook als `leadBron` `"syntec"` is.
- `leadsInternet` + `leadsInternetSoort`: Syntec-leads met Kanaalgroep "Internet" (alle kanalen
  daarbinnen, niet alleen udenhout.nl) voor merk, modellen en periode; de soort volgt de briefing
  (anders alle soorten):
  ```sql
  select count(*) from dataloket.marketing_analyse_leads_soort
  where internet and aangelegd_op >= '<start>' and aangelegd_op < '<eind + 1 dag>'
    and merk ilike '%<merk>%' and model ilike '%<model>%'
    -- and soort = '<soort uit de briefing>'   -- alleen als de briefing een soort noemt
  ```
- `ordersSyntec` + `ordersSoort`: de orders uit de regel hierboven (welke orders: de briefing).
- `leadsInternet` en `ordersSyntec` alleen als Van den Udenhout in `bedrijven` staat én `merk` en
  minstens één model gevuld zijn; anders null. Bij meer bedrijven alleen het deel Van den
  Udenhout (het dashboard zet er zelf "alleen VDU" bij). Het dashboard rekent dit zelf na
  (`syntecOverzicht` in `rekenen.ts`).

## Harde regel: altijd het overzicht van alle leads en orders (Van den Udenhout)
Verzoek van de eigenaar, 25 november 2026; ook in de semantic layer (versie 5: Algemeen, Data
leads, Syntec orders) en in de hoofdprompt. Bij elke analyse met Van den Udenhout (bij meer
bedrijven alleen dat deel, sinds 27 november 2026) en met merk en model staan in de sectie
`syntec` en `orders` wat het merk en de modellen **in totaal** deden. Dit is context: het telt nooit mee in `leadsDoel`.
```sql
-- Leads: alles, Internet tegen offline, Internet per soort, en de websiteleads
select kanaalgroep_naam, internet, soort, count(*) as leads, count(*) filter (where website) as website
from dataloket.marketing_analyse_leads_soort
where aangelegd_op >= '<start>' and aangelegd_op < '<eind + 1 dag>'
  and merk ilike '%<merk>%' and model ilike '%<model>%'
group by 1, 2, 3 order by leads desc;
-- Orders: alles (ook Handel en verhuur), per ordertype
select ordertype, klantorder, count(*) as orders
from dataloket.marketing_analyse_orders_type
where orderdatum_op between '<start>' and '<eind>'
  and merk ilike '%<merk>%' and model ilike '%<model>%'
group by 1, 2 order by orders desc;
```
- Sectie `syntec`: tabel **Alle leads** (Internet, offline per kanaalgroep, totaalregel) en tabel
  **Internet per soort lead** (proefrit, offerte, private lease, inruil, overig; aantal, aandeel,
  websiteleads; totaalregel). Kerncijfers: alle leads, waarvan Internet, websiteleads.
- Sectie `orders`: tabel **Per ordertype** (totaalregel = alle orders) vóór de tabel per
  klantgroep. Kerncijfers: alle orders en de verkoop aan klanten. Verhuur (Rent) altijd apart
  noemen. Het ordertype staat ook in `ordertypeVan` (`lib/sync/analyseOrders.ts`, getest).
- Model kan in orders anders heten dan in leads (Audi A2 e-tron = "A2 e-tron (A1)" in de
  orders): zoek breed en noem de modelwaarden.

## HRM campagne (maandrapport werving)
Opzet **HRM campagne** (vast id `7d0c0000-0000-4000-8000-000000000006`, formulier `rapportage`,
planning standaard Maandelijks; migraties 0053, 0054 en 0055, besluiten van de eigenaar van 25, 26 en
27 november 2026 in `bestecamerakeuze/hrm-analyse-onderzoek.md`; tot 27 november heette hij "HRM
analyse" en liep hij wekelijks). Eén maandrapport voor de hele groep, met elk hoofdcijfer apart voor
de clusters **Van den Udenhout** (VDU, Instra, Caromi), **PGZ** (Porsche Groep Zuid, Porsche Centrum
Maastricht, PGZ, Bentley Maastricht) en **VELOO** (apart, besluit van de eigenaar van 27 november 2026;
prompt versie 3, migratie 0055). De prompt van de opzet zegt wat er per sectie in hoort;
het blok **Werving** van de semantic layer zegt hoe je werving herkent, welk account bij welk bedrijf
hoort en welke events sollicitaties zijn. Wat hier staat geldt alleen voor deze opzet en gaat vóór de
algemene rapportageregels in stap 3.
- **Bronnen**: alleen Windsor live. Geen Syntec-leads, geen Syntec-orders, geen `lead_kanaalkosten`.
- **Periode**: 1 januari t/m de laatste dag van de **focusmaand** (de laatste volle maand vóór de
  dag van de analyse; bij een geplande ronde de maand uit de planning). De **vergelijkingsmaand** is
  de maand daarvoor. Maandgrafieken per kalendermaand (x-as JJJJ-MM), weekgrafieken per ISO-week met
  de maandag als datum; dagen na de focusmaand tellen nergens mee.
- **Vergelijking**: elk kerncijfer van de focusmaand krijgt `vergelijking` met de vergelijkingsmaand
  (`label` = naam van die maand, `hogerIsBeter`: true bij leads, sollicitaties en sessies, false bij
  kosten per lead, weglaten bij uitgaven). Het dashboard rekent het verschil in procenten zelf uit
  (`vergelijkingVerschil` in `rekenen.ts`); in tabellen staat het als tekstkolom "Verschil".
- **Ophalen** (velden eerst met `get_fields` controleren):
  - Meta Ads (`facebook`), alle accounts, filter op de campagnenaam zoals het blok Werving zegt
    (bevat "acature", "erving" of "eeloopdag", of "LL14"):
    `account_name`, `campaign`, `objective`, `spend`, `impressions`, `reach`, `link_clicks`,
    `actions_lead`, `actions_onsite_conversion_lead_grouped`, `actions_offsite_conversion_fb_pixel_lead`
    over de hele periode, en `date`, `account_name`, `campaign`, `spend`, `actions_lead` per dag in
    stukken van een half jaar (per week opvragen met `week_iso` of `year_week_iso` liep vast); tel daar
    zelf maanden, ISO-weken en clusters uit op.
  - Google Ads, filter `campaign` bevat "acature": `account_name`, `campaign`, `date`, `spend`,
    `clicks`. LinkedIn Ads: alle campagnes, controleer of er werving bij zit.
  - GA4, properties 255949462 en 405407306: `generate_lead_vacature` per `date` (tel zelf maanden en
    weken) en per `session_source_medium` en `campaign` voor de focusmaand, de vergelijkingsmaand en
    de hele periode; sessies op vacaturepagina's per property met `page_path`, per maand. Niet property 469094476.
  - Facebook en LinkedIn organisch: posts met vacature, solliciteren, collega of werken bij in de
    tekst; LinkedIn `careers_page_views` per account.
  - Instagram (`instagram`) in twee stappen, anders loopt het na 60 seconden vast (27 november 2026):
    eerst `account_name`, `media_id`, `timestamp` met het tekstfilter op `media_caption`, **zonder**
    `media_views`, per account (udenhoutgroep apart, de andere accounts samen) en per periode van
    hoogstens acht maanden; daarna `media_id`, `media_views` met een `in`-filter op de gevonden ids.
- **Formaat**: rapportage, dus secties met `stap` 1 t/m 7, zonder `tab` en met `groep`, in de
  volgorde van de prompt. Wat niet gemeten wordt is tekst ("niet gemeten", "niet opgehaald"), nooit 0. Kerncijfers
  voor het overzicht: alleen `kosten`.
- **Controle vóór het opslaan**: de uitgaven per maand en per week tellen op tot het totaal in de
  kerncijfers; leads per bedrijf en per cluster tellen op tot het totaal; de focusmaand in de
  maandgrafiek is gelijk aan het kerncijfer van de focusmaand; een Meta-lead staat nergens opgeteld bij de
  sollicitaties op de website.

## E-mail VDU (e-mailverkeer op udenhout.nl)
Opzet **E-mail VDU** (id `d2f7f48d-482c-4296-a284-f3b570c65c43`, formulier `rapportage`, planning
Maandelijks; besluiten van de eigenaar van 26 november 2026). Wat hier staat geldt alleen voor deze
opzet en gaat vóór de algemene rapportageregels in stap 3. De prompt zegt wat er per stap in hoort;
het blok Google Analytics 4 van de semantic layer zegt hoe je e-mail en lead-events telt.
- **Bronnen**: alleen Windsor live, GA4-property 255949462. Geen Syntec, geen advertentieplatformen.
- **Periode**: elke maand vanaf 1 juni 2025 t/m de focusmaand (zie stap 2). Eenmalig t/m gisteren
  mag; de lopende maand heet dan "t/m <dag>" en telt niet mee in oordelen.
- **E-mail is één kanaal** (besluit van de eigenaar): vraag deel A (het kanaal E-mail uit het blok
  Kanaalgroepering, op `session_source_medium`: medium email, nieuwsbrief, mailarchieven en webmail; niet
  GA4's `session_default_channel_group`, semantic layer versie 18) en deel B (`session_source_medium` = "(direct) / (none)" en
  `landing_page_plus_query_string` bevat "M_BT=") apart op, beide met de hostnamefilter
  (`hostname` is udenhout.nl of www.udenhout.nl), en tel ze op. Nergens in het resultaat, ook niet
  in `bronnen`, `datakwaliteit`, `herkenning` of de acties, staat dat e-mail uit delen bestaat:
  geen M_BT, geen Selligent, geen "direct". Schrijf in `bronnen` alleen
  "Windsor · Google Analytics 4 · GA4_https://udenhout.nl (255949462)".
- **Ophalen**, per deel A en B, met `year_month` (of per maand een opvraging) als korrel:
  - sessies, `engaged_sessions` per maand, en per `landing_page` (voor de focusmaand, de maand
    ervoor en de hele periode);
  - sessies met een concrete lead: `is_conversion_event` = "true" met de niet-autoleads als `neq`
    (generate_lead_vacature, _HMODH, _nieuwsbrief, _snelsolliciteren, _meeloopdagen, het algemene
    generate_lead, snelsolliciteren_verzonden, sollicitatie_verzonden), zonder `event_name` als dimensie; dit
    rapport telt werkplaatsafspraken daar bewust mee. Met een autolead: dezelfde opvraging met ook
    bedanktpagina_werkplaatsplanner als `neq` (semantic layer versie 18, "Tellen in Windsor"; exact, geen
    aftreksom meer, besluit van de eigenaar, 29 november 2026). Met een werkplaatsafspraak: `event_name` =
    bedanktpagina_werkplaatsplanner. Een filter met bevat, in of of op `event_name` splitst per event en telt
    sessies dubbel (semantic layer, "Tellen in Windsor");
  - `landing_page` × `event_name` × `sessions`/`event_count` met een filter op de lead-events, voor
    de focusmaand en de maand ervoor;
  - de hele site (zonder e-mailfilter): sessies en sessies met een concrete lead per maand, en per
    landingspagina uit de tabel van de focusmaand.
- **Formaat**: rapportage met drie secties (`stap` 1 t/m 3) en `groep` "E-mail", "Website",
  "Resultaat", zonder `tab`. Kerncijfers van de focusmaand met de vorige maand in `vergelijking`.
  Kerncijfers voor het overzicht: `{}`.
- **Controle vóór het opslaan**: per maand tellen deel A en B op tot het e-mailtotaal; de som van
  de landingspagina's (met de regel "Overige") is het totaal van de maand; zoek in de JSON op
  "M_BT", "Selligent" en "direct" en haal elke treffer weg.

## Maandrapport Jana (formaat 4, vier tabbladen, alleen resultaten)
Opzet **Maandrapport Jana** (vast id `7d0c0000-0000-4000-8000-000000000007`, formulier `rapportage`,
planning Maandelijks; migratie 0057, besluiten van de eigenaar van 27 november 2026). Een eigen format,
net als HRM campagne en E-mail VDU, met een eigen weergave in het dashboard
(`components/marketingAnalyse/MaandrapportWeergave.tsx`, `lib/marketingAnalyse/maandrapport.ts`). Wat hier
staat geldt alleen voor deze opzet en gaat vóór de algemene rapportageregels in stap 3 en 4, ook vóór de
regel dat een samenvatting altijd geldt. De prompt van de opzet zegt wat er per bedrijf in hoort; het blok
**Maandrapport Jana** van de semantic layer zegt welke accounts bij welk tabblad horen, hoe je een lead,
het bereik en de uitgaven telt en wat het tijdelijke jaarbudget is.
- **Bronnen**: alleen Windsor live. **Geen Syntec-leads, geen Syntec-orders, geen `lead_kanaalkosten`,
  geen benchmark**: de vier bedrijven hebben geen Syntec-data.
- **Periode**: de **laatste volle kalendermaand** vóór de dag van de analyse (bij een geplande ronde de
  maand uit `marketing_analyse_ronde()`), de vergelijkingsmaand is de maand daarvoor. Zet `p_periode_van` en
  `p_periode_tot` op de eerste en laatste dag van de rapportmaand. De maandreeks voor de grafiek loopt over de
  laatste twaalf kalendermaanden (x = JJJJ-MM) t/m de rapportmaand; de uitgaven voor het jaarbudget van
  1 januari t/m de rapportmaand.
- **Formaat**: `formaat: 4`, `maandrapport` met `maand`, `vorigeMaand` en `bedrijven` (vier objecten in de
  volgorde Porsche Centrum Brabant, Porsche Centrum Maastricht, Bentley Maastricht, PGZ, dezelfde velden). De
  velden staan in `MaMaandrapport` (`types.ts`), de volgorde van de bedrijven in `MAANDRAPPORT_BEDRIJVEN`.
  Per bedrijf ook `mailPunten`: de **analyse voor de mail** die bij een nieuw rapport naar de volgers gaat
  (`mailMaandrapport.ts`), vijf tot zeven zinnen, hoogstens zeven punten. Het dashboard blijft puur beschrijvend
  en toont ze niet; de mail mag wél interpreteren: welk soort lead stijgt of daalt (meetwijziging apart), uit welke
  kanalen een verschil in sessies komt (aantal per kanaal), kosten per sessie per platform en welke campagnes
  meer of minder budget kregen, wat het bereik en de uitgaven verklaart, de beste post, wat een meetwijziging of
  een klein aantal betekent (een verklaring zonder bewijs is een "aanname") en een zin over de forecast. Een kort
  aandachtspunt mag, uitgebreid advies niet. Dezelfde getallen en afrondingen als in het rapport.
  `samenvatting.kop` is alleen "Maandrapport <maand> <jaar>" (voor de mail), `samenvatting.regels`, `secties`,
  `aanbevelingen` en `funnel` zijn leeg, `doel` ontbreekt, kerncijfers `{}`. Wat niet gemeten wordt is `null`
  met de reden in `nietGemeten` of `toelichting`, nooit 0. De forecast, de percentages van de cirkel, het
  verschil met de maand ervoor en de sortering van de campagnetabel rekent het dashboard zelf (en test het);
  jij levert de maandcijfers.
- **Ophalen** (velden eerst met `get_fields` controleren; een pull die "pending" geeft opnieuw doen):
  - GA4 per bedrijf, één opvraging `year_month` × `event_name` × `event_count` met `event_name` bevat
    "generate_lead" over twaalf maanden (Porsche: ook `leadformulier_productpage`; Bentley: ook `Contactaanvraag`
    met `page_path`); welke events tellen staat in de tabel "Lead-events per website" (blok GA4); tel zelf de soorten
    uit het semantic-layerblok. Sessies: `year_month` × `sessions` met het hostfilter. Kanalen:
    `session_source_medium` × `sessions` voor de rapportmaand en de maand ervoor (een hostfilter kan rijen
    dubbel geven: komt de som niet bij de sessies van de maand, haal het dan zonder hostfilter op; filter op
    `sessions` groter dan 14 houdt de uitvoer klein, het restant zet je bij Verwijzingen & overig). Controleer per
    maand of er dagen zonder sessies waren (tracking uitgevallen): die maand is `null`, niet 0.
  - Deel `session_source_medium` in met `kanaalVoor` uit `lib/kpi2027/kanalen.ts`, zodat het dashboard één
    indeling houdt: `node --import ./scripts/test-resolver.mjs --experimental-strip-types -e '…'` in
    `bestecamerakeuze/` (de namen staan in `KANALEN`). Verzin geen eigen kanalen.
  - Advertenties per account: `facebook` (Meta Ads): `campaign`, `spend`, `actions_lead` voor de rapportmaand
    en de maand ervoor, `reach` **zonder campagne als dimensie** voor het periodebereik per account;
    `google_ads`: `campaign`, `spend`, `conversions`; `linkedin`: `campaign`, `spend`, en
    `approximate_unique_impressions` voor het bereik (hoogstens 92 dagen). Jaartotaal: `spend` van
    1 januari t/m de rapportmaand per platform, zonder campagne.
  - Organisch (alleen Porsche Brabant en Maastricht): Instagram `reach` over de hele maand **zonder `date`** en
    zonder `year_month` (periodebereik; een som van dagen komt veel hoger uit; `year_month` geeft hier een fout
    label), elke maand een eigen opvraging; `views`, `likes`, `comments` (optelbaar, tel de rijen) en
    `followers_count` (alleen vandaag). LinkedIn organisch geeft alleen dagelijkse unieke weergaven: geen bereik; posts per `media_id`: `media_caption`, `media_permalink`,
    `media_url`, `media_thumbnail_url`, `media_type`, `timestamp`, `media_views`, `media_reach`,
    `media_like_count`, `media_comments_count`, `media_shares`, `media_saved` voor posts uit de rapportmaand;
    Facebook organisch `post_*` en `page_*`; LinkedIn organisch per account. Time-out? Splits per account en
    haal het deel zonder `media_views` en met `media_views` apart op (zie HRM campagne, Instagram).
  - **Toppresterende content**: alleen Instagram, de post met de hoogste engagement rate (semantic layer).
    Download het beeld in je scratchpad (`curl` via de proxy werkt voor scontent-…cdninstagram.com), snij het
    naar 4:3, schaal het naar 360 × 270 en zet het als JPEG (`data:image/jpeg;base64,…`) in `afbeelding`.
    **Houd het beeld onder ~10 kB** (kwaliteit rond 35): het resultaat gaat alleen via `execute_sql` de database
    in, en een groter beeld wordt bij het overtypen onbetrouwbaar. Bewaar eerst het resultaat met een
    placeholder (`@@IMG_PCB@@`) en zet het beeld daarna met `replace(resultaat::text, …)::jsonb` op de plek;
    controleer daarna `md5(…->>'afbeelding')` tegen de md5 die je lokaal van de data-URL hebt (`print()` van
    een data-URL laat de harness als plaatje zien: toon alleen de base64 zonder `data:`-voorvoegsel, in regels
    van 120 tekens). Lukt het niet, zet dan `afbeelding` op `null` en meld het in `datakwaliteit`. Een
    platformlink bewaar je nooit als enige bron: hij verloopt.
- **Controle vóór het opslaan**: elk bedrijf heeft dezelfde velden; de uitsplitsing van leads telt op tot het
  totaal; Betaald + Organisch = het bereik; de uitgaven per platform tellen op tot de uitgaven van de maand en
  de som van de campagnetabel is gelijk aan die uitgaven; `reeks.waarden` heeft evenveel punten als `reeks.x` en
  eindigt op de rapportmaand (gelijk aan `waarde`); `jaarbudget` = `jaarTotaal` × 1,22 (zolang het semantic-layerblok
  dat zegt); er staat geen woord als "goed", "slecht", "aandacht", "aanbeveling" of "actie" in het resultaat
  behalve in `waarom` van de toppost; elk bedrijf heeft vijf tot zeven `mailPunten` waarvan elk getal ook in het rapport of in de opgehaalde
  data staat; geen Syntec; de afbeelding is een `data:image/…` of `https://`-adres.
- **Bewaren**: `marketing_analyse_bewaar` zoals in stap 5, `p_kerncijfers => '{}'`, `p_samenvatting` de kop.
  Het dashboard toont dit format zonder stappenlijst en zonder samenvattingspagina.

## Dataverantwoording (`herkenning` en `bronFilters`, plan §25)
Het laatste onderdeel van elke analyse heet in het dashboard **Dataverantwoording** (besluit van de
eigenaar, 28 november 2026): per bron in één oogopslag welke datapunten zijn meegenomen en hoe er
gefilterd is. Het team haalt er met een − iets af en zet er met een + een twijfelgeval bij; dat
komt als vaste regel in de Data correctie en geldt vanaf de volgende analyse(ronde). Dit geldt voor
elke opzet die de analysepagina gebruikt (niet voor Maandrapport Jana, formaat 4).
- **Volledig, één rij per datapunt.** Elke advertentiecampagne, elke organische post, elke
  campagnepagina, elk lead-event, elke mailing en elke Syntec-filter die in een cijfer meetelt, staat
  als eigen rij in `herkenning`. Niet samenvatten ("3 Meta-campagnes"). Bron met vaste namen:
  `Google Ads`, `Meta Ads`, `LinkedIn Ads`, `Instagram`, `Facebook`, `LinkedIn organisch`, `E-mail`,
  `GA4`, `Syntec leads`, `Syntec orders` (het dashboard groepeert ze daarop in de volgorde van de funnel).
- **Per rij**: `sleutel` (stabiel tussen versies: `<bron>:<soort>:<extern id>`, het id van het
  platform waar dat er is: campagne-id, `media_id`, post-id; voor een pagina het pad, voor een event
  de naam), `cijfers` (het belangrijkste eerst: uitgaven bij een campagne, bereik of vertoningen bij
  een post, sessies bij een pagina of mailing, events bij een event, leads bij een filter), `datum`
  (post, mailing; bij een campagne de start) en `tot`, `url` waar die er is (post, pagina), `account`
  als de bron meer accounts heeft, `reden` in een korte zin, `zekerheid`.
- **Per bron de filter** in `bronFilters`, in gewone taal: accounts, het filter ("campagnenaam
  bevat A2", "tekst bevat A2 of Audi A2", "landingspagina begint met /acties/audi-a2", "merk Audi,
  model A2, Kanaalgroep Internet") en de periode. Ook voor een bron die je bekeek maar waar niets
  uit kwam (die toont het dashboard als "niets gevonden").
- **Altijd met id's** (plan §26, 28 november 2026): in `accounts` de accountnaam **met** het
  account-id of property-id ("Van den Udenhout (69324444)", "GA4_https://udenhout.nl (255949462)"), en
  in elke `sleutel` het externe id van het platform waar dat er is. Collega's stellen met de knoppen
  ChatGPT en Claude op de resultatenpagina verdiepende vragen; het dossier dat daarbij meegaat
  (`lib/marketingAnalyse/dossier.ts`) is de afbakening uit `bronFilters` en `herkenning`, en hun AI
  haalt daarmee zelf de data op via Windsor. Zonder id's pakt die AI al snel het verkeerde account of
  een campagne met een lijkende naam.
- **Twijfelgevallen opschrijven** als `opgenomen: false`, met in `reden` waarom niet: posts die het
  model noemen tussen andere, campagnes met een lijkende naam of het model in een feed, verwante
  pagina's, posts of mailings net buiten de looptijd. Hoogstens ±15, de sterkste kandidaten eerst.
  Ze tellen in geen enkel cijfer mee.
- **E-mail: één rij per mailing** (besluit van de eigenaar, 28 november 2026; uitzondering op "niet
  per mailing", alleen hier). In de stappen blijft e-mail één kanaal. Een mailing herken je aan de
  campagnenaam van het e-mailverkeer (`session_manual_campaign_name`); het overige e-mailverkeer
  per landingspagina met de dag waarop het piekte, als soort `e-mailverkeer`. Noem ook hier geen
  M_BT, Selligent of direct (regel van de semantic layer). **Zodra de mailsysteemdata er is**
  (verzonden mailings met sends, opens en klikken): bron `E-mail`, soort `mailing`, naam = de
  onderwerpregel of mailingnaam, `datum` = verzenddatum, `cijfers` = verzonden, opens, klikken (en
  sessies op de campagnepagina), `sleutel` = `e-mail:mailing:<mailing-id>`.
- **Vaste regels in de Data correctie** (`Weglaten: <bron> · <soort> · <naam> [<sleutel>]` en
  `Meenemen: … [<sleutel>]`) pas je strikt toe: `Weglaten` = uit **alle** cijfers, `Meenemen` = in de
  cijfers waar het hoort. Meld elke regel in `correcties`. Het datapunt blijft in `herkenning` staan
  met `viaCorrectie` ("weglaten": `opgenomen: false`, zodat het team het met + terug kan zetten;
  "meenemen": `opgenomen: true`), met dezelfde `sleutel` als in de regel. Vrije tekst in de Data
  correctie geldt zoals altijd.

## Stap 0 — Welke campagne(s) of rapportage(s)
```sql
select c.id, c.naam, c.bedrijven, c.merk, c.modellen, c.startdatum, c.einddatum, c.periode_tekst,
       c.doel, c.budget, c.omschrijving, c.campagnepaginas, c.herkenning, c.data_correctie,
       c.planning, c.laatste_versie,
       o.id as opzet_id, o.naam as opzet, o.formulier
from dataloket.marketing_analyse_campagnes c
join dataloket.marketing_analyse_opzetten o on o.id = c.opzet_id
where c.naam ilike '%<deel van de naam>%';
```
- **Analyseronde** ("voer de analyseronde uit"; migratie 0049, plan §17). Sinds 2 december 2026 start de
  eigenaar de ronde zelf (er is geen geplande taak meer). Vraag de ronde op; die bepaalt wat er aan de beurt
  is, niet jij:
  ```sql
  select * from dataloket.marketing_analyse_ronde();   -- standaard vandaag, Nederlandse kalender
  ```
  De planning per regel staat in het overzicht (uitklapmenu vooraan): **Uit** (nooit, ook geen
  eindevaluatie), **Wekelijks** (elke week), **Maandelijks** (vanaf de eerste vrijdag van de maand),
  **Per kwartaal** (vanaf de eerste vrijdag van januari, april, juli en oktober). Een ronde hoort bij een
  week (maandag t/m zondag): op donderdag draaien is de ronde van die vrijdag. Een gemiste week wordt
  ingehaald (`reden = 'ingehaald'`); twee keer draaien maakt niets dubbel, want een versie uit de geplande
  week telt. Een campagne na haar einddatum krijgt de eindevaluatie (`reden = 'eindevaluatie'`), een
  campagne die nog niet begonnen is wacht (`'nog niet gestart'`). Doe niets met regels die niet aan de beurt
  zijn, en draai nooit een regel op Uit mee. Een losse vraag ("maak een marketing analyse van …") mag altijd,
  ook bij Uit, en die maak je gewoon zelf, zonder subagent.

  **Elke analyse in een eigen subagent** (besluit van de eigenaar, 2 december 2026, om tokens te besparen).
  In een ronde ben jij de coördinator: je maakt **zelf geen analyse** en haalt zelf geen Windsor-data,
  schermafbeeldingen of resultaten op. Zo blijft het gesprek klein; alles wat een subagent ophaalt, verdwijnt
  met hem. Werkwijze:
  1. Vraag de ronde op (hierboven) en lees per regel met `aan_de_beurt = true` alleen het id, de naam, de
     opzet en `periode_van`/`periode_tot`. Lees de skill, de prompt en de semantic layer niet zelf volledig:
     dat doet de subagent.
  2. Start per regel een subagent (Agent-tool, `subagent_type: "general-purpose"`), **hoogstens drie
     tegelijk**; start de volgende zodra er een klaar is. Geef hem deze opdracht, ingevuld:
     > Maak één Marketing analyse, zonder iets te vragen (er kijkt niemand mee; kies waar nodig de redelijkste
     > weg en meld dat). Lees eerst `.claude/skills/marketing-analyse/SKILL.md` volledig en volg hem voor één
     > losse analyse (niet de analyseronde): campagne `<id>` ("<naam>", opzet <opzet>), periode `<periode_van>`
     > t/m `<periode_tot>`, reden `<reden>`. Supabase-project `pzpoptfljgrskebnuggt`. Gebruik als werkmap
     > `<scratchpad>/<campagne-id>/`. Bewaar het resultaat met `bestecamerakeuze/scripts/bewaar-analyse.mjs`
     > (Stap 5). Commit, push of wijzig nooit code. Geef als laatste antwoord alleen de terugmelding van
     > Stap 6 voor deze ene analyse, hoogstens 250 woorden: versie, label, periode, de kop, de vijf regels,
     > het doeloordeel, wat je met de Data correctie deed, voorstellen voor de semantic layer, kanttekeningen
     > en of opslaan via het script lukte. Lukt de analyse niet, zeg dan kort waarom.
  3. Loopt een subagent vast of meldt hij een fout, ga dan door met de rest en neem het op in de
     terugmelding. Start hem niet zelf opnieuw in dit gesprek; noem hem als overgeslagen.
  4. Sluit af met Stap 6, uit de terugmeldingen van de subagents.
- Bestaat hij niet en geeft de gebruiker de gegevens in de chat: maak hem aan met
  `insert into dataloket.marketing_analyse_campagnes (opzet_id, naam, bedrijven, merk, modellen, startdatum, einddatum, periode_tekst, doel, budget, omschrijving) values (…) returning id;`
  Naam en minstens één bedrijf (`bedrijven`, een lijst) zijn verplicht; een opzet met vaste
  `bedrijven` bepaalt ze; bij een
  rapportage ook `periode_tekst`, en blijven merk, modellen, data, doel en budget leeg. Zonder
  `opzet_id` wordt het Campagne analyse. Vraag ontbrekende essentiële gegevens eerst.
- Meerdere treffers: vraag welke.
- **Campagnepagina's en herkenning** (migratie 0046): `campagnepaginas` zijn de pagina's uit de
  briefing, `herkenning` is het bewijs uit het voorstel waaruit de campagne is gemaakt
  (platformcampagnes, uitgaven, social posts; skill campagne-voorstellen). Gebruik ze als
  **startpunt** voor de herkenning, niet als eindpunt: zoek zelf grondig of er meer of minder bij
  hoort, en noem in `herkenning` van het resultaat wat je ervan overnam en wat je anders deed.

## Stap 1 — Opdracht ophalen
```sql
select id, versie, inhoud from dataloket.marketing_analyse_prompts
where opzet_id = '<opzet_id>' order by versie desc limit 1;
select id, versie, inhoud from dataloket.marketing_analyse_semantiek order by versie desc limit 1;
```
- **Geen voorkennis** (besluit van de eigenaar): lees **geen** eerdere versies van de analyse
  (`marketing_analyse_versies`), ook niet bij een nieuwe versie van een bestaande analyse.
  Maak elke analyse zelfstandig en vergelijk niet met een vorige versie. Volgt een vergelijking
  met een vorige versie toch uit een opgeslagen prompt, sla die dan over en meld dat in
  `datakwaliteit`. De Data correctie geldt wel gewoon.
- **Geen prompt bij een andere opzet dan Campagne analyse: stop.** Maak geen analyse en meld:
  "Er is nog geen prompt voor <opzet>. De eigenaar schrijft hem in het dashboard via Analyse
  prompts." Val nooit terug op de campagneprompt (besluit van de eigenaar). In een analyseronde
  sla je zo'n regel over en meld je hem.
- Geen prompt bij Campagne analyse, of geen semantic layer opgeslagen? Dan gelden de
  standaardteksten in `bestecamerakeuze/lib/marketingAnalyse/standaardPrompt.ts` en
  `standaardSemantiek.ts`, en is het id null. Lees ze volledig.

## Stap 2 — Periode en label
- **Campagne** — periode: van `startdatum` t/m `einddatum`; ligt de einddatum op of na vandaag
  (of is hij leeg): t/m **gisteren**. Niets daarbuiten. Label (bepaalt de functie bij het
  opslaan, jij past het hoofdstuk toe): einddatum vóór vandaag = **Eindevaluatie**; anders
  **Tussentijdse evaluatie**.
- **Rapportage met planning Maandelijks of Per kwartaal** (besluit van de eigenaar, plan §17):
  de periode volgt uit de planning, niet uit `periode_tekst`. Neem `periode_van` en `periode_tot`
  uit `marketing_analyse_ronde()`: de vorige volle maand of het vorige volle kwartaal, nooit later
  dan gisteren. Kapt de functie de periode af op gisteren (een ronde op de eerste van de maand),
  meld dat in `datakwaliteit`. Loopt een bron niet tot het einde van de periode (de orders-kopie
  loopt soms meer dan een week achter), maak de analyse toch en meld tot wanneer de bron loopt in
  `datakwaliteit` (besluit van de eigenaar: altijd op de eerste vrijdag, niet wachten).
  Vraagt de prompt van de opzet om een vaste aanloop (E-mail VDU: elke maand vanaf 1 juni 2025),
  dan is de maand uit de ronde de **focusmaand** en `p_periode_van` de startdatum van de aanloop;
  `p_periode_tot` blijft die uit de ronde.
- **Rapportage met planning Wekelijks of Uit** — de periode is vrije tekst (`periode_tekst`). Zet hem om in een begin- en
  einddatum, gerekend vanaf vandaag (Nederlandse kalender): "Afgelopen 3 maanden" = de drie
  volle kalendermaanden vóór de lopende maand, "Q4 2026" = 1 okt t/m 31 dec 2026, "november
  2026" = de hele maand, "1 januari t/m 10 februari 2026" letterlijk. Nooit later dan
  gisteren; een periode die nog loopt, kap je af op gisteren en dat meld je. Is de tekst niet
  eenduidig, kies dan de redelijkste uitleg en zet die in `datakwaliteit`. Bewaar de datums als
  `p_periode_van`/`p_periode_tot`. Rapportages hebben **geen label**.

## Stap 3 — Data ophalen
- **Windsor**: filter altijd op periode en account; vraag per bron op. Een pull kan "pending"
  teruggeven: dezelfde aanroep opnieuw doen tot hij klaar is. Velden altijd eerst met
  `get_fields` controleren.
  - Ads: campagne, advertentiegroep/set, advertentie, bestemmings-URL, url_tags, uitgaven,
    vertoningen, bereik, klikken, (link)klikken, platformleads/conversies.
  - **Beeldadvies** (Campagne analyse, altijd; de prompt zegt wat erin hoort): per advertentie met
    beeld of video het id en de naam van de advertentie, de advertentietekst, het soort creative
    (afbeelding of video) en de miniatuur (Meta en LinkedIn: o.a. `ad_id`, `ad_name`, `thumbnail_url`
    of de beeld-URL, de body/titel; Google Demand Gen, Pmax, Display en YouTube: de assets per
    advertentie of asset-groep met hun prestatielabel waar Windsor dat levert). **Houd het klein, de
    ronde draait voor veel campagnes tegelijk** (besluit van de eigenaar, 30 november 2026):
    - Cijfers in **drie opvragingen per platform, zonder `date` als dimensie**: totalen per advertentie
      over de hele periode, en dezelfde velden over de eerste twee en over de laatste twee weken
      (uitgaven, vertoningen, klikken, (link)klikken, frequentie of bereik, leads/conversies). Geen
      cijfers per week of per dag per advertentie.
    - Alleen advertenties met minstens € 50 uitgaven in de periode krijgen een regel; tel de rest op
      tot één regel "Overige advertenties".
    - "Online sinds": de eerste dag met vertoningen, **hoogstens 6 maanden terug** (ligt hij verder
      terug, schrijf dan "meer dan 6 maanden"). Vraag het zo op dat er per advertentie één regel
      terugkomt (bijvoorbeeld per maand of met een `min` op de datum), niet alle dagen.
    - **Beelden openen alleen bij het advies Vervangen**, hoogstens vijf per campagne, en pas als
      laatste stap vóór het schrijven van het resultaat (een geopend beeld blijft in het gesprek en
      wordt bij elke volgende stap opnieuw meegestuurd). Gebruik de kleinste miniatuur die er is.
      Bij Laten staan en Nieuw beeld toevoegen: beschrijf het beeld uit naam en tekst van de
      advertentie, met "(volgens advertentienaam)".
    Welke veldnamen bestaan, controleer je met `get_fields`. De sessies per creative komen uit GA4 (`session_manual_ad_content` / `utm_content` of de
    campagne, als dat te koppelen is; anders "niet te koppelen"). Zet de tabel **Beeldadvies** in de
    sectie `advertenties` als adviestabel (`adviezen`, `"soort": "beeld"`, zie Stap 4; **niet** in `tabellen`, want
    die toont de stap niet zodra er `data` is), met een totaalaantal per advies in de bevinding. De kolom
    "Briefing nieuw beeld" is alleen gevuld bij Vervangen en Nieuw beeld toevoegen.
  - **Tekstadvies** (Campagne analyse, altijd, sinds 2 december 2026): haal in dezelfde opvraging als het
    beeldadvies de teksten mee van de advertenties met minstens € 50 uitgaven: Meta en LinkedIn de primaire tekst
    (body), de kop (title) en de knop (call to action); Google Search de koppen en beschrijvingen van de
    responsieve advertenties met het prestatielabel per asset, waar Windsor dat levert (controleer de veldnamen
    met `get_fields`). Geen extra opvraging per dag. Hoogstens tien regels in de adviestabel `"soort": "tekst"`.
  - **Doelgroepadvies** (Campagne analyse, altijd, sinds 2 december 2026, verzoek van de eigenaar): wie bereiken
    de advertenties, en is dat de juiste doelgroep? Houd het klein: **per uitsplitsing één opvraging per platform
    over de hele periode, zonder `date` als dimensie**, op campagne- of advertentiesetniveau (niet per advertentie):
    Meta `age` × `gender`, `region` en `publisher_platform` × `platform_position`; Google Ads leeftijd en geslacht
    (age range / gender), de locaties (gebruikerslocatie of regio), `device` en bij Search de zoektermen (search
    term, top 25 op uitgaven en alles met een lead); LinkedIn functie, senioriteit en bedrijfsgrootte waar
    Windsor ze levert. Velden: uitgaven, vertoningen, klikken, (link)klikken, leads/conversies. De
    targetinginstellingen (leeftijdsbereik, locatie en straal, eigen doelgroepen, lookalikes, interesses,
    uitsluitingen) alleen als Windsor ze als veld levert; controleer met `get_fields`. Sessies en leads per groep
    alleen als GA4 ze kan koppelen (`device_category`, `region`); anders kosten per klik en CTR. De doelgroep zelf
    leid je af uit de briefing (merk, model, aanbod, doel) en het verzorgingsgebied van de vestiging(en). Zet het
    in de adviestabel `"soort": "doelgroep"` van de sectie `advertenties` (kolommen in de prompt), met de
    conclusie "juiste doelgroep: ja / deels / nee" als bevinding.
  - **Budgetadvies** (Campagne analyse, tussentijdse evaluatie, sinds 2 december 2026): de uitgaven per campagne
    over de laatste 7 volle dagen (één opvraging per platform, zonder `date` als dimensie), gedeeld door 7 = "Nu per
    dag". Resterend budget = totaalbudget − `kerncijfers.kosten` − de extra kanaalkosten die je tot de einddatum nog
    verwacht (het maandbedrag naar rato van de resterende dagen, verdeeld zoals de semantic layer zegt). Het
    voorstel telt op tot het resterende budget gedeeld door de resterende dagen (afgerond op hele euro's). Zet het in
    de adviestabel `"soort": "budget"` met een totaalregel, en de som in één zin in de `uitleg`.
  - **Gebeurtenissen** (Campagne analyse, altijd, sinds 2 december 2026): haal ze uit de data die je toch al hebt;
    geen aparte opvraging per dag per advertentie. Eerste en laatste dag met vertoningen per campagne (en per
    advertentie met minstens € 50, uit het beeldadvies: "Online sinds"); een week waarin de uitgaven per dag van
    een campagne meer dan 30% veranderen (uit de kosten per week per campagne); de publicatiedatum van elke
    organische post die de campagne promoot; elke piek in sessies uit e-mail (een mailing); de eerste dag met
    video-events (`video_start` of zoals de semantic layer het noemt) op de campagnepagina of met
    videoweergaven in de advertenties; een lead-event dat in de periode begint of stopt met vuren; en wat de
    briefing noemt (roadshow, introductie). Formaat en soorten: zie Stap 4.
  - **De campagnepagina bekijken** (Campagne analyse, altijd; sinds 2 december 2026 zuinig, besluit van de
    eigenaar): open de campagnepagina('s) met Playwright (Chromium is geïnstalleerd: `require('playwright')`,
    `chromium.launch()`, zie de omgeving). Sluit een cookiemelding eerst (klik op accepteren). Hoogstens twee
    pagina's per campagne (de pagina's met de meeste sessies).
    - **Precies twee schermafbeeldingen per pagina, alleen boven de vouw**: desktop 1440 × 900 en mobiel
      (`devices['iPhone 13']`), met `deviceScaleFactor: 1`, als JPEG (kwaliteit rond 60). **Geen schermafbeelding
      van de hele pagina** en geen stukken eronder: een geopend beeld blijft in het gesprek en gaat bij elke
      volgende stap opnieuw mee. Bewaar ze in de scratchpad, nooit in de repository, en bekijk ze met Read pas
      als je de cijfers van de campagnepagina hebt.
    - **De rest van de pagina lees je uit de DOM, als tekst, in één script**: per kop (h1–h3), knop, link-knop
      en formulier de tekst en de positie in schermhoogtes vanaf boven (`getBoundingClientRect().top` ÷
      `innerHeight`), op mobiel én desktop; per formulier het aantal velden en hoeveel verplicht zijn; de
      totale paginahoogte in schermhoogtes; en de laadtijd (`load`-event) op mobiel. Print alleen die compacte
      lijst (hoogstens ~60 regels per apparaat), nooit de hele HTML. Daarmee zie je bijvoorbeeld "knop Proefrit
      op mobiel pas op 2,3 schermhoogtes" zonder beeld.
    - Lukt openen niet (inlog, time-out, pagina weg), schrijf dat in de `uitleg` van de adviestabel en in
      `datakwaliteit`.
    GA4 per apparaat: `landing_page` × `device_category` × `sessions`/`engaged_sessions` en de lead-events, voor
    het gedrag en de conversie op mobiel tegen desktop. De verbeterpunten gaan in de adviestabel
    `"soort": "pagina"` van de sectie `campagnepagina`.
  - Organisch: posts met tekst, publicatiedatum, vertoningen, bereik, interacties, klikken.
  - GA4: `landing_page` × `session_default_channel_group` × `session_source_medium` ×
    `sessions`/`engaged_sessions`/`user_engagement_duration`, en `landing_page` × `event_name`
    × `event_count` (landing page hoort bij de sessie: events in sessies die op de
    campagnepagina begonnen). **Kanalen altijd volgens het blok Kanaalgroepering** van de semantic
    layer (kanaalgroep › kanaal op `session_source_medium`, met die namen; niet GA4's eigen
    kanaalgroep, geen eigen indeling; Maandrapport Jana blijft `kanaalVoor` gebruiken). E-mail en
    lead-events volgens de semantic layer. E-mail is altijd
    één kanaal: tel de delen op en noem nooit hoe e-mail is opgebouwd (ook niet in de
    verantwoording), en splits e-mail in de stappen niet per mailing. **Uitzondering: in
    `herkenning` (de Dataverantwoording) staat wél één rij per mailing**, zie "Dataverantwoording"
    hieronder.
  - GA4 voor de stap **Vervolg op de website**: `landing_page` × `page_path` (of
    `page_path_plus_query_string`) × `sessions`/`screen_page_views` voor de pagina's die bekeken
    worden in sessies die op de campagnepagina begonnen; deel ze in paginagroepen in (modellen,
    occasions en voorraad, configurator, acties, contact en vestigingen, overig). Daarnaast
    `landing_page` × `page_path` × `event_name` × `event_count` voor de belangrijke events en of ze
    op de campagnepagina zelf of elders vielen (dat laatste ook voor de stap Conversies). Het
    aandeel sessies dat na de campagnepagina nog een andere pagina bekeek = sessies met meer dan
    één paginaweergave ÷ alle sessies op de campagnepagina (`screen_page_views_per_session` of de
    paginaweergaven per sessie); zeg in de `tekst` hoe je het hebt berekend.
- **Rapportage**: alle accounts en properties van het bedrijf over de hele periode (geen
  campagnefilter). Leads bij Van den Udenhout: alle leads van de periode, uitgesplitst naar
  merk en kanaalgroep. PGZ en andere bedrijven: alleen GA4.
- **Leads in Syntec bij een campagne** (alleen Van den Udenhout): uit
  `marketing_analyse_leads_website` per soort, zoals in de harde regel hierboven. Dat is het
  leadcijfer als het doel Syntec noemt, anders context voor de stap Leads in Syntec. Soort
  lead volgens de view (kolom `soort`). Controleer `max(aangelegd_op)` en meld tot wanneer de
  kopie loopt.
- **Leads in Syntec bij een rapportage**: alle leads van de periode uit `marketing_analyse_leads`,
  uitgesplitst naar merk en kanaalgroep, tenzij de prompt van de opzet iets anders vraagt.
- **Orders bij een campagne** (alleen Van den Udenhout): uit `marketing_analyse_orders_klant`,
  per klantgroep en ordersoort, zoals in de harde regel hierboven. Controleer
  `max(orderdatum_op)`: de sheet loopt soms meer dan een week achter.
- **Orders bij een rapportage** (Van den Udenhout): alle orders van de periode, per klantgroep,
  merk en ordersoort, tenzij de prompt van de opzet iets anders vraagt; Handel apart.
- **Kosten bij een campagne-analyse** (besluit van de eigenaar, 2 december 2026): mediakosten uit
  de advertentieplatformen **plus** de extra kanaalkosten uit `lead_kanaalkosten`, alleen als Van
  den Udenhout in de briefing staat. Per bron/medium per maand (`maand` = eerste dag):
  ```sql
  select bron_medium, maand, bedrag from dataloket.lead_kanaalkosten
  where maand between date_trunc('month', '<van>'::date) and date_trunc('month', '<tot>'::date);
  ```
  Haal in GA4 (Windsor, property 255949462 udenhout.nl) per maand de sessies per
  `session_source_medium` op voor **de hele site** (alleen de bron/media uit de tabel, hele maanden;
  de lopende maand t/m gisteren) en voor **de campagnepagina('s)** in de periode. Per bron/medium per
  maand: kosten per sessie = maandbedrag ÷ alle sessies van die bron/medium in die maand (lopende
  maand: maandbedrag × verstreken dagen t/m gisteren ÷ dagen in de maand, ÷ de sessies t/m gisteren);
  campagnekosten = kosten per sessie × sessies van die bron/medium op de campagnepagina. Een maand
  die maar deels in de periode valt: noemer de hele maand, teller alleen de campagnesessies binnen de
  periode. Geen bedrag of geen sessies = geen kosten. Kerncijfers: `kosten` = mediakosten +
  kanaalkosten (dit staat tegen het budget), `mediakosten` = Google + Meta + LinkedIn, `kanaalkosten`
  = de som van de campagnekosten hierboven (0 als er geen waren). Bij een ander bedrijf dan Van den
  Udenhout laat je `kanaalkosten` weg en is `kosten` = `mediakosten`.
  - Kosten per klik en per 1.000 vertoningen: **alleen mediakosten** (dat zijn advertentiecijfers).
    Kosten per sessie en kosten per lead: het **totaal**.
  - Sectie Advertenties: het eerste kerncijfer is de uitgaven (totaal) tegen het budget, met in de
    toelichting hoeveel extra kanaalkosten erin zitten; onder **Per platform en campagne** de tabel
    **Extra kanaalkosten**: bron/medium, maand, maandbedrag, sessies op udenhout.nl, kosten per sessie,
    sessies op de campagnepagina, kosten voor de campagne, met totaalregel.
- **Extra kanaalkosten (alleen rapportages)**: `select bron_medium, maand, bedrag from
  dataloket.lead_kanaalkosten` voor de maanden in de periode, verdeeld over sessies zoals de
  semantic layer zegt; altijd apart van de mediakosten.
- Reken verhoudingen uit totalen. Bereik niet optellen over dagen of platforms.

### Benchmarks uit de tabel (sinds 4 december 2026)
Plan: `bestecamerakeuze/benchmark-cijfers-plan.md` §5–§7. De benchmarks staan klaar in
`dataloket.marketing_analyse_benchmarks` (de skill `benchmark-cijfers-ophalen` vult die tabel). Haal daarom nog
steeds **geen historie** op (geen 12 maanden vóór de start, geen andere campagnes, posts of pagina's): lees de tabel.

1. **Soort** van de campagne: actie, werving, branding, always-on, after-sales, verhuur of overig, met dezelfde regels
   als `bestecamerakeuze/lib/benchmarks/indeling.ts` (werving wint altijd; een HRM campagne is altijd werving). Zet hem
   bovenaan het resultaat: `"soort": "actie"`.
2. **Eén keer lezen**, na het ophalen van de campagnedata (een paar kB):
   ```sql
   select bron, metric, label, subtype, bedrijf, aantal, mediaan, p25, p75, groep_tekst, periode_van, periode_tot
   from dataloket.marketing_analyse_benchmarks
   where soort = '<soort>' and bedrijf in ('<bedrijf>'<, 'Porsche Brabant en Maastricht' alleen bij PCB of PCM>)
   order by bron, metric, bedrijf, subtype;
   select bron, max(uitgevoerd_op) from dataloket.marketing_analyse_benchmark_runs group by bron;
   ```
   Kies per bron × metric het meest specifieke niveau met minstens 5 items (bedrijf × subtype, dan bedrijf, dan bij
   Porsche beide samen); heeft geen niveau er 5, dan het meest specifieke met minstens 1 (cijfers zonder oordeel). Van
   den Udenhout zit altijd alleen; er is geen stap "alle bedrijven".
3. **`metric` op de kerncijfers**: zet bij elk kerncijfer dat precies een metric uit `lib/benchmarks/metrics.ts` is
   `"metric": "<bron>.<metric>"`. Het dashboard zoekt de benchmark dan zelf op en toont hem in de hover; zet **geen**
   `benchmark`-getallen in het resultaat. Alleen bij precies dezelfde teller en noemer:
   - Advertenties: `meta_ads.ctr_link` (CTR Meta op linkklikken), `meta_ads.cpc_link`, `meta_ads.cpm`,
     `meta_ads.frequentie` (geen oordeel), `meta_ads.lpv_per_linkklik`, `meta_ads.kosten_per_lead` (≥ 5 leads),
     `google_ads.ctr`, `google_ads.cpc`, `google_ads.cpm`, `google_ads.kosten_per_conversie` (alleen Search),
     `linkedin_ads.ctr`, `linkedin_ads.cpc`, `linkedin_ads.cpm`. Eén CTR over alle platforms samen krijgt geen metric.
   - Campagnepagina: `ga4.betrokken_pct`, `ga4.tijd_per_sessie`, `ga4.weergaven_per_sessie`, `ga4.leads_per_100`
     (autolead-events per 100 sessies), `ga4.sollicitaties_per_100` (werving).
   - Organisch: `facebook.vertoningen_per_post`, `instagram.interacties_per_vertoning`,
     `linkedin_organisch.interacties_per_post` enzovoort (per kanaal).
   Een kerncijfer van één bedrijf binnen een analyse over meerdere bedrijven krijgt ook `"bedrijf"`; een Google-cijfer
   van één campagnetype ook `"subtype"` (Search, Pmax, Demand Gen, Display).
4. **In de tekst**: noem de benchmark in de bevindingen ("CTR 2,4%, boven de middelste helft van 32 actiecampagnes van
   Van den Udenhout op Meta: 1,3–2,1%") en laat hem meewegen in `oordeel`. Onder de 5 items: noem de cijfers met het
   aantal, zonder oordeel ("maar 3 vergelijkbare").
   **Regel Benchmark in de samenvatting** (`samenvatting.onderdelen.benchmark`, Campagne analyse, sinds 4 december
   2026, verzoek van de eigenaar): onder Doel, boven Grootste knelpunt. Eén zin in begrijpelijke taal die antwoord geeft
   op "hoe presteert deze campagne op basis van de benchmarkcijfers?": een oordeel (beter, gelijk of slechter dan
   gewoonlijk) met de één of twee cijfers die het meest zeggen en het aantal vergelijkbare campagnes. Geen benchmark of
   minder dan 5 vergelijkbare: zeg dat er nog te weinig te vergelijken is.
5. **Datakwaliteit en bronnen**: valt de campagne zelf in de periode van de benchmark, zeg dan in `datakwaliteit` dat
   hij in de vergelijking zit. Geen benchmark voor een bron, of de laatste run ouder dan 45 dagen: meld het, met de tip
   om "benchmark cijfers ophalen" te draaien. Zet in `bronnen`: "Benchmarks: run van <datum>, periode <van–tot>".
6. **Rapportages**: HRM campagne mag de werving-benchmarks gebruiken (CTR, kosten per klik, sollicitaties per 100
   sessies); de maand- en kwartaalrapporten blijven zonder benchmarks (besluit van de eigenaar).

## Stap 4 — Het resultaat (`MaResultaat`, `formaat: 3`)
De pagina opent op de samenvatting (conclusie, voortgang, wat nu te doen) en heeft links een
navigatie met de **vaste stappen van de funnel** (`ANALYSE_TABBLADEN` in `types.ts`, formaat 3
sinds 25 november 2026; plan §21). Elke sectie hoort bij één stap via `tab`. Per stap staan
eerst `kop`, `oordeel` en de kerncijfers (het **eerste kerncijfer is het hoofdgetal in de
navigatie**), dan `bevindingen` naast `acties`, dan grafieken en tabellen, en ingeklapt de
`tekst` (hoe gemeten). Wat er per stap in hoort, staat in de prompt.

Stapsleutels, in deze volgorde: `advertenties` (met bereik en investering), `organisch`,
`email`, `campagnepagina` (verkeer en gedrag op de pagina), `conversies` (lead-events en andere
conversies, op de pagina of elders), `vervolg` (waar bezoekers daarna heen gaan op de website),
`syntec` en `orders` (die laatste twee alleen als de analyse uitsluitend over Van den Udenhout
gaat; anders weglaten). De oude sleutels van formaat 2 (`bereik`, `investering`, `verkeer`,
`gedrag`, `lead-events`) gebruik je niet meer: in formaat 3 worden ze een losse stap achteraan.
Noemt de semantic layer nog een oud tabblad, lees dan: Bereik en Investering → Advertenties,
Verkeer en Gedrag → Campagnepagina, Lead-events → Conversies. Een stap zonder data krijgt toch
een sectie met `oordeel: "geen-data"` en de reden in `kop`. Een sectie zonder geldige `tab` wordt
een losse stap achteraan; doe dat alleen als de prompt van de opzet er echt om vraagt. Een
**rapportage** toont elke sectie als eigen stap in de volgorde van `stap`; `tab` mag daar weg.
Een sectie van een rapportage mag een `groep` hebben (bijv. "E-mail", "Website", "Resultaat"):
opeenvolgende stappen met dezelfde groep staan in de navigatie links onder één kopje, net als bij
een campagne (`tabbladenVoor` in `rekenen.ts`, getest). Zonder `groep` geen kopje.

```jsonc
{
  "formaat": 3,
  "samenvatting": {
    "kop": "Eén zin met het oordeel",
    "regels": [],
    // Campagne analyse, sinds 2 december 2026: altijd deze regels (sinds 4 december 2026 zes, met `benchmark`), elk
    // één zin met het cijfer erbij. Laat
    // `regels` dan leeg: het dashboard maakt ze uit de onderdelen (voor de mail). Rapportages houden `regels`.
    "onderdelen": {
      // Begrijpelijke taal (verzoek van de eigenaar, 2 december 2026): geen CTR, sessies, retargeting, Pmax, "boven
      // de vouw" of andere vakwoorden in de kop en de regels; zeg wat het betekent. Zie de prompt.
      "doel": "14 van de 40 proefritten binnen, terwijl bijna de helft van de tijd om is; in dit tempo worden het er 31, dus 9 te weinig.",
      "benchmark": "Iets beter dan gewoonlijk: een proefrit kost € 48, bij onze 22 vorige actiecampagnes meestal € 55–80; er klikken wel minder mensen op de advertentie dan gewoonlijk.",
      "knelpunt": "Op de telefoon vraagt bijna niemand een proefrit aan (6 op de 1.000 bezoekers), op de computer drie keer zoveel.",
      "actie": "Zet de knop Proefrit op de telefoon bovenaan de pagina en maak het formulier korter: 4 vragen in plaats van 9.",
      "budget": "€ 1.961 van de € 3.150 uitgegeven, precies op schema; zet € 15 per dag over van Google naar advertenties op Facebook en Instagram voor mensen die al op onze site waren.",
      "goed": "Mensen die al eerder op onze site waren, klikken drie keer zo vaak op de advertentie als nieuwe mensen."
    },
    "tekst": "optioneel: Markdown-toelichting (staat ingeklapt)"
  },
  "doel": { "status": "voor|op-koers|achter|onbekend", "toelichting": "…" },
  "funnel": [],
  "gebeurtenissen": [ { "datum": "2026-11-03", "label": "Start Meta prospecting", "soort": "campagne",
                        "toelichting": "Meta Ads, campagne A2 | Prospecting: eerste dag met vertoningen." },
                      { "datum": "2026-11-06", "label": "Reel Instagram", "soort": "post",
                        "toelichting": "Instagram Van den Udenhout: reel over de A2, 4.200 vertoningen." },
                      { "datum": "2026-11-12", "label": "Mailing", "soort": "email",
                        "toelichting": "Piek van 640 sessies uit e-mail op de campagnepagina." },
                      { "datum": "2026-11-20", "label": "Pmax +60% per dag", "soort": "budget",
                        "toelichting": "Google Ads Pmax A2: van € 40 naar € 64 per dag." } ],
  "secties": [ {
    "stap": 1, "tab": "advertenties", "titel": "Advertenties", "ondertitel": "…",
    "kerncijfers": [ { "label": "Besteed", "waarde": 1960.8, "eenheid": "euro",
                       "toelichting": "62% van het budget", "vergelijking": { "label": "Budget", "waarde": 3150 } },
                     { "label": "Kosten per sessie Meta", "waarde": 0.33, "eenheid": "euro",
                       "toelichting": "Google Ads € 0,52 per sessie" } ],
    "tekst": "Hoogstens drie zinnen: hoe je de cijfers leest. Geen oordelen.",
    "tabellen": [ { "titel": "Per platform en campagne",
                    "kolommen": [ { "label": "Campagne", "eenheid": "tekst" }, { "label": "Platform", "eenheid": "tekst" },
                                  { "label": "Kosten", "eenheid": "euro" }, { "label": "Vertoningen", "eenheid": "aantal" },
                                  { "label": "Klikken", "eenheid": "aantal" }, { "label": "CTR", "eenheid": "procent" },
                                  { "label": "Kosten per klik", "eenheid": "euro" }, { "label": "Conversies", "eenheid": "aantal" },
                                  { "label": "Leads", "eenheid": "aantal" }, { "label": "Kosten per conversie of lead", "eenheid": "euro" } ],
                    "rijen": [ ["Demand Gen | A2", "Google Ads", 980.4, 250000, 7000, 2.8, 0.14, 12, "n.v.t.", 81.7] ],
                    "totaal": ["Totaal", "", 1960.8, 520000, 14000, 2.7, 0.14, 12, 9, 93.4] } ],
    "grafieken": [ { "titel": "Kosten per week", "type": "staaf", "eenheid": "euro",
                     "x": ["2026-09-14", "2026-09-21"], "reeksen": [ { "naam": "Meta", "waarden": [100, 120] } ] } ],
    "kop": "Eén zin met het oordeel over dit onderdeel",
    "oordeel": "goed|aandacht|probleem|geen-data",
    "bevindingen": [ "twee tot vijf korte punten, elk met het cijfer erbij" ],
    "acties": [ { "titel": "…", "toelichting": "wat, waar en hoeveel", "prioriteit": "hoog|middel|laag" } ],
    "goed": [ "2 tot 4 zinnen: wat ging goed op deze stap, elk met het cijfer erbij" ],
    "beter": [ "2 tot 4 zinnen: wat kan beter op deze stap, elk met het cijfer erbij" ],
    // Sinds 2 december 2026: advies in woorden, als vaste tabel onder de flexibele tabel. Soorten: "pagina"
    // (Campagnepagina), "budget", "doelgroep", "beeld" en "tekst" (Advertenties). Cellen zijn tekst of getal; bedragen als
    // tekst met €-teken ("€ 35"), want de tabel kent geen eenheden.
    "adviezen": [ { "soort": "budget", "titel": "Budgetadvies",
                    "uitleg": "Resterend budget € 1.189 over 24 dagen = € 50 per dag, na € 60 verwachte extra kanaalkosten.",
                    "kolommen": [ "Platform", "Campagne", "Nu per dag", "Voorstel per dag", "Verschil", "Reden" ],
                    "rijen": [ [ "Meta Ads", "A2 | Retargeting", "€ 20", "€ 35", "+ € 15", "Laagste kosten per lead (€ 18, Google € 41)" ] ],
                    "totaal": [ "Totaal", "", "€ 50", "€ 50", "€ 0", "" ] } ],
    "data": [ { "titel": "Per platform, campagne en week",
                "dimensies": [ { "id": "platform", "label": "Platform" }, { "id": "campagne", "label": "Campagne" }, { "id": "week", "label": "Week" } ],
                "metrics": [ { "id": "kosten", "label": "Kosten", "eenheid": "euro" }, { "id": "vertoningen", "label": "Vertoningen", "eenheid": "aantal" },
                             { "id": "klikken", "label": "Klikken", "eenheid": "aantal" },
                             { "id": "ctr", "label": "CTR", "eenheid": "procent", "teller": "klikken", "noemer": "vertoningen", "factor": 100, "hogerIsBeter": true },
                             { "id": "cpc", "label": "Kosten per klik", "eenheid": "euro", "teller": "kosten", "noemer": "klikken", "hogerIsBeter": false } ],
                "rijen": [ { "d": { "platform": "Meta Ads", "campagne": "A2 | Leads", "week": "2026-10-05" }, "m": { "kosten": 420.5, "vertoningen": 180000, "klikken": 5200 } } ],
                "standaard": { "dimensies": [ "platform", "campagne" ], "metrics": [ "kosten", "klikken", "ctr", "cpc" ] } } ]
  } ],
  "aanbevelingen": [ { "titel": "…", "toelichting": "…", "prioriteit": "hoog|middel|laag",
                       "tabs": ["advertenties", "email"] } ],
  "weekcijfers": [ { "start": "2026-10-05", "uitgaven": 450.2, "mediakosten": 420.5, "leads": 18, "sessies": 1626, "klikken": 5200, "vertoningen": 180000 } ],
  "terugblik": { "goed": [ "Drie tot zes zinnen, elk met het cijfer erbij" ], "beter": [ "Drie tot zes zinnen, elk met het cijfer erbij" ] },
  // Sinds 2 december 2026: "Meer mogelijk" op de samenvatting. Drie tot zes ideeën buiten wat de campagne nu doet;
  // inspanning laag|middel|hoog. Zie de prompt.
  "ideeen": [ { "titel": "Mailing naar A1-rijders met een lease die binnen een jaar afloopt", "middel": "E-mail",
                "toelichting": "E-mail brengt 30% van de proefritten voor 5% van de bezoeken, maar er ging maar één mailing uit.",
                "inspanning": "laag", "effect": "Schatting 5 tot 10 extra proefritten." } ],
  "kernpunten": { "plus": { "titel": "80 van 100 leads, voor op de looptijd", "toelichting": "Waarom dit het belangrijkste goede punt is en wat het oplevert." },
                  "min": { "titel": "Meta levert 70% van het budget maar 20% van de leads", "toelichting": "Wat er mis is en wat verschuiven naar verwachting oplevert." } },
  "herkenning": [ { "bron": "Meta Ads", "soort": "campagne", "naam": "A2 | Leads | Okt", "reden": "naam bevat A2",
                    "zekerheid": "zeker|waarschijnlijk|twijfel", "sleutel": "meta-ads:campagne:120211234567",
                    "opgenomen": true, "account": "Van den Udenhout (69324444)", "datum": "2026-09-12", "tot": "2026-10-31",
                    "cijfers": [ { "label": "uitgaven", "waarde": 1240.5, "eenheid": "euro" }, { "label": "klikken", "waarde": 3120, "eenheid": "aantal" } ] },
                  { "bron": "Instagram", "soort": "post", "naam": "Audi-weekend bij Van den Udenhout", "reden": "noemt de A2 tussen vier andere modellen",
                    "sleutel": "instagram:post:17890123456789", "opgenomen": false, "datum": "2026-11-03", "url": "https://www.instagram.com/p/…",
                    "cijfers": [ { "label": "bereik", "waarde": 2960, "eenheid": "aantal" } ] } ],
  "bronFilters": [ { "bron": "Meta Ads", "accounts": [ "Van den Udenhout (69324444)" ], "filter": "campagnenaam bevat “A2”", "periode": "1 sep – 27 nov" } ],
  "bronnen": [ "Windsor · Meta Ads · Van den Udenhout (69324444)", "Supabase · marketing_analyse_leads t/m 22 nov", "Supabase · Syntec orders (marketing_analyse_orders) t/m 14 nov" ],
  "correcties": [ { "correctie": "regel uit de Data correctie", "verwerking": "wat je ermee deed" } ],
  "semantiekVoorstellen": [ { "blok": "Google Analytics 4", "voorstel": "…", "reden": "…" } ],
  "datakwaliteit": [ "…" ]
}
```
Eenheden: `aantal | euro | procent | seconden | tekst` (procent als 3.2). Grafieken: hoogstens
zes reeksen, één eenheid, datums `JJJJ-MM-DD` (een week = de maandag; het dashboard toont er zelf het
weeknummer bij, "wk 48", en een maand als naam). In tekst schrijf je een week als weeknummer ("week 48"),
niet als "week van 23 nov", en een maand bij naam ("november"). Getallen als getal; wat een platform niet
levert als tekst `"n.v.t."`, nooit als 0. `aanbevelingen` zijn de **acties voor de
campagne als geheel** (drie tot zes, met in `tabs` de stapsleutels waar de onderbouwing staat);
de pagina zet ze (sinds 2 december 2026) bovenaan de **takenlijst** op de samenvatting, gevolgd door de `acties` van
alle stappen: schrijf elke titel dus als een taak die iemand kan oppakken ("Dagbudget Meta naar € 20"), met in de
toelichting wat, waar en waarom. `kernpunten` (stond tot 2 december 2026 in de
kolom Signaal van AI analyses, die op verzoek is weggehaald; blijft de terugval voor "Wat ging goed, wat kan beter"): **één plus en één min, en wel die met de meeste impact op het doel van de
campagne** (niet het eerste of het mooiste punt). Weeg daarvoor alles wat je hebt doorgerekend: de plus is wat het
meest bijdraagt aan het doel (en gemeten is), de min is het verbeterpunt dat de meeste winst oplevert als het wordt
opgelost, meestal je belangrijkste actie, en moet in `aanbevelingen` terugkomen. `titel` is één regel (hoogstens 90 tekens) met het
cijfer erbij; `toelichting` zegt waarom dit het belangrijkste punt is en wat het oplevert of kost. Geen data
voor een van beide, dan `null` in plaats van een opvulzin.

**Elke stap van een Campagne analyse heeft sinds 30 november 2026 dezelfde opbouw als de samenvatting**: een navy blok met
titel en oordeel (`kop`, `oordeel`), vijf kaartjes uit de `kerncijfers` van de stap (zet de belangrijkste vooraan; de
lezer kan er andere kiezen), de grafieken, **één flexibele tabel** uit `data`, `goed` en `beter`, en `acties` (hoog =
"Nu direct", de rest "Volgende keer"). De tabel is de nieuwe eis aan de data: lever per stap `data` met **rijen op het
laagste detailniveau** dat je hebt (per week × platform × campagne, of per advertentie, per pagina, per e-mail), zodat de lezer
zelf kan groeperen. Dimensies zijn tekst; metrics zijn getallen die **optellen**. Een verhouding (CTR, kosten per klik, kosten
per lead, conversieratio) is **geen metric met waarden** maar heeft `teller`, `noemer` en eventueel `factor`: het dashboard rekent
hem uit de opgetelde rijen, zodat hij na groeperen klopt. Zet in elke rij alleen de optelbare metrics (`m`); `null` voor wat niet
gemeten is. Eén dataset per soort gegevens (bijv. "Advertenties" en "Posts"); meer dan vijf dimensies of twaalf metrics wordt
onoverzichtelijk. De bestaande `tabellen` blijven mogen (oudere analyses hebben alleen die), maar de pagina toont ze alleen
als er geen `data` is, en dan zonder verhoudingen te kunnen groeperen. Lever dus `data` en laat de vaste tabellen weg.

De samenvatting van een Campagne analyse toont drie dingen die jij meelevert. `weekcijfers`: één regel per week
(maandag, `JJJJ-MM-DD`, alleen weken van de looptijd) met uitgaven (totaal, met de extra kanaalkosten),
`mediakosten` (alleen de advertentieplatformen; voor CPC en CPM per week), leads (uit de bron van het doel), sessies op de
campagnepagina, klikken en vertoningen van de advertenties; wat je niet hebt laat je weg of zet je op `null`. Daaruit
tekent het dashboard de mini weekgrafiekjes in de scorekaartjes (CTR en CPC hebben klikken en vertoningen per week nodig)
en de staafgrafiek met sessies en leads per week. `terugblik`: 3 tot 6 zinnen "wat ging goed" en 3 tot 6 zinnen "wat kan
beter", de belangrijkste eerst, elk met het cijfer erbij; geen opsomming van alles wat je zag. `inzichten`
vervallen (de bevindingen per stap nemen ze over). `funnel` wordt niet meer getoond (de
hoofdgetallen staan in de navigatie); `[]` mag. Bij een tussentijdse evaluatie zijn de acties
"nu bijsturen", bij een eindevaluatie "lessen". `semantiekVoorstellen` alleen voor bevindingen
die voor álle campagnes gelden; je past de semantic layer nooit zelf aan.

**Gebeurtenissen** (28 november 2026; sinds 2 december 2026 zo veel mogelijk, op verzoek): zet in
`gebeurtenissen` alle benoemenswaardige momenten uit de looptijd die de cijfers kunnen verklaren (zie de prompt en
"Gebeurtenissen" in Stap 3). Per gebeurtenis `datum` (`JJJJ-MM-DD`), `label` (hoogstens 30 tekens), `soort`
(`campagne`, `advertentie`, `post`, `email`, `video`, `budget`, `pagina` of `overig`) en `toelichting` (één zin:
wat, waar, met het cijfer). Hoogstens 80; het dashboard sorteert ze op datum en haalt dubbele weg. Op de
samenvatting staat in de grafiek "Verloop per week" per week met gebeurtenissen een genummerde stippellijn, met
de volledige lijst eronder; in de grafieken van de stappen staat per punt het eerste label met "+n". Alleen
momenten die je in de data, de briefing of de posts zag; niets gokken. Een gebeurtenis per advertentie alleen
voor advertenties met minstens € 50 uitgaven (anders wordt de lijst onleesbaar).

**Adviestabellen** (`adviezen`, 2 december 2026): de paginabeoordeling (`pagina`, bij `campagnepagina`), het
budgetadvies, het beeldadvies en het tekstadvies (`budget`, `beeld`, `tekst`, bij `advertenties`). De stap toont ze
als vaste tabel onder de flexibele tabel, elk onder een eigen kop, in de volgorde pagina, budget, beeld, tekst. De
kolommen staan in de prompt; houd je daar letterlijk aan. Een advies dat niet van toepassing is (budgetadvies bij een
eindevaluatie) laat je weg; de les staat dan in de bevindingen.

**Kerncijfers met een toelichting**: geef elk kerncijfer een `toelichting` of een `vergelijking`
(en waar een benchmark bestaat een `metric`, zie "Benchmarks uit de tabel"), zodat geen tegel alleen een kaal getal is. Vergelijk je met het doel, zet dan `"label":
"Doel"` in de vergelijking: het dashboard toont dan "Doel gehaald" of "Nog x tot het doel".

**Kerncijfers** (`MaKerncijfers`, voor het overzicht; null als onbekend):
```json
{ "kosten": 2105.3, "mediakosten": 1960.8, "kanaalkosten": 144.5, "vertoningen": 520000, "vertoningenAds": 410000, "klikken": 12000, "sessies": 8000, "leadEvents": 25,
  "leadsSyntec": 31, "leadBron": "ga4", "leadsDoel": 9, "leadsDoelSoort": "proefritten", "doelLeads": 20,
  "leadsGa4": 9, "leadsInternet": 34, "leadsInternetSoort": "proefritten",
  "ordersSyntec": 6, "ordersSoort": "alle orders, nieuw en gebruikt",
  "doel": { "status": "achter", "toelichting": "…" } }
```
`kosten` = mediakosten + extra kanaalkosten (tegen het budget); `mediakosten` = alleen Google Ads,
Meta Ads en LinkedIn Ads (teller van kosten per klik en CPM); `kanaalkosten` = de extra kanaalkosten
(alleen Van den Udenhout; anders weglaten). `vertoningen` = betaald + organisch. `vertoningenAds` = alleen de vertoningen van Google Ads,
Meta Ads en LinkedIn Ads samen, en `klikken` = hun klikken samen (Google Ads clicks, Meta link
clicks, LinkedIn clicks). Het overzicht toont de gezamenlijke CTR als klikken ÷ vertoningenAds;
vul daarom altijd allebei in. `sessies` = sessies die op de campagnepagina('s) begonnen, uit elk
kanaal: dat zijn de "bezoekers" in het overzicht.
**Leads** (harde regel hierboven): `leadBron` is `"ga4"` (standaard) of `"syntec"` (alleen als het
doel Syntec noemt en de analyse uitsluitend over Van den Udenhout gaat). `leadsDoel` is HET
leadcijfer: de leads van de soort uit het doel uit die ene bron; `leadsDoelSoort` zegt welke
soort ("proefritten", "alle autoleads"). Het overzicht zet `leadsDoel` tegen het doel, en de
kosten tegen het budget. `leadEvents` = alle lead-events op de campagnepagina (context).
`leadsSyntec` = alle websiteleads in Syntec voor merk en model (uit de view, alle soorten), null
tenzij de analyse uitsluitend over Van den Udenhout gaat; `leadsSyntecInternet` vervalt.
`leadsGa4`, `leadsInternet`, `leadsInternetSoort`, `ordersSyntec` en `ordersSoort`: de drie
cijfers van de leadkolom in het overzicht (harde regel "Leads en orders in het overzicht").
`doelLeads`: het aantal leads uit het doel zoals jij het leest ("20 proefritten uit Syntec" → 20),
null als het doel niet over een aantal leads gaat.
**Uitsplitsing voor de hover** (`kerncijfers.uitsplitsing`, 28 november 2026, alleen bij een campagne):
in Campagne analyse opent bij de muis boven een cijfer een kaartje met waaruit het bestaat. Dat
levert **jij** mee, uit dezelfde tabellen en dezelfde queries als de stappen in de analyse:
```json
"uitsplitsing": {
  "platforms": [ { "naam": "Meta Ads", "kosten": 1014.87, "vertoningen": 191674, "klikken": 6134 },
                 { "naam": "Google Ads", "kosten": 1001.95, "vertoningen": 340222, "klikken": 6792 } ],
  "kanaalkosten": [ { "naam": "Gaspedaal", "detail": "gaspedaal.nl / referral", "kosten": 120.5, "sessies": 40 } ],
  "sessies": [ { "naam": "Meta Ads", "aantal": 3053 }, { "naam": "Direct en e-mail", "aantal": 407 } ],
  "leadsGa4": [ { "naam": "Proefrit", "detail": "generate_lead_proefrit", "aantal": 20, "telt": true },
                { "naam": "Offerte", "detail": "generate_lead_offerte", "aantal": 3, "telt": false } ],
  "leadsKanaal": [ { "naam": "Meta Ads", "aantal": 3 }, { "naam": "Google Ads", "aantal": 2 },
                   { "naam": "Direct en e-mail", "aantal": 8 }, { "naam": "Overig", "aantal": 7 } ],
  "leadsInternet": [ { "naam": "Offerte", "aantal": 6 }, { "naam": "Private lease", "aantal": 6 } ],
  "orders": [ { "naam": "Koop Particulier (BM)", "aantal": 10 }, { "naam": "Private Groeilease", "aantal": 8 } ],
  "bereik": [ { "naam": "Meta Ads", "vertoningen": 191674, "bereik": 84512 },
              { "naam": "Google Ads", "vertoningen": 158064, "bereik": 43987,
                "toelichting": "alleen Demand Gen; Search en Performance Max leveren geen bereik" } ]
}
```
**Verplicht bij elke campagne (29 november 2026): `platforms`, `sessies` en `leadsKanaal`.** In de
analyses van eind november ontbraken `sessies` (Multimerk Actieshow, Audi A2) en `leadsKanaal` (alle vier),
waardoor de mouse-overs Bezoekers per kanaal, Kosten per bezoeker per platform en Kosten per lead per
platform leeg bleven. Die cijfers heb je al: de analyse bevat altijd een tabel met sessies per kanaal en met
leads per kanaal. Lever ze dus mee; laat een blok alleen weg als je het echt niet kunt laten optellen, en
zeg dat dan in de meetnotities. Alleen bij 0 leads laat je `leadsKanaal` weg (er valt niets uit te
splitsen). Heeft een blok meer dan twaalf regels, geef ze dan gewoon allemaal (hooguit 60): het
dashboard voegt de kleinste zelf samen tot "Overig".

**De regel: de regels tellen precies op tot het cijfer waar ze bij horen, met dezelfde definitie
en dezelfde periode.** Het dashboard rekent dat na en laat een blok dat niet klopt gewoon weg (geen
hover, geen foutmelding); een blok dat je niet kunt laten kloppen, laat je dus liever weg dan dat je
iets bij elkaar raadt.
- `platforms`: per advertentieplatform dat in `mediakosten` zit ("Google Ads", "Meta Ads", "LinkedIn Ads");
  de `kosten` tellen op tot `kerncijfers.mediakosten` (afwijking hoogstens € 1), de `vertoningen` tot
  `vertoningenAds` en de `klikken` tot `klikken` (Meta: linkklikken). Altijd uit de tabel **Per
  platform en campagne**. Wat een platform niet levert is `null`, nooit 0.
- `kanaalkosten`: verplicht zodra `kerncijfers.kanaalkosten` > 0. Per bron/medium (of per kanaal als je
  bron/media samenvoegt, bijv. "Gaspedaal" = gaspedaal.nl / referral + gaspedaal / app) de kosten voor de
  campagne, samen `kerncijfers.kanaalkosten` (afwijking hoogstens € 1); `detail` = de bron/medium(s),
  `sessies` = de sessies op de campagnepagina. Geef dat verkeer in `sessies` en `leadsKanaal` **precies
  dezelfde naam** als hier: dan rekent het dashboard de kosten per bezoeker en per lead van dat kanaal uit.
  Media + kanaalkosten moeten samen `kosten` zijn, anders toont het dashboard geen uitsplitsing van de kosten.
- `sessies`: sessies op de campagnepagina per kanaal (de tabel **Sessies per kanaal**), samen
  `sessies`. **Betaald verkeer krijgt precies de naam van het platform in `platforms`** ("Meta Ads",
  "Google Ads", "LinkedIn Ads"), net als bij `leadsKanaal`: alleen dan rekent het dashboard de kosten per
  bezoeker per platform uit.
- `leadsGa4`: de lead-events op de campagnepagina, per soort (`naam`, met de eventnaam in `detail`).
  `telt: true` bij de events van de soort uit het doel: die tellen samen op tot `leadsGa4`. Andere
  lead-events op de campagnepagina zet je erbij met `telt: false`; staat `leadEvents` in de
  kerncijfers, dan tellen alle regels samen daarop op (anders houdt het dashboard alleen de regels
  met `telt: true`). Geen vacature-events of andere events zonder lead.
- `leadsKanaal`: de leads in Google Analytics (dezelfde als `leadsGa4`, dus van de soort uit het doel) per
  kanaal, ook organisch en direct, samen `leadsGa4` (uit de tabel **Proefrit-events per kanaal**, of hoe de
  analyse die ook noemt). **Betaald verkeer krijgt precies de naam van het platform in `platforms`**
  ("Meta Ads", "Google Ads"): alleen dan rekent het dashboard de mediakosten per lead per platform uit. Hoort
  het verkeer van een platform bij meer kanalen (bijv. "Google Ads Demand Gen" en "Betaald zoeken, andere
  campagnes"), tel de leads dan alleen onder de platformnaam als ze echt bij die campagne horen, en zet de
  rest onder een andere naam. Weet je het niet, geef dan het kanaal een eigen naam: dan komt er geen
  kostenregel per platform, en dat is beter dan een verkeerde.
- `leadsInternet`: de Syntec-internetleads per soort (proefrit, offerte, private lease, inruil, overig),
  samen `leadsInternet`. Alleen als dat cijfer er is.
- `orders`: de Syntec-orders per klantgroep, samen `ordersSyntec` (dus **alleen de klantgroepen die
  de briefing laat meetellen**, zoals in `ordersSoort`; Rent staat er niet bij als die niet meetelt).
- `bereik` (29 november 2026, voor de kolom **Frequentie**): per advertentieplatform het aantal **unieke
  mensen over de hele periode**, in **één opvraging zonder `date`** (net als het periodebereik in een
  rapportage), met dezelfde campagnes als in `platforms`. **Nooit dagbereik optellen**: dan komt het veel te
  hoog uit. Velden: Meta `reach` (+ `impressions`); Google Ads `unique_users` (+ `impressions`, alleen
  Display, Video, Demand Gen en App: Search en Performance Max leveren geen bereik); LinkedIn
  `approximate_unique_impressions` (+ `impressions`). Google en LinkedIn leveren bereik over hooguit 92
  dagen: duurt de periode langer, vraag dan de laatste 92 dagen (t/m de laatste dag van de analyse) en zet dat
  in `toelichting`. `vertoningen` zijn **alleen** de vertoningen van de campagnes waarvan het bereik er is,
  over dezelfde dagen (dus bij Google zonder Search en Performance Max), en nooit meer dan de vertoningen
  van dat platform in `platforms`. Zet in `toelichting` in gewone taal wat er niet in zit. Geen bereik
  terug (of 0) bij een platform: laat dat platform weg; geen enkel platform met bereik: laat `bereik` weg.
  Het dashboard rekent de frequentie zelf uit (vertoningen ÷ bereik, gewogen over de platforms).
Bij een **rapportage** toont het overzicht geen kerncijfers: geef `{}` mee (of vul in wat
vanzelf meekomt), laat `doel` weg en geef `funnel: []` mee.

## Stap 5 — Wegschrijven
Schrijf de JSON eerst naar een bestand in je scratchpad en controleer hem (`node -e` met
`JSON.parse`): `formaat` is 3; elke sectie heeft `stap`, `titel` en (bij een campagne) een
geldige `tab` uit de stapsleutels hierboven; elke stap hoogstens één keer; hoogstens zes `regels` en vijf `bevindingen`;
elke actie en aanbeveling heeft een `prioriteit`; staat er een sectie `orders`, dan heeft die
een tabel per klantgroep met een totaalregel; bij een campagne staan `leadBron`, `leadsDoel`
en `leadsDoelSoort` in de kerncijfers en is `leadBron` alleen `"syntec"` als het doel Syntec noemt
en de analyse uitsluitend over Van den Udenhout gaat; staat `leadsGa4` erin, en staan
`leadsInternet` en `ordersSyntec` er (met hun soort) precies als Van den Udenhout in de briefing
staat en merk en model gevuld zijn; tellen de regels van elk blok in `uitsplitsing` precies op tot het kerncijfer waar ze bij horen (anders laat je dat blok weg); bij Van den Udenhout staan `mediakosten` en `kanaalkosten` in de
kerncijfers en is `kosten` hun som; staat `soort` bovenaan en heeft elk kerncijfer met een benchmark een `metric` (geen `benchmark`-getallen); bij een Campagne analyse (sinds 2 december 2026) heeft `samenvatting.onderdelen` alle zes de regels (met `benchmark`), heeft
de sectie `campagnepagina` een adviestabel `pagina` (of de reden in `datakwaliteit` waarom de pagina niet te openen
was), heeft `advertenties` de adviestabellen `doelgroep`, `beeld` en `tekst` en bij een tussentijdse evaluatie `budget` (met
een totaal dat binnen het resterende budget blijft), heeft elke gebeurtenis een `soort` en een `toelichting`, staan er
drie tot zes `ideeen` met titel en toelichting, en staat er in de kop en de zes regels van de samenvatting geen
vakterm (CTR, CPC, CPM, sessies, retargeting, Pmax …).

**Opslaan via het script, niet via `execute_sql`** (besluit van de eigenaar, 2 december 2026, om tokens te
besparen): typ het resultaat nooit uit in een SQL-aanroep. Dat kost 15.000 tot 20.000 output-tokens per
campagne en blijft daarna in het gesprek staan. Zet de parameters van de functie in één bestand in je
scratchpad (bouw het met `node -e` uit je resultaatbestand, zonder het te printen) en roep het script aan:
```bash
node bestecamerakeuze/scripts/bewaar-analyse.mjs <scratchpad>/bewaar.json
# bewaar.json: { "p_campagne_id": "…", "p_resultaat": { … }, "p_kerncijfers": { … },
#   "p_samenvatting": "<de kop>", "p_periode_van": "JJJJ-MM-DD", "p_periode_tot": "JJJJ-MM-DD",
#   "p_prompt_id": "<id of null>", "p_semantiek_id": "<id of null>", "p_model": "<model-id waarop je draait>" }
```
Het script praat met de Supabase REST-API (rpc `dataloket.marketing_analyse_bewaar`); de sleutel zet de
netwerkproxy van de omgeving erbij, hij staat nergens in de repository. Het print alleen `analyse_id`, `versie`
en `label`. Geeft het 401/403 (sleutel ontbreekt) of 404/PGRST106 (schema `dataloket` niet blootgesteld in de
Data API), meld dat dan in je terugmelding en val **alleen dan** terug op `execute_sql` met dollar-quoting:
```sql
select * from dataloket.marketing_analyse_bewaar(
  p_campagne_id  => '<campagne-id>',
  p_resultaat    => $json$ { … } $json$::jsonb,
  p_kerncijfers  => $json$ { … } $json$::jsonb,
  p_samenvatting => $txt$ <de kop> $txt$,
  p_periode_van  => 'JJJJ-MM-DD',
  p_periode_tot  => 'JJJJ-MM-DD',
  p_prompt_id    => '<id of null>',
  p_semantiek_id => '<id of null>',
  p_model        => '<model-id waarop je draait>'
);
```
De functie kent het versienummer toe (nooit hergebruikt), bepaalt het label, legt de briefing
en de Data correctie van dat moment vast, en zet de planning op Uit na een eindevaluatie
(via `analyse_ronde`, die met de planning meeloopt; migratie 0049). Te
groot (> ~2 MB)? Maak het resultaat compacter, niet in stukken.

Na het bewaren mailt het dashboard vanzelf de volgers van de campagne (trigger in migratie
0043, via het gedeelde Gmail-account). Daar hoef je niets voor te doen; een nieuwe campagne krijgt de
adressen uit E-mailinstellingen voor haar merk vanzelf als volgers (trigger in migratie 0047); de mail bevat de kop,
de vijf regels en het doeloordeel, dus schrijf die zo dat ze zonder de rest te begrijpen zijn.

## Stap 6 — Terugmelden
Na een analyseronde eerst een overzicht: wat er gemaakt is, wat er is overgeslagen en waarom
(geen prompt, nog niet gestart, een fout of een subagent die vastliep), en per ingeplande regel wanneer hij
weer aan de beurt is (`volgende` uit `marketing_analyse_ronde()`, opnieuw opgevraagd nadat alle subagents
klaar zijn). Daarna per campagne, uit de terugmelding van de subagent: versie, label, periode, de kop en de vijf regels, het doeloordeel, wat er met de
Data correctie is gedaan, eventuele voorstellen voor de semantic layer en kanttekeningen. De
analyse staat in het dashboard onder Campagnes → Marketing analyse
(`?tab=marketing-analyse&analyse=<campagne-id>`). Meld ook of de volgers gemaild zijn: kijk
een halve minuut na het bewaren naar `notificatie_verstuurd_op`, `notificatie_aantal` en
`notificatie_fout` van de nieuwe versie.
