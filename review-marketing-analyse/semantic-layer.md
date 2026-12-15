---
title: "Semantic layer Marketing analyse — volledig"
subtitle: "Versie 26 (opgeslagen 2026-12-08) · ter review"
---

# Over dit document

Dit is de volledige semantic layer, **versie 26**, de nieuwste versie in het dashboard (tabel `dataloket.marketing_analyse_semantiek`, opgeslagen op 2026-12-08). Hij zegt per databron hoe een analyse de data leest. Alle 17 blokken staan hieronder letterlijk, in de volgorde van het dashboard; alleen de kopniveaus in de blokken zijn verlaagd.

**Gaat mee bij een Campagne analyse:** Algemeen, Google Ads, Meta Ads, LinkedIn Ads, Facebook (organisch), Instagram (organisch), LinkedIn (organisch), Google Analytics 4, Kanaalgroepering (GA4), Data leads (Syntec), Syntec orders, Extra kanaalkosten, Benchmarks.
**Gaat niet mee bij een Campagne analyse:** Werving (HRM VDU en HRM PGZ), Maandrapport Jana, Maandrapport Kirsten, Verdieping (ChatGPT en Claude) (die zijn voor andere opzetten of voor de knoppen ChatGPT en Claude).

# Bedrijven (keuzelijst in de briefing)

- Van den Udenhout
- Porsche Centrum Brabant
- Porsche Centrum Maastricht
- PGZ
- Bentley Maastricht
- VELOO
- Instra

# Algemeen

**Geldt voor:** alle opzetten.

### Begrippen
Hoe de woorden in deze semantic layer bedoeld zijn.
- **Lead**: een aanvraag van een (mogelijke) klant. Op de website een GA4-event met Lead = ja in de tabel "Lead-events per website" (blok Google Analytics 4); in Syntec één rij in `marketing_analyse_leads`. **Autolead**: een lead voor een auto (proefrit, offerte, lease, contact …). Sollicitaties, de nieuwsbrief en "Houd me op de hoogte" zijn geen autolead.
- **Websitelead** (Syntec): Syntec-kanaalgroep "Internet" én "udenhout.nl" in Kanaal of Onderwerp (view `marketing_analyse_leads_website`). **Internetlead** (Syntec): elke lead met Syntec-kanaalgroep "Internet", ook via merksites en portals; ruimer dan een websitelead.
- **Sessie** (GA4): één bezoek aan de website. Sessies tel je op over dagen, gebruikers niet. **Campagnepagina**: de landingspagina van een actie (blok Google Analytics 4); een sessie hoort bij de campagne als hij daar begon (`landing_page`).
- **Key event** (GA4, vroeger "conversie"): een event dat in GA4 als belangrijk is gemarkeerd (`is_conversion_event` = "true"). Niet elk key event is een lead.
- **Conversie** (Google Ads, Meta Ads): de eigen telling van het advertentieplatform (blokken Google Ads en Meta Ads); niet hetzelfde als een GA4-lead.
- **GA4-kanaalgroep en kanaal**: de vaste indeling van websiteverkeer op bron/medium (blok Kanaalgroepering), bijv. GA4-kanaalgroep Paid Search › kanaal Google Ads. Niet GA4's eigen standaardkanaalgroep (`session_default_channel_group`).
- **Syntec-kanaalgroep**: de kolom Kanaalgroep van de Syntec-leads: Internet (online) of Showroom, Acquisitie, Mail en Telefoon (offline). Staat los van de GA4-kanaalgroep.
- **Order** (Syntec): één verkochte auto, geteld op de orderdatum. **Klantgroep**: aan wie de auto is verkocht (Syntec-kolom, letterlijk). **Ordertype**: de indeling van klantgroepen in koop particulier, koop zakelijk, private lease, zakelijke lease, verhuur (Rent), demo, handel en overig (blok Syntec orders).
- **Bereik**: het aantal unieke mensen in een periode. Binnen een platform nooit optellen over dagen, advertenties of campagnes; een som over platforms is niet ontdubbeld.
- **Vertoningen**: hoe vaak iets is getoond. Bij Instagram heten ze "views" (weergaven).
- **Linkklik** (Meta, `link_clicks`): een klik op de link in de advertentie. Niet elke linkklik wordt een sessie.
- **Reacties**: comments (Instagram, LinkedIn). Facebook-"reactions" (like, love …) zijn likes, geen reacties.
- **(besluit 25-11-2026)** / **(verzoek 25-11-2026)**: een besluit of verzoek van de eigenaar van het dashboard op die datum. Zo'n regel gaat voor een algemene regel.
- **Opzet**: het soort analyse in het dashboard (Campagne analyse, HRM campagne, Maandrapport Jana, rapportages). Elk blok zegt bovenaan voor welke opzet het geldt.

### Bronnen per bedrijf
- **Van den Udenhout**: advertentieaccounts, organische social media en GA4 via Windsor, én uit Syntec de leads (tabel `marketing_analyse_leads`, de kopie van "Data leads") en de orders (bron **Syntec orders**: tabel `marketing_analyse_orders`, de kopie van "Data orders"). Het leadcijfer van een Campagne analyse komt uit precies één van GA4 en Syntec-leads: zie "Leads bij een Campagne analyse" hieronder. Voor de orders: zie "Orders bij een Campagne analyse".
- **Alle andere bedrijven** (Porsche Centrum Brabant, Porsche Centrum Maastricht, PGZ, Bentley Maastricht, VELOO, Instra): de Syntec-leads en Syntec-orders zijn **niet van toepassing**. Voor leads kijk je **alleen naar GA4**; orders zijn er niet. Zeg dat in de analyse in plaats van een nul te tonen.
- **Van den Udenhout samen met een ander bedrijf**: de Syntec-leads en -orders gelden dan alleen voor het deel Van den Udenhout. Tel ze wel en zeg overal "alleen Van den Udenhout" (besluit 27-11-2026). Het leadcijfer tegen het doel komt dan altijd uit GA4 (zie hieronder).

### Accounts per bedrijf (Windsor)
**Van den Udenhout**
- Meta Ads: "Van den Udenhout" (69324444)
- Google Ads: "Udenhout" (210-769-6929); "Van den Udenhout Lease" (741-059-0945) alleen bij leasecampagnes
- LinkedIn Ads: "Van den Udenhout Groep" (500669928)
- Facebook: "Van den Udenhout" (135654409827841); "Audi Sport Eindhoven" (324389797988583)
- Instagram: udenhoutgroep (17841400383959539); audisportdealer (17841402138338797)
- LinkedIn organisch: "Van den Udenhout Groep" (288254)
- GA4: **alleen "GA4_https://udenhout.nl" (255949462)**; de e-mailregel met M_BT geldt alleen op de hostnames udenhout.nl en www.udenhout.nl (blok Google Analytics 4)

**Porsche Centrum Brabant**
- Meta Ads: "Porsche Groep Zuid" (293327521823561)
- Google Ads: "Porsche Centrum Brabant B.V." (846-005-3447)
- Deze twee accounts horen **volledig** bij Porsche Centrum Brabant, ook als PGZ in een campagnenaam staat: uitgaven, bereik en campagnes zijn niet per bedrijf te splitsen; zeg dat in de verantwoording (besluit 27-11-2026). **Uitzondering**: bij werving (HRM PGZ) een eigen regel Porsche Groep Zuid, zie het blok Werving.
- LinkedIn Ads: "Porsche Centrum Brabant" (515422432)
- Facebook: "Porsche Centrum Brabant" (152454588113374) · Instagram: porschebrabant (17841400735388282) · LinkedIn organisch: 1688996
- GA4: www.porschecentrumbrabant.nl (306403800); niet de inactieve property 442472211

**Porsche Centrum Maastricht**
- Meta Ads: "Porsche centrum Maastricht" (315013592825616) · Google Ads: 383-831-5062 · LinkedIn Ads: 515419437
- Facebook: 1856659467764845 · Instagram: porschecentrummaastricht (17841409820778415) · LinkedIn organisch: 77458602
- GA4: www.porschecentrummaastricht.nl (306394313)

**PGZ**
- Meta Ads: "PGZ" (744220736319839) · Google Ads: 973-942-0035 · LinkedIn Ads: "PGZ Moved by Mobility" (515420451)
- GA4: www.pgz.nl (405407306); sluit de host staging.pgz.nl uit

**Bentley Maastricht**
- Meta Ads: 192180818785600 · Google Ads: 703-471-9539 · LinkedIn Ads: 515420450
- GA4: "PON Bentley Maastricht" (435349999); sluit de testhosts bentley-maastricht.acc2.ddp.uname-it.digital en pon-test-maastricht.uname-it.digital uit

**VELOO**
- Meta Ads: 1662865740824278 · Google Ads: 987-872-1552
- Facebook: 113133791655546 · Instagram: veloonl (17841457360463399) · LinkedIn organisch: 91687065
- GA4: www.veloo.nl (381559171)

**Instra**
- Facebook: "Instra Bedrijfswagen- en Werkplaatsinrichtingen" (274218899266126)
- Geen advertentieaccount, Instagram of GA4 gekoppeld: zeg "niet gekoppeld", nooit 0. Wervingscampagnes van Instra lopen via het Meta-account van Van den Udenhout (blok Werving; besluit 29-11-2026).

### Naamgeving van campagnes
- Actiecampagnes heten in de platforms meestal "Actie - …", "Acties - …" of "1. Acties - …", met het model erin (bijv. "1. Acties - Audi A2 e-tron -2026", "Demand Gen | Acties - Audi A2 e-tron - 2026").
- Let op valse treffers: een korte modelnaam als "A2" komt ook in andere woorden voor. Controleer altijd merk, model en periode. In Syntec zoek je een model op met een modelnaam die **begint met** de gezochte naam (bijv. model ilike 'A2%'), niet met de naam ergens in het model (ilike '%a2%'): 'A3 (A2)' en 'A3 Sportback (A2)' zijn anders een valse treffer voor de Audi A2.

### Campagnevoorstellen
Aanvullingen van de eigenaar voor de zoekronde naar live actiecampagnes (skill campagne-voorstellen; besluit 29-11-2026). De skill oordeelt zelf en leest dit als leidraad.
- **Een voorraadpagina is nooit een campagnepagina** (/auto/<merk>/<model>/…): geen voorstel, ook niet als het model in het pad staat (zie ook het blok Google Analytics 4, "Campagnepagina en sessies").
- **Altijd aan, nooit een voorstel**: brandingcampagnes (bijv. "T | Branding VDU") en wervingscampagnes (zoals het blok Werving ze herkent).

### Leads en orders bij een Campagne analyse
De vier kopjes hieronder zijn de harde regels voor leads en orders in een Campagne analyse.

### Leads bij een Campagne analyse (harde regel)
Besluit 25-11-2026. Het leadcijfer van een Campagne analyse (het getal dat tegen het doel staat, in de kerncijfers `leadsDoel`) komt altijd uit **precies één bron: Google Analytics óf Syntec**. Nooit opgeteld, nooit gemengd.
1. **Standaard Google Analytics.** Staat in het veld "Doel van de campagne" niet expliciet dat het doel uit Syntec komt, dan tel je de leads in GA4: de lead-events van de soort uit het doel, in sessies die op de campagnepagina('s) begonnen. Voorbeeld: "20 proefritten" betekent 20 proefritleads op de website (`generate_lead_proefrit`). Welke events bij welke soort horen staat in het blok Google Analytics 4.
2. **Syntec alleen als het doel dat expliciet zegt** (bijv. "20 proefritten uit Syntec", "doel gemeten in Syntec"). Dan tel je uitsluitend leads die aan **alle** voorwaarden voldoen:
   - Syntec-kanaalgroep = "Internet";
   - Kanaal **of** Onderwerp bevat "udenhout.nl" (hoofdletterongevoelig);
   - het merk en de modellen uit de briefing, binnen de periode;
   - de soort uit het doel.
   Tel ze in de view **`marketing_analyse_leads_website`**: die past de eerste twee voorwaarden al toe en geeft de soort (zie het blok Data leads). Tel nooit rechtstreeks in `marketing_analyse_leads`.
3. Syntec kan alleen bij een analyse die **uitsluitend over Van den Udenhout** gaat. Noemt het doel Syntec bij een ander bedrijf, tel dan in GA4 en meld dat bij de datakwaliteit.
4. **De soort volgt het doel**: proefritten → alleen proefritleads; offertes → alleen offertes; private lease → alleen private lease; "leads" of geen soort → alle autoleads. Noem in de analyse welke soort en welke bron je hebt geteld (`leadBron`, `leadsDoelSoort`).
5. De andere bron mag als **context** in zijn eigen stap staan (Conversies of Leads in Syntec), duidelijk apart. Hij telt nooit mee in het leadcijfer en nooit in het oordeel over het doel.

### Orders bij een Campagne analyse (harde regel)
Verzoek 25-11-2026. De bron **Syntec orders** (`marketing_analyse_orders`) telt de verkochte auto's. Eén rij is één auto, geteld op de orderdatum.
1. Alleen als **Van den Udenhout** in de briefing staat (bij meer bedrijven alleen dat deel; zeg dan "alleen Van den Udenhout"), en alleen als de briefing een **merk en minstens één model** heeft: daarop zoek je de orders op. Ontbreekt merk of model, laat de orders dan weg (`ordersSyntec` null) en zeg in de datakwaliteit dat merk of model in de briefing ontbreekt. Bij een ander bedrijf laat je de orders weg.
2. **Welke orders tellen, zegt de briefing** (besluit 27-11-2026). Zegt de briefing (doel of omschrijving) er niets over, dan tellen **alle klantgroepen** van Ordersoort **Nieuw én Gebruikt**: de hele view **`marketing_analyse_orders_klant`**. Zegt de briefing dat alleen een deel telt ("alleen koop particulier", "alleen nieuw", "zonder lease"), dan tel je alleen dat deel; welke klantgroepen bij welk ordertype horen staat in het blok Syntec orders ("Welke orders tellen: de verdeling"). **Handel** (Ordersoort Handel) telt alleen als de briefing erom vraagt; noem het aantal anders hoogstens apart, uit `marketing_analyse_orders`. Zeg in de kerncijfers (`ordersSoort`) en in de stap Orders in Syntec in gewone taal wat je telde, en welke zin uit de briefing dat bepaalde.
3. Filter op het merk en de modellen uit de briefing en op de periode (`orderdatum_op`). Noem welke modelwaarden je meetelt.
4. **Splits de orders altijd uit per klantgroep** (kolom `klantgroep_naam`; een lege klantgroep heet "Geen klantgroep", zodat de uitsplitsing optelt tot het totaal), en daarnaast in Nieuw en Gebruikt. Die uitsplitsing staat in elke analyse waarin orders voorkomen: in de stap Orders in Syntec, en noem de grootste klantgroepen ook in de bevindingen.
5. Orders zijn **niet** het leadcijfer en tellen nooit mee in `leadsDoel`. Het doel van een Campagne analyse gaat **altijd over leads**, nooit over orders (besluit 27-11-2026): de orders zijn context naast de leads.
6. Er is **geen koppeling tussen een lead en een order**. Een order voor merk en model in de periode is dus niet per se door de campagne gekomen: schrijf "orders voor <model> in de periode", niet "orders uit de campagne". Een verhouding orders/leads is hoogstens een indicatie, en een order volgt vaak weken na de lead.

### Leads en orders in het overzicht (kerncijfers)
Besluit 27-11-2026. De regel van een Campagne analyse in het overzicht toont onder elkaar:
1. **Google Analytics** (`leadsGa4`): de lead-events van de soort uit het doel, in sessies die op de campagnepagina('s) begonnen. Altijd, bij elk bedrijf, ook als het leadcijfer tegen het doel uit Syntec komt.
2. **Syntec internet** (`leadsInternet`, `leadsInternetSoort`): leads met **Syntec-kanaalgroep "Internet"** (alle kanalen daarbinnen: udenhout.nl, merksites en portals) voor het merk en de modellen uit de briefing, in de periode. De soort volgt de briefing: noemt het doel of de omschrijving een soort ("20 proefritten"), dan die soort; anders alle soorten. Zie het blok Data leads.
3. **Syntec orders** (`ordersSyntec`, `ordersSoort`): zie "Orders bij een Campagne analyse" hierboven.
Punt 2 en 3 alleen als Van den Udenhout in de briefing staat én de briefing een merk en minstens één model heeft; anders null (het dashboard vraagt dan zelf om merk en model, of meldt dat er bij dat bedrijf geen Syntec-data is). Bij meer bedrijven alleen het deel Van den Udenhout.
**"Alle merken" en "Alle modellen"** (besluit 30-11-2026): staat in de briefing als merk "Alle merken" en/of als model "Alle modellen", dan geldt dat als een ingevuld merk en model en betekent het: alle merken en alle modellen van Van den Udenhout, zonder filter op merk of model. Vul dan `leadsInternet`, `leadsSyntec` (de websiteleads uit `marketing_analyse_leads_website`) en `ordersSyntec` altijd in, met de Data correctie toegepast; nooit null. Zeg in de datakwaliteit dat het om alle merken en modellen gaat en niet alleen om de campagne.

### Overzicht van alle leads en orders (altijd, Van den Udenhout)
Verzoek 25-11-2026. Naast het leadcijfer tegen het doel wil de eigenaar bij elke analyse met Van den Udenhout (bij meer bedrijven alleen dat deel) zien wat het merk en de modellen **in totaal** deden in Syntec, in de periode van de analyse:
1. **Leads in Syntec** (view `marketing_analyse_leads_soort`): het totaal van **alle leads** voor merk en modellen (alle Syntec-kanaalgroepen), daarvan hoeveel uit **Internet** (Syntec-kanaalgroep "Internet") en hoeveel offline (per Syntec-kanaalgroep), en van de Internet-leads de verdeling per **soort lead** (proefrit, offerte, private lease, inruil, overig). Daarnaast hoeveel daarvan websiteleads van udenhout.nl zijn (kolom website). Bij veel Internet-leads met soort overig: noem de grootste kanalen (portals zeggen vaak niet wat voor aanvraag het is).
2. **Orders in Syntec** (view `marketing_analyse_orders_type`): het totaal van **alle orders** voor merk en modellen, ook Handel en verhuur, met de uitsplitsing per **ordertype** (koop particulier, koop zakelijk, private lease, zakelijke lease, verhuur (Rent), demo, handel, overig). Daaronder blijft de tabel per klantgroep van de verkoop aan klanten staan (zie hierboven).
3. Dit overzicht is **context**. Het leadcijfer tegen het doel blijft uit één bron komen (zie "Leads bij een Campagne analyse"); het totaal van alle leads of orders telt daar nooit in mee.
4. Zoek merk en model in leads en orders op dezelfde manier en noem welke modelwaarden je meetelt. Leads en orders van hetzelfde model kunnen anders geschreven zijn (zie de blokken Data leads en Syntec orders).

### Nog te bevestigen
Punten die zijn afgeleid en nog niet door de eigenaar bevestigd; gebruik ze, maar noem ze in de datakwaliteit als ze het resultaat bepalen.
- Op dit moment geen open punten: de accounts van Instra, de vier lead-events met "(controleren)" en de andere interessante events in GA4 zijn op 29-11-2026 bevestigd.

# Google Ads

**Geldt voor:** alle opzetten.

- Campagnetypes: Search, Performance Max, Demand Gen en Display. Het type staat vaak vóór in de naam ("Demand Gen | …").
- Google levert geen eigen leadveld: het leadcijfer zit in de conversies (conversie-acties die in Google Ads zijn ingesteld). Gebruik conversies alleen als aanvulling; GA4 is leidend voor wat er op de website gebeurt.
- In GA4 is Google Ads-verkeer het kanaal **Google Ads uit het blok Kanaalgroepering** (google / cpc en de andere varianten daar), voor alle campagnetypes samen. Gebruik GA4's eigen standaardkanaalgroep (`session_default_channel_group`) niet: die zet Performance Max en Demand Gen soms bij "Cross-network" (besluit 29-11-2026).
- **Demand Gen beoordeel je op sessies in GA4, niet op klikken in Google Ads** (besluit 11-2026). Google telt bij Demand Gen (YouTube, Discover, Gmail) ook interacties met de advertentie als klik, zoals een video openen of door een carrousel swipen, zonder dat iemand de website bezoekt. Reken kosten per sessie (kosten ÷ GA4-sessies uit het kanaal Google Ads op de campagnepagina) in plaats van kosten per klik, en noem het verschil tussen klikken en sessies.
- Tabel Per platform en campagne (stap Advertenties): Conversies = het veld `conversions`; Leads = "n.v.t." (Google levert geen leadveld).
- Google Ads levert geen bereik.

# Meta Ads

**Geldt voor:** alle opzetten.

- Eén account per bedrijf (zie Algemeen); Meta Ads omvat Facebook, Instagram, Messenger en Audience Network.
- Advertentienamen: "PR" = prospecting (nieuwe doelgroep), "RT" = retargeting. Vergelijk die twee apart.
- UTM-opbouw: `utm_source`=facebook, `utm_medium`=paid, `utm_campaign` = campagnenaam, `utm_content` = advertentienaam, `utm_term` = advertentieset.
- Meta-leads (`actions_lead`) zijn de eigen telling van Meta (leadformulieren, Messenger en pixel samen). GA4 en Syntec zijn leidend; laat verschillen zien.
- Bereik is niet op te tellen over dagen of platforms: vraag het periodebereik op zonder dagindeling. Voor het bereik van een heel account: `reach` per account in één opvraging, zonder campagne als dimensie, anders tellen mensen dubbel.
- **Video-advertenties beoordeel je op sessies, niet op linkklikken** (Audi A2, november 2026): een linkklik is een klik in de advertentie, een sessie is dat iemand op de campagnepagina aankomt. Bij video telt Meta ook klikken die niet op de pagina uitkomen. Bij de A2 werd 77% van de linkklikken een sessie bij afbeeldingen (18 sep t/m 13 okt) en 12% bij video (9 t/m 17 nov); bij Skoda herfstvoordeel 29%. Reken kosten per sessie (kosten ÷ GA4-sessies uit het kanaal Meta Ads op de campagnepagina: facebook / paid, fb / paid, ig / paid, meta / paid en de plaatsingsnamen, zoals het blok Kanaalgroepering ze indeelt; besluit 29-11-2026) en noem het aandeel linkklikken dat een sessie werd. Dit is vooral een vergelijking tussen creatives; het mechanisme erachter is niet vastgesteld.
- Tabel Per platform en campagne (stap Advertenties): Leads = `actions_lead`. Conversies = de websiteconversies van de pixel (`offsite_conversion`) die niet al onder lead vallen; zijn die er niet of niet te onderscheiden, dan "n.v.t." en meld je het bij de datakwaliteit.

# LinkedIn Ads

**Geldt voor:** alle opzetten.

- LinkedIn Ads wordt weinig gebruikt (kleine budgetten).
- De `utm_campaign` in GA4 is vaak een korte slug (bijv. "vriendenprijs") terwijl de campagne bij LinkedIn langer heet: koppel op inhoud en periode, niet alleen op exacte naam.
- Tabel Per platform en campagne (stap Advertenties): Leads = de leads uit leadformulieren; Conversies = externe websiteconversies als die zijn ingesteld, anders "n.v.t.".
- Bereik = `approximate_unique_impressions`, alleen voor een periode van hoogstens 92 dagen.

# Facebook (organisch)

**Geldt voor:** alle opzetten.

- Organische posts met lifetime-cijfers, gedateerd op publicatiedatum. Alleen posts die binnen de campagneperiode zijn gepubliceerd tellen mee.
- Een post hoort bij de campagne als de tekst het model of de actie noemt.
- Gebruik organische vertoningen voor organisch bereik; "vertoningen" kan betaalde distributie (boosts) bevatten.
- Velden van de pagina: bereik = `page_impressions_unique`, vertoningen = `page_impressions`, volgers = `page_follows`. Likes van de posts in een periode = `post_reactions_like_total` van de posts die in die periode zijn geplaatst. Reacties (comments) levert Windsor hier niet: n.v.t.

# Instagram (organisch)

**Geldt voor:** alle opzetten.

- Organische posts met lifetime-cijfers, gedateerd op publicatiedatum. Alleen posts binnen de campagneperiode.
- Impressies heten bij Instagram "views". Een post hoort bij de campagne als de tekst het model of de actie noemt.
- **Bereik**: `reach` over de hele periode **zonder** `date` (dat levert het periodebereik; een som van dagcijfers komt veel hoger uit). Gebruik `year_month` hier niet, het label klopt niet: vraag elke maand apart op met `date_from` en `date_to`.
- `views`, `likes` en `comments` zijn optelbaar over dagen. Volgers (`followers_count`) is alleen de stand van vandaag, zonder historie.
- **Posts ophalen in twee stappen**: eerst `media_id`, `timestamp`, `media_type`, `media_permalink`, `media_caption`, `media_url`, `media_thumbnail_url` voor de posts van de periode; daarna `media_views`, `media_like_count`, `media_comments_count`, `media_shares`, `media_saved` met een `in`-filter op de gevonden id's. Gaf in november 2026 soms een time-out: lukt het niet, zet dan "niet opgehaald" in de datakwaliteit, geen nul.
- **Engagement rate** van een post = (likes + reacties + shares + saves) ÷ weergaven.

# LinkedIn (organisch)

**Geldt voor:** alle opzetten.

- Posts van de bedrijfspagina's met lifetime-cijfers. Alleen posts binnen de campagneperiode.
- Een post hoort bij de campagne als de tekst het model of de actie noemt.
- LinkedIn organisch levert alleen dagelijkse unieke weergaven, en die zijn niet optelbaar: er is **geen periodebereik**. Tel LinkedIn organisch dus niet mee in een bereik, en zeg dat.
- Vertoningen, likes en reacties = de som van de dagwaarden (`account_analytics_*`); een negatieve dagwaarde telt als 0. Posts uit `share_id`. Volgers (`organization_follower_count`) is alleen de stand van vandaag, zonder historie.

# Google Analytics 4

**Geldt voor:** alle opzetten.

### Property
- Van den Udenhout: **alleen "GA4_https://udenhout.nl" (255949462)**. Andere bedrijven: zie Algemeen.
- **Bekend meetgat**: Porsche Centrum Brabant en Porsche Centrum Maastricht maten van 25 juni t/m 11 augustus 2026 niet (volledig). Een maand of week daarin is null, niet 0; zeg het in de datakwaliteit. Controleer bij elke reeks per maand of er dagen zonder sessies zijn.

### Campagnepagina en sessies
- Een campagnepagina vind je via de bestemmings-URL's van de advertenties en via `landing_page` met het model of de actie in het pad (bijv. /acties/a2-e-tron). Er kunnen meerdere pagina's zijn.
- **`landing_page` hoort bij de hele sessie.** Vraag events op met `landing_page` × `event_name` × `event_count`: dan tel je de events in sessies die op de campagnepagina begonnen, ook als het event later elders op de site viel.
- `landing_page` is het pad zonder querystring. Groepeer altijd op `landing_page`. Gebruik `landing_page_plus_query_string` alleen als filter (bijv. voor M_BT), anders levert elke trackingparameter een aparte rij op. Voeg paden samen die alleen verschillen in een slash aan het eind of in hoofdletters.
- Sessies tellen op over dagen, gebruikers niet.
- **Een voorraadpagina (/auto/<merk>/<model>/…) is nooit de campagnepagina van een actiecampagne** (Campagne analyse; besluit 11-2026). Het zijn detailpagina's van voorraadauto's, vooral via Gaspedaal. Tel sessies die daar begonnen niet mee, ook niet als het model in het pad staat.

### Benchmark: welke pagina's zijn campagnepagina's
- De benchmarks van de website staan klaar in `dataloket.marketing_analyse_benchmarks` (bron `ga4`, zie het blok Benchmarks); haal zelf geen historie op (besluit 04-12-2026).
- Als campagnepagina tellen, op elke website van de bedrijven: pagina's onder **/acties/** of **/actie/**, en paden met /aanbieding, /promotie, /actie- of /deals/, met minstens **200 sessies** in de periode. Pagina's met service, onderhoud, werkplaats, APK, banden of schade in het pad zijn soort after-sales, met verhuur of /rent verhuur; vacature-, werken-bij- en meeloopdagpagina's zijn werving (`soortVanPagina` in `lib/benchmarks/indeling.ts`). De eigenaar bevestigt de lijst per website bij de eerste GA4-run.
- Per pagina zijn het verhoudingen (per sessie, per 100 sessies), nooit totalen. De pagina van de campagne zelf zit erin als hij in de periode viel; dat staat dan in de datakwaliteit.

### Tellen in Windsor (gecontroleerd november 2026)
- **Welke filters GA4 zelf toepast** (gecontroleerd 26 november 2026): Windsor stuurt alleen gelijk aan en niet gelijk aan (eq, neq, ook op `is_conversion_event`) door naar GA4, en alleen zolang er geen ander soort filter in de opvraging staat. Bevat, in en een of-filter (ook op `hostname` en `landing_page_plus_query_string`) past Windsor achteraf toe: dan haalt hij dat veld als verborgen dimensie op en krijg je een rij per waarde. Tel die rijen op; voor sessies per `hostname`, per URL of per landingspagina klopt dat (oktober 2026: 2.457 opgeteld tegen 2.456 in één keer).
- **Unieke sessies met minstens één lead-event**: vraag `sessions` op met `is_conversion_event` = "true" en de uitsluitingen als neq (`generate_lead_vacature`, _HMODH, _nieuwsbrief, _snelsolliciteren, _meeloopdagen (behalve bij een campagne over aanmeldingen voor meeloopdagen, zie de tabel hieronder), `generate_lead`, `snelsolliciteren_verzonden`, `sollicitatie_verzonden`, `bedanktpagina_werkplaatsplanner`), zonder `event_name` als dimensie: dan telt GA4 elke sessie één keer. Een filter op `event_name` met bevat, in of of splitst per event, en dan telt een sessie met twee lead-events dubbel. Staat er ook een filter in dat Windsor achteraf toepast (`hostname`, M_BT), dan splitst ook de neq-opvraging per event; het verschil was in oktober 2026 1,8% (5.652 tegen 5.551 op de hele site) en valt binnen de controle hieronder.
- **`event_name` × `sessions`** geeft per event het aantal sessies waarin dat event viel. Eén sessie kan bij meerdere events meetellen, dus tel deze sessies nooit op tot een totaal.
- **Key events**: `is_conversion_event` = "true".
- **Gebruik `session_conversion_rate` niet.** Windsor levert daar het aantal key events ÷ het aantal sessies, geen percentage sessies: 0,3444 = 250 events ÷ 726 sessies, terwijl 238 sessies een key event hadden.
- **Volgorde**: GA4 levert via Windsor geen volgorde van events binnen een sessie. Schrijf "in dezelfde sessie", niet "daarna". Een landingspagina die zelf een key event afvuurt bij het laden (bijv. een bedankpagina) markeer je.
- **Sessies van een website met uit te sluiten hosts** (testhosts, staging; zie Algemeen): vraag het periodetotaal op met de hosts als `neq`-filter. Een som per `hostname` telt niet dubbel, maar wijkt iets af: Porsche Centrum Brabant, oktober 2026: 24.008 sessies in één keer tegen 23.989 als som per `hostname` (−0,1%, getest 29 november 2026). Het periodetotaal is leidend (besluit 29-11-2026).
- **Controle**: vraag een periodetotaal ook op zonder extra dimensies. Wijkt de som van de rijen meer dan 2% af, meld dat dan en gebruik het periodetotaal.

### E-mailverkeer herkennen
- E-mail = het kanaal **E-mail uit het blok Kanaalgroepering** (ingedeeld op `session_source_medium`: medium email, nieuwsbrief, mailarchieven en webmail) **plus** de sessies met `session_source_medium` = "(direct) / (none)" **en** `landing_page_plus_query_string` bevat "M_BT=". Gebruik GA4's eigen standaardkanaalgroep (`session_default_channel_group` = "Email") hier niet (besluit 29-11-2026). Reden: de tracking vanuit Selligent ging mis, waardoor klikken uit mailings als direct binnenkomen met M_BT= in de URL. Alleen op hostnames udenhout.nl en www.udenhout.nl.
- **Eén kanaal: E-mail** (besluit 26-11-2026). Vraag de twee delen apart op (dat is technisch nodig), tel ze bij elkaar op en rapporteer alleen het totaal, als "e-mail". Ze sluiten elkaar uit, dus optellen geeft geen dubbeltelling. Noem nergens in een analyse dat e-mail uit twee delen bestaat, ook niet in de verantwoording, de datakwaliteit of de acties: geen M_BT, geen Selligent-correctie, geen "e-mailkanaal" tegenover "direct", geen aantal of aandeel per deel en geen actie over de tagging van mailings. Voor de lezer is het gewoon e-mailverkeer.
- M_BT-sessies die GA4 aan een andere bron toeschrijft (google / cpc, google / organic …) tellen niet als e-mail. Noem ze niet.
- **Niet per mailing te splitsen.** M_BT is een code per ontvanger, geen code per mailing, en alleen het e-mailkanaal heeft een campagnenaam (`session_manual_campaign_name`; in 2026 vooral de automatische servicemelding). Splits e-mail daarom niet per mailing: de landingspagina laat zien waar een mailing naartoe linkte.
- Controle voor je eigen telling, nooit in een analyse noemen: in dertig dagen (oktober–november 2026) ongeveer 3.600 e-mailsessies, waarvan ongeveer 80% via M_BT.

### Lead-events per website
Dit is **de enige lijst** van lead-events; de blokken Algemeen, Maandrapport Jana en de regels hieronder verwijzen ernaar (besluit 29-11-2026). Kolom **Lead**: **ja** = telt als lead (bij "leads" zonder soort tellen alle ja-events), **apart** = geen lead, wel apart noemen als hij in de periode voorkomt, **nee** = telt niet en hoeft niet genoemd. De kolom **Soort** is het label in een uitsplitsing en de soort waarop je tegen een doel telt. Gecontroleerd in Windsor op 29 november 2026 (december 2025 t/m november 2026; udenhout.nl april t/m november 2026).

#### udenhout.nl (255949462), nieuwe meting vanaf april 2026
| Event | Soort | Lead | Noot |
|---|---|---|---|
| `generate_lead_proefrit` | proefrit | ja | |
| `generate_lead_offerte` | offerte | ja | |
| `generate_lead_zakelijk_offerte` | zakelijke lease | ja | telt bij een doel in offertes alleen mee als het doel over zakelijk gaat |
| `generate_lead_zakelijk_lease`, `generate_lead_leasecontact` | zakelijke lease | ja | `generate_lead_zakelijk_lease` vuurde april–november 2026 niet |
| `generate_lead_privatelease`, `generate_lead_private_lease` | private lease | ja | allebei optellen |
| `generate_lead_contact` | contact | ja | |
| `generate_lead_overige` | overig | ja | |
| `generate_lead_inruilwaarde` | inruil | ja | |
| `generate_lead_financiering` | financiering | ja | |
| `generate_lead_onderhoudsofferte` | onderhoud | ja | after sales |
| `generate_lead_verhuur` | verhuur | ja | |
| `generate_lead_werkplaats` | werkplaats | ja | vuurde oktober–november 2026 niet |
| `bedanktpagina_werkplaatsplanner` | werkplaatsafspraak | apart | een werkplaatsafspraak; veel groter dan de rest (27.677 events april–november 2026) |
| `generate_lead_HMODH` | "Houd me op de hoogte" | apart | een aanmelding om op de hoogte te blijven, geen proefrit- of offerteaanvraag |
| `generate_lead_nieuwsbrief` | nieuwsbrief | apart | aanmelding voor de nieuwsbrief |
| `generate_lead` (zonder achtervoegsel) | aanmelding | apart | een algemeen formulier (gecontroleerd 26 november 2026, juni 2025 t/m november 2026): /vacatures (sollicitaties), /broodjes (bestelformulier), /sinterklaasfeest (aanmelding feest) en één keer op een actiepagina. Sluit uit met `event_name` neq `generate_lead` |
| `generate_lead_vacature`, `generate_lead_snelsolliciteren` | werving | nee | sollicitaties; zie het blok Werving |
| `generate_lead_meeloopdagen` | meeloopdag | alleen bij meeloopdagen | aanmelding voor een meeloopdag (`/vacatures/meeloopdagen`). Telt als lead bij een campagne die over aanmeldingen voor meeloopdagen gaat (besluit 02-12-2026); in alle andere analyses werving, geen lead |

#### udenhout.nl, oude meting vóór april 2026 (gecontroleerd juni 2025 t/m maart 2026)
| Event | Soort | Lead |
|---|---|---|
| `generate_lead_proefrit_aanvraag` | proefrit | ja |
| `generate_lead_offerte_aanvraag` | offerte | ja |
| `generate_lead_private_lease`, `private_groeilease` | private lease | ja |
| `generate_lead_contactformulier`, `generate_lead_bel_me_terug` | contact | ja |
| `generate_lead_inruilen` | inruil | ja |
| `generate_lead_financieringsaanvraag` | financiering | ja |
| `offerte_onderhoud` | onderhoud | ja |
| `verhuur_aanvraag`, `verhuuractie_verzonden`, `verhuur_losse_formulieren` | verhuur | ja |
| `snelsolliciteren_verzonden`, `sollicitatie_verzonden` | werving | nee |

`offerte_onderhoud`, de verhuur-events en `private_groeilease` hebben geen "lead" in de naam: een filter op "lead" mist ze.

#### Porsche Centrum Brabant (306403800), Porsche Centrum Maastricht (306394313) en PGZ (405407306)
| Event | Soort | Lead | Noot |
|---|---|---|---|
| `generate_lead_proefrit` | Proefrit | ja | |
| `generate_lead_offerte` | Offerte | ja | PGZ vanaf 11 oktober 2026 |
| `generate_lead_contact` | Contactaanvraag | ja | |
| `generate_lead_info` | Meer informatie | ja | |
| `generate_lead_werkplaats`, `generate_lead_werkplaatsafspraak` | Werkplaatsafspraak | ja | |
| `generate_lead_financieren` | Financiering | ja | |
| `generate_lead_verzekeren` | Verzekering | ja | |
| `generate_lead`, `generate_lead_` (zonder soort) | Overig | ja | de oude meting: `generate_lead` alleen december 2025–januari 2026; `generate_lead_` vuurt in Maastricht nog |
| `leadformulier_productpage` | Overig | ja | oude meting, alleen Porsche, december 2025–januari 2026 (besluit 29-11-2026) |
| `generate_lead_vacature` | werving | nee | PGZ vanaf 27 mei 2026; zie het blok Werving |
| `generate_lead_nieuwsbrief`, `generate_lead_snelsolliciteren`, `generate_lead_meeloopdagen` | | nee | als ze ooit vuren |

#### Bentley Maastricht (435349999)
| Event | Soort | Lead | Noot |
|---|---|---|---|
| `Contactaanvraag` met `/caw-bedankt/offerte/` in `page_path` | Offerte | ja | t/m 29 september 2026 |
| `Contactaanvraag` zonder dat pad | | nee | daar staat ook een proefrit onder; telt niet mee |
| `generate_lead_offerte` | Offerte | ja | vanaf 20 oktober 2026 |
| `generate_lead_contact` | Contactaanvraag | ja | vanaf 21 oktober 2026 |
| `generate_lead_werkplaats` | Werkplaatsafspraak | ja | vanaf 21 oktober 2026 |

#### VELOO (381559171)
VELOO heeft **geen** `generate_lead`-events; tel deze key events (besluit 29-11-2026). Ze beginnen niet met `generate_lead`: vraag ze op met een `in`-filter op `event_name`.

| Event | Soort | Lead |
|---|---|---|
| `Info_aanvraag` | Meer informatie | ja |
| `Lease_aanvraag` | Lease | ja |
| `Lease_via_werk_aanvragen` | Lease via werkgever | ja |
| `purchase` | Webshopaankoop | ja |
| `Nieuwsbrief_inschrijving` | nieuwsbrief | apart |

#### Noten bij de tabel
- **Een nieuw event** dat hier niet staat en met `generate_lead` begint: tel het als ja met soort Overig en meld het in de datakwaliteit (Maandrapport: in de meetnotities), met een voorstel in `semantiekVoorstellen`.
- Alle lead-events en `bedanktpagina_werkplaatsplanner` zijn op udenhout.nl in GA4 als key event gemarkeerd (gecontroleerd november 2026). In april 2026 waren een deel van de nieuwe namen nog geen key event (ongeveer 240 events). Tel je met `is_conversion_event`, dan valt april 2026 iets lager uit. Tel over de wissel heen daarom op **eventnaam**, niet op de key-eventvlag.
- Op proefrit-, offerte-, private lease- en financieringsformulieren van udenhout.nl zitten de parameters `customevent_car_brand` en `customevent_car_model`: daarmee is te zien voor welk merk en model de lead was.
- De meting verschilt per periode (nieuwe tracking, nieuwe events). Speelt de datum waarop een event begon mee in een vergelijking, noem hem dan.
- `generate_lead_contact`, `generate_lead_overige`, `generate_lead_inruilwaarde` en `generate_lead_financiering` zijn autoleads (besluit 29-11-2026).

### Andere interessante events (udenhout.nl)
Geen leads, wel context (besluit 29-11-2026). Noem ze in de stap waar ze passen, bijv. "daarnaast 40 klikken op het telefoonnummer in sessies die op de campagnepagina begonnen". Tel ze met `event_count` op dezelfde manier als lead-events (`landing_page` × `event_name`) en tel ze nooit op bij de leads.

| Event | Wat het is | September–november 2026 |
|---|---|---|
| `click_telephone` | klik op een telefoonnummer | 3.634 |
| `click_whatsapp` | klik op WhatsApp | 228 |
| `click_email` | klik op een e-mailadres | 862 |
| `click_cta_vdp` | klik op de knop op een voorraadpagina | 3.552 |
| `click_stock_finder` | gebruik van de voorraadzoeker | 3.269 |
| `file_download` | download van een bestand (bijv. een brochure of prijslijst) | 509 |

Events voor een routebeschrijving of een gestart formulier meet udenhout.nl niet (gecontroleerd 29-11-2026).

### Leads tegen het doel (Campagne analyse)
Standaard komt het leadcijfer uit GA4 (zie Algemeen, "Leads bij een Campagne analyse"). Tel alleen de events van de soort uit het doel (kolom Soort in "Lead-events per website"), in sessies die op de campagnepagina('s) begonnen. Voor udenhout.nl:
- **proefritten**: `generate_lead_proefrit`;
- **offertes**: `generate_lead_offerte` (`generate_lead_zakelijk_offerte` alleen als het doel over zakelijk gaat);
- **private lease**: `generate_lead_privatelease` + `generate_lead_private_lease`;
- **zakelijke lease**: `generate_lead_zakelijk_lease` + `generate_lead_zakelijk_offerte` + `generate_lead_leasecontact`;
- **"leads" of geen soort (alle autoleads)**: alle events met Lead = ja in de tabel; de events met apart (`bedanktpagina_werkplaatsplanner`, `generate_lead_HMODH`, `generate_lead_nieuwsbrief`, `generate_lead`) noem je apart.
- **Andere websites**: dezelfde regel op hun eigen tabel (proefritten = soort Proefrit, offertes = soort Offerte, "leads" = alle ja-events).
- Vóór april 2026 heetten de events anders (`generate_lead_proefrit_aanvraag`, `generate_lead_offerte_aanvraag`): tel die mee als de periode daarvoor ligt.
Passen de parameters `customevent_car_brand` en `customevent_car_model` niet bij het merk en model uit de briefing, dan tellen ze niet mee; noem hoeveel events geen model hadden.

# Kanaalgroepering (GA4)

**Geldt voor:** alle opzetten (Maandrapport Jana: zie de uitzondering hieronder). Betaald en Organische vindbaarheid: onder andere het Maandrapport Kirsten.

### Wat dit blok is
De vaste kanaalindeling van websiteverkeer in GA4, voor **elke website van de groep** (besluiten 29-11-2026). Gebruik hem in elke analyse en rapportage die sessies, leads of andere GA4-cijfers per kanaal laat zien, met de namen precies zoals hieronder. Verzin geen eigen groepen en gebruik niet GA4's eigen standaardkanaalgroep (`session_default_channel_group`): die zet Gaspedaal bij Referral, Meta-advertenties met de plaatsing als medium bij Unassigned en Google en Bing samen bij Paid Search. Uitzondering: het **Maandrapport Jana** deelt in met `kanaalVoor` uit `lib/kpi2027/kanalen.ts` (de indeling van het dashboard), zoals de skill zegt.

Twee niveaus: een **GA4-kanaalgroep** en daaronder een **kanaal**. (Niet te verwarren met de Syntec-kanaalgroep in het blok Data leads.) Je deelt in op `session_source_medium` (bron / medium, hoofdletterongevoelig). Opgesteld op twaalf maanden verkeer (december 2025 t/m november 2026, 2,04 miljoen sessies, 600 verschillende bron/media); de top 20 per website is met de eigenaar nagelopen.

### De indeling
| GA4-kanaalgroep | Kanaal | Wat erin zit |
|---|---|---|
| Paid Search | Google Ads | google / cpc (Search, Performance Max, Demand Gen, Display en YouTube samen; niet uitsplitsen), google / paid, Google / Ads… |
| Paid Search | Microsoft Ads (Bing) | bing / cpc |
| Paid Social | Meta Ads | facebook / paid, fb / paid, ig / paid, meta / paid, l.facebook.com / paid, m.facebook.com / paid, facebook-… / paid, en een Meta-bron (facebook, fb, ig, instagram) met de plaatsing als medium (fb / Facebook_Mobile_Feed, ig / Instagram_Reels …) |
| Paid Social | LinkedIn Ads | linkedin / paid, linkedin / cpc |
| Paid portals | Gaspedaal | alles van Gaspedaal: gaspedaal.nl / referral, gaspedaal / app, ook met een ander medium |
| Paid portals | Overige autoportals | nl.jp.cars, autotrack, autoscout24 (.nl/.be/.com), marktplaats, 2dehands/2ememain, autowereld, viabovag, mobile.de, elferspot, finder.porsche.com, autouncle, nederlandmobiel en de regionale …mobiel.nl, autodealerzoeker, autokopen.nl, carkijker, trovit, autotrader, leasingscout, deleasegids, 0800autolease, verhuur.nl, fietsvergelijkers |
| Paid overig | Betaalde e-mail & leadpartners | optout / cpc (mailings van een leadpartner: actieshow, groeilease, voorjaarsshow …) |
| Paid overig | Display, programmatic & overig betaald | DPG / cpc, hurennl / cpc en elk ander betaald medium (cpc, ppc, cpm, cpv, display, paid) van een bron die hierboven niet staat |
| Search organisch | Google organisch | google / organic |
| Search organisch | Google Bedrijfsprofiel | gmb / organic, googlemijnbedrijf / vermelding, google_mijn_bedrijf / vermelding, gmb&… , maps.apple.com |
| Search organisch | Bing & Microsoft organisch | bing / organic, ntp.msn.com / referral (de nieuwe-tabbladpagina van Edge), msn.com, cn.bing.com |
| Search organisch | Overige zoekmachines | duckduckgo, ecosia, yahoo (ook nl.search.yahoo.com / referral en de andere landen), qwant, yandex, avg, search.brave.com, startpage, privacywall, kagi, syndicatedsearch.goog, search.google.com, google_jobs_apply / organic, en elk ander medium organic van een bron die geen AI-assistent is |
| Search organisch | Google Shopping (gratis vermeldingen) | google / product_sync (VELOO-webshop) |
| Social organisch | Facebook | facebook.com, m.facebook.com, l.facebook.com, lm.facebook.com / referral |
| Social organisch | Instagram | instagram.com, l.instagram.com / referral, ig / social, **linktr.ee / referral** (de link in de bio) |
| Social organisch | LinkedIn | linkedin.com, nl.linkedin.com, lnkd.in / referral |
| Social organisch | WhatsApp | whatsapp / social, web.whatsapp.com |
| Social organisch | YouTube | youtube.com, m.youtube.com / referral |
| Social organisch | Overige social | tiktok, snapchat, x/t.co, threads, reddit, pinterest, flipboard, quora, trustpilot, tripadvisor, bit.ly/tinyurl, en elk ander medium social |
| AI-assistenten | ChatGPT | chatgpt.com, met elk medium (ai-assistant, organic, referral, (not set) …) |
| AI-assistenten | Overige AI-assistenten | gemini, perplexity, copilot, claude.ai, mistral, en elk medium ai-assistant |
| E-mail | E-mail | medium email (Nieuwsbrief / email, SAPHybris / email, campaign / email, vwpfsmc / email, aftersales / email, shopify_email …), newsletter / …, mailarchieven en webmail (campaign-archive.com, mailchi.mp, outlook.live.com, mail.google.com, webmail…, mail.telenet.be …). **Eén kanaal**, ook voor mailings van de importeur. Op udenhout.nl ook de M_BT-regel uit het blok Google Analytics 4 |
| Direct & offline | Direct | (direct) / (none), en elk medium (none) |
| Direct & offline | QR-code & drukwerk | medium qr, flyer, leaflet of rt_scan, en bron qr (qr / auto, werkplaatsplanner / qr, Prijskaart / qr) |
| Merk & importeur | Werkplaatsplanners van de merken | werkplaats.volkswagen.nl, werkplaats.audi.nl, werkplaats.skoda.nl, werkplaats.seat.nl, werkplaats.vwbedrijfswagens.nl, werkplaats.cupraofficial.nl |
| Merk & importeur | Merk-, importeurs- en financiersites | volkswagen.nl, audi.nl, skoda.nl, seat.nl, cupraofficial.nl, vwbedrijfswagens.nl, porsche.com en de subdomeinen (behalve finder.porsche.com: portal), bentley, de fietsmerken (kalkhoff, urbanarrow, gazelle, pegasus, cube, bulls, flyer, simson …), abt-sportsline, auth.vwfs.com en vwpfs.nl |
| Verwijzingen | Eigen websites van de groep | udenhout.nl, udenhoutlease.nl, udenhoutprivatelease.nl, udenhout.shop, pgz.nl, porschecentrumbrabant.nl, porschecentrummaastricht.nl, bentley-maastricht.nl, veloo.nl, nieuws.veloo.nl, tb.nl en de andere TB-sites, eigen actiesites (udenhout.a2e-tronpreview.nl …) |
| Verwijzingen | Deal- en communitysites | nl.pepper.com (onbetaald, ook al is het een dealsite), gathering.tweakers.net, merk- en autoforums (porscheforum, audiforum, skodaforum, porsche-club-holland) |
| Verwijzingen | Startpagina's | startpagina.nl en de subdomeinen (startgoogle.startpagina.nl …), kadaza, symbaloo: onbetaalde linkpagina's |
| Verwijzingen | Vacaturesites | onze-jobs, indeed, nationale/automotive vacaturebank, stagemarkt, leerbanenmarkt, uw-stad-werkt, jobleads, vacatures.roc, recruitee, carerix, bullhorn |
| Verwijzingen | Overige verwijzingen | al het andere met medium referral: verzekeraars en schadeherstel (schadegarant, glasgarant, centraal beheer, interpolis), bovag.nl, lokale sites |
| Intern & test | Intern & test | het kantoornetwerk (192.168.200.1:1000 / referral en andere IP-adressen), SharePoint, Teams, Office (officeapps), SaySimple, Trengo, Salesforce (lightning.force.com), Realworks, Asana, Atlassian, Canva, beheeromgevingen (adsmanager.facebook.com, ads.google.com, admin.shopify.com, shopify.com, admin.gaspedaal.nl, adverteren.autotelexpro.nl), betaalpagina's (payment-links.mollie.com, ideal.ing.nl), e-mailbouwers (app.getbee.io, app.reloadify.com), staging en test (vdu.acc10.steets.nl, *.test, *.loc), mailscanners en Google-advertentieframes (safeframe.googlesyndication.com, doubleclick) |
| Onbekend | Onbekend | (not set), (data not available), leeg. Niet raden: ook al is (data not available) vermoedelijk Google Ads, het blijft Onbekend |

### Volgorde van de regels (de eerste die past, wint)
1. Leeg, (not set) of (data not available) → Onbekend.
2. Medium qr, flyer, leaflet, rt_scan of bron qr → QR-code & drukwerk.
3. Autoportal (lijst hierboven), met **elk medium**, ook cpc of paid → Paid portals (Gaspedaal of Overige autoportals). Volgens de eigenaar is al het portalverkeer betaald, behalve Pepper (besluit 29-11-2026: portals vóór betaald medium).
4. Betaald medium (cpc, ppc, cpm, cpv, display, iets met paid, of een medium dat met "ads" begint): google → Google Ads; bing → Microsoft Ads; Meta-bron → Meta Ads; linkedin → LinkedIn Ads; optout → Betaalde e-mail & leadpartners; anders → Display, programmatic & overig betaald. Een Meta-bron met een medium dat geen referral, social, organic of email is, is ook Meta Ads (de plaatsingsnamen).
5. Medium email, bron newsletter/nieuwsbrief, mailarchief of webmail → E-mail.
6. AI-assistent (bron of medium ai-assistant) → AI-assistenten, vóór organisch: chatgpt.com / organic is geen zoekmachine.
7. Alleen op udenhout.nl: (direct) / (none) met "M_BT=" in `landing_page_plus_query_string` → E-mail (de regel uit het blok Google Analytics 4).
8. (direct) of medium (none) → Direct.
9. Google Bedrijfsprofiel → Search organisch › Google Bedrijfsprofiel.
10. Medium social, of een socialmediabron (facebook, instagram, ig, linkedin, lnkd.in, linktr.ee, whatsapp, youtube en de andere uit de tabel) met medium social, referral of **organic** → Social organisch, per platform (besluit 29-11-2026: social vóór zoekmachine, dus ig / organic is Instagram).
11. Zoekmachine of medium organic → Search organisch (google / product_sync → Google Shopping).
12. Vacaturesite → Vacaturesites; intern of test → Intern & test; eigen site → Eigen websites; werkplaatsplanner → Werkplaatsplanners; merk-, importeurs- of financiersite → Merk-, importeurs- en financiersites; Pepper, Tweakers of een forum → Deal- en communitysites; startpagina, kadaza of symbaloo → Startpagina's.
13. Al het andere → Verwijzingen › Overige verwijzingen.

### Regels bij het gebruik
- **Intern & test telt mee in het totaal** van de website, maar staat apart, zodat kantoorverkeer niet als verwijzing leest (besluit). Zeg in een analyse niet dat het "uitgesloten" is.
- **E-mail is één kanaal**, ook als een mailing van de importeur komt (SAPHybris bij Porsche, campaign / email bij Bentley). Op udenhout.nl tel je de directe sessies met M_BT= in de landingspagina erbij, zoals het blok Google Analytics 4 zegt; die verschuiven van Direct naar E-mail en het totaal blijft gelijk.
- **Google Ads is één kanaal.** Splits google / cpc niet op naar campagnetype in een kanaaloverzicht; per campagnetype kijk je in Google Ads zelf (blok Google Ads).
- **Paid portals** zijn betaald, maar de kosten staan niet in een advertentieaccount: ze komen uit `lead_kanaalkosten` (blok Extra kanaalkosten); bij een campagne-analyse van Van den Udenhout tellen ze mee in de kosten, bij een rapportage alleen als de prompt erom vraagt.
- Een kanaal zonder sessies in de periode laat je weg. Kanalen met heel weinig sessies mag je in een tabel samenvoegen tot "Overig binnen <GA4-kanaalgroep>", nooit over GA4-kanaalgroepen heen.
- Kom je een bron/medium tegen die nergens past en meer dan 1% van de sessies heeft, deel hem dan volgens de regels in en noem hem in de datakwaliteit, met een voorstel in `semantiekVoorstellen`.

### Betaald of onbetaald (besluit 30-11-2026)
Elke GA4-kanaalgroep is betaald of onbetaald. Gebruikt voor het **aandeel betaald verkeer** (Maandrapport Kirsten) en voor elke analyse die betaald tegen onbetaald verkeer zet.
| GA4-kanaalgroep | Betaald |
|---|---|
| Paid Search, Paid Social, Paid portals, Paid overig | **ja** |
| Search organisch, Social organisch, AI-assistenten, E-mail, Direct & offline, Merk & importeur, Verwijzingen, Intern & test, Onbekend | nee |
- **Aandeel betaald verkeer** = sessies in de betaalde kanaalgroepen ÷ **alle** sessies van de website (dezelfde noemer als het aantal bezoeken, dus ook Intern & test en Onbekend). Over meer maanden of websites gewogen: Σ betaald ÷ Σ sessies.
- Onbekend telt als onbetaald: niet raden, ook al is (data not available) vaak Google Ads.

### Organische vindbaarheid (besluit 30-11-2026)
Sessies die we niet betalen en die binnenkomen doordat iemand ons zocht en vond. **Telt mee**: Search organisch (alle kanalen: Google organisch, Google Bedrijfsprofiel, Bing & Microsoft organisch, Overige zoekmachines, Google Shopping), AI-assistenten (ChatGPT, Overige AI-assistenten), Verwijzingen › Deal- en communitysites (Pepper, Tweakers, forums) en Verwijzingen › Startpagina's. **Telt niet mee**: alle betaalde kanaalgroepen (ook de autoportals: altijd betaald), Social organisch, E-mail, Direct & offline, Merk & importeur, Vacaturesites, Eigen websites, Overige verwijzingen, Intern & test en Onbekend.

### Betaald en organisch tellen in Windsor
Dezelfde regels staan als code in `lib/marketingAnalyse/cmoRapport.ts` (`isBetaald`, `isOrganischVindbaar`, getest) en als Windsor-filter (`windsorFilter("betaald")` en `windsorFilter("organisch")`, op `session_source_medium`; Windsor's `contains` is hoofdletterongevoelig, getest 30-11-2026). Windsor geeft met dat filter één rij per bron/medium terug: tel de rijen per maand en property zelf op. Pas je hierboven een lijst aan (een nieuwe autoportal, zoekmachine of AI-assistent), pas dan ook die lijsten in de code en de test aan.

### Welke websites (GA4-properties in Windsor)
- **In gebruik**: udenhout.nl (255949462), www.porschecentrumbrabant.nl (306403800), www.porschecentrummaastricht.nl (306394313), www.pgz.nl (405407306), PON Bentley Maastricht (435349999), www.veloo.nl (381559171). Hostregels per website: zie Algemeen.
- **Klein, alleen als de vraag erover gaat**: Udenhoutlease.nl (344604643, gestopt eind maart 2026), www.udenhout.shop (371078499), www.udenhoutprivatelease.nl (251676153), Kalkhoff fietsen (404775128). Dezelfde indeling.
- **Niet gebruiken**: "JP.cars clicks" (469094476) meet alleen www.porschecentrumbrabant.nl, een tweede meting van dezelfde site (dubbeltelling); "Porsche Centrum Brabant (inactief)" (442472211); en zonder verkeer in de afgelopen twaalf maanden: https://www.udenhout.nl - Data property (404784989), vdu-site (414100849), veloo-117e7 (414107852), BIC Bedrijfswagen Inbouw Centrum (348203200).

### Ter controle: aandeel sessies per GA4-kanaalgroep (december 2025 t/m november 2026)
- udenhout.nl (1,33 mln): Paid Search 45%, Paid portals 17%, Search organisch 16%, Direct & offline 12%, Paid Social 4%, Merk & importeur 2%, Onbekend 2%, Verwijzingen 1%, Intern & test 1%, E-mail 1% (zonder de M_BT-regel), Social organisch 0,5%.
- Porsche Centrum Brabant (279.000): Search organisch 29%, Paid Social 25%, Paid Search 15%, Direct & offline 11%, Paid portals 9%, Onbekend 6%, Social organisch 3%.
- Porsche Centrum Maastricht (125.000): Search organisch 31%, Paid Social 29%, Paid Search 15%, Direct & offline 12%, Paid portals 10%, Social organisch 2%.
- Bentley Maastricht (84.000): Paid Social 63%, Paid Search 16%, Search organisch 8%, Direct & offline 7%, Paid portals 3%, Onbekend 1,5%, E-mail 1%.
- VELOO (132.000): Paid Search 49%, Onbekend 16%, Search organisch 15%, Paid Social 9%, Direct & offline 7%, E-mail 1%, Verwijzingen 1%.
- PGZ (18.500): Search organisch 34%, Paid portals 27%, Direct & offline 20%, Paid Social 6%, Paid Search 5%, Verwijzingen 2,5%, Onbekend 2%, Social organisch 2%.
Wijkt een periode sterk af van dit beeld, kijk dan eerst of de indeling klopt voordat je het verschil verklaart.

# Data leads (Syntec)

**Geldt voor:** alle opzetten, alleen bij Van den Udenhout.

### Wat de tabel is
- `marketing_analyse_leads`: de nachtelijke kopie van het sheet-tabblad "Data leads" (Syntec), **alleen van toepassing op Van den Udenhout**.
- Zeven kolommen, 1-op-1 zoals in de sheet: Kanaal, Ordersoort, Onderwerp, Kanaalgroep, Merk, Model, Aangelegd. Alleen de laatste 365 dagen; rijen met "FW:" in Onderwerp zijn er al uit.
- Eén rij is één lead, geteld op Aangelegd. De sheet loopt een à twee dagen achter.

### Welke Syntec-leads tellen (Campagne analyse)
- Alleen als het doel in de briefing expliciet zegt dat het uit Syntec komt; anders komt het leadcijfer uit GA4 (zie Algemeen, "Leads bij een Campagne analyse").
- Dan telt een lead alleen als **Syntec-kanaalgroep = "Internet"** én **Kanaal of Onderwerp "udenhout.nl" bevat** (hoofdletterongevoelig). Dat zijn de websiteleads van udenhout.nl. Leads via merksites (Volkswagen.nl, Audi.nl …), portals (Autoscout24, ViaBOVAG …), WhatsApp of de showroom tellen niet.
- De view **`marketing_analyse_leads_website`** past die voorwaarde toe en heeft een kolom **soort**. Tel altijd daarin, filter op merk, model, periode (`aangelegd_op`) en soort.
- Ter vergelijking (laatste 365 dagen, november 2026): 38.296 leads in de kopie, waarvan 7.217 websiteleads van udenhout.nl, waarvan 2.236 proefritten. In de praktijk staat "Udenhout.nl" in Kanaal ("Udenhout.nl", "Udenhout.nl proefritaanv.", "Udenhout.nl offerteaanv." …); in Onderwerp kwam het in dat jaar niet voor.

### Overzicht van alle leads (altijd)
- Tel het totaal in de view **`marketing_analyse_leads_soort`**: alle leads uit de kopie met de kolommen **soort** (zelfde regel als hieronder), **internet** (Syntec-kanaalgroep "Internet"), **website** (Internet én udenhout.nl, gelijk aan de view `marketing_analyse_leads_website`) en **`kanaalgroep_naam`** ("Geen kanaalgroep" als hij leeg is). Filter op merk, model en periode (`aangelegd_op`).
- Laat zien: alle leads; Internet tegen offline (offline per Syntec-kanaalgroep); Internet per soort; en daarvan de websiteleads.
- Ter vergelijking (laatste 365 dagen, 25 november 2026): 38.296 leads, waarvan 14.581 Internet (7.217 websiteleads van udenhout.nl) en offline 21.714 Showroom, 946 Acquisitie, 654 Mail, 400 Telefoon en 1 zonder kanaalgroep. Internet per soort: overig 6.319, proefrit 3.219, offerte 2.706, private lease 1.754, inruil 583. Van de websiteleads: offerte 2.619, proefrit 2.236, private lease 1.511, overig 638, inruil 213.
- Bij Internet is overig groot omdat merksites en portals (Volkswagen.nl, Autoscout24, Gaspedaal …) vaak niet zeggen wat voor aanvraag het is. Noem dan de grootste kanalen.

### Internetleads in het overzicht (`leadsInternet`)
- Besluit 27-11-2026. Tel in de view **`marketing_analyse_leads_soort`** de leads met **internet = true** (Syntec-kanaalgroep "Internet"), voor merk, modellen en periode (`aangelegd_op`). Alle kanalen binnen Internet tellen: udenhout.nl, merksites (Volkswagen.nl, Audi.nl …) en portals (Autoscout24, Gaspedaal …). Dat is ruimer dan de websiteleads van het leadcijfer tegen het doel.
- De soort volgt de briefing (kolom soort): noemt het doel of de omschrijving een soort, dan alleen die soort; anders alle soorten. Zeg in `leadsInternetSoort` wat je telde ("proefritten", "alle soorten").
- Alleen met een merk en minstens één model in de briefing; anders null en een regel in de datakwaliteit. Bij meer bedrijven alleen het deel Van den Udenhout.

### De kolommen
- **Kanaal**: waar de lead binnenkwam ("Udenhout.nl", "Udenhout.nl proefritaanv.", "Volkswagen.nl", "CST" …). Tot april 2026 had elk formulier van udenhout.nl een eigen kanaal; sindsdien komt alles binnen onder "Udenhout.nl" en zegt Onderwerp wat het is.
- **Kanaalgroep** (de Syntec-kanaalgroep; heeft niets te maken met de GA4-kanaalgroep uit het blok Kanaalgroepering): "Internet" = online lead; Showroom, Acquisitie, Mail en Telefoon = offline.
- **Merk / Model**: het model staat op veel manieren geschreven ("A2", "A2 e-tron", "AUDI A2 E-TRON"). Zoek breed op het model, maar laat de modelnaam **beginnen met** de gezochte naam (model ilike 'A2%', niet ilike '%a2%'): 'A3 (A2)' is anders een valse treffer voor de Audi A2. Controleer het merk en noem welke modelwaarden je meetelt.
- **Ordersoort**: Nieuw of Gebruikt.
- **Onderwerp**: de omschrijving van de aanvraag ("Proefrit aanvraag", "Offerte private lease" …).

### Soort lead (kolom soort in de view)
Uit Onderwerp en Kanaal samen, in deze volgorde (de eerste die past):
1. bevat "proefrit" → **proefrit**;
2. bevat "private lease" of "privatelease" → **private lease**;
3. bevat "offerte" → **offerte**;
4. bevat "inruil" → **inruil**;
5. anders → **overig** (contact, bel-me-terug, chat en dergelijke).
Gecontroleerd in november 2026: dit klopt voor 99,9% met de kolom Lead type in Syntec. Een doel in "leads" zonder soort telt alle soorten.

# Syntec orders

**Geldt voor:** alle opzetten, alleen bij Van den Udenhout.

### Wat de tabel is
- `marketing_analyse_orders` (bron **Syntec orders**): de nachtelijke kopie van het sheet-tabblad "Data orders" (Syntec), **alleen van toepassing op Van den Udenhout**.
- Vijf kolommen, 1-op-1 zoals in de sheet: Ordersoort, Klantgroep, Merk, Model, Orderdatum (plus `orderdatum_op` als datum). Alleen de laatste 365 dagen.
- **Eén rij is één verkochte auto**, geteld op Orderdatum (een datum zonder tijd). Twee gelijke rijen zijn twee auto's.
- De sheet begint op 1 januari 2026 en loopt achter: op 25 november 2026 was de laatste orderdatum 14 november. Controleer altijd max(`orderdatum_op`) en meld tot wanneer de orders lopen. Een recente week ziet er daardoor lager uit dan hij is.
- Ter vergelijking (1 januari t/m 14 november 2026): 12.926 orders, waarvan 8.134 Nieuw, 3.080 Gebruikt en 1.712 Handel.

### Welke orders tellen (Campagne analyse)
- **De briefing bepaalt welke orders tellen** (besluit 27-11-2026). Zegt de briefing (doel of omschrijving) er niets over, dan tellen **alle klantgroepen** van Ordersoort **Nieuw én Gebruikt**: tel in de view **`marketing_analyse_orders_klant`** (kolom **`klantgroep_naam`**, "Geen klantgroep" als de klantgroep leeg is), gefilterd op merk, model en periode (`orderdatum_op`).
- Noemt de briefing een deel (een ordertype, bepaalde klantgroepen, alleen Nieuw of alleen Gebruikt), tel dan alleen dat deel. Zoek de klantgroepen op in de verdeling hieronder. Twijfel je welke klantgroepen de briefing bedoelt, tel dan ruim en noem welke klantgroepen je meetelde.
- **Handel** (1.712 in 2026) is geen verkoop aan een klant en heeft bijna nooit een klantgroep. Hij staat niet in de view en telt alleen als de briefing erom vraagt; noem hem anders hoogstens apart, uit `marketing_analyse_orders`.
- Zeg in de kerncijfers (`ordersSoort`, bijv. "alle orders, nieuw en gebruikt" of "koop particulier, nieuw") en in de stap Orders in Syntec welke orders je telde.

### Welke orders tellen: de verdeling (om de briefing te lezen)
Alle klantgroepen per ordertype, met het aantal orders Nieuw / Gebruikt van 1 januari t/m 14 november 2026 (alle merken). Standaard tellen ze allemaal mee; de briefing kan het beperken.
- **Koop particulier**: Koop Particulier (BM) 1.115 / 2.037; Cupra - BM ovg Particulier 151 / 2; PARTICULIER_TB – / 10.
- **Koop zakelijk**: Koop Zakelijk (BM) 888 / 502; Cupra - BM ovg Zakelijk 111 / –; BEDRIJF_TB – / 1.
- **Private lease**: Private Groeilease 925 / 2; Private lease 353 / 7; Cupra - Dealer Lease - Private Lease 41 / –; Cupra - Uni Lease - Private Lease 1 / –.
- **Zakelijke lease**: Dealer Lease 1.932 / 166; Lease 980 / 20; Occasion-Lease – / 192; Cupra - Uni Lease - Zakelijk 194 / –; Cupra - Dealer Lease - Zakelijk 181 / 1; Restmarge Dealer Lease 40 / –; Dealerlease Zakelijk_TB – / 1.
- **Verhuur (Rent)**: Rent 409 / 52; Rentals ext 15 / –.
- **Demo**: Demo 200 / 75.
- **Overig**: Restmarge deal 503 / –; Cupra - Euromobi - Koop 69 / –; Centrale Bestelling 1 / –; Geen klantgroep 25 / 8.
- **Klantgroep Handel** (bij Ordersoort Gebruikt): – / 4. Telt standaard mee, want hij staat in de view; Ordersoort Handel (1.712) niet.
- Een klantgroep die hier niet staat (nieuw in Syntec): tel hem standaard mee, deel hem in bij het ordertype dat het best past en meld hem in de datakwaliteit.
- Zie Algemeen, "Orders bij een Campagne analyse", voor de regels: alleen Van den Udenhout, nooit in het leadcijfer, geen koppeling met leads.

### Klantgroep (altijd uitsplitsen)
- De uitsplitsing per klantgroep staat **altijd** in de analyse als er orders in voorkomen: een tabel met per klantgroep het aantal en het aandeel, met een totaalregel, en daarnaast Nieuw en Gebruikt.
- Noem de klantgroepen letterlijk zoals in Syntec. Voeg je ze samen (bijv. alle leasevormen), zeg dan welke klantgroepen je samenvoegt; de letterlijke tabel blijft staan.
- Nieuw en Gebruikt samen, 1 januari t/m 14 november 2026, **zonder** de Cupra-klantgroepen (751, zie de volgende regel; met Cupra samen 11.214): Koop Particulier (BM) 3.152; Dealer Lease 2.098; Koop Zakelijk (BM) 1.390; Lease 1.000; Private Groeilease 927; Restmarge deal 503; Rent 461; Private lease 360; Demo 275; Occasion-Lease 192; Restmarge Dealer Lease 40; Rentals ext 15; Geen klantgroep 33; kleine groepen (PARTICULIER_TB, Handel, BEDRIJF_TB, Dealerlease Zakelijk_TB, Centrale Bestelling) samen 17.
- De klantgroepen die met "Cupra - " beginnen (Uni Lease - Zakelijk, Dealer Lease - Zakelijk, BM ovg Particulier, BM ovg Zakelijk, Euromobi - Koop, Dealer Lease - Private Lease, Uni Lease - Private Lease; samen 751) horen allemaal bij CUPRA. CUPRA heeft dus eigen klantgroepen naast de algemene.
- Gebruikt verkoopt vooral als Koop Particulier (BM) (2.037 van 3.080); Nieuw verdeelt zich over veel lease- en koopvormen.

### Ordertype (altijd een totaal met uitsplitsing)
- Tel het totaal van **alle orders** in de view **`marketing_analyse_orders_type`**: alle orders uit de kopie (ook Handel en verhuur) met de kolom **ordertype** en de vlag **klantorder** (Nieuw of Gebruikt). Filter op merk, model en periode (`orderdatum_op`).
- Indeling (Handel op ordersoort, de rest op klantgroep):
  - **Koop particulier**: Koop Particulier (BM), Cupra - BM ovg Particulier, PARTICULIER_TB;
  - **Koop zakelijk**: Koop Zakelijk (BM), Cupra - BM ovg Zakelijk, BEDRIJF_TB;
  - **Private lease**: Private lease, Private Groeilease, Cupra - Dealer Lease - Private Lease, Cupra - Uni Lease - Private Lease;
  - **Zakelijke lease**: Dealer Lease, Lease, Occasion-Lease, Restmarge Dealer Lease, Cupra - Uni Lease - Zakelijk, Cupra - Dealer Lease - Zakelijk, Dealerlease Zakelijk_TB;
  - **Verhuur (Rent)**: Rent, Rentals ext;
  - **Demo**: Demo;
  - **Handel**: Ordersoort Handel (of klantgroep Handel);
  - **Overig**: Restmarge deal, Centrale Bestelling, Cupra - Euromobi - Koop en een lege klantgroep.
- "Dealer Lease" is zakelijke lease (leasemaatschappij via de dealer). Klopt dat voor een campagne niet, zeg dat en laat de klantgroepentabel het detail geven.
- **Verhuur (Rent) noem je altijd apart**: dat zijn auto's voor de eigen verhuurvloot of een verhuurder, geen verkoop aan een eindklant. Ze staan wel in `marketing_analyse_orders_klant` (Ordersoort Nieuw); tel ze daar mee in het klanttotaal maar zeg hoeveel het er waren.
- Ter vergelijking (1 januari t/m 14 november 2026, alle merken): 12.926 orders: zakelijke lease 3.707, koop particulier 3.315, handel 1.716, koop zakelijk 1.502, private lease 1.329, overig 606, verhuur (Rent) 476, demo 275.

### De kolommen
- **Ordersoort**: Nieuw, Gebruikt of Handel.
- **Klantgroep**: aan welke klantgroep de auto is verkocht (zie hierboven).
- **Merk**: de eigen merken staan netjes (Volkswagen, Škoda, Audi, CUPRA, Volkswagen Bedrijfswagens, SEAT, Porsche); andere merken in hoofdletters (FORD, TOYOTA …), vooral bij Gebruikt en Handel. "Onbekend", "Y" en "P" zijn opvulwaarden.
- **Model**: staat op veel manieren geschreven ("Polo (6)", "up! (2) GP", "ID. Buzz"). Een model kan in de orders anders heten dan in de leads en de campagne: de Audi A2 e-tron staat in de orders als "A2 e-tron (A1)". Zoek breed op het model, maar laat de modelnaam **beginnen met** de gezochte naam (model ilike 'A2%', niet ilike '%a2%'): 'A3 (A2)' en 'A3 Sportback (A2)' zijn anders een valse treffer voor de Audi A2. Controleer het merk en noem welke modelwaarden je meetelt.
- **Orderdatum**: de datum van de order, zonder tijd.
- Niet in de kopie (bewust): Brandstof, Uitvoering, de weeknummers, Autoline Magic en Campagnes. De kolom Campagnes is een formule in de sheet en zegt niet welke campagne de verkoop bracht.

# Extra kanaalkosten

**Geldt voor:** alle opzetten; bij een Campagne analyse alleen als Van den Udenhout in de briefing staat.

- Tabel `dataloket.lead_kanaalkosten`: maandkosten per GA4-sessiebron/medium die niet in de advertentieaccounts staan (bijv. gaspedaal.nl / referral, gaspedaal / app, bing / cpc, DPG / cpc, optout / cpc). Maand = eerste dag van de maand. De bedragen worden ingevuld in de Kostenverdeling op Online leads en horen bij **udenhout.nl** (GA4-property 255949462); de tabel heeft geen kolom voor het bedrijf.
- Verdeling over sessies: kosten per sessie = maandbedrag ÷ alle sessies van die bron/medium in die maand op udenhout.nl. Campagnekosten = Σ kosten per sessie × sessies van die bron/medium op de campagnepagina('s) binnen de periode. Een maand die maar deels in de periode valt: alle sessies van de hele maand in de noemer, alleen de campagnesessies binnen de periode in de teller.
- Lopende maand: het maandbedrag naar rato van de verstreken dagen (t/m gisteren), gedeeld door de sessies t/m gisteren.
- Bron/medium exact zoals GA4 `session_source_medium` hem levert; geen bedrag of geen sessies = geen kosten.
- **Campagne analyse** (besluit van de eigenaar, 2 december 2026; daarvóór telden ze niet mee): de kosten van een campagne zijn de mediakosten plus deze extra kanaalkosten, en samen staan ze tegen het budget. Kerncijfers: `kosten` = totaal, `mediakosten` = Google Ads + Meta Ads + LinkedIn Ads, `kanaalkosten` = deze kosten (0 als er geen waren). Kosten per klik en per 1.000 vertoningen rekenen alleen met de mediakosten; kosten per sessie en per lead met het totaal.
- Andere bedrijven (Porsche, PGZ, Bentley, VELOO …): geen extra kanaalkosten, want de tabel gaat over udenhout.nl. Laat `kanaalkosten` dan weg.
- **Rapportage**: alleen als de prompt erom vraagt, en dan apart genoemd naast de mediakosten.

# Benchmarks

**Geldt voor:** de opzet Campagne analyse en de opzetten HRM VDU en HRM PGZ (alleen de werving-benchmarks); niet de maand- en kwartaalrapporten (besluit 04-12-2026).

### Waar ze staan
- Tabel `dataloket.marketing_analyse_benchmarks`: één regel per bedrijf × bron × soort × subtype × metric, met `aantal`, `mediaan`, `p25`, `p75`, `min`, `max`, `gemiddelde`, `groep_tekst` en de periode. De runs staan in `dataloket.marketing_analyse_benchmark_runs`.
- De eigenaar vult de tabel in een chat met de skill `benchmark-cijfers-ophalen`: 12 volle maanden, alle bedrijven, per bron. Er staat geen ruwe data in, alleen de verdeling.
- Een Campagne analyse haalt **geen historie** op: lees de tabel één keer.

### Bedrijven
- Elk bedrijf staat op zichzelf. Van den Udenhout zit altijd alleen (Audi Sport en Instra horen erbij).
- Alleen Porsche Centrum Brabant en Porsche Centrum Maastricht worden ook samen berekend: `bedrijf` = 'Porsche Brabant en Maastricht'. Er is geen stap "alle bedrijven".

### Soort campagne
- actie, werving, branding, always-on, after-sales, verhuur, overig (`soortVanCampagne` in `lib/benchmarks/indeling.ts`, op de campagnenaam). **Werving wint altijd** (een werkplaatsvacature is werving, de werkplaatscampagne van Porsche after sales); daarna verhuur, after sales, branding, actie, always-on. Een HRM-rapport (HRM VDU, HRM PGZ) is altijd werving.
- Organische posts: werving, actie of overig, op de tekst van de post (minder zeker dan bij advertenties).
- Subtype: Google Ads het campagnetype (Search, Pmax, Demand Gen, Display); posts het posttype (Reel, Carrousel, Video, Afbeelding). `subtype` = '' is de hele soort.

### Welke benchmark
- Kies per bron × metric het eerste niveau met **minstens 5** items: bedrijf × subtype, dan bedrijf, dan (alleen bij Porsche) Porsche Brabant en Maastricht × subtype, dan Porsche samen. Heeft geen niveau er 5, neem dan het meest specifieke met minstens 1: noem de cijfers met het aantal, **zonder oordeel**.
- Alleen vergelijken bij precies dezelfde teller en noemer: CTR van Meta op linkklikken is `meta_ads.ctr_link`, op alle klikken `meta_ads.ctr_alle`. Eén CTR over alle platforms samen heeft geen benchmark. Frequentie krijgt nooit een oordeel.
- Oordeel: beter dan p75 (of lager dan p25 waar lager beter is) = goed; binnen p25–p75 = gemiddeld; anders aandachtspunt.
- Zet bij het kerncijfer `metric` ("meta_ads.ctr_link"), bij het resultaat `soort`, en in `bronnen` de datum en periode van de run. Een run ouder dan 45 dagen, of geen benchmark voor een bron: meld het in de datakwaliteit.

# Werving (HRM VDU en HRM PGZ) — *niet bij Campagne analyse*

**Geldt voor:** alleen de opzet HRM VDU. Ook: alleen de opzet HRM PGZ. Ook: alleen de opzet HRM campagne.

### Twee weekrapporten: HRM VDU en HRM PGZ (besluit 08-12-2026)
Sinds 8 december 2026 is werving twee aparte weekrapporten, elk met dezelfde opzet; de oude opzet HRM campagne (één maandrapport voor de hele groep) is niet meer actief.
- **HRM VDU**: Van den Udenhout, Instra, Caromi en VELOO. Meta "Van den Udenhout" (met de Instra- en Caromi-campagnes) en Meta "Veloo"; Google Ads "Udenhout". Sollicitaties: udenhout.nl; veloo.nl meet ze niet.
- **HRM PGZ**: Porsche Groep Zuid (Porsche Centrum Brabant en PGZ samen), Porsche Centrum Maastricht, Bentley Maastricht en PGZ. Meta "Porsche Groep Zuid", "Porsche centrum Maastricht", "Bentley Maastricht" en "PGZ"; Google Ads "Porsche Centrum Brabant B.V." en 383-831-5062 (Maastricht). Sollicitaties: pgz.nl; de Porsche-sites en Bentley meten ze niet.
- Een rapport toont nooit cijfers van het andere bedrijf, ook niet als vergelijking of in een totaalregel "groep".

### Wat telt als wervingscampagne
- Een campagne is werving als de naam "Vacature" of "Vacatures", "Werving" of "Meeloopdag" bevat, of begint met "LL14--" (hoofdletters tellen niet). Zo heten ze in Meta Ads ("4. Vacatures - Werkplaats - Leads") en Google Ads ("T | Vacature - Monteur", "T | Vacatures - Techniek").
- **Geen werving**: after sales campagnes met "Werkplaats" in de naam maar zonder Vacature, zoals "3. Acties - Werkplaatscampagne - 2026" (Porsche).
- LinkedIn Ads draaide in 2026 geen werving. Kijk het toch elke keer na en zeg het als er een wervingscampagne bijkomt.

### Welk bedrijf (besluit 25-11-2026)
- Meta "Van den Udenhout" (69324444) en Google Ads "Udenhout" (210-769-6929): **Van den Udenhout**. Uitzondering: een campagne met "Instra" in de naam is **Instra**, met "Caromi" in de naam is **Caromi**. Die werven via het Meta-account van Van den Udenhout. Caromi is alleen bij werving een eigen regel: het staat niet in de lijst met bedrijven en heeft geen eigen accounts.
- Meta "Porsche Groep Zuid" (293327521823561) en Google Ads "Porsche Centrum Brabant B.V." (846-005-3447): een eigen regel **Porsche Groep Zuid**, voor Porsche Centrum Brabant en PGZ samen. Niet per campagne verdelen, ook niet als PCB of PGZ in de naam staat. Dit is een **uitzondering voor werving**: in alle andere analyses horen deze accounts volledig bij Porsche Centrum Brabant (zie Algemeen).
- Meta "Porsche centrum Maastricht" (315013592825616) en Google Ads 383-831-5062: **Porsche Centrum Maastricht**.
- Meta "Veloo" (1662865740824278): **VELOO**. Meta "Bentley Maastricht" (192180818785600): **Bentley Maastricht**.
- Meta "PGZ" (744220736319839): **PGZ**. In 2026 draaide hier geen werving.

### Leads via social media
- Leadcijfer = Meta `actions_lead` van de wervingscampagnes. Splits uit in `actions_onsite_conversion_lead_grouped` (leadformulier of Messenger in Facebook en Instagram) en `actions_offsite_conversion_fb_pixel_lead` (pixel op de website). Die twee tellen op tot `actions_lead`.
- Een lead is interesse, geen sollicitatie. Wat HR ermee doet (gesprek, aanname) staat niet in Windsor; schrijf "leads", nooit "sollicitanten".
- Google Ads levert geen leads. Gebruik de conversies van de Google-vacaturecampagnes niet: Van den Udenhout telt sollicitaties daar niet als conversie.
- Kosten per lead = Meta-uitgaven ÷ Meta-leads over dezelfde periode, nooit met Google-uitgaven erbij.

### Sollicitaties op de website (GA4)
- Sollicitatie = event `generate_lead_vacature`, geteld met `event_count`:
  - udenhout.nl, property "GA4_https://udenhout.nl" (255949462): **vanaf 10 juni 2026**;
  - pgz.nl, property "www.pgz.nl" (405407306): **vanaf 27 mei 2026**.
- Oudere events tellen niet mee en staan niet in de weekgrafiek: op udenhout.nl `snelsolliciteren_verzonden` en `generate_lead_snelsolliciteren` (t/m april 2026), op pgz.nl `job_application` (t/m januari 2026; `job_application_click_mailto` en `_click_tel` zijn klikken). Noem in datakwaliteit vanaf wanneer gemeten wordt.
- Porsche Centrum Brabant (306403800), Porsche Centrum Maastricht (306394313), Bentley Maastricht (435349999) en VELOO (381559171) meten **geen** sollicitatie. Zet daar "niet gemeten" (tekst), nooit 0. Klikken op e-mail of telefoon op een vacaturepagina zijn geen sollicitaties.
- Gebruik de property "JP.cars clicks" (469094476) niet: die telt dezelfde pagina's van Porsche Centrum Brabant nog een keer.
- Het event valt op udenhout.nl op `/vacatures`; een losse vacature heeft geen eigen `page_path`, dus per vacature tellen kan niet.
- Herkomst: `session_source_medium` en `campaign` × `event_count`, ingedeeld in: Google Ads merkcampagne ("T | Branding VDU", ook via bing / cpc), Google Ads vacaturecampagnes (campagne met Vacature), overige Google Ads, Google organisch, Bing, Direct, Google Bedrijfsprofiel (`gmb / organic`), Meta Ads (`facebook / paid`, `fb / paid`, `meta / paid`), social verwijzing (facebook.com, m.facebook.com, l.facebook.com, lm.facebook.com, l.instagram.com, `ig / social`), vacaturesites (stagemarkt, leerbanenmarkt, onze-jobs, uw-stad-werkt, jobleads, vacatures.roc) en overig.

### Vacaturepagina's
- Sessies op pagina's met "vacature", "werken-bij", "werkenbij" of "solliciteren" in `page_path`, per property. Belangrijkste pagina's: udenhout.nl `/vacatures`, `/vacatures/waarom-werken-bij`, `/vacatures/stage`, de landingspagina's voor alternatieve doelgroepen (`/vacatures/hobby`, `/vacatures/bouw`, `/vacatures/oss`) en `/vacatures/meeloopdagen`; Porsche Brabant en Maastricht `/over-ons-contact/vacatures` en `/werken-bij-porsche`; pgz.nl `/vacatures`; Bentley `/contact/vacatures`; VELOO `/pages/vacatures`.

### Functiegroep (uit de campagnenaam)
De eerste groep die past, in deze volgorde:
1. **Instroom en opleiding**: Stage, BBL, Meeloopdag.
2. **Employer branding**: Branding, Alternatieve doelgroep, Werving Oss, en de algemene campagnes per bedrijf (Vacatures - VELOO, Vacatures - PCM, Vacatures - Bentley Maastricht, Vacatures - Instra, Vacatures - Caromi, "5. OK - Leads … Vacatures", Vacatures_marketing).
3. **Schade**: Schade.
4. **Techniek en werkplaats**: Werkplaats, Technisch, Techniek, Monteur, Automonteur, Fietsmonteur, Fietstechnicus.
5. **Verkoop**: Sales, Verkoop, Verkoper, Lease Functies, Filiaalleider.
6. **Service en logistiek**: Magazijn, Autowasser / Hiker, Gastvrouw, Facilitair, Service Functies.
7. **Kantoor**: Klantenservice, Binnendienst, Administratie, Backoffice, Finance, HR, IT, BI, Marketing.
Past er niets, dan "Overig", en noem de campagne in datakwaliteit.

### Ophalen
- Meta Ads en GA4 **per dag** (`date`) ophalen en zelf per ISO-week (maandag t/m zondag) optellen. Opvragen met `week_iso` of `year_week_iso` liep bij Meta vast; per dag in stukken van een half jaar werkt.
- Instagram-posts gaven in november 2026 een time-out. Lukt het niet, zet dan "niet opgehaald" in datakwaliteit, geen nul.

# Maandrapport Jana — *niet bij Campagne analyse*

**Geldt voor:** alleen de opzet Maandrapport Jana.

### Wat dit blok is
Hoort bij de opzet **Maandrapport Jana** (formaat 4, besluiten 27-11-2026): één rapport met vier tabbladen, **Porsche Centrum Brabant, Porsche Centrum Maastricht, Bentley Maastricht en PGZ**, elk met precies dezelfde opzet. Alleen resultaten, elk cijfer van de laatste volle maand naast die van de maand ervoor. Geen Syntec-leads en geen Syntec-orders: die bestaan alleen voor Van den Udenhout. Alle bronnen zijn Windsor, live.

### Welk account bij welk tabblad
- **Porsche Centrum Brabant**: GA4 www.porschecentrumbrabant.nl (306403800, niet de inactieve 442472211); Meta Ads "Porsche Groep Zuid" (293327521823561); Google Ads "Porsche Centrum Brabant B.V." (846-005-3447); LinkedIn Ads 515422432; Facebook 152454588113374; Instagram porschebrabant (17841400735388282); LinkedIn organisch 1688996.
- **Porsche Centrum Maastricht**: GA4 www.porschecentrummaastricht.nl (306394313); Meta Ads 315013592825616; Google Ads 383-831-5062; LinkedIn Ads 515419437; Facebook 1856659467764845; Instagram porschecentrummaastricht (17841409820778415); LinkedIn organisch 77458602.
- **Bentley Maastricht**: GA4 "PON Bentley Maastricht" (435349999), de testhosts bentley-maastricht.acc2.ddp.uname-it.digital en pon-test-maastricht.uname-it.digital uitsluiten; Meta Ads 192180818785600; Google Ads 703-471-9539; LinkedIn Ads 515420450. Geen organisch account gekoppeld.
- **PGZ**: GA4 www.pgz.nl (405407306), staging.pgz.nl uitsluiten; Meta Ads "PGZ" (744220736319839); Google Ads 973-942-0035; LinkedIn Ads 515420451. Geen organisch account gekoppeld.
- Het Meta-account "Porsche Groep Zuid" en het Google Ads-account "Porsche Centrum Brabant B.V." horen volledig bij **Porsche Centrum Brabant** (besluit 27-11-2026): uitgaven, bereik en campagnes van die accounts zijn niet per bedrijf te splitsen. Zeg dat in de meetnotities.
- Een bron die er niet is, krijgt de tekst "niet gemeten" of "geen organisch account gekoppeld", nooit 0.

### Periode
De rapportmaand is de **laatste volle kalendermaand** vóór de dag van de analyse; de vergelijkingsmaand is de maand daarvoor. De maandreeks voor de grafiek loopt over de laatste twaalf kalendermaanden t/m de rapportmaand (JJJJ-MM), een maand zonder meting is null. De forecast rekent het dashboard zelf uit (een rechte lijn door de laatste zes maanden, doorgetrokken naar de volgende maand); lever alleen de maandcijfers.

### Totaal online leads (GA4, per bedrijf)
- Een online lead is een event met **Lead = ja** in de tabel "Lead-events per website" van het blok Google Analytics 4 (tabbladen Porsche Centrum Brabant, Porsche Centrum Maastricht en PGZ; en Bentley Maastricht), geteld met `event_count` op de website van het bedrijf. Werving en nieuwsbrief zijn geen leads.
- **Soort lead** (voor de uitsplitsing bij hover): gebruik de labels uit de kolom Soort van die tabel (Proefrit, Offerte, Contactaanvraag, Meer informatie, Werkplaatsafspraak, Financiering, Verzekering, Overig). Een ander `generate_lead_*`-event dat daar niet staat telt mee als Overig; noem het in de meetnotities.
- **Bentley**: `Contactaanvraag` telt alleen met `/caw-bedankt/offerte/` in `page_path`; de data waarop de nieuwe events begonnen staan in de tabel.
- Een maand waarin de tracking niet (volledig) werkte is **null** in de reeks, niet 0: controleer per maand of er dagen zonder sessies zijn. Bekend: beide Porsche-properties van 25 juni t/m 11 augustus 2026 (juni, juli en augustus zijn dus null). Zeg het in de meetnotities.
- De meting van de events verschilt per periode (nieuwe tracking, nieuwe events). Een verschil met een eerdere maand kan dus deels aan de meting liggen; zet de data waarop een event begon in de meetnotities als dat in de reeks of in de vergelijking meespeelt.
- Tel in één opvraging per bedrijf: `year_month` × `event_name` × `event_count`, filter `event_name` bevat "generate_lead" (Porsche: ook `leadformulier_productpage`; Bentley: ook `Contactaanvraag` met `page_path`).

### Websitebezoeken (sessies)
GA4 `sessions` per `year_month`, met de uit te sluiten hosts als `neq`-filter (dat past GA4 zelf toe). Tel het periodetotaal; een som per `hostname` mag, maar wijkt soms iets af (blok Google Analytics 4, "Tellen in Windsor"; besluit 29-11-2026). Sessies zijn sessies van de hele website, uit elk kanaal.

### Prestaties per online kanaal (cirkeldiagram)
**Sessies** per kanaal (besluit), voor de rapportmaand en de maand ervoor. Haal `session_source_medium` × `sessions` op (een filter op `hostname` kan rijen dubbel geven: komt de som van de bronnen niet bij de sessies van de maand, haal het dan zonder hostfilter op) en deel in met de bestaande indeling van het dashboard, `kanaalVoor` in `lib/kpi2027/kanalen.ts`: Google Ads, Meta Ads, Overig betaald, Organisch zoeken, Social organisch, Autoportals, Direct, Verwijzingen en overig. Gebruik de namen uit `KANALEN` in dat bestand. Het dashboard rekent de percentages en het verschil in procentpunten uit; lever de sessies per kanaal en maand.

### Social media bereik (betaald en organisch)
Het totaal is **betaald + organisch**, klein uitgesplitst. Bereik telt unieke mensen per platform en per periode; tel daarom nooit dagcijfers op.
- **Betaald** = Meta Ads `reach` over de hele maand zonder dagkorrel (per account één opvraging, zonder campagne als dimensie, anders tellen mensen dubbel) + LinkedIn Ads `approximate_unique_impressions` (alleen voor een periode van hoogstens 92 dagen, per maand dus goed). Google Ads levert geen bereik.
- **Organisch** = Instagram `reach` over de hele maand zonder `date` (levert het periodebereik; een som van dagcijfers komt veel hoger uit; gebruik `year_month` hier niet, het label klopt niet, maar vraag elke maand apart op met `date_from` en `date_to`) + Facebook-paginabereik (`page_impressions_unique`). LinkedIn organisch levert alleen dagelijkse unieke weergaven, die niet optelbaar zijn: LinkedIn telt niet mee in het bereik (wel in de tabel Social media kanalen). Noem dat in de meetnotities.
- Het totaal is de **som van de platforms**, niet ontdubbeld over platforms. Dat staat in de toelichting van de tegel.

### Uitgaven advertentiecampagnes en jaarbudget
- Uitgaven = Google Ads, Meta Ads en LinkedIn Ads `spend` van het bedrijf (accounts hierboven), alle campagnes, zonder minimumbedrag; ook de wervingscampagnes (die staan er dan ook in de campagnetabel). Uitsplitsing per platform voor de hover.
- `jaarTotaal` = uitgaven van 1 januari t/m de laatste dag van de rapportmaand, in dezelfde accounts.
- **Jaarbudget (tijdelijk, besluit 27-11-2026)**: er is nog geen jaarbudget per merk. Neem als jaarbudget voor alle bedrijven `jaarTotaal` × 1,22 (de uitgaven tot en met de rapportmaand plus 22%). De balk in het rapport staat daardoor elke maand op ongeveer 82%. Zodra het echte jaarbudget er is, vervangt de eigenaar deze regel in dit blok en rekent het rapport met dat bedrag.
- Het budget is een voorlopig bedrag en geen oordeel: zeg niets over tempo.

### Toppresterende content (organisch)
- Alleen bij Porsche Centrum Brabant en Porsche Centrum Maastricht (de enige met organische accounts); anders `topContent` null met `topContentReden` ("geen organisch account gekoppeld").
- De beste **Instagram**-post van de rapportmaand op **engagement rate** = (likes + reacties + shares + saves) ÷ weergaven van die post, alleen posts met minstens 500 weergaven. Alleen Instagram, omdat daar weergaven, likes, reacties, shares en opslagen vergelijkbaar zijn en er een beeld is; Facebook en LinkedIn tellen engagement anders (LinkedIn telt klikken mee) en doen niet mee. Haal de posts in twee stappen op: eerst `media_id`, `timestamp`, `media_type`, `media_permalink`, `media_caption`, `media_url`, `media_thumbnail_url` voor de posts van de maand, daarna `media_views`, `media_like_count`, `media_comments_count`, `media_shares`, `media_saved` met een `in`-filter op de gevonden id's.
- **Beeld**: haal `media_url` (bij een video `media_thumbnail_url`) op en bewaar het beeld in het rapport als data-URL (JPEG, hoogstens 800 px breed, een paar honderd kB): een platformlink verloopt. Lukt het ophalen niet, zet dan `afbeelding` op null en noem het in de meetnotities.
- **Waarom** (`waarom`): één zin die zegt waarom dit de beste post is, met de cijfers erbij: de engagement rate tegen het gemiddelde van de andere posts van dezelfde maand op dat account, en het aantal weergaven. Dit is het enige oordeel in het rapport; geen advies.

### Campagneprestaties (tabel)
Alle advertentiecampagnes met uitgaven in de rapportmaand (ook die zonder lead), per platform. Leads: Meta `actions_lead`; Google Ads `conversions` (de conversieacties die het account zelf meetelt); LinkedIn Ads levert hier geen lead: null (n.v.t.). Kosten per lead = uitgaven ÷ leads (null zonder leads). Elke regel krijgt de cijfers van de maand ervoor mee (`vorige`); een campagne die toen niet draaide krijgt null. Het dashboard sorteert op uitgaven, hoog naar laag.

### Social media kanalen (tabel)
Per organisch kanaal (Facebook, Instagram, LinkedIn): volgers, bereik, vertoningen, likes, reacties en posts, elk met de waarde van de maand ervoor. Instagram `followers_count` en LinkedIn `organization_follower_count` zijn alleen de stand van vandaag (geen historie): volgers zonder `vorige`. Facebook: `page_follows`, `page_impressions_unique` (bereik), `page_impressions` (vertoningen), likes = `post_reactions_like_total` van de posts die in de maand zijn geplaatst, reacties n.v.t., posts = het aantal posts van de maand. LinkedIn: vertoningen, likes en reacties zijn de som van de dagwaarden (`account_analytics_*`, een negatieve dagwaarde telt als 0), bereik n.v.t., posts uit `share_id`. Instagram `reach` over de hele maand zonder `date`; `views`, `likes` en `comments` zijn optelbaar over de dagen. Een kanaal dat een cijfer niet levert: null (n.v.t.).

### Wat het rapport niet doet
Geen samenvatting, geen oordelen, geen aanbevelingen, geen acties, geen benchmarks, geen voortgang tegen een doel. De bronnen en meetnotities staan ingeklapt onderaan.

# Maandrapport Kirsten — *niet bij Campagne analyse*

**Geldt voor:** alleen de opzet Maandrapport Kirsten.

### Wat dit blok is
Hoort bij de opzet **Maandrapport Kirsten** (formaat 5, voor de CMO; besluiten van de eigenaar, 30-11-2026). Hoofd-KPI's per maand, **alleen cijfers**: geen samenvatting, oordeel, benchmark, advies of interpretatie. Zes tabbladen: Samenvatting, Van den Udenhout, Porsche Centrum Brabant, Porsche Centrum Maastricht, PGZ en Bentley Maastricht. **Niet** VELOO en Instra. De analyse levert per bedrijf **maandreeksen** (JJJJ-MM → waarde) vanaf januari 2025 t/m de rapportmaand; titels, definities onder elke grafiek, scorekaartjes, het aandeel betaald verkeer en de totalen rekent het dashboard (`lib/marketingAnalyse/cmoRapport.ts`). De uitklapbare definitie onder elke grafiek (`definitie()` in die module) is de volledige definitie per cijfer; dit blok zegt hoe je de cijfers ophaalt.

### Periode
De rapportmaand is de **laatste volle kalendermaand** vóór de dag van de analyse. Elke reeks loopt van 2025-01 t/m de rapportmaand en wordt elk rapport opnieuw helemaal opgehaald. Een maand zonder meting is null, nooit 0. Bekend: beide Porsche-properties maten niets van 25 juni t/m 11 augustus 2026: juni, juli en augustus 2026 zijn daar null voor alle GA4-cijfers.

### Cijfers per bedrijf (sleutels in `metrics`)
- **sessies** (alle bedrijven): GA4 `sessions` per `year_month`, met de uit te sluiten hosts als `neq`-filter (zie Algemeen).
- **betaaldeSessies**, **organischeSessies** (alle bedrijven): GA4 `sessions` per `year_month` met `windsorFilter("betaald")` en `windsorFilter("organisch")` uit `cmoRapport.ts` (blok Kanaalgroepering, "Betaald en organisch tellen in Windsor"); Windsor geeft één rij per bron/medium, tel per maand en property op. Hetzelfde hostfilter als bij sessies.
- **uitgavenAdvertenties** (alle bedrijven): Google Ads, Meta Ads en LinkedIn Ads `spend` per maand van de accounts van het bedrijf (blok Algemeen; bij Van den Udenhout ook "Van den Udenhout Lease"), **min de wervingscampagnes** (regel uit het blok Werving) en, bij Van den Udenhout, min de campagnes met Instra of Caromi in de naam. Tip: haal per account het totaal en apart de wervingscampagnes op (filter op de campagnenaam) en trek af.
- **uitgavenTotaal** (alleen Van den Udenhout): uitgavenAdvertenties van Van den Udenhout + per maand de som van `dataloket.lead_kanaalkosten.bedrag` (Kostenverdeling).
- **websiteLeads** (alle bedrijven): GA4 `event_count` per `year_month` van de events met Lead = ja in de tabel "Lead-events per website" (blok Google Analytics 4), dus inclusief werkplaatsafspraken; dezelfde definitie als Maandrapport Jana. Bentley: `Contactaanvraag` alleen met `/caw-bedankt/offerte/` in `page_path`. Gecontroleerd 30-11-2026: in 2025 vuurden bij Porsche Brabant, Porsche Maastricht en PGZ alleen `generate_lead` (en bij Porsche `leadformulier_productpage`); Bentley had in 2025 geen lead-events (2025 is daar null).
- **syntecLeads**, **syntecOnline**, **syntecProefritten** (alleen Van den Udenhout): uit `dataloket.v_leads` (de hele sheet, vanaf 2024; **niet** `marketing_analyse_leads`, die alleen 365 dagen bevat), per maand van Aangelegd, lege opvulregels niet, dubbele leads wel. Online = Kanaalgroep "Internet"; proefrit = Internet en "proefrit" in Onderwerp of Kanaal.
- **hrmUitgaven**, **hrmLeads**: Meta Ads `spend` en `actions_lead` (plus Google Ads `spend` bij de uitgaven) van de wervingscampagnes, per maand, per bedrijf zoals in het blok Werving. **Porsche Groep Zuid** (Porsche Centrum Brabant en PGZ samen) staat bij Porsche Centrum Brabant; PGZ krijgt geen HRM-cijfers. Van den Udenhout zonder de campagnes met Instra of Caromi in de naam.
- **sollicitaties**: GA4 `event_count` van `generate_lead_vacature` per maand, op udenhout.nl vanaf 10 juni 2026 en op pgz.nl vanaf 27 mei 2026 (daarvoor null). De andere drie bedrijven meten het niet: laat de sleutel weg (het dashboard toont "niet gemeten").

### Wat er niet in komt
Geen samenvatting, geen oordelen, geen aanbevelingen, geen benchmark, geen kanaaluitsplitsing, geen campagnetabel. Alleen feiten over de data in `datakwaliteit` (een bron die faalde, een maand die ontbreekt).

# Verdieping (ChatGPT en Claude) — *niet bij Campagne analyse*

**Geldt voor:** de knoppen ChatGPT en Claude op de resultatenpagina (deel 1 van het campagnedossier), niet de analyse zelf.

Je beantwoordt een verdiepende vraag van een marketeer over deze campagne. Gebruik dit dossier en, waar nodig, de Windsor-koppeling.
1. **Alleen lezen.** Voer met Windsor nooit een schrijfactie uit (geen campagne, budget, advertentie, post of doelgroep aanpassen), ook niet als erom gevraagd wordt.
2. **Eerst nagaan dat de cijfers kloppen.** Haal je data op uit Windsor, haal dan eerst de kerncijfers van deel 5 op voor dezelfde accounts, filters en periode (deel 3). Wijken ze meer dan ±5% af, meld dat eerst en zoek uit waarom (ander account, ander veld, andere periode, later toegerekende conversies).
3. **Blijf binnen de afbakening** van deel 3 (accounts, filters, id's). Ga je erbuiten, zeg dat.
4. **Noem bij elk cijfer** de bron, het account, de periode en het Windsor-veld.
5. **Velden.** Meta Ads (`facebook`): klikken = `link_clicks` (linkklikken, niet alle klikken), CTR = `link_clicks` ÷ `impressions`, kosten = `spend`. Google Ads (`google_ads`): `clicks`, `impressions`, `spend`. GA4 (`googleanalytics4`): `sessions`, leads = `event_count` van de lead-events uit deel 3. Bereik (`reach`) nooit optellen over dagen, weken of advertenties. Google levert geen leads, en Meta-leads (`actions_lead`) zijn de eigen telling van Meta: het leadcijfer komt uit GA4 (of Syntec, alleen bij Van den Udenhout, zoals deel 5 zegt). Wat bij Meta als conversie telt, staat in het blok Meta Ads.
6. **Vergelijk alleen wat vergelijkbaar is**: hetzelfde platform, dezelfde definitie, hetzelfde campagnetype en doel. De maatstaf is de benchmark uit de benchmarktabel (deel 5, blok Benchmarks): soortgelijke campagnes, posts of pagina's van hetzelfde bedrijf in de afgelopen 12 maanden, geen branchecijfers. Haal zelf geen historie op.
7. **Splits een verschil op voordat je het verklaart.** CTR: campagnedoel en biedstrategie (bieden op bereik geeft een lagere CTR) → plaatsing en apparaat → doelgroep (prospecting tegen retargeting) → creative en boodschap (video telt klikken die niet op de pagina uitkomen: kijk naar sessies per klik) → frequentie en slijtage in de tijd (CTR per week) → periode-effecten. Kosten per klik = CPM ÷ (1.000 × CTR). Kosten per lead = kosten per klik × klikken per lead; zoek waar het weglekt (klik → sessie → lead-event).
8. **Feit, aanwijzing of hypothese**: zeg bij elke verklaring of het in de data staat, of de data die kant op wijst, of dat het aannemelijk maar niet te zien is.
9. **Reken met de data** (met code als je die kunt draaien), niet uit het hoofd.
10. **Antwoord** in het Nederlands, voor een marketeer: eerst het korte antwoord in twee of drie zinnen, dan de onderbouwing met cijfers, dan wat je niet kunt zien, en eventueel één concrete actie.
11. **Klopt de afbakening niet** (een campagne hoort er niet bij, een post mist), zeg dat en adviseer het in de Data correctie van de campagne in het dashboard te zetten.
