-- Meta: contactLink en PageView4Plus tellen niet als lead
--
-- WAAROM DIT BESTAAT
-- Besluit van de eigenaar (17 december 2026), kort na migratie 0078: van de eigen pixel-events van Meta tellen
-- contactLink (klik op bellen of mailen, Porsche) en PageView4Plus (bezoek van vier of meer pagina's, Van den Udenhout)
-- niet als lead. De rest blijft meetellen.
--
-- WAT ER KOMT
-- 1. Op de Koppeltabel gaan beide vinkjes uit (gewijzigd = true). De sync vinkt ze ook niet meer aan bij een eerste
--    keer (isMetaPixelLead in lib/windsor/velden.ts); de benchmarks (items.ts) laten ze weg.
-- 2. Semantic layer: een nieuwe versie (vorige + 1) waarin de blokken meta_ads en maandrapport dit zeggen, gelijk aan
--    lib/marketingAnalyse/standaardSemantiek.ts. Alleen als het blok PageView4Plus nog als lead noemt.
-- Op 17 december 2026 al in de database gezet (versie 28).

update dataloket.windsor_conversie_acties
   set telt_als_lead = false, gewijzigd = true
 where veld in ('conversions_offsite_conversion_fb_pixel_custom_contactlink',
                'conversions_offsite_conversion_fb_pixel_custom_pageview4plus');

with nieuw as (
  select s.versie, s.inhoud,
         replace(replace(replace(s.inhoud->'blokken'->>'meta_ads', $x$**Meta-leads = `actions_lead` + alle eigen pixel-events** (besluit 17-12-2026, alle bedrijven): tel elk veld `conversions_offsite_conversion_fb_pixel_custom_<naam>` op bij `actions_lead` (nooit `conversion_values_…`, dat is de waarde).$x$, $x$**Meta-leads = `actions_lead` + de eigen pixel-events** (besluit 17-12-2026, alle bedrijven): tel elk veld `conversions_offsite_conversion_fb_pixel_custom_<naam>` op bij `actions_lead` (nooit `conversion_values_…`, dat is de waarde), behalve `contactlink` (klik op bellen of mailen) en `pageview4plus` (bezoek van vier of meer pagina's): die zijn geen lead.$x$), $x$Formulieren, snelsolliciteren en PageView4Plus, en bij Porsche contactConfirm, proefritConfirm, contactLink en buttonBE.$x$, $x$Formulieren en snelsolliciteren, en bij Porsche contactConfirm, proefritConfirm en buttonBE.$x$), $x$Leads = `actions_lead` + alle eigen pixel-events (zie hierboven).$x$, $x$Leads = `actions_lead` + de eigen pixel-events die als lead tellen (zie hierboven).$x$) as meta_ads,
         replace(s.inhoud->'blokken'->>'maandrapport', $x$Leads: Meta `actions_lead` + alle eigen pixel-events (zie het blok Meta Ads);$x$, $x$Leads: Meta `actions_lead` + de eigen pixel-events die als lead tellen (zie het blok Meta Ads);$x$) as maandrapport
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1,
         jsonb_set(jsonb_set(inhoud, '{blokken,meta_ads}', to_jsonb(meta_ads)), '{blokken,maandrapport}', to_jsonb(maandrapport)),
         null
    from nieuw
   where position('pageview4plus' in inhoud->'blokken'->>'meta_ads') = 0
     and meta_ads is distinct from inhoud->'blokken'->>'meta_ads'
     and maandrapport is distinct from inhoud->'blokken'->>'maandrapport'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
