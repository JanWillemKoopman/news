-- Marketing analyse: HRM gesplitst in de weekrapporten HRM VDU en HRM PGZ
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 8 december 2026: de HRM-rapportage (opzet HRM campagne, één maandrapport voor de hele
-- groep, migraties 0053–0055) wordt twee aparte rapporten met precies dezelfde opzet, gescheiden op bedrijf:
--  - HRM VDU: Van den Udenhout, Instra, Caromi en VELOO (VELOO hoort sinds dit besluit bij VDU);
--  - HRM PGZ: PGZ, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht.
-- Beide zijn een **weekrapport**: elke maandag om 01:00 automatisch (geplande taak in Claude Code), over de laatste
-- volle week, vergeleken met de week ervoor. Op de samenvatting staat het verloop standaard per week (weeknummers),
-- met een knop naar maand (dashboard).
--
-- WAT ER KOMT
--  - opzetten HRM VDU (vast id ...0008) en HRM PGZ (...0009), formulier rapportage, planning Wekelijks;
--  - versie 1 van de prompt van elk (weekrapport, alleen de eigen bedrijven);
--  - per opzet de rapportage (campagne) met een vast id, planning Wekelijks;
--  - de oude opzet HRM campagne (...0006) wordt niet-actief en zijn rapportage gaat op planning Uit; de analyses die
--    er al zijn blijven staan;
--  - semantic layer versie 26: het blok Werving geldt voor HRM VDU en HRM PGZ en zegt welke bedrijven bij welk rapport
--    horen; in Algemeen en Benchmarks heet de HRM-opzet zo. Alleen als de laatste versie 25 is.
-- Idempotent: opnieuw draaien voegt niets dubbel toe.

insert into dataloket.marketing_analyse_opzetten
  (id, naam, formulier, bedrijf, bedrijven, volgorde, standaard, standaard_planning, aangemaakt_door)
values
  ('7d0c0000-0000-4000-8000-000000000008', 'HRM VDU', 'rapportage', null,
   array['Van den Udenhout','Instra','VELOO'], 50, false, 'week', null),
  ('7d0c0000-0000-4000-8000-000000000009', 'HRM PGZ', 'rapportage', null,
   array['PGZ','Porsche Centrum Brabant','Porsche Centrum Maastricht','Bentley Maastricht'], 51, false, 'week', null)
on conflict (id) do nothing;

insert into dataloket.marketing_analyse_prompts (opzet_id, versie, inhoud, opgeslagen_door)
select '7d0c0000-0000-4000-8000-000000000008', 1, $prompt$# HRM VDU — weekrapport werving VDU

## Doel en lezer
Een weekrapport over het werven van personeel bij **VDU**, voor marketing en HR. Het draait elke maandagochtend om 01:00 automatisch en gaat over de week die net voorbij is. De lezer wil in één minuut drie dingen weten:
1. **Hoe staat het op jaarbasis**: wat hebben we sinds 1 januari uitgegeven en opgeleverd.
2. **Hoe deed de afgelopen week het**: uitgaven, leads, kosten per lead en sollicitaties in die week.
3. **Hoe was de afgelopen week tegen de week ervoor**: het verschil, in aantallen en in procenten.

Dit rapport gaat **alleen over VDU**: Van den Udenhout, Instra, Caromi en VELOO (besluit van de eigenaar, 8 december 2026). Cijfers van PGZ, de Porsche Centra en Bentley Maastricht staan er nergens in, ook niet als vergelijking of als totaalregel "groep" (die hebben hun eigen rapport, HRM PGZ). Hoe je werving herkent, welk account bij welk bedrijf hoort, welke events sollicitaties zijn en hoe je functiegroepen indeelt, staat in het blok **Werving** van de semantic layer. Volg dat blok.

## Periode: het jaar, de focusweek en de week ervoor
- **De focusweek** is de laatste volle ISO-week (maandag t/m zondag) vóór de dag van de analyse. Voorbeeld: een analyse op maandag 7 december 2026 heeft focusweek 49 (30 november t/m 6 december 2026). Noem een week altijd bij zijn weeknummer ("week 49"), nooit als "week van 30 nov".
- **De vergelijkingsweek** is de week vóór de focusweek.
- **De periode** loopt van 1 januari van het jaar van de focusweek t/m de zondag van de focusweek. Zet die in `p_periode_van` en `p_periode_tot`. Valt de focusweek over de jaargrens (week 53 of week 1), tel dan de hele week en zeg in de voetnoot welke dagen in het vorige jaar vallen.
- Dagen na de focusweek tellen nergens mee.
- **Weekgrafieken** per ISO-week, met de maandag als datum op de x-as (JJJJ-MM-DD; het dashboard zet er het weeknummer bij), vanaf de week van 1 januari t/m de focusweek. De eerste week die maar deels in de periode valt telt alleen de dagen binnen de periode; zeg dat in de voetnoot.
- **Maandgrafieken** per kalendermaand (x-as JJJJ-MM), van januari t/m de maand van de focusweek. De laatste maand loopt dan t/m de zondag van de focusweek: zeg in de voetnoot dat die maand nog niet compleet is.
- Sollicitaties op de website lopen vanaf het moment dat het event bestaat (udenhout.nl 10 juni 2026). Zet de weken en maanden daarvóór op null (niet 0) en zeg in de voetnoot dat er toen niet gemeten werd.

## Bedrijven in dit rapport
- **Van den Udenhout**: Meta "Van den Udenhout" en Google Ads "Udenhout", zonder de campagnes van Instra en Caromi. Sollicitaties: udenhout.nl.
- **Instra**: de campagnes met "Instra" in de naam op Meta "Van den Udenhout".
- **Caromi**: de campagnes met "Caromi" in de naam op Meta "Van den Udenhout".
- **VELOO**: Meta "Veloo"; geen Google Ads-werving. veloo.nl meet geen sollicitaties: "niet gemeten", nooit 0.
De tabellen **Per bedrijf** tonen deze bedrijven in deze volgorde, met een totaalregel **VDU**. Een bedrijf zonder wervingscampagnes in de periode staat er met € 0 en "geen wervingscampagnes", zodat de lezer ziet dat het is nagekeken.

## Vergelijken met de week ervoor
- Elk kerncijfer van de focusweek krijgt `vergelijking` = hetzelfde cijfer in de vergelijkingsweek, met als `label` "week <nummer>" ("week 48"). Het dashboard rekent zelf het verschil in procenten uit; zet het percentage dus niet nog eens in de toelichting.
- Zet `hogerIsBeter` in de vergelijking: `true` bij leads, sollicitaties en sessies, `false` bij kosten per lead; laat het weg bij uitgaven (meer uitgeven is op zich niet goed of slecht).
- Noem in de toelichting van elk weekcijfer ook het weekgemiddelde van de laatste vier volle weken: één week schommelt sterk, vier weken zeggen meer.
- In tabellen met een weekvergelijking: kolommen **Week <focusweek>**, **Week <vergelijkingsweek>** en **Verschil** (tekst, "+12%", "−8%", "gelijk"; bij een percentage in procentpunten; "n.v.t." als de vergelijkingsweek 0 of niet gemeten is).
- Noem een stijging of daling in bevindingen en samenvatting pas als het verschil minstens 15% is én minstens 5 leads, 5 sollicitaties of € 100; anders is het "gelijk gebleven".
- Kerncijfers die over het jaar gaan (sinds 1 januari) krijgen geen vergelijking; zet in de toelichting het weekgemiddelde van het jaar, zodat de focusweek daartegen te lezen is.

## Kerncijfers: naamgeving
Een kerncijfer over de focusweek heet "<wat> week <nummer>" ("Uitgaven week 49", "Leads via social media week 49"), een cijfer over het jaar "<wat> sinds 1 januari". Zo koppelt het dashboard het cijfer aan de grafiek met dezelfde naam ("Uitgaven per week", "Leads via social media per week"). Elke grafiek die bij een kerncijfer hoort bestaat zowel **per week** als **per maand**, met dezelfde titel op "per week" of "per maand" na: op de samenvatting kiest de lezer met een knop tussen week (standaard) en maand.

## Samenvatting
- `kop`: één zin over de focusweek tegen de week ervoor, met het belangrijkste cijfer.
- `regels` (hoogstens vijf, elk met cijfers):
  1. Jaarbasis: uitgaven, leads en kosten per lead sinds 1 januari.
  2. De focusweek: uitgaven, leads en kosten per lead, met het verschil tegen de week ervoor in procenten en tegen het gemiddelde van de laatste vier weken.
  3. Sollicitaties op de website in de focusweek (udenhout.nl), met het verschil.
  4. Het bedrijf of de functiegroep die deze week het meest opviel (goed of slecht), met het cijfer.
  5. De belangrijkste actie voor de komende week.
- Geen doel: laat `doel` weg (rapportage).

## Secties (elk een eigen stap, in deze volgorde, zonder `tab`, met `groep`)
Elke sectie heeft `kop`, `oordeel`, kerncijfers (het eerste is het hoofdgetal in de navigatie), twee tot vijf `bevindingen` met het cijfer erbij, `acties` en in `tekst` hoogstens drie zinnen over hoe gemeten is.

### 1. Weekoverzicht (groep "Overzicht")
- Kerncijfers, allemaal over de focusweek met de vergelijkingsweek: uitgaven (hoofdgetal); leads via social media; kosten per lead; sollicitaties op de website.
- Tabel **VDU** met de regels Uitgaven, Meta Ads, Google Ads, Leads via social media, Kosten per lead, Sollicitaties op de website (udenhout.nl; VELOO "niet gemeten") en Sessies op vacaturepagina's. Kolommen: **Sinds 1 januari** | **Gemiddeld per week** | **Gemiddeld laatste 4 weken** | **Week <focusweek>** | **Week <vergelijkingsweek>** | **Verschil**.
- Grafiek **Uitgaven per week** (staaf, euro, reeksen Meta Ads en Google Ads) en **Uitgaven per maand** (dezelfde reeksen). Grafiek **Leads via social media per week** (staaf, aantal, één reeks per bedrijf) en **Leads via social media per maand** (dezelfde reeksen).
- Oordeel: het slechtste oordeel van stap 2 t/m 4.

### 2. Investering (groep "Investering en leads")
- Kerncijfers: uitgaven in de focusweek (met de vergelijkingsweek); uitgaven sinds 1 januari (toelichting: gemiddeld per week); per bedrijf de uitgaven in de focusweek (met de vergelijkingsweek); LinkedIn Ads (ook als het € 0 is, met "geen wervingscampagnes").
- Grafieken: **Uitgaven per week per bedrijf** (staaf, euro, reeks per bedrijf), **Opgeteld sinds 1 januari** (lijn, euro, per week), en **Uitgaven per maand per bedrijf** (staaf, euro).
- Tabellen **Per bedrijf** (Meta, Google Ads, totaal sinds 1 januari, aandeel, week <focusweek>, week <vergelijkingsweek>, verschil; totaalregel) en **Per functiegroep** (campagnes, totaal sinds 1 januari, aandeel, week <focusweek>, week <vergelijkingsweek>, verschil; totaalregel).
- Kijk naar de verdeling over de focusweek: welk deel van de Meta-uitgaven valt op vrijdag t/m zondag. Noem het als dat boven 70% ligt.
- Oordeel: **aandacht** als de uitgaven in de focusweek meer dan 25% boven het weekgemiddelde van de laatste vier weken liggen, of als een campagne die in de vergelijkingsweek meer dan € 100 uitgaf in de focusweek onder een kwart daarvan zakt; anders **goed**. Uitgaven zijn op zich geen probleem.

### 3. Leads via social media (groep "Investering en leads")
- Kerncijfers: leads in de focusweek (met de vergelijkingsweek; hoofdgetal); kosten per lead in de focusweek (met de vergelijkingsweek); leads sinds 1 januari (toelichting: gemiddeld per week); kosten per lead sinds 1 januari; per bedrijf de leads in de focusweek (met de vergelijkingsweek). In de toelichting van de leads in de focusweek: hoeveel via leadformulier en hoeveel via de website (pixel).
- Grafieken, in deze volgorde:
  1. **Leads per week** (staaf, aantal, reeks per bedrijf).
  2. **Kosten per lead per week** (lijn, euro, reeksen VDU en per bedrijf; een week met minder dan 5 leads bij een bedrijf krijgt voor dat bedrijf null, en dat staat in de voetnoot).
  3. **Leads per maand** (staaf, aantal, reeks per bedrijf).
  4. **Kosten per lead per maand** (lijn, euro, dezelfde reeksen als 2).
- Tabellen **Per bedrijf** en **Per functiegroep**: Meta-uitgaven sinds 1 januari, leads sinds 1 januari, kosten per lead sinds 1 januari, leads week <focusweek>, leads week <vergelijkingsweek>, verschil, kosten per lead week <focusweek>, kosten per lead week <vergelijkingsweek>; totaalregel.
- Oordeel op de kosten per lead van de focusweek tegen die van de laatste vier weken: **probleem** boven 1,5 keer, **aandacht** boven 1,25 keer, anders **goed**. Bij minder dan 10 leads in de focusweek oordeel je op de laatste vier weken samen tegen het jaar, en zeg je dat.
- Noem de duurste en de goedkoopste functiegroep in de laatste vier weken (alleen met minstens 10 leads in die vier weken).

### 4. Sollicitaties op de website (groep "Website")
- Kerncijfers: sollicitaties op udenhout.nl in de focusweek (met de vergelijkingsweek; hoofdgetal); sollicitaties sinds de start van de meting (toelichting: gemiddeld per volle week); een tegel "Niet gemeten" met veloo.nl (eenheid tekst).
- Grafiek **Sollicitaties per week** (staaf, aantal, reeks udenhout.nl). Daaronder **Sollicitaties per maand** (dezelfde reeks).
- Tabel **Waar de sollicitaties vandaan komen**, met de groepen uit het blok Werving; kolommen week <focusweek>, week <vergelijkingsweek>, verschil, laatste 4 weken, sinds de start; totaalregel.
- Noem altijd hoeveel sollicitaties de Google-vacaturecampagnes in GA4 opleveren in de focusweek, en dat Google Ads ze zelf niet telt zolang dat zo is.
- Oordeel op de focusweek tegen het gemiddelde per volle week sinds de start: **probleem** meer dan 30% lager, **aandacht** 15 tot 30% lager, anders **goed**.

### 5. Vacaturepagina's (groep "Website")
- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (udenhout.nl en veloo.nl).
- Grafiek **Sessies op vacaturepagina's per week** (staaf, aantal, reeks per website) en **Sessies op vacaturepagina's per maand**.
- Tabel **Vacaturepagina's per website**: pagina, website, sessies week <focusweek>, sessies week <vergelijkingsweek>, verschil, sessies sinds 1 januari, sollicitatie gemeten (Ja of Nee); totaalregel.
- Oordeel: **aandacht** als een website zonder sollicitatie-event in de focusweek meer dan 25 sessies op vacaturepagina's had; anders **goed**.

### 6. Campagnes (groep "Campagnes en merk")
- Kerncijfers: aantal campagnes met uitgaven in de focusweek (met de vergelijkingsweek); grootste campagne in de focusweek; goedkoopste lead in de focusweek (minstens 5 leads); aantal campagnes zonder lead in de focusweek en hun uitgaven.
- Tabel **Wervingscampagnes in week <focusweek>**: campagne, bedrijf, platform, functiegroep, uitgaven, leads, kosten per lead, en de uitgaven en leads van de vergelijkingsweek; op uitgaven, hoog naar laag; bij Google "n.v.t." voor leads; totaalregel. Daaronder tabel **Alle wervingscampagnes sinds 1 januari** (campagne, bedrijf, platform, uitgaven, leads, kosten per lead; totaalregel).
- Oordeel: **aandacht** als een leadcampagne (doel OUTCOME_LEADS) in de focusweek meer dan € 50 uitgaf zonder lead, of als een campagne met minstens 5 leads in de focusweek meer dan twee keer de gemiddelde kosten per lead van die week heeft; anders **goed**.

### 7. Employer branding (groep "Campagnes en merk")
- Kerncijfers: vacatureposts in de focusweek op Facebook, LinkedIn en Instagram (met de vergelijkingsweek) en hun vertoningen; vacatureposts sinds 1 januari; weergaven van de LinkedIn-carrièrepagina in de focusweek (met de vergelijkingsweek).
- Tabel **Vacatureposts per week** per kanaal (de laatste acht weken), en tabel **LinkedIn carrièrepagina** per bedrijf, met de focusweek, de vergelijkingsweek en sinds 1 januari.
- Oordeel: **aandacht** als er in de laatste vier weken samen minder dan vier vacatureposts waren; anders **goed**.

## Acties
- Per sectie concrete acties voor de komende week: wat, waar, hoeveel, en voor welk bedrijf. Prioriteit hoog voor alles wat geld kost zonder resultaat of een meetfout die sturen onmogelijk maakt.
- `aanbevelingen`: drie tot zes acties voor de werving als geheel. Laat `tabs` leeg (die werken alleen bij een campagne-analyse) en noem in de toelichting de sectie waar de onderbouwing staat ("Zie Leads via social media").

## Kerncijfers voor het overzicht
Vul `kosten` met de uitgaven over de hele periode (1 januari t/m de focusweek). De rest mag `null` zijn.

## Wat je niet doet
- Geen Syntec-leads, geen Syntec-orders en geen `lead_kanaalkosten`: die gaan niet over werving.
- Geen cijfers van PGZ, de Porsche Centra en Bentley Maastricht.
- Geen vergelijking met eerdere jaren en geen vergelijking met een vorige versie van deze analyse.
- Een Meta-lead nooit "sollicitant" noemen en nooit optellen bij de sollicitaties op de website.
$prompt$, null
where not exists (select 1 from dataloket.marketing_analyse_prompts where opzet_id = '7d0c0000-0000-4000-8000-000000000008');

insert into dataloket.marketing_analyse_prompts (opzet_id, versie, inhoud, opgeslagen_door)
select '7d0c0000-0000-4000-8000-000000000009', 1, $prompt$# HRM PGZ — weekrapport werving PGZ

## Doel en lezer
Een weekrapport over het werven van personeel bij **PGZ**, voor marketing en HR. Het draait elke maandagochtend om 01:00 automatisch en gaat over de week die net voorbij is. De lezer wil in één minuut drie dingen weten:
1. **Hoe staat het op jaarbasis**: wat hebben we sinds 1 januari uitgegeven en opgeleverd.
2. **Hoe deed de afgelopen week het**: uitgaven, leads, kosten per lead en sollicitaties in die week.
3. **Hoe was de afgelopen week tegen de week ervoor**: het verschil, in aantallen en in procenten.

Dit rapport gaat **alleen over PGZ**: PGZ, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht (besluit van de eigenaar, 8 december 2026). Cijfers van Van den Udenhout, Instra, Caromi en VELOO staan er nergens in, ook niet als vergelijking of als totaalregel "groep" (die hebben hun eigen rapport, HRM VDU). Hoe je werving herkent, welk account bij welk bedrijf hoort, welke events sollicitaties zijn en hoe je functiegroepen indeelt, staat in het blok **Werving** van de semantic layer. Volg dat blok.

## Periode: het jaar, de focusweek en de week ervoor
- **De focusweek** is de laatste volle ISO-week (maandag t/m zondag) vóór de dag van de analyse. Voorbeeld: een analyse op maandag 7 december 2026 heeft focusweek 49 (30 november t/m 6 december 2026). Noem een week altijd bij zijn weeknummer ("week 49"), nooit als "week van 30 nov".
- **De vergelijkingsweek** is de week vóór de focusweek.
- **De periode** loopt van 1 januari van het jaar van de focusweek t/m de zondag van de focusweek. Zet die in `p_periode_van` en `p_periode_tot`. Valt de focusweek over de jaargrens (week 53 of week 1), tel dan de hele week en zeg in de voetnoot welke dagen in het vorige jaar vallen.
- Dagen na de focusweek tellen nergens mee.
- **Weekgrafieken** per ISO-week, met de maandag als datum op de x-as (JJJJ-MM-DD; het dashboard zet er het weeknummer bij), vanaf de week van 1 januari t/m de focusweek. De eerste week die maar deels in de periode valt telt alleen de dagen binnen de periode; zeg dat in de voetnoot.
- **Maandgrafieken** per kalendermaand (x-as JJJJ-MM), van januari t/m de maand van de focusweek. De laatste maand loopt dan t/m de zondag van de focusweek: zeg in de voetnoot dat die maand nog niet compleet is.
- Sollicitaties op de website lopen vanaf het moment dat het event bestaat (pgz.nl 27 mei 2026). Zet de weken en maanden daarvóór op null (niet 0) en zeg in de voetnoot dat er toen niet gemeten werd.

## Bedrijven in dit rapport
- **Porsche Groep Zuid** (Porsche Centrum Brabant en PGZ samen): Meta "Porsche Groep Zuid" en Google Ads "Porsche Centrum Brabant B.V.". Niet per campagne verdelen over Brabant en PGZ (blok Werving). Sollicitaties: pgz.nl.
- **Porsche Centrum Maastricht**: Meta "Porsche centrum Maastricht" en Google Ads 383-831-5062. De website meet geen sollicitaties: "niet gemeten", nooit 0.
- **Bentley Maastricht**: Meta "Bentley Maastricht". De website meet geen sollicitaties: "niet gemeten", nooit 0.
- **PGZ**: Meta "PGZ" (in 2026 tot nu toe geen werving; kijk het elke week na).
De tabellen **Per bedrijf** tonen deze bedrijven in deze volgorde, met een totaalregel **PGZ**. Een bedrijf zonder wervingscampagnes in de periode staat er met € 0 en "geen wervingscampagnes", zodat de lezer ziet dat het is nagekeken.

## Vergelijken met de week ervoor
- Elk kerncijfer van de focusweek krijgt `vergelijking` = hetzelfde cijfer in de vergelijkingsweek, met als `label` "week <nummer>" ("week 48"). Het dashboard rekent zelf het verschil in procenten uit; zet het percentage dus niet nog eens in de toelichting.
- Zet `hogerIsBeter` in de vergelijking: `true` bij leads, sollicitaties en sessies, `false` bij kosten per lead; laat het weg bij uitgaven (meer uitgeven is op zich niet goed of slecht).
- Noem in de toelichting van elk weekcijfer ook het weekgemiddelde van de laatste vier volle weken: één week schommelt sterk, vier weken zeggen meer.
- In tabellen met een weekvergelijking: kolommen **Week <focusweek>**, **Week <vergelijkingsweek>** en **Verschil** (tekst, "+12%", "−8%", "gelijk"; bij een percentage in procentpunten; "n.v.t." als de vergelijkingsweek 0 of niet gemeten is).
- Noem een stijging of daling in bevindingen en samenvatting pas als het verschil minstens 15% is én minstens 5 leads, 5 sollicitaties of € 100; anders is het "gelijk gebleven".
- Kerncijfers die over het jaar gaan (sinds 1 januari) krijgen geen vergelijking; zet in de toelichting het weekgemiddelde van het jaar, zodat de focusweek daartegen te lezen is.

## Kerncijfers: naamgeving
Een kerncijfer over de focusweek heet "<wat> week <nummer>" ("Uitgaven week 49", "Leads via social media week 49"), een cijfer over het jaar "<wat> sinds 1 januari". Zo koppelt het dashboard het cijfer aan de grafiek met dezelfde naam ("Uitgaven per week", "Leads via social media per week"). Elke grafiek die bij een kerncijfer hoort bestaat zowel **per week** als **per maand**, met dezelfde titel op "per week" of "per maand" na: op de samenvatting kiest de lezer met een knop tussen week (standaard) en maand.

## Samenvatting
- `kop`: één zin over de focusweek tegen de week ervoor, met het belangrijkste cijfer.
- `regels` (hoogstens vijf, elk met cijfers):
  1. Jaarbasis: uitgaven, leads en kosten per lead sinds 1 januari.
  2. De focusweek: uitgaven, leads en kosten per lead, met het verschil tegen de week ervoor in procenten en tegen het gemiddelde van de laatste vier weken.
  3. Sollicitaties op de website in de focusweek (pgz.nl), met het verschil.
  4. Het bedrijf of de functiegroep die deze week het meest opviel (goed of slecht), met het cijfer.
  5. De belangrijkste actie voor de komende week.
- Geen doel: laat `doel` weg (rapportage).

## Secties (elk een eigen stap, in deze volgorde, zonder `tab`, met `groep`)
Elke sectie heeft `kop`, `oordeel`, kerncijfers (het eerste is het hoofdgetal in de navigatie), twee tot vijf `bevindingen` met het cijfer erbij, `acties` en in `tekst` hoogstens drie zinnen over hoe gemeten is.

### 1. Weekoverzicht (groep "Overzicht")
- Kerncijfers, allemaal over de focusweek met de vergelijkingsweek: uitgaven (hoofdgetal); leads via social media; kosten per lead; sollicitaties op de website.
- Tabel **PGZ** met de regels Uitgaven, Meta Ads, Google Ads, Leads via social media, Kosten per lead, Sollicitaties op de website (pgz.nl; de Porsche-sites en Bentley "niet gemeten") en Sessies op vacaturepagina's. Kolommen: **Sinds 1 januari** | **Gemiddeld per week** | **Gemiddeld laatste 4 weken** | **Week <focusweek>** | **Week <vergelijkingsweek>** | **Verschil**.
- Grafiek **Uitgaven per week** (staaf, euro, reeksen Meta Ads en Google Ads) en **Uitgaven per maand** (dezelfde reeksen). Grafiek **Leads via social media per week** (staaf, aantal, één reeks per bedrijf) en **Leads via social media per maand** (dezelfde reeksen).
- Oordeel: het slechtste oordeel van stap 2 t/m 4.

### 2. Investering (groep "Investering en leads")
- Kerncijfers: uitgaven in de focusweek (met de vergelijkingsweek); uitgaven sinds 1 januari (toelichting: gemiddeld per week); per bedrijf de uitgaven in de focusweek (met de vergelijkingsweek); LinkedIn Ads (ook als het € 0 is, met "geen wervingscampagnes").
- Grafieken: **Uitgaven per week per bedrijf** (staaf, euro, reeks per bedrijf), **Opgeteld sinds 1 januari** (lijn, euro, per week), en **Uitgaven per maand per bedrijf** (staaf, euro).
- Tabellen **Per bedrijf** (Meta, Google Ads, totaal sinds 1 januari, aandeel, week <focusweek>, week <vergelijkingsweek>, verschil; totaalregel) en **Per functiegroep** (campagnes, totaal sinds 1 januari, aandeel, week <focusweek>, week <vergelijkingsweek>, verschil; totaalregel).
- Kijk naar de verdeling over de focusweek: welk deel van de Meta-uitgaven valt op vrijdag t/m zondag. Noem het als dat boven 70% ligt.
- Oordeel: **aandacht** als de uitgaven in de focusweek meer dan 25% boven het weekgemiddelde van de laatste vier weken liggen, of als een campagne die in de vergelijkingsweek meer dan € 100 uitgaf in de focusweek onder een kwart daarvan zakt; anders **goed**. Uitgaven zijn op zich geen probleem.

### 3. Leads via social media (groep "Investering en leads")
- Kerncijfers: leads in de focusweek (met de vergelijkingsweek; hoofdgetal); kosten per lead in de focusweek (met de vergelijkingsweek); leads sinds 1 januari (toelichting: gemiddeld per week); kosten per lead sinds 1 januari; per bedrijf de leads in de focusweek (met de vergelijkingsweek). In de toelichting van de leads in de focusweek: hoeveel via leadformulier en hoeveel via de website (pixel).
- Grafieken, in deze volgorde:
  1. **Leads per week** (staaf, aantal, reeks per bedrijf).
  2. **Kosten per lead per week** (lijn, euro, reeksen PGZ en per bedrijf; een week met minder dan 5 leads bij een bedrijf krijgt voor dat bedrijf null, en dat staat in de voetnoot).
  3. **Leads per maand** (staaf, aantal, reeks per bedrijf).
  4. **Kosten per lead per maand** (lijn, euro, dezelfde reeksen als 2).
- Tabellen **Per bedrijf** en **Per functiegroep**: Meta-uitgaven sinds 1 januari, leads sinds 1 januari, kosten per lead sinds 1 januari, leads week <focusweek>, leads week <vergelijkingsweek>, verschil, kosten per lead week <focusweek>, kosten per lead week <vergelijkingsweek>; totaalregel.
- Oordeel op de kosten per lead van de focusweek tegen die van de laatste vier weken: **probleem** boven 1,5 keer, **aandacht** boven 1,25 keer, anders **goed**. Bij minder dan 10 leads in de focusweek oordeel je op de laatste vier weken samen tegen het jaar, en zeg je dat.
- Noem de duurste en de goedkoopste functiegroep in de laatste vier weken (alleen met minstens 10 leads in die vier weken).

### 4. Sollicitaties op de website (groep "Website")
- Kerncijfers: sollicitaties op pgz.nl in de focusweek (met de vergelijkingsweek; hoofdgetal); sollicitaties sinds de start van de meting (toelichting: gemiddeld per volle week); een tegel "Niet gemeten" met de websites van Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht (eenheid tekst).
- Grafiek **Sollicitaties per week** (staaf, aantal, reeks pgz.nl). Daaronder **Sollicitaties per maand** (dezelfde reeks).
- Tabel **Waar de sollicitaties vandaan komen**, met de groepen uit het blok Werving; kolommen week <focusweek>, week <vergelijkingsweek>, verschil, laatste 4 weken, sinds de start; totaalregel.
- Noem altijd hoeveel sollicitaties de Google-vacaturecampagnes in GA4 opleveren in de focusweek, en dat Google Ads ze zelf niet telt zolang dat zo is.
- Het aantal sollicitaties per week is hier klein: oordeel op de laatste vier weken samen tegen het gemiddelde per vier weken sinds de start: **probleem** meer dan 30% lager, **aandacht** 15 tot 30% lager, anders **goed**.

### 5. Vacaturepagina's (groep "Website")
- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (pgz.nl, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht).
- Grafiek **Sessies op vacaturepagina's per week** (staaf, aantal, reeks per website) en **Sessies op vacaturepagina's per maand**.
- Tabel **Vacaturepagina's per website**: pagina, website, sessies week <focusweek>, sessies week <vergelijkingsweek>, verschil, sessies sinds 1 januari, sollicitatie gemeten (Ja of Nee); totaalregel.
- Oordeel: **aandacht** als een website zonder sollicitatie-event in de focusweek meer dan 25 sessies op vacaturepagina's had; anders **goed**.

### 6. Campagnes (groep "Campagnes en merk")
- Kerncijfers: aantal campagnes met uitgaven in de focusweek (met de vergelijkingsweek); grootste campagne in de focusweek; goedkoopste lead in de focusweek (minstens 5 leads); aantal campagnes zonder lead in de focusweek en hun uitgaven.
- Tabel **Wervingscampagnes in week <focusweek>**: campagne, bedrijf, platform, functiegroep, uitgaven, leads, kosten per lead, en de uitgaven en leads van de vergelijkingsweek; op uitgaven, hoog naar laag; bij Google "n.v.t." voor leads; totaalregel. Daaronder tabel **Alle wervingscampagnes sinds 1 januari** (campagne, bedrijf, platform, uitgaven, leads, kosten per lead; totaalregel).
- Oordeel: **aandacht** als een leadcampagne (doel OUTCOME_LEADS) in de focusweek meer dan € 50 uitgaf zonder lead, of als een campagne met minstens 5 leads in de focusweek meer dan twee keer de gemiddelde kosten per lead van die week heeft; anders **goed**.

### 7. Employer branding (groep "Campagnes en merk")
- Kerncijfers: vacatureposts in de focusweek op Facebook, LinkedIn en Instagram (met de vergelijkingsweek) en hun vertoningen; vacatureposts sinds 1 januari; weergaven van de LinkedIn-carrièrepagina in de focusweek (met de vergelijkingsweek).
- Tabel **Vacatureposts per week** per kanaal (de laatste acht weken), en tabel **LinkedIn carrièrepagina** per bedrijf, met de focusweek, de vergelijkingsweek en sinds 1 januari.
- Oordeel: **aandacht** als er in de laatste vier weken samen minder dan vier vacatureposts waren; anders **goed**.

## Acties
- Per sectie concrete acties voor de komende week: wat, waar, hoeveel, en voor welk bedrijf. Prioriteit hoog voor alles wat geld kost zonder resultaat of een meetfout die sturen onmogelijk maakt.
- `aanbevelingen`: drie tot zes acties voor de werving als geheel. Laat `tabs` leeg (die werken alleen bij een campagne-analyse) en noem in de toelichting de sectie waar de onderbouwing staat ("Zie Leads via social media").

## Kerncijfers voor het overzicht
Vul `kosten` met de uitgaven over de hele periode (1 januari t/m de focusweek). De rest mag `null` zijn.

## Wat je niet doet
- Geen Syntec-leads, geen Syntec-orders en geen `lead_kanaalkosten`: die gaan niet over werving.
- Geen cijfers van Van den Udenhout, Instra, Caromi en VELOO.
- Geen vergelijking met eerdere jaren en geen vergelijking met een vorige versie van deze analyse.
- Een Meta-lead nooit "sollicitant" noemen en nooit optellen bij de sollicitaties op de website.
$prompt$, null
where not exists (select 1 from dataloket.marketing_analyse_prompts where opzet_id = '7d0c0000-0000-4000-8000-000000000009');

insert into dataloket.marketing_analyse_campagnes
  (id, opzet_id, naam, bedrijven, periode_tekst, omschrijving, planning, aangemaakt_door)
values
  ('c8a50000-0000-4000-8000-000000000008', '7d0c0000-0000-4000-8000-000000000008', 'HRM VDU',
   array['Van den Udenhout','Instra','VELOO'],
   '1 januari t/m de afgelopen week (maandag t/m zondag)',
   'Weekrapport over het werven van personeel bij Van den Udenhout, Instra, Caromi en VELOO: uitgaven aan vacaturecampagnes, leads via social media en sollicitaties op de website. Hoe staat het op jaarbasis, hoe deed de afgelopen week het en hoe was dat tegen de week ervoor.',
   'week', null),
  ('c8a50000-0000-4000-8000-000000000009', '7d0c0000-0000-4000-8000-000000000009', 'HRM PGZ',
   array['PGZ','Porsche Centrum Brabant','Porsche Centrum Maastricht','Bentley Maastricht'],
   '1 januari t/m de afgelopen week (maandag t/m zondag)',
   'Weekrapport over het werven van personeel bij PGZ, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht: uitgaven aan vacaturecampagnes, leads via social media en sollicitaties op de website. Hoe staat het op jaarbasis, hoe deed de afgelopen week het en hoe was dat tegen de week ervoor.',
   'week', null)
on conflict (id) do nothing;

update dataloket.marketing_analyse_opzetten set actief = false
where id = '7d0c0000-0000-4000-8000-000000000006';

update dataloket.marketing_analyse_campagnes set planning = 'uit'
where opzet_id = '7d0c0000-0000-4000-8000-000000000006' and planning <> 'uit';

-- Semantic layer versie 26 (alleen vanaf versie 25).
with oud as (
  select s.versie, s.inhoud
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
nieuw as (
  select versie,
         jsonb_set(jsonb_set(jsonb_set(inhoud,
           '{blokken,werving}', to_jsonb(replace(inhoud->'blokken'->>'werving',
             $o$**Geldt voor:** alleen de opzet HRM campagne.
$o$,
             $n$**Geldt voor:** alleen de opzet HRM VDU. Ook: alleen de opzet HRM PGZ. Ook: alleen de opzet HRM campagne.

## Twee weekrapporten: HRM VDU en HRM PGZ (besluit 08-12-2026)
Sinds 8 december 2026 is werving twee aparte weekrapporten, elk met dezelfde opzet; de oude opzet HRM campagne (één maandrapport voor de hele groep) is niet meer actief.
- **HRM VDU**: Van den Udenhout, Instra, Caromi en VELOO. Meta "Van den Udenhout" (met de Instra- en Caromi-campagnes) en Meta "Veloo"; Google Ads "Udenhout". Sollicitaties: udenhout.nl; veloo.nl meet ze niet.
- **HRM PGZ**: Porsche Groep Zuid (Porsche Centrum Brabant en PGZ samen), Porsche Centrum Maastricht, Bentley Maastricht en PGZ. Meta "Porsche Groep Zuid", "Porsche centrum Maastricht", "Bentley Maastricht" en "PGZ"; Google Ads "Porsche Centrum Brabant B.V." en 383-831-5062 (Maastricht). Sollicitaties: pgz.nl; de Porsche-sites en Bentley meten ze niet.
- Een rapport toont nooit cijfers van het andere bedrijf, ook niet als vergelijking of in een totaalregel "groep".
$n$))),
           '{blokken,algemeen}', to_jsonb(replace(inhoud->'blokken'->>'algemeen',
             $o$bij werving (HRM campagne) een eigen regel$o$, $n$bij werving (HRM PGZ) een eigen regel$n$))),
           '{blokken,benchmarks}', to_jsonb(replace(replace(inhoud->'blokken'->>'benchmarks',
             $o$de opzet Campagne analyse en HRM campagne (alleen de werving-benchmarks)$o$,
             $n$de opzet Campagne analyse en de opzetten HRM VDU en HRM PGZ (alleen de werving-benchmarks)$n$),
             $o$Een HRM campagne is altijd werving.$o$, $n$Een HRM-rapport (HRM VDU, HRM PGZ) is altijd werving.$n$))) as inhoud
    from oud)
insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
select versie + 1, inhoud, null
  from nieuw
 where versie = 25
   and inhoud->'blokken'->>'werving' like '%alleen de opzet HRM VDU.%';
