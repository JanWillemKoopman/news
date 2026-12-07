-- Taken verdeling (7 december 2026, op verzoek van de eigenaar): per persoon de automerken (of HRM, of Alle) en de
-- stappen in de funnel die hij of zij oppakt. De takenlijst onderaan de samenvatting van een analyse vult hiermee Wie
-- automatisch in. Rekenwerk en de geldige sleutels: lib/taakverdeling/regels.ts.
--
-- Eén rij per persoon (profiel). Iedereen leest; alleen de eigenaar wijzigt (dezelfde twee adressen als
-- BEPERKTE_TABBLADEN_EMAILS in lib/beperkteTabbladen.ts); de API-route controleert dat ook zelf.

create table if not exists dataloket.taakverdeling (
  id            uuid primary key default gen_random_uuid(),
  profiel_id    uuid        not null unique references dataloket.profielen (id) on delete cascade,
  onderwerpen   text[]      not null default '{}',
  stappen       text[]      not null default '{}',
  volgorde      integer     not null default 0,
  bijgewerkt_op timestamptz not null default now(),
  bijgewerkt_door uuid
);

comment on table dataloket.taakverdeling is
  'Wie welke taken oppakt: per persoon de automerken (of hrm, of alle) en de funnelstappen. Vult Wie in de takenlijst van een analyse.';

alter table dataloket.taakverdeling enable row level security;

drop policy if exists taakverdeling_lezen on dataloket.taakverdeling;
create policy taakverdeling_lezen on dataloket.taakverdeling
  for select to authenticated using (true);

drop policy if exists taakverdeling_schrijven on dataloket.taakverdeling;
create policy taakverdeling_schrijven on dataloket.taakverdeling
  for all to authenticated
  using (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'))
  with check (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'));

grant select, insert, update, delete on dataloket.taakverdeling to authenticated;

-- De verdeling zoals de eigenaar hem doorgaf, op e-mailadres zodat de migratie ook werkt als de profiel-id's anders zijn.
-- Advertenties: Stephanie alles (Google Ads, Meta, LinkedIn), Jana de social advertenties van Porsche en Bentley.
-- De rest per automerk; alles rond HRM en vacatures (behalve advertenties) bij Martijn.
insert into dataloket.taakverdeling (profiel_id, onderwerpen, stappen, volgorde)
select u.id, v.onderwerpen, v.stappen, v.volgorde
from (values
  ('sbeumer@udenhout.nl',    array['alle'],                                         array['ads-google','ads-meta','ads-linkedin'], 1),
  ('jvdput@udenhout.nl',     array['porsche','bentley'],                            array['ads-meta','ads-linkedin'], 2),
  ('evkessel@udenhout.nl',   array['volkswagen','volkswagen bedrijfswagens'],       array['organisch','email','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 3),
  ('mvdmoosdijk@udenhout.nl', array['audi','hrm'],                                  array['organisch','email','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 4),
  ('pvdkruijs@udenhout.nl',  array['skoda','seat','cupra'],                         array['organisch','email','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 5),
  ('fcoppens@udenhout.nl',   array['porsche','bentley'],                            array['organisch','email','campagnepagina','conversies','vervolg','syntec','orders','algemeen'], 6)
) as v(email, onderwerpen, stappen, volgorde)
join auth.users u on lower(u.email) = v.email
join dataloket.profielen p on p.id = u.id
on conflict (profiel_id) do nothing;
