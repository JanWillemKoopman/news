-- Changelog van het dashboard: een simpele lijst met datum en een open tekstveld. Iedereen leest, alleen de eigenaar schrijft.
--
-- Eén tabel, geen koppeling met iets anders. Schrijven mag alleen met een van de twee
-- accounts van de eigenaar (dezelfde adressen als BEPERKTE_TABBLADEN_EMAILS in
-- lib/beperkteTabbladen.ts); de API-route controleert dat ook zelf.

create table if not exists dataloket.changelog (
  id              uuid primary key default gen_random_uuid(),
  datum           date        not null default current_date,
  wijziging       text        not null,
  aangemaakt_door uuid,
  aangemaakt_op   timestamptz not null default now()
);

comment on table dataloket.changelog is
  'Wijzigingen aan het dashboard, bijgehouden door de eigenaar: datum + vrije tekst. Iedereen leest; alleen de eigenaar schrijft.';

create index if not exists changelog_datum_idx on dataloket.changelog (datum desc, aangemaakt_op desc);

alter table dataloket.changelog enable row level security;

-- Lezen mag elke ingelogde gebruiker; schrijven alleen de eigenaar.
drop policy if exists changelog_lezen on dataloket.changelog;
create policy changelog_lezen on dataloket.changelog
  for select to authenticated using (true);

drop policy if exists changelog_toevoegen on dataloket.changelog;
create policy changelog_toevoegen on dataloket.changelog
  for insert to authenticated
  with check (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'));

drop policy if exists changelog_wijzigen on dataloket.changelog;
create policy changelog_wijzigen on dataloket.changelog
  for update to authenticated
  using (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'))
  with check (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'));

drop policy if exists changelog_verwijderen on dataloket.changelog;
create policy changelog_verwijderen on dataloket.changelog
  for delete to authenticated
  using (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'));

grant select, insert, update, delete on dataloket.changelog to authenticated;
