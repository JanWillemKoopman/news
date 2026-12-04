-- Marketing analyse: semantic layer versie 25, Verdieping vergelijkt met de benchmarktabel
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 4 december 2026: het blok Verdieping (de werkwijze voor de knoppen ChatGPT en Claude op
-- de resultatenpagina) noemde nog "de eigen historie" als maatstaf. Sinds versie 24 komen de benchmarks uit
-- dataloket.marketing_analyse_benchmarks; niemand haalt zelf nog historie op.
--
-- WAT ER KOMT
-- Een nieuwe versie (vorige + 1) waarin alleen die ene zin in het blok verdieping verandert, gelijk aan
-- lib/marketingAnalyse/standaardSemantiek.ts. Alleen als de laatste versie 24 is en het blok de verwachte md5 heeft;
-- anders gebeurt er niets.

with nieuw as (
  select s.versie, s.inhoud,
         replace(s.inhoud->'blokken'->>'verdieping', $o$De maatstaf is de eigen historie (deel 5), geen branchecijfers.$o$, $n$De maatstaf is de benchmark uit de benchmarktabel (deel 5, blok Benchmarks): soortgelijke campagnes, posts of pagina's van hetzelfde bedrijf in de afgelopen 12 maanden, geen branchecijfers. Haal zelf geen historie op.$n$) as verdieping
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1, jsonb_set(inhoud, '{blokken,verdieping}', to_jsonb(verdieping)), null
    from nieuw
   where versie = 24
     and md5(inhoud->'blokken'->>'verdieping') = 'db0d15f3179ba0323eab49c360f7909a'
     and md5(verdieping) = 'e2691055c66660b7d2c33ae8db932d3a'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
