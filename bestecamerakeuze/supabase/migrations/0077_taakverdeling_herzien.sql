-- Taken verdeling herzien (14 december 2026, op verzoek van de eigenaar).
--
-- 1. Iemand kan nu meer regels hebben (Martijn doet Audi, HRM en Aftersales, en grafisch alleen bij HRM). De unieke
--    sleutel op profiel_id gaat eraf.
-- 2. Nieuwe onderwerpen multimerk en aftersales, nieuwe stap grafisch (lib/taakverdeling/regels.ts).
-- 3. De verdeling zoals de eigenaar hem doorgaf:
--    Advertenties: Stephanie alles, behalve Meta bij Porsche en Bentley (Jana). LinkedIn van Porsche en Bentley gaat
--    dus terug naar Stephanie.
--    Social, eDM, e-mail en Apostle: Martijn bij Audi, HRM en Aftersales, Philine bij Škoda, LKW (VW Bedrijfswagens),
--    Volkswagen, CUPRA, SEAT en Multimerk.
--    Grafisch: Esther, behalve bij HRM (Martijn). Porsche en Bentley blijven bij Floor en Moise, ook grafisch.
--    De rest per merk: Audi, HRM en Aftersales Martijn; Škoda en LKW Philine; Volkswagen, CUPRA, SEAT en Multimerk Esther.

alter table dataloket.taakverdeling drop constraint if exists taakverdeling_profiel_id_key;
create index if not exists taakverdeling_profiel_idx on dataloket.taakverdeling (profiel_id);

delete from dataloket.taakverdeling t
using auth.users u
where u.id = t.profiel_id
  and lower(u.email) in ('sbeumer@udenhout.nl', 'jvdput@udenhout.nl', 'evkessel@udenhout.nl', 'mvdmoosdijk@udenhout.nl',
                         'pvdkruijs@udenhout.nl', 'fcoppens@udenhout.nl', 'mkouwenhoven@udenhout.nl');

insert into dataloket.taakverdeling (profiel_id, onderwerpen, stappen, volgorde)
select u.id, v.onderwerpen, v.stappen, v.volgorde
from (values
  ('sbeumer@udenhout.nl',     array['alle'],
                              array['ads-google','ads-meta','ads-linkedin'], 1),
  ('jvdput@udenhout.nl',      array['porsche','bentley'],
                              array['ads-meta'], 2),
  ('mvdmoosdijk@udenhout.nl', array['audi','hrm','aftersales'],
                              array['organisch','email','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 3),
  ('mvdmoosdijk@udenhout.nl', array['hrm'],
                              array['grafisch'], 4),
  ('pvdkruijs@udenhout.nl',   array['volkswagen','volkswagen bedrijfswagens','skoda','seat','cupra','multimerk'],
                              array['organisch','email'], 5),
  ('pvdkruijs@udenhout.nl',   array['volkswagen bedrijfswagens','skoda'],
                              array['campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 6),
  ('evkessel@udenhout.nl',    array['volkswagen','seat','cupra','multimerk'],
                              array['campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 7),
  ('evkessel@udenhout.nl',    array['volkswagen','volkswagen bedrijfswagens','audi','skoda','seat','cupra','multimerk','aftersales'],
                              array['grafisch'], 8),
  ('fcoppens@udenhout.nl',    array['porsche','bentley'],
                              array['organisch','email','grafisch','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 9),
  ('mkouwenhoven@udenhout.nl', array['porsche','bentley'],
                              array['organisch','email','grafisch','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 10)
) as v(email, onderwerpen, stappen, volgorde)
join auth.users u on lower(u.email) = v.email
join dataloket.profielen p on p.id = u.id;
