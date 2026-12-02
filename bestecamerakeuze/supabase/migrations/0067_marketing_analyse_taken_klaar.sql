-- Marketing analyse: taken op de takenlijst afvinken
--
-- Verzoek van de eigenaar, 2 december 2026: elke taak op de takenlijst (migratie 0065) krijgt een vinkje, standaard
-- uit. Aangevinkt = voltooid; de tekst staat dan doorgestreept. Het vinkje geldt voor het hele team.
-- klaar_op is null = open. Afvinken telt als aanpassen (aangepast = true), zodat een afgevinkte AI-taak ook na een
-- nieuwere versie van de analyse blijft staan.
-- Op 2 december 2026 al in de database gezet.

alter table dataloket.marketing_analyse_taken
  add column if not exists klaar_op   timestamptz,
  add column if not exists klaar_door uuid;
