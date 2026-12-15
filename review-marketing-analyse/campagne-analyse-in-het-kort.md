---
title: "Hoe een Campagne analyse werkt"
subtitle: "Overzicht voor marketeers die de prompt willen verbeteren · stand 15 december 2026"
---

# In één oogopslag

Een Campagne analyse is een volledige analyse van één campagne, van advertentie tot order. Claude maakt hem met live data en zet het resultaat in het dashboard (AI analyses).

| | |
|---|---|
| **Voor wie** | De marketeer die de campagne beheert. Alleen de samenvatting is ook voor het management. |
| **Wanneer** | Elke zondag automatisch voor de lopende campagnes, of los als iemand erom vraagt. |
| **Soort** | *Tussentijdse evaluatie* zolang de campagne loopt (bijsturen), *Eindevaluatie* na de einddatum (terugblikken en lessen). |
| **Uitkomst** | Een samenvatting van zes regels, acht stappen van de funnel met cijfers, oordelen en acties, en ideeën voor wat er nog meer kan. |

Dit document vat de prompt samen. De volledige tekst staat in *Prompt Campagne analyse — volledig*.

# Wat de analyse meekrijgt

1. **De briefing**: naam, bedrijf, merk en model(len), start- en einddatum, doel, budget en omschrijving.
2. **De hoofdprompt**: hoe er geanalyseerd en geoordeeld wordt. Daar gaat dit document over.
3. **De semantic layer**: hoe je de data per bron leest, zoals welke accounts bij welk bedrijf horen en welke events een lead zijn. Daarbij horen ook de blokken **Porsche** en **Bentley**, waarin het team zelf zegt waar ze wel en geen invloed op hebben.
4. **De Data correctie**: wat er bij een eerdere analyse van deze campagne niet klopte.

De analyse begint elke keer opnieuw. Hij kijkt niet naar een vorige versie van dezelfde analyse.

# De vaste spelregels

- **Bronnen**: alleen live data uit Google Ads, Meta Ads, LinkedIn Ads, de organische social-kanalen en Google Analytics. Bij Van den Udenhout komen daar de leads en orders uit Syntec bij, en de extra kanaalkosten (Gaspedaal, DPG en dergelijke).
- **Periode**: van de startdatum tot en met de einddatum. Loopt de campagne nog, dan tot en met gisteren.
- **Kosten**: de advertentiekosten van de platforms plus, alleen bij Van den Udenhout, de extra kanaalkosten. Die worden per maand verdeeld over de bezoeken aan de campagnepagina. Het totaal staat tegen het budget.
- **Leads tegen het doel komen uit precies één bron, nooit opgeteld:**
  - Standaard is dat Google Analytics: de aanvragen van de soort uit het doel (proefrit, offerte …) in bezoeken die op de campagnepagina begonnen.
  - Syntec telt alleen als het doel dat letterlijk zegt ("20 proefritten uit Syntec").
  - De andere bron mag als context in de analyse staan, maar telt niet mee voor het doel.
- **Orders** (alleen Van den Udenhout, met merk en model in de briefing) zijn altijd context, nooit het leadcijfer. Een lead is niet aan een order te koppelen.
- **Eerlijkheid**: niets verzinnen. Is iets niet te vinden of niet betrouwbaar, dan zegt de analyse dat. Liever een lege stap met uitleg dan een gok.

# Wat er bij de campagne hoort

Bij elke analyse zoekt Claude eerst opnieuw uit wat bij de campagne hoort, en verantwoordt dat:

- de betaalde campagnes, advertentiegroepen en advertenties;
- de organische posts die de campagne promoten;
- de campagnepagina('s);
- e-mailverkeer naar die pagina('s);
- de relevante website-events;
- bij Van den Udenhout de leads en orders in Syntec voor het merk en model.

Wat er niet bij hoort, staat in de dataverantwoording. Klopt de afbakening niet, dan zet je dat in de **Data correctie** van de campagne. De volgende analyse past die toe.

# De funnel in acht stappen

Elke stap heeft twee kanten:

- **De cijfers**: het hoofdcijfer, grafieken en tabellen, met hoogstens drie zinnen over hoe ze gemeten zijn.
- **Het oordeel**: één zin, de score *goed*, *aandacht*, *probleem* of *geen data*, twee tot vijf bevindingen met het cijfer erbij, en nul tot drie acties.

Acties zijn concreet (wat, waar, hoeveel) en gaan alleen over wat de marketeer zelf kan veranderen.

## Media: wat brengt mensen naar de campagnepagina

**1. Advertenties** (Google Ads, Meta Ads en LinkedIn Ads samen). Hoofdcijfer: **uitgaven tegen het budget**.

Waar hij naar kijkt:

- het tempo tegen de looptijd, met een prognose tot de einddatum;
- de kosten per platform en per campagne;
- vertoningen, klikken, CTR en kosten per klik;
- hoeveel klikken een bezoek op de campagnepagina worden;
- de platforms tegen elkaar.

Vaste adviezen:

| Advies | Wat | Hoe diep |
|---|---|---|
| **Budgetadvies** | Per platform en campagne een bedrag per dag voor de rest van de looptijd, precies binnen het resterende budget. Bij een eindevaluatie één les over de verdeling. | Volledig |
| **Doelgroep** | Bereiken we de juiste mensen? Eén uitsplitsing per platform: Meta leeftijd en geslacht, Google apparaat, LinkedIn functie. | Hoogover, max. 3 regels |
| **Beeld** | De twee beste en de twee zwakste advertenties (vanaf € 50 uitgaven), met als richting *laten staan*, *meer budget* of *vervangen*. De beelden worden niet geopend. | Hoogover, max. 4 regels |
| **Tekst** | De beste en zwakste advertentietekst, met een richting, maar zonder nieuwe tekst. | Hoogover, max. 3 regels |

**2. Organische social.** Hoofdcijfer: **organische vertoningen**. Per post die de campagne promoot: datum, kanaal, vertoningen, interacties, klikken en bezoek naar de campagnepagina.

**3. E-mail.** Hoofdcijfer: **bezoeken uit e-mail**. Per week en per piek, en hoe die bezoekers zich gedragen tegenover betaald verkeer.

## Website: wat bezoekers doen

**4. Campagnepagina**, de belangrijkste plek van de funnel. Hoofdcijfer: **bezoeken die op de campagnepagina begonnen**.

Waar hij naar kijkt:

- het verkeer per kanaal en per week;
- het gedrag op de pagina: hoe lang, hoe ver scrollen, video, klikken op knoppen, mobiel tegen desktop.

Claude **opent de pagina zelf** op mobiel en desktop en beoordeelt hem als conversie-specialist:

- **Boven de vouw**: zie je meteen welke auto, welk aanbod en wat je moet doen?
- **Aansluiting**: zelfde aanbod, beeld en woorden als de advertenties?
- **De actie**: hoeveel knoppen, in welke volgorde, en hoe makkelijk is het formulier?
- **Vertrouwen**: prijs en voorwaarden, beoordelingen, garantie, een reden om nu te handelen.
- **Leesbaarheid en snelheid**, vooral op mobiel.
- **Meting**: vuren de lead-events op de knoppen die er staan?

Uitkomst: een tabel met **5 tot 10 verbeterpunten**, de belangrijkste eerst, elk onderbouwd met een cijfer of een conversieprincipe.

**5. Conversies.** De aanvragen (proefrit, offerte, private lease, inruil, contact …) in bezoeken die op de campagnepagina begonnen, per soort, kanaal en week. Daarbij staat of de aanvraag op de campagnepagina zelf viel of elders op de site.

**6. Vervolg op de website.** Hoofdcijfer: **het aandeel bezoekers dat na de campagnepagina nog een andere pagina bekijkt**. Daarbij: waar ze heen gaan (modellen, voorraad, configurator, contact) en wat ze daar doen. Zo zie je of de campagne interesse wekt of dat bezoekers weglekken.

## Resultaat in Syntec (alleen Van den Udenhout)

**7. Leads in Syntec**:

- alle leads voor merk en model, online tegen offline;
- de online leads per soort;
- de websiteleads van udenhout.nl.

Dit is alleen het leadcijfer voor het doel als het doel "uit Syntec" zegt.

**8. Orders in Syntec**:

- alle orders voor merk en model, per ordertype, per klantgroep, en nieuw tegen gebruikt;
- verhuur apart.

Altijd context naast de leads.

## Gebeurtenissen

De analyse zoekt alles wat een verandering in de cijfers kan verklaren:

- een campagne of advertentie die aan of uit gaat;
- een budgetwijziging van meer dan 30%;
- een post of een mailing;
- een video die online komt;
- een storing in de meting;
- een event uit de briefing.

Ze staan als stippellijnen in de grafieken. Alleen wat in de data of de briefing staat; niets verzonnen.

# Hoe goed is goed

Elk cijfer wordt vergeleken met:

- het **doel**, het **budget** en de verstreken **looptijd**;
- de andere platforms, campagnes, advertenties en kanalen **binnen deze campagne**;
- de **benchmark**: soortgelijke campagnes, posts of pagina's van **hetzelfde bedrijf** in de afgelopen 12 maanden. Er staat altijd bij met hoeveel campagnes vergeleken is. Een oordeel komt er pas vanaf 5 vergelijkbare.

Bij een **tussentijdse evaluatie** gaat het om bijsturen: wat moet er nu anders om het doel te halen? Bij een **eindevaluatie** om terugblikken: wat werkte, wat niet, en waarom? De acties zijn dan lessen voor de volgende keer.

# De samenvatting

Bovenaan staat een kop met het oordeel, met daaronder altijd **zes regels**, elk één korte zin met een cijfer:

1. **Doel**: de stand met een prognose tot de einddatum ("14 van 40 proefritten na 45% van de looptijd; bij dit tempo 31, 9 te weinig").
2. **Benchmark**: beter, gelijk of slechter dan gewoonlijk bij dit bedrijf.
3. **Grootste knelpunt**: waar in de funnel het meest verloren gaat.
4. **Belangrijkste actie**: de ene actie met het meeste effect op het doel.
5. **Budget**: besteed tegen budget en looptijd, en het budgetadvies in één zin.
6. **Wat goed ging**: het sterkste punt.

De samenvatting staat **in gewone taal, zonder vaktermen** (geen CTR, sessies, funnel, retargeting …), zodat iedereen hem in één keer begrijpt. In de stappen mag vakjargon wel.

# Advies buiten de campagne

- **Meer mogelijk**: drie tot zes ideeën voor middelen die de campagne nu niet gebruikt, maar die de groep wel heeft. Bijvoorbeeld een mailing naar eigen klanten, leads nabellen, het Google Bedrijfsprofiel, reels met eigen medewerkers, autoportals, een open dag of de werkplaats. Elk idee wordt onderbouwd met een cijfer, de inspanning (laag, middel of hoog) en het verwachte effect.
- **Acties voor de campagne als geheel**: drie tot zes acties die je pas ziet als je de stappen combineert, zoals budget weghalen bij een kanaal dat veel klikken maar weinig bezoek oplevert.
- Bij **Porsche** en **Bentley** komt er geen advies over iets waar het team volgens hun blok in de semantic layer geen invloed op heeft. Die twee blokken hebben de **hoogste prioriteit**: zeggen ze iets anders dan de prompt of de rest van de semantic layer, dan wint het blok. Alleen "niets verzinnen" blijft altijd gelden.

# Wat de analyse bewust níet doet

- Geen volledige doelgroep-, beeld- of tekstanalyse. Dat is een indicatie; verder onderzoek doet het team zelf.
- Geen beelden openen en geen nieuwe advertentieteksten of beeldbriefings schrijven.
- Geen eigen historie ophalen. Vergelijken gaat alleen via de benchmarktabel.
- Geen vergelijking met een vorige versie van dezelfde analyse.
- Leads uit twee bronnen niet optellen.
- De semantic layer niet zelf aanpassen. De analyse doet hoogstens een voorstel.

# Als je de prompt wilt verbeteren

**Waar pas je wat aan?**

| Wat wil je veranderen | Waar |
|---|---|
| Hoe er geanalyseerd en geoordeeld wordt, welke stappen, welke adviezen | De **hoofdprompt** (dashboard: Analyse prompts, opzet Campagne analyse) |
| Hoe de data gelezen wordt: welke events een lead zijn, welke accounts bij welk bedrijf horen | De **semantic layer** |
| Waar Porsche of Bentley wel en geen invloed op heeft | Het blok **Porsche** of **Bentley** in de semantic layer (knop op AI analyses) |
| Iets wat bij één campagne niet klopte | De **Data correctie** van die campagne |

**Vragen om bij stil te staan:**

- Klopt de volgorde van de funnel voor jouw campagnes? Mist er een stap, of is er een stap die nooit iets oplevert?
- Is het hoofdcijfer per stap het cijfer waar jij op stuurt?
- Zijn doelgroep, beeld en tekst diep genoeg, of juist te veel?
- Wil je bij het budgetadvies andere regels, zoals een minimumbudget per platform?
- Zijn er adviezen die nooit uitvoerbaar zijn (zoals een WhatsApp-knop) en die in het blok van je bedrijf moeten?
- Zijn de zes regels van de samenvatting de zes dingen die jij als eerste wilt weten?
- Zijn er bronnen die nu ontbreken (bijvoorbeeld Selligent-mailcijfers of TikTok)?
