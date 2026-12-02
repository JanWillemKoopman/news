-- Changelog van het dashboard: een simpele lijst met datum en een open tekstveld, alleen voor de eigenaar.
--
-- Eén tabel, geen koppeling met iets anders. Lezen en schrijven mag alleen met een van de twee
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
  'Wijzigingen aan het dashboard, bijgehouden door de eigenaar: datum + vrije tekst. Alleen de eigenaar leest en schrijft.';

create index if not exists changelog_datum_idx on dataloket.changelog (datum desc, aangemaakt_op desc);

alter table dataloket.changelog enable row level security;

drop policy if exists changelog_eigenaar on dataloket.changelog;
create policy changelog_eigenaar on dataloket.changelog
  for all to authenticated
  using (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'))
  with check (lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl'));

grant select, insert, update, delete on dataloket.changelog to authenticated;
