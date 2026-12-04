-- Marketing analyse: semantic layer versie 24, benchmarks uit de tabel
--
-- WAAROM DIT BESTAAT
-- Plan bestecamerakeuze/benchmark-cijfers-plan.md §6 (4 december 2026): de Marketing analyse vergelijkt weer met
-- soortgelijke campagnes, posts en pagina's, nu uit dataloket.marketing_analyse_benchmarks (migratie 0068), die de
-- skill benchmark-cijfers-ophalen vult. Een analyse haalt zelf geen historie meer op.
--
-- WAT ER KOMT
-- Een nieuwe versie (vorige + 1), gelijk aan lib/marketingAnalyse/standaardSemantiek.ts voor deze twee blokken:
-- - ga4: het stuk "Benchmark: welke pagina's zijn campagnepagina's" geldt weer, voor alle websites en uit de tabel;
-- - benchmarks (nieuw): waar de tabel staat, bedrijven (alleen Porsche Brabant en Maastricht samen), soorten en
--   de keuze van het niveau (minstens 5 items voor een oordeel).
-- De andere blokken blijven zoals in versie 23. Alleen als de laatste versie 23 is en het blok ga4 de verwachte md5
-- heeft; anders gebeurt er niets.

with nieuw as (
  select s.versie, s.inhoud,
         replace(s.inhoud->'blokken'->>'ga4', $o$## Benchmark: welke pagina's zijn campagnepagina's
- Voor de vergelijking met eigen historie (benchmark per blok) tellen als campagnepagina's van Van den Udenhout: alle pagina's onder **/acties/** op udenhout.nl met minstens **200 sessies** in hun eigen looptijd, **behalve** acties voor after sales en service (onderhoud, APK, werkplaats, banden, winter- of zomercheck). Neem de pagina van de campagne zelf niet op in de groep.
- Vergelijk per pagina over de eigen looptijd (eerste tot laatste dag met sessies), dus in verhoudingen (per sessie, per klik), niet in totalen. Noem in de benchmark de groep en het aantal pagina's; onder vijf pagina's geen benchmark.

$o$, $n$## Benchmark: welke pagina's zijn campagnepagina's
- De benchmarks van de website staan klaar in `dataloket.marketing_analyse_benchmarks` (bron `ga4`, zie het blok Benchmarks); haal zelf geen historie op (besluit 04-12-2026).
- Als campagnepagina tellen, op elke website van de bedrijven: pagina's onder **/acties/** of **/actie/**, en paden met /aanbieding, /promotie, /actie- of /deals/, met minstens **200 sessies** in de periode. Pagina's met service, onderhoud, werkplaats, APK, banden of schade in het pad zijn soort after-sales, met verhuur of /rent verhuur; vacature-, werken-bij- en meeloopdagpagina's zijn werving (`soortVanPagina` in `lib/benchmarks/indeling.ts`). De eigenaar bevestigt de lijst per website bij de eerste GA4-run.
- Per pagina zijn het verhoudingen (per sessie, per 100 sessies), nooit totalen. De pagina van de campagne zelf zit erin als hij in de periode viel; dat staat dan in de datakwaliteit.

$n$) as ga4
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1,
         jsonb_set(jsonb_set(inhoud, '{blokken,ga4}', to_jsonb(ga4)), '{blokken,benchmarks}', to_jsonb($b$**Geldt voor:** de opzet Campagne analyse en HRM campagne (alleen de werving-benchmarks); niet de maand- en kwartaalrapporten (besluit 04-12-2026).

## Waar ze staan
- Tabel `dataloket.marketing_analyse_benchmarks`: één regel per bedrijf × bron × soort × subtype × metric, met `aantal`, `mediaan`, `p25`, `p75`, `min`, `max`, `gemiddelde`, `groep_tekst` en de periode. De runs staan in `dataloket.marketing_analyse_benchmark_runs`.
- De eigenaar vult de tabel in een chat met de skill `benchmark-cijfers-ophalen`: 12 volle maanden, alle bedrijven, per bron. Er staat geen ruwe data in, alleen de verdeling.
- Een Campagne analyse haalt **geen historie** op: lees de tabel één keer.

## Bedrijven
- Elk bedrijf staat op zichzelf. Van den Udenhout zit altijd alleen (Audi Sport en Instra horen erbij).
- Alleen Porsche Centrum Brabant en Porsche Centrum Maastricht worden ook samen berekend: `bedrijf` = 'Porsche Brabant en Maastricht'. Er is geen stap "alle bedrijven".

## Soort campagne
- actie, werving, branding, always-on, after-sales, verhuur, overig (`soortVanCampagne` in `lib/benchmarks/indeling.ts`, op de campagnenaam). **Werving wint altijd** (een werkplaatsvacature is werving, de werkplaatscampagne van Porsche after sales); daarna verhuur, after sales, branding, actie, always-on. Een HRM campagne is altijd werving.
- Organische posts: werving, actie of overig, op de tekst van de post (minder zeker dan bij advertenties).
- Subtype: Google Ads het campagnetype (Search, Pmax, Demand Gen, Display); posts het posttype (Reel, Carrousel, Video, Afbeelding). `subtype` = '' is de hele soort.

## Welke benchmark
- Kies per bron × metric het eerste niveau met **minstens 5** items: bedrijf × subtype, dan bedrijf, dan (alleen bij Porsche) Porsche Brabant en Maastricht × subtype, dan Porsche samen. Heeft geen niveau er 5, neem dan het meest specifieke met minstens 1: noem de cijfers met het aantal, **zonder oordeel**.
- Alleen vergelijken bij precies dezelfde teller en noemer: CTR van Meta op linkklikken is `meta_ads.ctr_link`, op alle klikken `meta_ads.ctr_alle`. Eén CTR over alle platforms samen heeft geen benchmark. Frequentie krijgt nooit een oordeel.
- Oordeel: beter dan p75 (of lager dan p25 waar lager beter is) = goed; binnen p25–p75 = gemiddeld; anders aandachtspunt.
- Zet bij het kerncijfer `metric` ("meta_ads.ctr_link"), bij het resultaat `soort`, en in `bronnen` de datum en periode van de run. Een run ouder dan 45 dagen, of geen benchmark voor een bron: meld het in de datakwaliteit.$b$::text)),
         null
    from nieuw
   where versie = 23
     and md5(inhoud->'blokken'->>'ga4') = '0434f185c8ce6cea7b6e9f154c189d59'
     and md5(ga4) = '09a8bbdb3a37aef63ab76d63d69d63d2'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
