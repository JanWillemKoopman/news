-- Paginabezoeken: wie welke pagina en welk subtabblad van het dashboard bekeek, wanneer en hoe lang.
--
-- Op verzoek van de eigenaar (7 december 2026): als beheerder per gebruiker en per dag kunnen zien
-- welke pagina en welk tabblad er open stond, met begin, eind en de actieve tijd.
--
-- Eén rij per bezoek. Het id kiest de browser (`components/activiteit/BezoekMeter.tsx`), zodat hij
-- dezelfde rij elke minuut kan bijwerken met de opgelopen tijd (upsert op id). Een bezoek eindigt
-- bij een andere pagina of een ander subtabblad, of na een half uur zonder activiteit.
--
--  - `pagina`: de view uit `?tab=` (bv. `kpi-2027`).
--  - `details`: alleen de URL-parameters die een subtabblad aanwijzen (`kpisite`, `kpimerk`,
--    `analyse`, `mtab`; de lijst staat in `lib/activiteit/bezoek.ts`). Geen filters of zoektermen.
--  - `actieve_seconden`: alleen de tijd dat het dashboard in beeld was en er in de laatste vijf
--    minuten met muis of toetsenbord iets gebeurde. Op de achtergrond of onbeheerd stopt de klok.
--
-- Rechten: elke ingelogde gebruiker schrijft en leest alleen zijn eigen rijen (lezen is nodig voor
-- de upsert); alleen de twee accounts van de eigenaar (dezelfde adressen als
-- BEPERKTE_TABBLADEN_EMAILS in lib/beperkteTabbladen.ts) lezen alles. Geen recht voor de chatrol
-- (`dataloket_lezer`) en geen v_-view: de chat kan hier niet bij.
--
-- Bewaartermijn 90 dagen (besluit van de eigenaar): een pg_cron-taak verwijdert elke nacht om 03:40
-- UTC wat ouder is.

create table if not exists dataloket.paginabezoeken (
  id                uuid primary key,
  gebruiker_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email             text,
  pagina            text not null check (pagina ~ '^[a-z0-9-]{1,40}$'),
  details           jsonb not null default '{}'::jsonb,
  begonnen_op       timestamptz not null default now(),
  laatst_actief_op  timestamptz not null default now(),
  actieve_seconden  integer not null default 0 check (actieve_seconden between 0 and 86400),
  bijgewerkt_op     timestamptz not null default now()
);

comment on table dataloket.paginabezoeken is
  'Wie welke pagina en welk subtabblad van het dashboard bekeek, met begin, laatste activiteit en actieve tijd. Lezen alleen de eigenaar (en ieder zijn eigen rijen); 90 dagen bewaard.';

create index if not exists paginabezoeken_gebruiker_tijd_idx
  on dataloket.paginabezoeken (gebruiker_id, begonnen_op desc);
create index if not exists paginabezoeken_tijd_idx
  on dataloket.paginabezoeken (begonnen_op);

alter table dataloket.paginabezoeken enable row level security;

drop policy if exists paginabezoeken_lezen on dataloket.paginabezoeken;
create policy paginabezoeken_lezen on dataloket.paginabezoeken
  for select to authenticated
  using (
    gebruiker_id = auth.uid()
    or lower(auth.jwt() ->> 'email') in ('koopman.janwillem@gmail.com', 'jkoopman@udenhout.nl')
  );

drop policy if exists paginabezoeken_toevoegen on dataloket.paginabezoeken;
create policy paginabezoeken_toevoegen on dataloket.paginabezoeken
  for insert to authenticated
  with check (gebruiker_id = auth.uid());

drop policy if exists paginabezoeken_bijwerken on dataloket.paginabezoeken;
create policy paginabezoeken_bijwerken on dataloket.paginabezoeken
  for update to authenticated
  using (gebruiker_id = auth.uid())
  with check (gebruiker_id = auth.uid());

grant select, insert, update on dataloket.paginabezoeken to authenticated;

-- Elke nacht opruimen wat ouder is dan 90 dagen.
create extension if not exists pg_cron;

select cron.unschedule('paginabezoeken-opruimen')
where exists (select 1 from cron.job where jobname = 'paginabezoeken-opruimen');

select cron.schedule(
  'paginabezoeken-opruimen',
  '40 3 * * *',
  $$delete from dataloket.paginabezoeken where begonnen_op < now() - interval '90 days'$$
);
