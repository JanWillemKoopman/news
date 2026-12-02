-- Marketing analyse: semantic layer versie 23, generate_lead_meeloopdagen telt als lead bij meeloopdagcampagnes
--
-- WAAROM DIT BESTAAT
-- Voorstel uit de Campagne analyse "Meeloopdagen december" (2 december 2026), door de eigenaar overgenomen:
-- het GA4-event generate_lead_meeloopdagen (aanmelding op /vacatures/meeloopdagen) stond als "werving, geen
-- lead". Bij een campagne die over aanmeldingen voor meeloopdagen gaat, is die aanmelding juist het doel.
--
-- WAT ER KOMT
-- Een nieuwe versie (vorige + 1) waarin alleen het blok ga4 verandert, gelijk aan
-- lib/marketingAnalyse/standaardSemantiek.ts: een eigen regel voor generate_lead_meeloopdagen in de tabel
-- udenhout.nl, en bij "Unieke sessies met minstens één lead-event" dat de uitsluiting dan vervalt. In alle
-- andere analyses blijft het werving. Alleen als de laatste versie 22 is en het blok de verwachte md5 heeft;
-- anders gebeurt er niets. Op 2 december 2026 al in de database gezet (id 0e12b09a-da6f-43c5-9945-669eedc9a706).

with nieuw as (
  select s.versie, s.inhoud,
         replace(
           replace(s.inhoud->'blokken'->>'ga4',
             $o$_snelsolliciteren, _meeloopdagen, `generate_lead`$o$,
             $n$_snelsolliciteren, _meeloopdagen (behalve bij een campagne over aanmeldingen voor meeloopdagen, zie de tabel hieronder), `generate_lead`$n$),
           $o$| `generate_lead_vacature`, `generate_lead_snelsolliciteren`, `generate_lead_meeloopdagen` | werving | nee | sollicitaties en meeloopdagen; zie het blok Werving |$o$,
           $n$| `generate_lead_vacature`, `generate_lead_snelsolliciteren` | werving | nee | sollicitaties; zie het blok Werving |
| `generate_lead_meeloopdagen` | meeloopdag | alleen bij meeloopdagen | aanmelding voor een meeloopdag (`/vacatures/meeloopdagen`). Telt als lead bij een campagne die over aanmeldingen voor meeloopdagen gaat (besluit 02-12-2026); in alle andere analyses werving, geen lead |$n$) as ga4
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1, jsonb_set(inhoud, '{blokken,ga4}', to_jsonb(ga4)), null
    from nieuw
   where versie = 22
     and md5(inhoud->'blokken'->>'ga4') = '268f7a3b7f19f55b012b7ce12cfa0242'
     and md5(ga4) = '0434f185c8ce6cea7b6e9f154c189d59'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
