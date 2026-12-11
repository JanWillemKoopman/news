-- 0076 — De automatische analysereeks en de nachtelijke cijferupdate (11 december 2026, op verzoek).
--
-- Waarom: alle analyses in één keer draaien past niet in het 5-uurslimiet van het Claude-abonnement van de eigenaar.
-- Besluit van de eigenaar:
--   - Zondag 12:00, 17:30 en 23:00 (Nederlandse tijd) start een geplande taak de analysereeks. Elke analyse die aan de
--     beurt is (marketing_analyse_ronde) draait één keer in die reeks. Wat in een run niet afkomt (het limiet is op),
--     pakt de volgende run op. Hiervoor de afvinklijst marketing_analyse_reeks.
--   - Maandag 06:00 de HRM-weekrapporten (HRM VDU, HRM PGZ), in dezelfde lijst (soort 'hrm').
--   - Elke nacht werkt een cron de cijfers bij van de campagne-analyses die live zijn, zonder Claude:
--     marketing_analyse_cijferupdates (de stand) en marketing_analyse_cijferupdate_log (per nacht).
--   - Het dashboard toont dit alles op de pagina Status (grijs gepland, groen gelukt, rood mislukt).
--
-- Schrijven gebeurt alleen via de functies hieronder (geplande Claude-sessie) en de cron (service-verbinding);
-- ingelogde gebruikers lezen.

-- 1. De afvinklijst ---------------------------------------------------------------------------------------------

create table if not exists dataloket.marketing_analyse_reeks (
  id            uuid primary key default gen_random_uuid(),
  reeks_datum   date not null,
  soort         text not null check (soort in ('zondag', 'hrm')),
  campagne_id   uuid not null references dataloket.marketing_analyse_campagnes(id) on delete cascade,
  naam          text not null,
  opzet         text,
  reden         text,
  periode_van   date,
  periode_tot   date,
  status        text not null default 'gepland' check (status in ('gepland', 'bezig', 'klaar', 'mislukt')),
  pogingen      integer not null default 0,
  gestart_op    timestamptz,
  klaar_op      timestamptz,
  versie        integer,
  fout          text,
  aangemaakt_op timestamptz not null default now(),
  unique (reeks_datum, campagne_id)
);

comment on table dataloket.marketing_analyse_reeks is
  'De afvinklijst van de automatische analysereeks (zondag 12:00/17:30/23:00) en de HRM-weekrapporten (maandag 06:00): per dag welke analyse aan de beurt is en hoe ver hij is. Klaar zet de trigger op marketing_analyse_versies.';

create index if not exists marketing_analyse_reeks_datum_idx on dataloket.marketing_analyse_reeks (reeks_datum);

create table if not exists dataloket.marketing_analyse_reeks_runs (
  id             uuid primary key default gen_random_uuid(),
  reeks_datum    date not null,
  soort          text not null check (soort in ('zondag', 'hrm')),
  moment         text not null,
  gestart_op     timestamptz not null default now(),
  klaar_op       timestamptz,
  open_bij_start integer not null default 0,
  terugmelding   text
);

comment on table dataloket.marketing_analyse_reeks_runs is
  'Elke run van de analysereeks (moment 12:00, 17:30, 23:00 of hrm): wanneer hij begon, hoeveel er toen openstond en wanneer hij klaar was. Een run zonder klaar_op is gestopt (meestal het limiet).';

create index if not exists marketing_analyse_reeks_runs_datum_idx on dataloket.marketing_analyse_reeks_runs (reeks_datum);

-- 2. De nachtelijke cijferupdate ------------------------------------------------------------------------------

create table if not exists dataloket.marketing_analyse_cijferupdates (
  campagne_id   uuid primary key references dataloket.marketing_analyse_campagnes(id) on delete cascade,
  versie_id     uuid not null references dataloket.marketing_analyse_versies(id) on delete cascade,
  basis_tot     date not null,
  tot           date not null,
  kerncijfers   jsonb not null,
  weekcijfers   jsonb,
  bronnen       jsonb,
  bijgewerkt_op timestamptz not null default now()
);

comment on table dataloket.marketing_analyse_cijferupdates is
  'De bijgewerkte cijfers van een live campagne-analyse: de cijfers van de laatste analyse (t/m basis_tot) plus de dagen erna t/m tot, uit de advertentiedata en GA4. Geldt alleen zolang versie_id de laatste versie is. Tekst en stappen blijven van de analyse.';

create table if not exists dataloket.marketing_analyse_cijferupdate_log (
  datum         date not null,
  campagne_id   uuid not null references dataloket.marketing_analyse_campagnes(id) on delete cascade,
  status        text not null check (status in ('klaar', 'deels', 'mislukt', 'niet-nodig')),
  tot           date,
  melding       text,
  bijgewerkt_op timestamptz not null default now(),
  primary key (datum, campagne_id)
);

comment on table dataloket.marketing_analyse_cijferupdate_log is
  'Per nacht en per live campagne-analyse of de cijferupdate lukte (klaar), deels lukte (een bron faalde), mislukte of niet nodig was.';

-- 3. Rechten --------------------------------------------------------------------------------------------------

alter table dataloket.marketing_analyse_reeks enable row level security;
alter table dataloket.marketing_analyse_reeks_runs enable row level security;
alter table dataloket.marketing_analyse_cijferupdates enable row level security;
alter table dataloket.marketing_analyse_cijferupdate_log enable row level security;

drop policy if exists ma_reeks_lezen on dataloket.marketing_analyse_reeks;
create policy ma_reeks_lezen on dataloket.marketing_analyse_reeks for select to authenticated using (true);
drop policy if exists ma_reeks_runs_lezen on dataloket.marketing_analyse_reeks_runs;
create policy ma_reeks_runs_lezen on dataloket.marketing_analyse_reeks_runs for select to authenticated using (true);
drop policy if exists ma_cijferupdates_lezen on dataloket.marketing_analyse_cijferupdates;
create policy ma_cijferupdates_lezen on dataloket.marketing_analyse_cijferupdates for select to authenticated using (true);
drop policy if exists ma_cijferupdate_log_lezen on dataloket.marketing_analyse_cijferupdate_log;
create policy ma_cijferupdate_log_lezen on dataloket.marketing_analyse_cijferupdate_log for select to authenticated using (true);

revoke all on dataloket.marketing_analyse_reeks, dataloket.marketing_analyse_reeks_runs,
  dataloket.marketing_analyse_cijferupdates, dataloket.marketing_analyse_cijferupdate_log from anon, authenticated;
grant select on dataloket.marketing_analyse_reeks, dataloket.marketing_analyse_reeks_runs,
  dataloket.marketing_analyse_cijferupdates, dataloket.marketing_analyse_cijferupdate_log to authenticated;
grant all on dataloket.marketing_analyse_reeks, dataloket.marketing_analyse_reeks_runs,
  dataloket.marketing_analyse_cijferupdates, dataloket.marketing_analyse_cijferupdate_log to service_role;

-- 4. De reeks openen ------------------------------------------------------------------------------------------
--
-- Eén aanroep aan het begin van elke run: maakt de lijst van vandaag aan (alleen wat er nog niet op staat), zet een
-- analyse die in een vorige run bleef hangen (bezig, langer dan twee uur geleden gestart, dus die run is gestopt)
-- terug op gepland, en geeft terug wat er nog moet gebeuren. Hoogstens drie pogingen per analyse (één per run).

create or replace function dataloket.marketing_analyse_reeks_open(p_soort text, p_moment text)
returns jsonb
language plpgsql
security definer
set search_path = dataloket, pg_temp
as $$
declare
  v_dag    date := (now() at time zone 'Europe/Amsterdam')::date;
  v_tot    date;
  v_run    uuid;
  v_open   jsonb;
  v_aantal integer;
begin
  if p_soort not in ('zondag', 'hrm') then
    raise exception 'soort moet zondag of hrm zijn';
  end if;

  if p_soort = 'zondag' then
    insert into dataloket.marketing_analyse_reeks (reeks_datum, soort, campagne_id, naam, opzet, reden, periode_van, periode_tot)
    select v_dag, 'zondag', r.campagne_id, r.naam, r.opzet, r.reden, r.periode_van, r.periode_tot
      from dataloket.marketing_analyse_ronde(v_dag) r
      join dataloket.marketing_analyse_campagnes c on c.id = r.campagne_id
     where r.aan_de_beurt
       and r.opzet not in ('HRM VDU', 'HRM PGZ')
       -- Een eindevaluatie maar één keer: staat er al een analyse t/m de einddatum, dan niet opnieuw.
       and not (r.reden = 'eindevaluatie' and exists (
             select 1 from dataloket.marketing_analyse_versies v
              where v.campagne_id = r.campagne_id and v.periode_tot >= c.einddatum))
    on conflict (reeks_datum, campagne_id) do nothing;
  else
    -- HRM: 1 januari t/m de zondag van de laatste volle week vóór vandaag (maandag: gisteren).
    v_tot := v_dag - extract(isodow from v_dag)::int;
    insert into dataloket.marketing_analyse_reeks (reeks_datum, soort, campagne_id, naam, opzet, reden, periode_van, periode_tot)
    select v_dag, 'hrm', c.id, c.naam, o.naam, 'weekrapport', date_trunc('year', v_tot)::date, v_tot
      from dataloket.marketing_analyse_campagnes c
      join dataloket.marketing_analyse_opzetten o on o.id = c.opzet_id
     where o.naam in ('HRM VDU', 'HRM PGZ')
    on conflict (reeks_datum, campagne_id) do nothing;
  end if;

  -- Bleef er een analyse op bezig staan uit een run die stopte? Dan mag hij opnieuw.
  update dataloket.marketing_analyse_reeks
     set status = 'gepland', fout = coalesce(fout, 'Vorige poging niet afgerond (run gestopt, waarschijnlijk het limiet).')
   where reeks_datum = v_dag and soort = p_soort and status = 'bezig' and gestart_op < now() - interval '2 hours';

  -- Na drie pogingen is het mislukt.
  update dataloket.marketing_analyse_reeks
     set status = 'mislukt'
   where reeks_datum = v_dag and soort = p_soort and status = 'gepland' and pogingen >= 3;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'campagne_id', campagne_id, 'naam', naam, 'opzet', opzet, 'reden', reden,
           'periode_van', periode_van, 'periode_tot', periode_tot, 'pogingen', pogingen, 'vorige_fout', fout)
           order by naam), '[]'::jsonb), count(*)
    into v_open, v_aantal
    from dataloket.marketing_analyse_reeks
   where reeks_datum = v_dag and soort = p_soort and status = 'gepland';

  insert into dataloket.marketing_analyse_reeks_runs (reeks_datum, soort, moment, open_bij_start)
  values (v_dag, p_soort, p_moment, v_aantal)
  returning id into v_run;

  return jsonb_build_object('run_id', v_run, 'reeks_datum', v_dag, 'soort', p_soort, 'moment', p_moment, 'open', v_open);
end;
$$;

comment on function dataloket.marketing_analyse_reeks_open(text, text) is
  'Begin van een run van de analysereeks (p_soort zondag of hrm, p_moment 12:00, 17:30, 23:00 of hrm): vult de afvinklijst van vandaag aan en geeft run_id en de analyses die nog moeten (open) terug.';

-- 5. Een analyse starten, laten mislukken, een run afsluiten -------------------------------------------------

create or replace function dataloket.marketing_analyse_reeks_start(p_id uuid)
returns void
language sql
security definer
set search_path = dataloket, pg_temp
as $$
  update dataloket.marketing_analyse_reeks
     set status = 'bezig', pogingen = pogingen + 1, gestart_op = now(), klaar_op = null
   where id = p_id and status in ('gepland', 'bezig');
$$;

create or replace function dataloket.marketing_analyse_reeks_mislukt(p_id uuid, p_fout text)
returns void
language sql
security definer
set search_path = dataloket, pg_temp
as $$
  -- Een echte fout: de volgende run probeert het opnieuw, tot drie pogingen.
  update dataloket.marketing_analyse_reeks
     set status = case when pogingen >= 3 then 'mislukt' else 'gepland' end,
         fout = left(p_fout, 1000)
   where id = p_id and status <> 'klaar';
$$;

create or replace function dataloket.marketing_analyse_reeks_afsluiten(p_run_id uuid, p_terugmelding text, p_laatste boolean default false)
returns void
language plpgsql
security definer
set search_path = dataloket, pg_temp
as $$
declare
  v_run dataloket.marketing_analyse_reeks_runs;
begin
  update dataloket.marketing_analyse_reeks_runs
     set klaar_op = now(), terugmelding = left(p_terugmelding, 4000)
   where id = p_run_id
  returning * into v_run;

  -- De laatste run van de dag (23:00 of hrm): wat dan nog niet klaar is, is mislukt.
  if v_run.id is not null and (p_laatste or v_run.moment in ('23:00', 'hrm')) then
    update dataloket.marketing_analyse_reeks
       set status = 'mislukt', fout = coalesce(fout, 'Niet afgerond in de runs van vandaag.')
     where reeks_datum = v_run.reeks_datum and soort = v_run.soort and status in ('gepland', 'bezig');
  end if;
end;
$$;

revoke all on function dataloket.marketing_analyse_reeks_open(text, text), dataloket.marketing_analyse_reeks_start(uuid),
  dataloket.marketing_analyse_reeks_mislukt(uuid, text), dataloket.marketing_analyse_reeks_afsluiten(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function dataloket.marketing_analyse_reeks_open(text, text), dataloket.marketing_analyse_reeks_start(uuid),
  dataloket.marketing_analyse_reeks_mislukt(uuid, text), dataloket.marketing_analyse_reeks_afsluiten(uuid, text, boolean)
  to service_role;

-- 6. Klaar = er is een nieuwe versie opgeslagen ---------------------------------------------------------------
--
-- Het opslaan (marketing_analyse_bewaar, ook via scripts/bewaar-analyse.mjs) voegt een versie toe; deze trigger zet de
-- analyse in de reeks van vandaag of gisteren (een run van 23:00 kan na middernacht opslaan) op klaar.

create or replace function dataloket.marketing_analyse_reeks_versie_bij()
returns trigger
language plpgsql
security definer
set search_path = dataloket, pg_temp
as $$
declare
  v_dag date := (coalesce(new.geanalyseerd_op, now()) at time zone 'Europe/Amsterdam')::date;
begin
  update dataloket.marketing_analyse_reeks
     set status = 'klaar', klaar_op = now(), versie = new.versie, fout = null
   where campagne_id = new.campagne_id
     and status <> 'klaar'
     and reeks_datum between v_dag - 1 and v_dag;
  -- De nachtelijke cijferupdate hoorde bij de vorige versie; de volgende nacht rekent vanaf deze.
  delete from dataloket.marketing_analyse_cijferupdates where campagne_id = new.campagne_id;
  return new;
end;
$$;

drop trigger if exists marketing_analyse_versies_reeks on dataloket.marketing_analyse_versies;
create trigger marketing_analyse_versies_reeks
  after insert on dataloket.marketing_analyse_versies
  for each row execute function dataloket.marketing_analyse_reeks_versie_bij();
