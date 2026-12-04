-- Marketing analyse: benchmarkcijfers per bedrijf, bron en soort campagne
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 4 december 2026 (plan bestecamerakeuze/benchmark-cijfers-plan.md): de hovers in het
-- dashboard en de Marketing analyse vergelijken een cijfer met soortgelijke campagnes, posts of pagina's van de
-- afgelopen 12 maanden. De skill `benchmark-cijfers-ophalen` haalt die 12 maanden in een chat met Claude bij Windsor
-- op, rekent per groep de verdeling uit (`lib/benchmarks`, script `scripts/benchmarks-berekenen.mjs`) en schrijft
-- alleen die getallen hier weg. Er staat geen ruwe data in: geen campagne, post of pagina, alleen de verdeling.
--
-- HOE HET WERKT
-- Eén regel per bedrijf × bron × soort × subtype × metric. `bedrijf` is een van de zes bedrijven of
-- 'Porsche Brabant en Maastricht' (de enige samenvoeging, besluit 4 december 2026). `subtype` is '' voor de hele
-- soort. Ook groepen met minder dan 5 items staan erin (aantal >= 1): de hover toont dan de cijfers met het aantal,
-- zonder oordeel. `hoger_is_beter` is null bij een metric zonder richting (frequentie).
-- Schrijven gaat alleen via marketing_analyse_benchmarks_vervang (service_role): die vervangt alle regels van één
-- bron in één transactie en legt de run vast. Lezen mag elke ingelogde gebruiker (route /api/benchmarks).

create table if not exists dataloket.marketing_analyse_benchmarks (
  bedrijf             text not null,
  bron                text not null check (bron in ('meta_ads', 'google_ads', 'linkedin_ads', 'facebook', 'instagram', 'linkedin_organisch', 'ga4')),
  soort               text not null check (soort in ('actie', 'werving', 'branding', 'always-on', 'after-sales', 'verhuur', 'overig')),
  subtype             text not null default '',
  metric              text not null,
  label               text not null,
  eenheid             text not null check (eenheid in ('euro', 'procent', 'aantal', 'seconden')),
  hoger_is_beter      boolean,
  aantal              integer not null check (aantal >= 1),
  eenheid_item        text not null,
  mediaan             double precision not null,
  p25                 double precision not null,
  p75                 double precision not null,
  min                 double precision not null,
  max                 double precision not null,
  gemiddelde          double precision not null,
  gewogen_gemiddelde  double precision,
  groep_tekst         text not null,
  periode_van         date not null,
  periode_tot         date not null,
  bijgewerkt_op       timestamptz not null default now(),
  primary key (bedrijf, bron, soort, subtype, metric),
  check (p25 <= mediaan and mediaan <= p75)
);

comment on table dataloket.marketing_analyse_benchmarks is
  'Benchmarks (verdeling over 12 maanden) per bedrijf × bron × soort × subtype × metric; geschreven door de skill benchmark-cijfers-ophalen.';

create table if not exists dataloket.marketing_analyse_benchmark_runs (
  id             bigint generated always as identity primary key,
  bron           text not null,
  periode_van    date not null,
  periode_tot    date not null,
  regels         integer not null,
  -- Wat de skill erbij meegaf: aantal items, meegeteld, overgeslagen, per bedrijf × soort.
  samenvatting   jsonb not null default '{}'::jsonb,
  uitgevoerd_op  timestamptz not null default now()
);

comment on table dataloket.marketing_analyse_benchmark_runs is
  'Elke keer dat de benchmarks van een bron zijn vervangen, met de periode en een korte samenvatting.';

alter table dataloket.marketing_analyse_benchmarks enable row level security;
alter table dataloket.marketing_analyse_benchmark_runs enable row level security;

drop policy if exists ma_benchmarks_lezen on dataloket.marketing_analyse_benchmarks;
create policy ma_benchmarks_lezen on dataloket.marketing_analyse_benchmarks
  for select to authenticated using (true);
drop policy if exists ma_benchmark_runs_lezen on dataloket.marketing_analyse_benchmark_runs;
create policy ma_benchmark_runs_lezen on dataloket.marketing_analyse_benchmark_runs
  for select to authenticated using (true);

revoke all on dataloket.marketing_analyse_benchmarks from anon, authenticated;
revoke all on dataloket.marketing_analyse_benchmark_runs from anon, authenticated;
grant select on dataloket.marketing_analyse_benchmarks to authenticated;
grant select on dataloket.marketing_analyse_benchmark_runs to authenticated;
grant all on dataloket.marketing_analyse_benchmarks to service_role;
grant all on dataloket.marketing_analyse_benchmark_runs to service_role;

-- Vervangt alle benchmarks van één bron in één transactie en legt de run vast. p_regels is een jsonb-array met de
-- kolommen van marketing_analyse_benchmarks (zoals `BenchmarkRegel` in lib/benchmarks/rekenen.ts), p_run een object
-- met periode_van, periode_tot en samenvatting. Geeft het aantal geschreven regels terug.
create or replace function dataloket.marketing_analyse_benchmarks_vervang(p_bron text, p_regels jsonb, p_run jsonb)
returns integer
language plpgsql
security definer
set search_path = dataloket, pg_temp
as $$
declare
  n integer;
begin
  if jsonb_typeof(p_regels) is distinct from 'array' then
    raise exception 'p_regels moet een array zijn';
  end if;
  if exists (select 1 from jsonb_array_elements(p_regels) e where e->>'bron' is distinct from p_bron) then
    raise exception 'alle regels moeten bron % hebben', p_bron;
  end if;

  delete from dataloket.marketing_analyse_benchmarks where bron = p_bron;

  insert into dataloket.marketing_analyse_benchmarks (
    bedrijf, bron, soort, subtype, metric, label, eenheid, hoger_is_beter, aantal, eenheid_item,
    mediaan, p25, p75, min, max, gemiddelde, gewogen_gemiddelde, groep_tekst, periode_van, periode_tot
  )
  select bedrijf, bron, soort, coalesce(subtype, ''), metric, label, eenheid, hoger_is_beter, aantal, eenheid_item,
         mediaan, p25, p75, min, max, gemiddelde, gewogen_gemiddelde, groep_tekst, periode_van, periode_tot
  from jsonb_populate_recordset(null::dataloket.marketing_analyse_benchmarks, p_regels);
  get diagnostics n = row_count;

  insert into dataloket.marketing_analyse_benchmark_runs (bron, periode_van, periode_tot, regels, samenvatting)
  values (
    p_bron,
    (p_run->>'periode_van')::date,
    (p_run->>'periode_tot')::date,
    n,
    coalesce(p_run->'samenvatting', '{}'::jsonb)
  );
  return n;
end;
$$;

revoke all on function dataloket.marketing_analyse_benchmarks_vervang(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function dataloket.marketing_analyse_benchmarks_vervang(text, jsonb, jsonb) to service_role;
