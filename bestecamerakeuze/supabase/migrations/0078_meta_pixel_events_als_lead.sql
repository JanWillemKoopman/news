-- Meta: alle eigen pixel-events tellen als lead
--
-- WAAROM DIT BESTAAT
-- Besluit van de eigenaar (17 december 2026): alle eigen pixel-events van Meta (fbq('trackCustom', …)) tellen als lead,
-- bovenop actions_lead, op Social ads én in de campagne-analyses. Aanleiding: contactConfirm en proefritConfirm van
-- Porsche; daarna verbreed naar alle eigen events (ook Proefrit Aanvraag, Offerte Aanvraag, Contactformulier … van
-- Van den Udenhout). Meta schaart ze niet onder `lead`.
--
-- WAT ER KOMT
-- 1. De catalogus van de Koppeltabel kent de elf eigen pixel-events die Windsor op 17 december 2026 gaf
--    (conversions_offsite_conversion_fb_pixel_custom_…), aangevinkt als lead. De sync haalt ze sindsdien op
--    (isConversieActie / isMetaPixelEvent in lib/windsor/velden.ts), zet ze in windsor_advertenties.conversie_acties,
--    en vinkt een nieuw event bij de eerste keer zelf aan. bron.ts telt ze op bij de leads.
-- 2. Semantic layer: een nieuwe versie (vorige + 1) waarin de blokken meta_ads en maandrapport dit zeggen, gelijk aan
--    lib/marketingAnalyse/standaardSemantiek.ts. Alleen als het blok het nog niet zegt.

insert into dataloket.windsor_conversie_acties (veld, bron, label, laatst_gezien, telt_als_lead, gewijzigd)
values
  ('conversions_offsite_conversion_fb_pixel_custom_contactlink', 'meta', 'Pixel-event contactLink', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_contactconfirm', 'meta', 'Pixel-event contactConfirm', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_buttonbe', 'meta', 'Pixel-event buttonBE', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_proefritconfirm', 'meta', 'Pixel-event proefritConfirm', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_offerte_aanvraag', 'meta', 'Pixel-event Offerte Aanvraag', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_formulieren', 'meta', 'Pixel-event Formulieren', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_snelsolliciteren', 'meta', 'Pixel-event snelsolliciteren', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_pageview4plus', 'meta', 'Pixel-event PageView4Plus', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_contactformulier', 'meta', 'Pixel-event Contactformulier', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_proefrit_aanvraag', 'meta', 'Pixel-event Proefrit Aanvraag', current_date, true, true),
  ('conversions_offsite_conversion_fb_pixel_custom_financiering_aanvraag', 'meta', 'Pixel-event Financiering Aanvraag', current_date, true, true)
on conflict (veld) do update
  set telt_als_lead = true,
      label = excluded.label,
      gewijzigd = true;

with nieuw as (
  select s.versie, s.inhoud,
         replace(replace(s.inhoud->'blokken'->>'meta_ads', $x$- Meta-leads (`actions_lead`) zijn de eigen telling van Meta (leadformulieren, Messenger en pixel samen). GA4 en Syntec zijn leidend; laat verschillen zien.$x$, $x$- Meta-leads (`actions_lead`) zijn de eigen telling van Meta (leadformulieren, Messenger en pixel samen). GA4 en Syntec zijn leidend; laat verschillen zien.
- **Meta-leads = `actions_lead` + alle eigen pixel-events** (besluit 17-12-2026, alle bedrijven): tel elk veld `conversions_offsite_conversion_fb_pixel_custom_<naam>` op bij `actions_lead` (nooit `conversion_values_…`, dat is de waarde). Vraag de velden op die `get_fields` voor het account geeft; nu zijn dat bij Van den Udenhout Proefrit Aanvraag, Offerte Aanvraag, Contactformulier, Financiering Aanvraag, Formulieren, snelsolliciteren en PageView4Plus, en bij Porsche contactConfirm, proefritConfirm, contactLink en buttonBE. Meta schaart ze niet onder lead. Social ads telt ze net zo. Noem in de datakwaliteit welke events meetellen en hoeveel elk bijdraagt, en meld het als een formulier zowel de standaard Lead als een eigen event lijkt af te vuren (dan telt het twee keer). Dit gaat alleen over het Meta-leadcijfer (tabellen, kosten per lead, uitsplitsing per platform); het leaddoel van de campagne komt gewoon uit GA4 (of Syntec).$x$), $x$- Tabel Per platform en campagne (stap Advertenties): Leads = `actions_lead`.$x$, $x$- Tabel Per platform en campagne (stap Advertenties): Leads = `actions_lead` + alle eigen pixel-events (zie hierboven).$x$) as meta_ads,
         replace(s.inhoud->'blokken'->>'maandrapport', $x$Leads: Meta `actions_lead`;$x$, $x$Leads: Meta `actions_lead` + alle eigen pixel-events (zie het blok Meta Ads);$x$) as maandrapport
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1,
         jsonb_set(jsonb_set(inhoud, '{blokken,meta_ads}', to_jsonb(meta_ads)), '{blokken,maandrapport}', to_jsonb(maandrapport)),
         null
    from nieuw
   where position('fb_pixel_custom' in inhoud->'blokken'->>'meta_ads') = 0
     and meta_ads is distinct from inhoud->'blokken'->>'meta_ads'
     and maandrapport is distinct from inhoud->'blokken'->>'maandrapport'
  returning id, versie)
select (select versie from nieuw) as was, ins.* from (select 1) x left join ins on true;
