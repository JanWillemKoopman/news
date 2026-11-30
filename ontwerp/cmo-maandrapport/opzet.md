# Maandrapport Kirsten (CMO): opzet en metrics

Voorstel, 30 november 2026, aangepast na de eerste reactie van de eigenaar. Mock-up: `mockup.html`
(`?tab=samenvatting`, `?tab=vdu`, `?tab=pcb` …; `&open=0,1` klapt definities open), screenshots `samenvatting.png`,
`vdu.png`, `pcb.png` en `definitie.png`. **De cijfers in de mock-up zijn fictief.**

## Besluiten van de eigenaar (30 november 2026)

- **Samenvatting: twee assen.** udenhout.nl staat op de linkeras (vierkante punten), de andere bedrijven op de
  rechteras. De assen hebben een kopje ("◂ Van den Udenhout", "overige bedrijven ▸") en de legenda zegt bij elke lijn
  welke as. Dit geldt voor elke grafiek met aantallen of bedragen waarin udenhout.nl meer dan twee keer zo groot is als
  het grootste andere bedrijf. Aandeel betaald verkeer (een percentage) houdt één as. De rechteras krijgt evenveel
  rasterlijnen als de linker, met een ronde stap.
- **VELOO en Instra horen er niet bij.**
- **HRM zit niet in de uitgaven.** De wervingscampagnes gaan uit "Totale marketinguitgaven" en uit "Uitgaven
  advertentieplatformen". Beide titels zeggen "(exclusief HRM)". HRM heeft een eigen grafiek.
- **Onder elke grafiek staat een uitklapbare "Definitie"** met twee delen: *Wat je ziet* (in gewone taal) en *Technische
  definitie* (bron, property of accounts, velden, filters, uitzonderingen en wat er niet meetelt). Zo kunnen de
  gebruiker en de beheerder nalezen wat er precies in de grafiek zit. De teksten staan in `definitie()` in
  `mockup.html` en gaan straks mee naar het dashboard.
- **Verder zijn alle verbeterpunten uit de eerste versie doorgevoerd**, met de volgende keuzes:
  - Leads via de website = de lijst van Maandrapport Jana, **inclusief werkplaatsafspraken**.
  - Aandeel betaald: de noemer is alle sessies, en Onbekend telt als onbetaald.
  - Organische vindbaarheid **inclusief** Pepper, Tweakers en forums (Deal- en communitysites) en startpagina's
    (nieuw kanaal Startpagina's).
  - Het derde scorekaartje blijft "rapportmaand tegen dezelfde maand vorig jaar".

## Nagelopen in de data (30 november 2026)

- **Kostenverdeling 2025 is gevuld**: `lead_kanaalkosten` bevat 43 regels voor 2025 (€ 91.418) en 46 voor 2026
  (€ 125.942). Er staan ook al 36 regels voor 2027 (€ 117.600); die tellen pas mee als hun maand is afgelopen.
- **Lead-events in 2025 (Windsor)**:
  - Porsche Centrum Brabant en Maastricht maten alleen `generate_lead` en `leadformulier_productpage`. Bij elkaar is
    dat 25–88 per maand voor Brabant en 10–34 voor Maastricht.
  - PGZ mat alleen `generate_lead` (0–4 per maand).
  - Bentley had geen lead-events.

  Beide oude events staan al in de lijst (soort Overig), dus 2025 telt mee. Het is wel een andere meting, en dat staat
  onder de grafiek. Bij Bentley is 2025 leeg.
- **Syntec voor 2025 komt uit `dataloket.v_leads`**, niet uit `marketing_analyse_leads`: die laatste bevat alleen de
  laatste 365 dagen en mist dus een deel van 2025.

## Opzet

- Een eigen opzet in Marketing analyse, net als Maandrapport Jana (eigen `formaat`, eigen weergave), **maandelijks**.
  De rapportmaand is de laatste volle kalendermaand.
- **Alleen cijfers**: geen samenvatting, geen oordeel, geen benchmark en geen kleur voor "goed of slecht".
  Een verschil staat als ▲/▼ met een percentage, in neutrale inkt.
- Zes tabbladen: **Samenvatting**, **Van den Udenhout**, **Porsche Centrum Brabant**, **Porsche Centrum Maastricht**,
  **PGZ** en **Bentley Maastricht**.
- Per tabblad een raster met **drie grafieken naast elkaar**. Elke kaart heeft:
  - linksboven de titel, met daaronder in kleine letters waar je precies naar kijkt (bron, website, definitie);
  - rechtsboven drie scorekaartjes, elk met de periodes die worden vergeleken:
    1. **Jaar tot nu** (jan t/m rapportmaand), verschil met dezelfde maanden vorig jaar;
    2. **Rapportmaand tegen de maand ervoor** (nov tegen okt);
    3. **Rapportmaand tegen dezelfde maand vorig jaar** (nov 2026 tegen nov 2025);
  - de lijngrafiek met maandpunten;
  - onderaan de legenda.
- **Merktabbladen**: x-as jan t/m dec, één lijn per jaar (2025, 2026, 2027), en elk jaar heeft altijd dezelfde kleur:
  2025 groenblauw, 2026 blauw en 2027 oranje (gecontroleerd op kleurenblindheid).
- **Samenvatting**: alleen 2026 en 2027, één lijn per bedrijf (vaste kleur per bedrijf). De scorekaartjes tellen
  alle bedrijven samen; een percentage (aandeel betaald) is gewogen op sessies.
- **Maanden zonder meting zijn leeg, nooit 0** (Porsche Brabant en Maastricht van 25 jun t/m 11 aug 2026).
  "Jaar tot nu tegen vorig jaar" vergelijkt dan alleen de maanden die in beide jaren gemeten zijn. Een sterretje
  en één regel onder de grafiek zeggen dat.
- Een cijfer dat een bedrijf niet meet (sollicitaties bij Porsche en Bentley) krijgt een kaart met "niet gemeten".
  Zo heeft elk tabblad dezelfde opbouw.

## Metrics per tabblad

### Van den Udenhout (10 grafieken)

| # | Titel | Definitie | Bron |
|---|---|---|---|
| 1 | Bezoeken op de website | Sessies udenhout.nl, hostregels zoals in de semantic layer | GA4 255949462 |
| 2 | Aandeel betaald verkeer | Sessies uit betaalde GA4-kanaalgroepen ÷ alle sessies (indeling hieronder) | GA4 + blok Kanaalgroepering |
| 3 | Organische vindbaarheid | Sessies uit zoekmachines, Google Bedrijfsprofiel en AI-assistenten (indeling hieronder) | GA4 + blok Kanaalgroepering |
| 4 | Totale marketinguitgaven (exclusief HRM) | Advertentieplatformen (Google Ads "Udenhout" en "Van den Udenhout Lease", Meta "Van den Udenhout", LinkedIn "Van den Udenhout Groep") min wervingscampagnes, + handmatige kosten uit Kostenverdeling (`lead_kanaalkosten`, o.a. Gaspedaal) | Windsor + `lead_kanaalkosten` |
| 5 | Leads in Syntec | Alle leads, online en offline, geteld op Aangelegd | `v_leads` (vanaf 2024) |
| 6 | Online leads | Syntec-kanaalgroep Internet (udenhout.nl, merksites en portals) | idem, Kanaalgroep = Internet |
| 7 | Online proefritaanvragen | Online leads met "proefrit" in Onderwerp of Kanaal | idem |
| 8 | HRM-uitgaven | Uitgaven aan alle wervingscampagnes (Meta + Google Ads), regels uit het blok Werving | Windsor |
| 9 | HRM-leads via social media | Meta `actions_lead` van wervingscampagnes | Windsor |
| 10 | Sollicitaties op de website | `generate_lead_vacature` op udenhout.nl, **gemeten vanaf 10 juni 2026** (2025 leeg) | GA4 |

### Porsche Centrum Brabant, Porsche Centrum Maastricht, PGZ en Bentley Maastricht (8 grafieken)

Dezelfde opzet, **zonder Syntec**, en met twee vervangingen:

| # | Titel | Definitie |
|---|---|---|
| 1–3 | Bezoeken, Aandeel betaald verkeer, Organische vindbaarheid | zoals hierboven, op de eigen GA4-property |
| 4 | Uitgaven advertentieplatformen (exclusief HRM) | Google Ads + Meta + LinkedIn van de accounts van het bedrijf (zoals Maandrapport Jana), zonder wervingscampagnes, **in plaats van** de totale uitgaven |
| 5 | Leads via de website | GA4-lead-events van de eigen website (lijst hieronder), **in plaats van** de Syntec-leads |
| 6 | HRM-uitgaven | wervingscampagnes van het eigen account |
| 7 | HRM-leads via social media | Meta-leads van die campagnes |
| 8 | Sollicitaties op de website | alleen pgz.nl meet dit (vanaf 27 mei 2026); Porsche Brabant, Porsche Maastricht en Bentley: "niet gemeten" |

Een vaste regel uit het blok Werving: de wervingsaccounts van Porsche Centrum Brabant en PGZ zijn samen **Porsche Groep
Zuid** en zijn niet te splitsen. In het voorstel staan ze op het tabblad Porsche Centrum Brabant. PGZ heeft daarom
geen eigen HRM-kaarten.

### Samenvatting (8 grafieken, lijn per bedrijf)

Bezoeken, Aandeel betaald verkeer, Organische vindbaarheid, Uitgaven advertentieplatformen, Leads via de website,
HRM-uitgaven, HRM-leads via social media en Sollicitaties op de website.
**Keuze:** op de samenvatting gebruikt ook Van den Udenhout de uitgaven aan advertentieplatformen en de GA4-websiteleads.
Dan betekent elke lijn hetzelfde. De totale uitgaven en de Syntec-cijfers staan op het tabblad Van den Udenhout.

## Leads via de website: welke conversies tellen (ter bespreking)

Voorstel: neem **precies de definitie van Maandrapport Jana**: alle events met Lead = ja in de tabel "Lead-events per
website" van de semantic layer. Dan geven Kirstens rapport en Jana's rapport hetzelfde getal.

| Website | Telt mee (Lead = ja) | Soort | Telt niet mee |
|---|---|---|---|
| Porsche Centrum Brabant, Porsche Centrum Maastricht, PGZ | `generate_lead_proefrit` | Proefrit | `generate_lead_vacature` (werving), `generate_lead_nieuwsbrief`, `generate_lead_snelsolliciteren`, `generate_lead_meeloopdagen` |
| | `generate_lead_offerte` (PGZ vanaf 11 okt 2026) | Offerte | |
| | `generate_lead_contact` | Contactaanvraag | |
| | `generate_lead_info` | Meer informatie | |
| | `generate_lead_werkplaats`, `generate_lead_werkplaatsafspraak` | Werkplaatsafspraak | |
| | `generate_lead_financieren` | Financiering | |
| | `generate_lead_verzekeren` | Verzekering | |
| | `generate_lead`, `generate_lead_` (oude meting) | Overig | |
| | `leadformulier_productpage` (oude meting, alleen Porsche) | Overig | |
| Bentley Maastricht | `Contactaanvraag` met `/caw-bedankt/offerte/` (t/m 29 sep 2026) | Offerte | `Contactaanvraag` zonder dat pad |
| | `generate_lead_offerte` (vanaf 20 okt 2026) | Offerte | |
| | `generate_lead_contact` (vanaf 21 okt 2026) | Contactaanvraag | |
| | `generate_lead_werkplaats` (vanaf 21 okt 2026) | Werkplaatsafspraak | |

Punten om te bespreken:
1. **Werkplaatsafspraken meetellen?** Dat is after sales, geen verkooplead. Een alternatief is één cijfer "Verkoopleads"
   (proefrit, offerte, contact, meer informatie, financiering, verzekering, overig), met werkplaats apart of weg.
2. **2025 is niet nagelopen.** De tabel in de semantic layer is gecontroleerd voor december 2025 t/m november 2026.
   Voor de lijn van 2025 moet eerst in Windsor blijken welke events toen vuurden. Waarschijnlijk is dat de oude meting
   (`generate_lead`, `leadformulier_productpage`). Is 2025 niet vergelijkbaar, dan staat dat onder de grafiek.
3. **Bentley** meet pas sinds 20/21 oktober 2026 volledig. Daarvoor telt alleen de offerte.
4. Tellen gebeurt op `event_count`: dat zijn events, geen personen.

## Aandeel betaald verkeer: indeling van de GA4-kanaalgroepen

Dit komt als kolom **Betaald** bij het blok Kanaalgroepering in de semantic layer.

| GA4-kanaalgroep | Betaald? | Toelichting |
|---|---|---|
| Paid Search (Google Ads, Microsoft Ads) | **betaald** | |
| Paid Social (Meta Ads, LinkedIn Ads) | **betaald** | |
| Paid portals (Gaspedaal, overige autoportals) | **betaald** | volgens de eigenaar is portalverkeer altijd betaald |
| Paid overig (betaalde e-mail & leadpartners, display/programmatic) | **betaald** | o.a. optout / cpc |
| Search organisch | onbetaald | |
| Social organisch | onbetaald | |
| AI-assistenten | onbetaald | |
| E-mail | onbetaald | eigen mailings; mailings van een leadpartner staan al onder Paid overig |
| Direct & offline | onbetaald | |
| Merk & importeur | onbetaald | |
| Verwijzingen (incl. Pepper en vacaturesites) | onbetaald | |
| Intern & test | onbetaald | telt mee in het totaal, zoals de semantic layer zegt |
| Onbekend | onbetaald | niet raden; (data not available) is vermoedelijk vaak Google Ads, dus het aandeel valt eerder iets te laag uit |

**Aandeel betaald verkeer** = sessies in de betaalde groepen ÷ alle sessies van de website (dezelfde noemer als
Bezoeken). Wil je Intern & test en Onbekend uit de noemer laten, dan moet dat besloten worden. Mijn advies is ze erin te
laten, zodat het getal bij Bezoeken past.

## Organische vindbaarheid: welke kanalen

| Telt mee | GA4-kanaalgroep › kanaal |
|---|---|
| ja | Search organisch › Google organisch |
| ja | Search organisch › Google Bedrijfsprofiel |
| ja | Search organisch › Bing & Microsoft organisch |
| ja | Search organisch › Overige zoekmachines (DuckDuckGo, Ecosia, Yahoo …) |
| ja | Search organisch › Google Shopping (gratis vermeldingen, alleen VELOO) |
| ja | AI-assistenten › ChatGPT |
| ja | AI-assistenten › Overige AI-assistenten (Gemini, Perplexity, Copilot …) |
| **voorstel, bespreken** | Verwijzingen › Deal- en communitysites (Pepper, Tweakers, merkforums): onbetaalde portals |
| **voorstel, bespreken** | startpagina's (startpagina.nl, kadaza, symbaloo). Die staan nu in Overige verwijzingen en worden dan een eigen kanaal |
| nee | Paid portals (Gaspedaal en de andere autoportals): altijd betaald |
| nee | Social organisch, E-mail, Direct & offline, Merk & importeur, Vacaturesites, Overige verwijzingen |

## Nog open

1. **De indelingen moeten in de semantic layer.** In het blok Kanaalgroepering komen een kolom Betaald, een vlag
   Organische vindbaarheid en het nieuwe kanaal Startpagina's (nu nog in Overige verwijzingen). Dat gebeurt samen met
   de bouw.
2. **Bouwen**: een nieuwe opzet met een eigen `formaat`, de weergave in het dashboard (met de uitklapbare definities
   en de tweede as op de samenvatting) en een paragraaf in de skill.
3. **Let op bij twee assen**: waar de assen elkaar kruisen, lijkt een lijn op de rechteras soms hoger te liggen dan
   udenhout.nl. De vierkante punten en "(linkeras)/(rechteras)" in de legenda maken het verschil duidelijk. De echte
   aantallen staan in de tooltip.
