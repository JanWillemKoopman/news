# Marketing analyse — rapportages met een eigen formaat

Dit bestand hoort bij `SKILL.md` in deze map. Lees het alleen als je een van deze opzetten maakt:
HRM VDU, HRM PGZ, E-mail VDU of Maandrapport Jana. Alles uit `SKILL.md` blijft gelden, behalve waar een
paragraaf hieronder iets anders zegt.

## HRM VDU en HRM PGZ (weekrapporten werving)
Sinds 8 december 2026 (besluit van de eigenaar, migratie 0074) is werving **twee aparte weekrapporten** met
precies dezelfde opzet, gescheiden op bedrijf:
- **HRM VDU** (opzet `7d0c0000-0000-4000-8000-000000000008`, rapportage `c8a50000-0000-4000-8000-000000000008`):
  Van den Udenhout, Instra, Caromi en **VELOO** (VELOO hoort sinds dit besluit bij VDU).
- **HRM PGZ** (opzet `7d0c0000-0000-4000-8000-000000000009`, rapportage `c8a50000-0000-4000-8000-000000000009`):
  PGZ (Porsche Groep Zuid), Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht.
Een rapport toont **nooit** cijfers van het andere bedrijf, ook niet als vergelijking of totaal "groep". De oude
opzet **HRM campagne** (`...0006`, één maandrapport voor de hele groep; migraties 0053–0055) is niet meer actief en
staat op planning Uit; maak hem niet meer. De prompt van de opzet zegt wat er per sectie in hoort; het blok
**Werving** van de semantic layer (versie 26) zegt hoe je werving herkent, welk account bij welk bedrijf en welk
rapport hoort en welke events sollicitaties zijn. Wat hier staat gaat vóór de algemene rapportageregels in stap 3.
- **Automatisch**: elke maandag om 01:00 (Europe/Amsterdam) start een geplande taak in Claude Code een nieuwe sessie die
  beide rapporten maakt, elk in een eigen subagent. Dat is los van de analyseronde; draait de eigenaar later in de week
  de ronde, dan zijn ze niet meer aan de beurt (er is al een versie in die week).
- **Bronnen**: alleen Windsor live. Geen Syntec-leads, geen Syntec-orders, geen `lead_kanaalkosten`.
- **Periode** (de planning is Wekelijks, dus de periode komt uit de prompt, niet uit `periode_tekst`): 1 januari t/m de
  zondag van de **focusweek**, de laatste volle ISO-week (maandag t/m zondag) vóór de dag van de analyse. De
  **vergelijkingsweek** is de week daarvoor. Weekgrafieken per ISO-week met de maandag als datum (JJJJ-MM-DD),
  maandgrafieken per kalendermaand (JJJJ-MM; de laatste maand loopt tot de zondag van de focusweek); dagen na de
  focusweek tellen nergens mee. Noem een week in tekst bij zijn nummer ("week 49").
- **Week en maand**: op de samenvatting kiest de lezer met een knop tussen het verloop per week (standaard) en per
  maand. Lever daarom elke grafiek die bij een kerncijfer hoort **per week én per maand**, met dezelfde titel op "per
  week"/"per maand" na, en noem de kerncijfers "<wat> week <nummer>" ("Uitgaven week 49") of "<wat> sinds 1 januari".
- **Stap 5 Vacaturepagina's** (prompt versie 2, 10 december 2026): kerncijfers **sinds 1 januari** (totaal en per website,
  gemiddelde per week in de toelichting), geen focusweek en geen `vergelijking`. Haal de totalen in één GA4-opvraging over de
  hele periode per property (zonder `date`), en controleer dat de maandgrafiek en de kolom "Sessies sinds 1 januari" van
  de tabel daarop uitkomen (op 2% na). Op 10 december 2026 telde de maandgrafiek van HRM PGZ de Porsche-sites ruim een
  kwart te laag (Brabant 11.505 tegen 15.796 in GA4). Vergelijk niet met 2025: de vacaturesite van udenhout.nl veranderde in juli 2025.
- **Vergelijking**: elk kerncijfer van de focusweek krijgt `vergelijking` met de vergelijkingsweek (`label` =
  "week 48", `hogerIsBeter`: true bij leads, sollicitaties en sessies, false bij kosten per lead, weglaten bij
  uitgaven). Het dashboard rekent het verschil in procenten zelf uit; in tabellen staat het als tekstkolom "Verschil".
- **Ophalen** (velden eerst met `get_fields` controleren), alleen de accounts van de eigen bedrijven (blok Werving):
  - Meta Ads (`facebook`), filter op de campagnenaam zoals het blok Werving zegt (bevat "acature", "erving" of
    "eeloopdag", of "LL14"): `account_name`, `campaign`, `objective`, `spend`, `impressions`, `reach`,
    `link_clicks`, `actions_lead`, `actions_onsite_conversion_lead_grouped`, `actions_offsite_conversion_fb_pixel_lead`
    over de hele periode, en `date`, `account_name`, `campaign`, `spend`, `actions_lead` per dag in stukken van een
    half jaar (per week opvragen met `week_iso` of `year_week_iso` liep vast); tel daar zelf weken, maanden en
    bedrijven uit op.
  - Google Ads, filter `campaign` bevat "acature": `account_name`, `campaign`, `date`, `spend`, `clicks`. LinkedIn Ads:
    alle campagnes, controleer of er werving bij zit.
  - GA4: HRM VDU property 255949462 (udenhout.nl), HRM PGZ property 405407306 (pgz.nl): `generate_lead_vacature` per
    `date` (tel zelf weken en maanden) en per `session_source_medium` en `campaign` voor de focusweek, de
    vergelijkingsweek, de laatste vier weken en de hele periode; sessies op vacaturepagina's per property met
    `page_path`, per dag (HRM VDU ook veloo.nl 381559171; HRM PGZ ook 306403800, 306394313 en 435349999). Niet
    property 469094476.
  - Facebook en LinkedIn organisch: posts met vacature, solliciteren, collega of werken bij in de tekst; LinkedIn
    `careers_page_views` per account.
  - Instagram (`instagram`) in twee stappen, anders loopt het na 60 seconden vast (27 november 2026):
    eerst `account_name`, `media_id`, `timestamp` met het tekstfilter op `media_caption`, **zonder**
    `media_views`, per account en per periode van hoogstens acht maanden; daarna `media_id`, `media_views` met een
    `in`-filter op de gevonden ids.
- **Formaat**: rapportage, dus secties met `stap` 1 t/m 7, zonder `tab` en met `groep`, in de volgorde van de prompt.
  Wat niet gemeten wordt is tekst ("niet gemeten", "niet opgehaald"), nooit 0. Kerncijfers voor het overzicht: alleen
  `kosten`.
- **Controle vóór het opslaan**: de uitgaven per week en per maand tellen op tot het totaal in de kerncijfers; leads per
  bedrijf tellen op tot het totaal; de focusweek in de weekgrafiek is gelijk aan het kerncijfer van de focusweek; er
  staat geen account of bedrijf van het andere rapport in; een Meta-lead staat nergens opgeteld bij de sollicitaties
  op de website.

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
net als HRM VDU/PGZ en E-mail VDU, met een eigen weergave in het dashboard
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
    haal het deel zonder `media_views` en met `media_views` apart op (zie HRM VDU en HRM PGZ, Instagram).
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
