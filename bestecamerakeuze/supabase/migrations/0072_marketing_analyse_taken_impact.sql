-- Marketing analyse: takenlijst zonder dubbelingen, op verwachte impact, met een deadline voor AI-taken
--
-- Verzoek van de eigenaar, 7 december 2026:
-- 1. Geen dubbele taken meer op de takenlijst (migratie 0065), desnoods met een extra prompt.
-- 2. De lijst standaard op volgorde van verwachte impact, de grootste bovenaan.
-- 3. Een taak die de AI toevoegt krijgt automatisch een deadline van precies 7 dagen na het toevoegen.
--
-- HOE HET WERKT
-- De route /api/marketing-analyse/taken laat de lijst één keer per versie ordenen door Claude
-- (lib/marketingAnalyse/takenOrdenen.ts). Een dubbele AI-taak gaat weg als weggehaald (verwijderd_op) met dubbel_van
-- naar de taak die blijft, zodat hij niet terugkomt. impact_rang is de plek op verwachte impact (0 = grootste); null =
-- later toegevoegd, onderaan. taken_geordend_versie op de campagne zegt voor welke versie dat al is gebeurd; lukt de
-- ordening niet, dan blijft die leeg en probeert het volgende openen het opnieuw.
-- De deadline zet de route bij het invoegen; hieronder krijgen de bestaande onaangeroerde AI-taken er een
-- (7 dagen na hun aanmaakdatum). Wie de deadline aanpast of leegmaakt, houdt dat.
-- De kosten van de ordening staan op het Kosten-tabblad als doel 'takenlijst'.
-- Moet in de database staan vóór de nieuwe route live gaat: de route leest impact_rang en taken_geordend_versie.

alter table dataloket.marketing_analyse_taken
  add column if not exists impact_rang integer,
  add column if not exists dubbel_van  uuid references dataloket.marketing_analyse_taken (id) on delete set null;

alter table dataloket.marketing_analyse_campagnes
  add column if not exists taken_geordend_versie integer;

-- Terugvalvolgorde voor de bestaande lijsten tot de eerste ordening: de AI-taken van de nieuwste versie op hun plek.
update dataloket.marketing_analyse_taken t
   set impact_rang = t.volgorde
 where t.bron = 'ai' and t.impact_rang is null
   and t.ai_versie = (select max(v.versie) from dataloket.marketing_analyse_versies v where v.campagne_id = t.campagne_id);

update dataloket.marketing_analyse_taken
   set deadline = (aangemaakt_op at time zone 'Europe/Amsterdam')::date + 7
 where bron = 'ai' and deadline is null and not aangepast and verwijderd_op is null;

alter table dataloket.claude_gebruik drop constraint if exists claude_gebruik_doel_check;
alter table dataloket.claude_gebruik
  add constraint claude_gebruik_doel_check check (doel in ('chat', 'nabewerking', 'takenlijst'));
