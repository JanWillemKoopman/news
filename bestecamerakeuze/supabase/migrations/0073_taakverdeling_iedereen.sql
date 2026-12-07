-- Taken verdeling: iedereen past de indeling aan (7 december 2026, op verzoek van de eigenaar).
-- Migratie 0072 liet alleen de twee eigenaar-adressen schrijven; nu mag elke ingelogde gebruiker dat.

drop policy if exists taakverdeling_schrijven on dataloket.taakverdeling;
create policy taakverdeling_schrijven on dataloket.taakverdeling
  for all to authenticated
  using (true)
  with check (true);
