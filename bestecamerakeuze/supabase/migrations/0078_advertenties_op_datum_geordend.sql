-- ---------------------------------------------------------------------------
-- windsor_advertenties elke nacht op (bron, datum) ordenen
-- ---------------------------------------------------------------------------
--
-- Aanleiding (17 december 2026): Social ads, 30 dagen, gaf "canceling statement due to
-- statement timeout". De tabel is klein (139.000 rijen, 72 MB), de query ook (15.461
-- rijen voor Meta + LinkedIn over 30 dagen), en toch:
--
--     Index Scan using windsor_advertenties_bron_datum_idx
--       rows=15461  Buffers: shared hit=13385      1,0 – 4,8 s
--
-- 13.385 pagina's voor 15.461 rijen: bijna elke rij op een eigen pagina, terwijl de hele
-- tabel maar ± 9.200 pagina's heeft. De oorzaak is de sync: die schrijft elke nacht de
-- laatste dertig dagen opnieuw (`VENSTER_DAGEN`, late toeschrijving), en een bijgewerkte
-- rij komt terecht waar ruimte is, niet naast zijn buren. Sinds oktober zijn er zo bijna
-- 2 miljoen updates geweest op 139.000 rijen; de correlatie tussen `datum` en de plek op
-- schijf was 0,30. En juist de laatste dertig dagen — de standaardperiode van de pagina —
-- zijn het meest verspreid.
--
-- Dezelfde data, gesorteerd op (bron, datum), in een kopie gemeten:
--
--     Index Scan …  rows=15461  read=999                 17 ms
--
-- Een rij lezen is hier dus niet het werk; duizenden losse pagina's aflopen wel, en op
-- deze kleine instance (gedeelde cpu, weinig IO) loopt dat soms boven de 15 s van
-- `STATEMENT_TIMEOUT_MS` in lib/kanalen/bron.ts.
--
-- Wat dit doet:
--   1. Nu één keer `cluster` op de index (bron, datum): de tabel wordt herschreven in die
--      volgorde, dode rijen gaan eruit.
--   2. Een pg_cron-taak die dat elke nacht om 02:50 UTC herhaalt, na de advertentiesync
--      van 02:10. Op zondag draait om 06:30 nog een inhaalronde over dag 60–120; die
--      verspreidt alleen oudere rijen en wordt de nacht erna weer rechtgezet.
--
-- Kosten: `cluster` zet een exclusieve lock op de tabel zolang het duurt (enkele
-- seconden bij deze omvang; een pagina die dan laadt wacht even). Hij heeft tijdelijk een
-- tweede kopie nodig (± 80 MB) — let daarop als de database dicht tegen de 500 MB van het
-- gratis plan zit. Geen fillfactor: die zou de tabel blijvend groter maken, en de
-- nachtelijke cluster doet hetzelfde werk zonder die ruimte.
--
-- Wordt Social ads of Google Ads ooit weer traag: kijk eerst naar `Buffers` in
-- `explain (analyze, buffers)` en vergelijk met het aantal rijen. Veel meer pagina's dan
-- je verwacht = de rijen liggen weer verspreid (draait de cron-taak nog?), niet een
-- ontbrekende index.

cluster dataloket.windsor_advertenties using windsor_advertenties_bron_datum_idx;
analyze dataloket.windsor_advertenties;

select cron.schedule(
  'advertenties-ordenen',
  '50 2 * * *',
  $$cluster dataloket.windsor_advertenties using windsor_advertenties_bron_datum_idx; analyze dataloket.windsor_advertenties;$$
);
