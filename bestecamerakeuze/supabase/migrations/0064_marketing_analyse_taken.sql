-- Marketing analyse: de takenlijst op de samenvatting van een analyse
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 2 december 2026: het blok "Verbeteren en aanpassen" (Nu direct / Volgende keer met
-- vinkjes, migratie 0051) wordt een takenlijst die het team zelf invult. Een tabel met per regel een taak, wie en
-- een deadline; met + komt er een regel bij, met − gaat hij weg. Bovenaan staan de taken die de analyse voorstelt
-- (eerst die van de samenvatting, dan die van alle stappen).
--
-- HOE HET WERKT
-- De lijst hoort bij de campagne, niet bij één versie: wie en deadline mogen niet elke week verdwijnen. De route
-- /api/marketing-analyse/taken zet de AI-taken van de nieuwste versie er één keer in (ai_sleutel = 'v<versie>:<sleutel>',
-- uniek per campagne, ook als de taak is weggehaald: hij komt dan niet terug). Komt er een nieuwere versie, dan
-- vervallen de AI-taken van eerdere versies die niemand heeft aangepast (aangepast = false); aangepaste blijven staan.
-- Weghalen zet verwijderd_op (zodat "ongedaan maken" kan en een AI-taak niet terugkomt).
-- Schrijven loopt via de route (dienstverbinding); die controleert dat de gebruiker is ingelogd.
-- Op 2 december 2026 al in de database gezet.

create table if not exists dataloket.marketing_analyse_taken (
  id              uuid primary key default gen_random_uuid(),
  campagne_id     uuid not null references dataloket.marketing_analyse_campagnes (id) on delete cascade,
  taak            text not null default '',
  wie             text not null default '',
  deadline        date,
  bron            text not null check (bron in ('ai', 'eigen')),
  -- Alleen bij een AI-taak: 'v<versie>:geheel-<n>' of 'v<versie>:stap-<sectie>-<n>'.
  ai_sleutel      text,
  ai_versie       integer,
  -- Waar de AI-taak vandaan komt ("Nu direct", "Volgende keer" of de naam van de stap) en de toelichting van de analyse.
  herkomst        text,
  toelichting     text,
  volgorde        integer not null default 0,
  -- Iemand heeft taak, wie of deadline gewijzigd: een AI-taak blijft dan ook na een nieuwere versie staan.
  aangepast       boolean not null default false,
  verwijderd_op   timestamptz,
  aangemaakt_door uuid,
  aangemaakt_op   timestamptz not null default now(),
  gewijzigd_door  uuid,
  gewijzigd_op    timestamptz,
  check ((bron = 'ai') = (ai_sleutel is not null))
);

create unique index if not exists marketing_analyse_taken_ai_uniek
  on dataloket.marketing_analyse_taken (campagne_id, ai_sleutel)
  where ai_sleutel is not null;

create index if not exists marketing_analyse_taken_campagne
  on dataloket.marketing_analyse_taken (campagne_id);

comment on table dataloket.marketing_analyse_taken is
  'Marketing analyse: de takenlijst van een campagne (taak, wie, deadline), met de AI-taken uit de nieuwste analyse bovenaan.';

alter table dataloket.marketing_analyse_taken enable row level security;

drop policy if exists ma_taken_lezen on dataloket.marketing_analyse_taken;
create policy ma_taken_lezen on dataloket.marketing_analyse_taken
  for select to authenticated using (true);
revoke all on dataloket.marketing_analyse_taken from anon, authenticated;
grant select on dataloket.marketing_analyse_taken to authenticated;
grant all on dataloket.marketing_analyse_taken to service_role;
