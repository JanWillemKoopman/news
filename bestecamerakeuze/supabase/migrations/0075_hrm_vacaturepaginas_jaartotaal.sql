-- Marketing analyse: HRM VDU en HRM PGZ, stap Vacaturepagina's op jaarbasis
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 10 december 2026: de kaartjes van stap 5 (Vacaturepagina's) tonen het totaal aantal
-- sessies sinds 1 januari in plaats van de focusweek, totaal en per website, in beide rapporten. Geen vergelijking
-- met 2025 (besluit van de eigenaar na onderzoek): udenhout.nl telde 1 jan t/m 6 dec 2025 53.430 sessies op
-- vacaturepagina's tegen 27.915 in 2026, maar dat verschil komt door de site: sinds juli 2025 bestaan de
-- bladerpagina's (/vacatures/p:2 enz.) en de losse vacaturepagina's niet meer. De pagina /vacatures zelf steeg van
-- 20.623 naar 23.636. Bij Porsche Centrum Brabant en Maastricht ontbreekt 25 juni t/m 11 augustus 2026 (meetgat).
--
-- WAT ER KOMT
--  - versie 2 van de prompt van HRM VDU (...0008) en HRM PGZ (...0009): de regel Kerncijfers van stap 5 is
--    vervangen. De rest van de prompt is gelijk aan versie 1.
-- De analyses van week 49 (HRM VDU versie 2, HRM PGZ versie 1) zijn op 10 december 2026 met de hand bijgewerkt
-- (alleen de kerncijfers van stap 5, uit de maandgrafiek van dezelfde stap).
-- Idempotent: alleen als versie 2 nog niet bestaat en versie 1 de oude regel heeft.

insert into dataloket.marketing_analyse_prompts (opzet_id, versie, inhoud, opgeslagen_door)
select p.opzet_id, 2,
       replace(p.inhoud,
         $oud$- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (udenhout.nl en veloo.nl).$oud$,
         $nieuw$- Kerncijfers: sessies op vacaturepagina's **sinds 1 januari**, het totaal ("Sessies op vacaturepagina's sinds 1 januari") en per website (udenhout.nl en veloo.nl), elk met in de toelichting het gemiddelde per week (het aantal gedeeld door de dagen in de periode, maal 7). Geen kerncijfers van de focusweek en geen `vergelijking` (besluit van de eigenaar, 10 december 2026); het verloop per week staat in de grafiek en de tabel. Geen vergelijking met 2025: sinds juli 2025 zijn de bladerpagina's en losse vacaturepagina's van udenhout.nl weg, dus de aantallen zijn niet vergelijkbaar. Zeg dat in één zin in de toelichting van het totaal.$nieuw$),
       null
  from dataloket.marketing_analyse_prompts p
 where p.opzet_id = '7d0c0000-0000-4000-8000-000000000008'
   and p.versie = 1
   and position($oud$- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (udenhout.nl en veloo.nl).$oud$ in p.inhoud) > 0
   and not exists (select 1 from dataloket.marketing_analyse_prompts q where q.opzet_id = p.opzet_id and q.versie = 2);

insert into dataloket.marketing_analyse_prompts (opzet_id, versie, inhoud, opgeslagen_door)
select p.opzet_id, 2,
       replace(p.inhoud,
         $oud$- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (pgz.nl, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht).$oud$,
         $nieuw$- Kerncijfers: sessies op vacaturepagina's **sinds 1 januari**, het totaal ("Sessies op vacaturepagina's sinds 1 januari") en per website (pgz.nl, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht), elk met in de toelichting het gemiddelde per week (het aantal gedeeld door de dagen in de periode, maal 7). Een website met een meetgat krijgt het gemiddelde per gemeten week en noemt het gat in de toelichting (Porsche Centrum Brabant en Maastricht: 25 juni t/m 11 augustus 2026). Geen kerncijfers van de focusweek en geen `vergelijking` (besluit van de eigenaar, 10 december 2026); het verloop per week staat in de grafiek en de tabel. Geen vergelijking met 2025.$nieuw$),
       null
  from dataloket.marketing_analyse_prompts p
 where p.opzet_id = '7d0c0000-0000-4000-8000-000000000009'
   and p.versie = 1
   and position($oud$- Kerncijfers: sessies op vacaturepagina's in de focusweek (met de vergelijkingsweek), per website (pgz.nl, Porsche Centrum Brabant, Porsche Centrum Maastricht en Bentley Maastricht).$oud$ in p.inhoud) > 0
   and not exists (select 1 from dataloket.marketing_analyse_prompts q where q.opzet_id = p.opzet_id and q.versie = 2);
