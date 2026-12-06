# Plan: mediauitgaven per week per kanaal voor het Media Mix Model (Van den Udenhout)

Verzoek van de eigenaar, 6 december 2026. Status: **plan, de data is nog niet opgehaald.**

> Onderzoek alle data die je tot je beschikking hebt om een media mix model van data te voorzien. Kijk naar de
> uitgaven per week per kanaal. Google Ads en Meta splitsen in type campagne (brand, actiecampagnes, always on,
> vacatures enz.). Alleen Udenhout, alleen de uitgaven per kanaal.

---

## 1. Samenvatting

| | |
| --- | --- |
| **Wat** | Mediauitgaven (€) per ISO-week (maandag t/m zondag) per kanaal, met Google Ads en Meta uitgesplitst naar soort campagne |
| **Wie** | Alleen het bedrijf Van den Udenhout (afbakening en open punten in §2) |
| **Periode (voorstel)** | Week van ma 13 november 2023 t/m week van zo 29 november 2026: **159 volle weken** (§5) |
| **Bronnen** | Windsor (Google Ads, Meta Ads, LinkedIn Ads) en de handmatige maandkosten in `dataloket.lead_kanaalkosten` (Bing, Gaspedaal, DPG, optout) (§3) |
| **Uitkomst** | Eén lang bestand (week × kanaal × soort), één breed bestand in het formaat dat de MMM-app inleest, en een indelingstabel campagne → soort die jij eerst controleert (§7) |
| **Eerst nodig van jou** | Antwoord op de open vragen in §8, vooral: welke campagnes horen bij Udenhout, de indeling, en of er offline uitgaven zijn |

De drie belangrijkste bevindingen uit het vooronderzoek:

1. **Meta gaat maar 37 maanden terug, en die grens schuift elke dag op.** Vandaag is 6 november 2023 de vroegste dag.
   Google Ads en LinkedIn gaan terug tot ten minste januari 2022. De gemeenschappelijke periode wordt dus bepaald
   door Meta; wie later ophaalt, verliest elke dag een dag historie. Meta haal ik daarom als eerste op.
2. **De Supabase-tabel `windsor_advertenties` is niet bruikbaar als bron.** Die begint op 5 juli 2026 en het
   Google Ads-account "Van den Udenhout Lease" zit er niet in. Alles komt rechtstreeks uit Windsor; de tabel dient
   alleen als controle over juli–december 2026.
3. **Bing, Gaspedaal, DPG en optout staan nergens per week.** Alleen als maandbedrag dat jij invult
   (Kostenverdeling op Online leads), en pas vanaf januari 2025. Vóór 2025 zijn ze *onbekend*, niet nul. Voor een
   MMM is dat verschil essentieel (§3.3).

---

## 2. Afbakening "alleen Udenhout"

In de semantic layer en `lib/benchmarks/indeling.ts` hoort bij **Van den Udenhout**: de accounts van Van den
Udenhout, Van den Udenhout Lease, Van den Udenhout Groep (LinkedIn), Audi Sport en Instra. Niet: Porsche Centrum
Brabant, Porsche Centrum Maastricht, PGZ, Bentley Maastricht en VELOO.

| Bron | Account(s) voor Udenhout | Id |
| --- | --- | --- |
| Google Ads | Udenhout | 210-769-6929 |
| Google Ads | Van den Udenhout Lease (zakelijke lease, tot april 2026 actief) | 741-059-0945 |
| Meta Ads | Van den Udenhout | 69324444 |
| LinkedIn Ads | Van den Udenhout Groep | 500669928 |

**Wat er in die accounts zit dat misschien níet bij "Udenhout" hoort** (in het vooronderzoek gevonden, §8 vraag 1):

- Google Ads "Udenhout" bevat ook campagnes voor **Kalkhoff** (fietsen), **Urban Arrow**, **Bedrijfswagen Inbouw
  Centrum (BIC)**, **Carlux Autoschade** en **VDU Schade**. Samen ± € 30.000 sinds 2023.
- Meta "Van den Udenhout" bevat volgens de semantic layer ook de **wervingscampagnes van Instra en Caromi**.

Mijn voorstel: alles meenemen, maar deze campagnes een eigen soort geven ("Overig bedrijf" en bij werving een
kolom bedrijf), zodat je ze in het model kunt weglaten of apart houden zonder opnieuw op te halen.

---

## 3. Wat er is: inventaris van de bronnen

### 3.1 Windsor (rechtstreeks, per dag per campagne)

| Kanaal | Historie | Grootte (indicatie) | Velden | Bijzonderheden |
| --- | --- | --- | --- | --- |
| **Google Ads** | ten minste vanaf jan 2022 | ± € 15–33k per maand (Udenhout), ± € 2–5k (Lease, gestopt april 2026) | `date`, `account_name`, `campaign_id`, `campaign`, `campaign_type`, `spend` | ± 210 campagnes sinds 2023; `campaign_type` = SEARCH, PERFORMANCE_MAX, DISPLAY, DEMAND_GEN, VIDEO |
| **Meta Ads** | vanaf 6 nov 2023 (37 maanden, schuift dagelijks op) | ± € 2,5–9k per maand | `date`, `campaign_id`, `campaign`, `campaign_objective`, `spend` | Een opvraging over drie jaar liep twee keer vast (> 60 s): per kwartaal ophalen |
| **LinkedIn Ads** | ten minste vanaf jan 2022 | € 0–1.800 per maand, maanden zonder uitgaven | `date`, `campaign`, `spend` | Vooral zakelijke lease; klein kanaal |

Niet gekoppeld in Windsor maar wel beschikbaar als connector: **Microsoft Ads (Bing)** (`bing`). Koppelen geeft
dagcijfers per campagne met historie, in plaats van de handmatige maandbedragen (§8 vraag 4).

### 3.2 Handmatige maandkosten (`dataloket.lead_kanaalkosten`)

Ingevuld op Online leads → Kostenverdeling, per GA4-bron/medium per maand.

| Bron/medium | Maanden ingevuld | Opmerking |
| --- | --- | --- |
| `gaspedaal.nl / referral` | jan 2025 – dec 2027 | autoportal; de tabel bevat ook bedragen voor maanden die nog moeten komen (begroting?) |
| `gaspedaal / app` | jan 2025 – dec 2027 | idem |
| `bing / cpc` | jan 2025 – dec 2027 | Microsoft Ads; idem |
| `DPG / cpc` | 11 maanden (2025–nov 2026) | DPG Media (display/online) |
| `optout / cpc` | 6 maanden in 2026 | |

Alleen bedragen t/m november 2026 tellen mee; latere maanden zijn geen werkelijke uitgaven.

### 3.3 Wat ik niet heb gevonden

- **Offline en overige media**: radio, print, buitenreclame, narrowcasting, events, sponsoring, folders,
  e-mailverzending (Selligent, hooguit als aantal verzonden mails als niet-monetaire "spend").
- **Gaspedaal, Bing, DPG en optout vóór januari 2025.**
- **Het tabblad Campagnes in de campagnesheet** heeft kolommen Budget en Uitgaven per campagne. Dat kan een bron
  zijn voor offline uitgaven, maar het zijn totalen per campagne zonder weekverdeling. Ik kijk erin als jij dat
  wilt (§8 vraag 3).

Voor het model geldt: een kanaal dat in een periode wél liep maar waarvan de bedragen ontbreken, mag niet als 0 in
de data staan. Dan schrijft het model de leads van die weken toe aan de andere kanalen. Zulke weken markeer ik als
ontbrekend, of het kanaal begint pas waar de data begint.

---

## 4. De uitsplitsing van Google Ads en Meta

Twee assen, allebei als kolom in het lange bestand:

1. **Soort campagne** (het doel): de indeling hieronder, uit de campagnenaam.
2. **Campagnetype** (het middel): bij Google `campaign_type` (Search, Pmax, Display, Demand Gen, Video), bij Meta
   het campagnedoel (`campaign_objective`: leads, traffic, awareness, sales …).

Zo kun je in het model zowel "Google Brand" als "Google Display acties" als kolom kiezen.

### 4.1 Voorgestelde soorten, met voorbeelden uit de echte campagnenamen

| Soort | Google Ads (voorbeelden) | Meta (voorbeelden uit het benchmarkonderzoek) |
| --- | --- | --- |
| **Brand** | `T \| Branding VDU` (search op de merknaam) | "Branding", "Bekendheid", "Promotie organische berichten", doel awareness |
| **Always-on sales** | `T \| Sales - Modellen - …`, `T \| Sales - Dealer - …`, `T \| Sales - Merken`, `T \| Sales - DSA`, `T \| Sales - Occasions - …`, `T \| Sales - Vreemdmerk`, `Pmax \| Vehicle Ads …`, `Pmax \| Sales - …`, `Demand Gen \| Sales - Remarketing/Custom Intent` | "Marketing_traffic_Occasions/nieuw", "Vehicle Ads", "Dynamic Catalog", voorraad |
| **Always-on private lease** | `T \| Sales - Private (groei)lease - Algemeen`, `T \| Sales - Private Groeilease - <merk>` | – |
| **Acties** | `Acties - …`, `GD \| Acties - …`, `Pmax \| Acties - …`, `Demand Gen \| Acties - …`, `YT \| Acties - …` (showweken, e-dagen, vakantiegeld, private-lease-acties) | "1. Acties - …", "Actie(s)", "Promotie - <model>" |
| **Zakelijke lease** | account Van den Udenhout Lease, `T \| Zakelijk Lease - …`, `GD \| Zakelijk Lease - Acties - …` | "Zakelijke lease - …" |
| **After sales** | `T \| After sales - Onderhoud - …`, `… APK …`, `GD \| After Sales - Economy Service …`, `Demand Gen \| After Sales …` | "After Sales", "Onderhoud", "Service" |
| **Verhuur** | `T \| Verhuur`, `Verhuur - …`, `GD \| Verhuur - …` | "Verhuur" |
| **Vacatures** | `T \| Vacature - …`, `Vacature - … - Display/Video`, `Pmax \| Vacature - Meeloopdagen`, `YT \| Vacatures - …` | "Vacature(s)", "Werving", "Meeloopdag", "LL14--" |
| **Overig bedrijf** | Kalkhoff, Urban Arrow, BIC, Carlux Autoschade, VDU Schade, Bedrijfswagens - Crafter? | Instra/Caromi-werving (als subsoort van Vacatures) |

Twee keuzes die ik voorstel en die jij kunt omdraaien (§8 vraag 2):

- **Zakelijke lease apart**, en niet onder always-on of acties: het is een eigen doelgroep (zakelijk) met een eigen
  account, en de searchcampagnes ervan zijn always-on terwijl de displaycampagnes acties zijn. In het lange bestand
  staat het campagnetype erbij, dus de splitsing kan later nog.
- **Vacatures horen niet in een MMM op autoleads.** Ze staan wel in de data (gevraagd: alle uitgaven), maar ik
  raad aan ze in het model weg te laten of als aparte kolom zonder verwacht effect op autoleads te houden.

### 4.2 Hoe de indeling gemaakt wordt

- Startpunt: de regels uit `lib/benchmarks/indeling.ts` (`soortVanCampagne`). Die zijn gemaakt voor benchmarks en
  wijken af voor een MMM: daar is `T | Zakelijk Lease - Algemeen` een "actie" en is er geen onderscheid tussen
  brand-search en always-on search. Ik maak daarom een **aparte MMM-indeling** (regels + een uitzonderingenlijst
  per campagne-id), zonder de benchmarkregels te veranderen.
- **Elke campagne krijgt een regel in `campagne_indeling.csv`** met kanaal, account, campagne-id, naam,
  campagnetype, voorgestelde soort, eerste en laatste dag met uitgaven en totale uitgaven. Jij controleert die
  lijst vóórdat de weekbestanden definitief worden. Campagnes die nergens op passen, staan bovenaan met hun bedrag.
- De indeling gaat op **campagne-id**, niet op naam: een campagne die halverwege hernoemd wordt (bijv. van
  `T | Sales - Modellen - Audi` naar `… - NEW`), houdt één soort.

---

## 5. Periode en weekindeling

- **Week = ISO-week, maandag t/m zondag**, aangeduid met de datum van de maandag. Dat is wat de MMM-app verwacht.
  Ik haal per **dag** op en tel zelf op naar weken; Windsors veld `week` gebruik ik niet (bij Meta loopt die van
  zondag t/m zaterdag).
- **Start: maandag 13 november 2023**, de eerste volle week die bij Meta nog op te halen is. Alternatief:
  maandag 1 januari 2024 (152 weken, schoner jaarbegin). Google Ads en LinkedIn kan ik extra vanaf januari 2022
  ophalen, als losse aanvulling, maar zonder Meta in die jaren is dat voor het model beperkt bruikbaar.
- **Einde: zondag 29 november 2026**, de laatste volle week. De lopende week (30 nov – 6 dec) laat ik weg.
- **Handmatige maandbedragen naar weken**: maandbedrag ÷ dagen in de maand × dagen van de maand in die week,
  dezelfde naar-rato-regel als het dashboard (`lib/leads/kanaalkosten.ts`). Een week over een maandgrens krijgt
  dus van beide maanden een deel.

---

## 6. Werkwijze bij het ophalen

1. **Meta eerst** (vanwege de schuivende grens): per kwartaal, per dag per campagne (`date`, `campaign_id`,
   `campaign`, `campaign_objective`, `spend`), account 69324444.
2. **Google Ads**: per half jaar, accounts 210-769-6929 en 741-059-0945, per dag per campagne
   (`date`, `account_name`, `campaign_id`, `campaign`, `campaign_type`, `spend`).
3. **LinkedIn Ads**: per jaar, account 500669928, per dag per campagne.
4. **Handmatige kosten**: één SQL-query op `dataloket.lead_kanaalkosten` (alleen maanden t/m november 2026).
5. **Ruwe antwoorden** gaan als bestand in de scratchpad, niet in de repository. Een script (getest, in
   `scripts/` of `packages/`) maakt er de indeling en de weekbestanden van.
6. **Geen filters op metrics in Windsor** (een filter `spend > x` werkt per dag, niet per campagne; zie
   `benchmark-cijfers-plan.md` §3.3). Campagnes met € 0 vallen bij het optellen vanzelf weg.

### Controles die ik draai en in het verslag zet

- **Maandtotalen per account** uit de weekbestanden tegen een losse Windsor-opvraging per maand (zonder
  campagne): moet tot op de cent gelijk zijn. De maandtotalen uit het vooronderzoek staan hieronder als ijkpunt.
- **Juli–november 2026** tegen `dataloket.windsor_advertenties` (de nachtelijke sync).
- **Elke dag geteld**: een week met nul uitgaven op een groot kanaal (Google) is verdacht en wordt gemeld.
- **Indeling volledig**: de som over alle soorten is per week precies het kanaaltotaal; niets valt tussen wal en
  schip, "niet ingedeeld" staat apart met zijn bedrag.

IJkpunten uit het vooronderzoek (Windsor, € per maand, afgerond):

| Maand | Google Udenhout | Google Lease | Meta VDU | LinkedIn VDU |
| --- | ---: | ---: | ---: | ---: |
| nov 2024 | 15.966 | 3.107 | 6.405 | 92 |
| nov 2025 | 21.538 | 1.789 | 5.579 | 1.166 |
| okt 2026 | 32.748 | – | 7.965 | 989 |
| nov 2026 | 31.959 | – | 8.999 | 1.756 |

---

## 7. Wat je krijgt

In een map `mmm-data/udenhout/` (zie §8 vraag 6 over wel of niet in git):

| Bestand | Inhoud |
| --- | --- |
| `campagne_indeling.csv` | Elke campagne met kanaal, account, id, naam, campagnetype, soort, eerste/laatste dag, totaal. **Eerst door jou te controleren.** |
| `uitgaven_week_lang.csv` | Eén regel per week × kanaal × soort × campagnetype: `week_start`, `kanaal`, `account`, `soort`, `campagnetype`, `uitgaven_eur`, `bron` (windsor / handmatig) |
| `uitgaven_week_breed.csv` | Eén regel per week, één kolom per MMM-kanaal (`google_brand_spend`, `google_alwayson_spend`, `google_acties_spend`, `meta_acties_spend`, `meta_vacatures_spend`, `linkedin_spend`, `bing_spend`, `gaspedaal_spend` …), direct te uploaden in de MMM-app |
| `VERSLAG.md` | Periode, bronnen, controles met uitkomst, wat ontbreekt en waarom, en per kolom wat erin zit |

**Over het brede bestand:** een MMM kan niet goed overweg met veel kleine kolommen die bijna altijd nul zijn of
precies tegelijk bewegen (in de handleiding: "sterk gecorreleerde spend-kolommen"). Ik stel daarom een
modelindeling van ± 8–12 kolommen voor (kleine soorten samengevoegd, bijv. verhuur en after sales samen) en leg in
het verslag uit welke soorten waarin zitten. De fijne uitsplitsing blijft in het lange bestand staan, zodat je
zonder opnieuw ophalen een andere indeling kunt kiezen.

---

## 8. Open vragen voor jou

1. **Wat is "Udenhout"?** Horen Kalkhoff, Urban Arrow, BIC, Carlux Autoschade, VDU Schade (Google) en de
   Instra/Caromi-werving (Meta) erbij? En het Lease-account? Mijn voorstel: alles ophalen, apart labelen (§2).
2. **De indeling** (§4.1): akkoord met deze soorten, met Zakelijke lease apart en Private lease (always-on) los van
   acties? Ontbreekt er een soort?
3. **Offline en overige uitgaven**: zijn er (radio, print, buitenreclame, events, DPG-display …)? Zo ja, waar staan
   ze: in de campagnesheet (tabblad Campagnes), in een export uit de boekhouding, of bij een bureau?
4. **Bing**: Microsoft Ads in Windsor koppelen voor echte dagcijfers met historie, of de handmatige maandbedragen
   gebruiken (pas vanaf januari 2025)?
5. **Gaspedaal, Bing, DPG vóór 2025**: weet je de bedragen (desnoods per maand of per jaar)? Anders begint dat
   kanaal in de data op 1 januari 2025.
6. **Opslag**: de bestanden in de repository committen (`mmm-data/udenhout/`), of alleen aan jou geven? Het zijn
   bedrijfsgegevens; eerder is gekozen om geen ruwe data op te slaan (benchmarkplan). Weekbedragen per kanaal zijn
   geen ruwe data per campagne, maar `campagne_indeling.csv` wel.
7. **Bedragen excl. of incl. btw**: de platforms geven bedragen excl. btw. Zijn de handmatige maandbedragen ook
   excl. btw?
8. **Startweek**: 13 november 2023 (zo lang mogelijk) of 1 januari 2024?

---

## 9. Risico's

| Risico | Gevolg | Wat ik doe |
| --- | --- | --- |
| Meta-grens schuift dagelijks op | Elke dag wachten kost een dag historie | Meta als eerste ophalen zodra het plan akkoord is |
| Windsor time-outs bij lange periodes | Ophalen stokt | Per kwartaal (Meta) of half jaar (Google) |
| Hernoemde campagnes | Twee soorten voor één campagne | Indeling op campagne-id |
| Ontbrekende historie handmatige kanalen | Model ziet nul waar uitgaven waren | Markeren als ontbrekend, niet als 0 |
| Toekomstige bedragen in `lead_kanaalkosten` | Begroting telt als uitgave | Alleen maanden t/m november 2026 |
| Te veel kleine kolommen in het model | Onstabiele schattingen | Modelindeling van 8–12 kolommen, fijn detail in het lange bestand |
