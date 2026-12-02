-- Marketing analyse: semantic layer versie 22, extra kanaalkosten tellen mee bij een Campagne analyse
--
-- WAAROM DIT BESTAAT
-- Besluit van de eigenaar, 2 december 2026: de kosten uit dataloket.lead_kanaalkosten (Gaspedaal, Bing,
-- DPG, optout …) tellen bij een Campagne analyse van Van den Udenhout mee in de kosten, per maand verdeeld
-- over de sessies van die bron/medium op de campagnepagina, en samen met de mediakosten tegen het budget.
-- Daarvóór telden ze alleen bij rapportages.
--
-- WAT ER KOMT
-- Een nieuwe versie (vorige + 1): het blok kanaalkosten gelijk aan lib/marketingAnalyse/standaardSemantiek.ts,
-- en in het blok kanaalgroepering één zin over Paid portals aangepast. Alleen als de laatste versie 21 is en
-- de blokken de verwachte md5 hebben; anders gebeurt er niets. Op 2 december 2026 al in de database gezet
-- (id 9c0db180-4807-4149-a99f-2a5d52524f94).

with nieuw as (
  select s.versie, s.inhoud,
         replace(s.inhoud->'blokken'->>'kanaalgroepering', $o$bij een rapportage komen ze uit `lead_kanaalkosten` (blok Extra kanaalkosten), bij een campagne-analyse tellen ze niet mee in de kosten.$o$, $n$ze komen uit `lead_kanaalkosten` (blok Extra kanaalkosten); bij een campagne-analyse van Van den Udenhout tellen ze mee in de kosten, bij een rapportage alleen als de prompt erom vraagt.$n$) as kanaalgroepering,
         $t$**Geldt voor:** alle opzetten; bij een Campagne analyse alleen als Van den Udenhout in de briefing staat.

- Tabel `dataloket.lead_kanaalkosten`: maandkosten per GA4-sessiebron/medium die niet in de advertentieaccounts staan (bijv. gaspedaal.nl / referral, gaspedaal / app, bing / cpc, DPG / cpc, optout / cpc). Maand = eerste dag van de maand. De bedragen worden ingevuld in de Kostenverdeling op Online leads en horen bij **udenhout.nl** (GA4-property 255949462); de tabel heeft geen kolom voor het bedrijf.
- Verdeling over sessies: kosten per sessie = maandbedrag ÷ alle sessies van die bron/medium in die maand op udenhout.nl. Campagnekosten = Σ kosten per sessie × sessies van die bron/medium op de campagnepagina('s) binnen de periode. Een maand die maar deels in de periode valt: alle sessies van de hele maand in de noemer, alleen de campagnesessies binnen de periode in de teller.
- Lopende maand: het maandbedrag naar rato van de verstreken dagen (t/m gisteren), gedeeld door de sessies t/m gisteren.
- Bron/medium exact zoals GA4 `session_source_medium` hem levert; geen bedrag of geen sessies = geen kosten.
- **Campagne analyse** (besluit van de eigenaar, 2 december 2026; daarvóór telden ze niet mee): de kosten van een campagne zijn de mediakosten plus deze extra kanaalkosten, en samen staan ze tegen het budget. Kerncijfers: `kosten` = totaal, `mediakosten` = Google Ads + Meta Ads + LinkedIn Ads, `kanaalkosten` = deze kosten (0 als er geen waren). Kosten per klik en per 1.000 vertoningen rekenen alleen met de mediakosten; kosten per sessie en per lead met het totaal.
- Andere bedrijven (Porsche, PGZ, Bentley, VELOO …): geen extra kanaalkosten, want de tabel gaat over udenhout.nl. Laat `kanaalkosten` dan weg.
- **Rapportage**: alleen als de prompt erom vraagt, en dan apart genoemd naast de mediakosten.$t$ as kanaalkosten
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1, jsonb_set(jsonb_set(inhoud, '{blokken,kanaalkosten}', to_jsonb(kanaalkosten)), '{blokken,kanaalgroepering}', to_jsonb(kanaalgroepering)), null
    from nieuw
   where versie = 21
     and md5(inhoud->'blokken'->>'kanaalkosten') = '01abfb0a683d44989f850cf82ef4390b'
     and md5(inhoud->'blokken'->>'kanaalgroepering') = 'e8ba354a2fcddc6448e165c9a1369160'
     and kanaalgroepering <> inhoud->'blokken'->>'kanaalgroepering'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
