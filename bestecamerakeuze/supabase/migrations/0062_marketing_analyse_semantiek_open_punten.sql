-- Marketing analyse: semantic layer versie 19, open punten van versie 18 bevestigd
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 29 november 2026: de lijst "Nog te bevestigen" uit versie 18 afhandelen.
--  - generate_lead_contact, _overige, _inruilwaarde en _financiering zijn autoleads (blok GA4);
--  - Instra heeft in Windsor alleen een Facebook-pagina; werving loopt via Meta van Van den Udenhout;
--  - nieuw kopje "Andere interessante events (udenhout.nl)" in GA4: click_telephone, click_whatsapp,
--    click_email, click_cta_vdp, click_stock_finder en file_download, als context, nooit als lead.
--
-- WAT ER KOMT
-- Een nieuwe versie (vorige + 1): de blokken ga4 en algemeen van versie 18 met deze wijzigingen, gelijk
-- aan lib/marketingAnalyse/standaardSemantiek.ts. Alleen als de laatste versie 18 is en de uitkomst de
-- verwachte md5 heeft; anders gebeurt er niets. Op 29 november 2026 al in de database gezet
-- (id d2041b73-47e1-45f5-bde2-c2426154b095).

with nieuw as (
  select s.versie, s.inhoud, replace(replace(replace(replace(replace((s.inhoud->'blokken'->>'ga4'), $o$| `generate_lead_contact` | contact | ja (controleren) |$o$, $n$| `generate_lead_contact` | contact | ja |$n$), $o$| `generate_lead_overige` | overig | ja (controleren) |$o$, $n$| `generate_lead_overige` | overig | ja |$n$), $o$| `generate_lead_inruilwaarde` | inruil | ja (controleren) |$o$, $n$| `generate_lead_inruilwaarde` | inruil | ja |$n$), $o$| `generate_lead_financiering` | financiering | ja (controleren) |$o$, $n$| `generate_lead_financiering` | financiering | ja |$n$), $o$- De meting verschilt per periode (nieuwe tracking, nieuwe events). Speelt de datum waarop een event begon mee in een vergelijking, noem hem dan.
$o$, $n$- De meting verschilt per periode (nieuwe tracking, nieuwe events). Speelt de datum waarop een event begon mee in een vergelijking, noem hem dan.
- `generate_lead_contact`, `generate_lead_overige`, `generate_lead_inruilwaarde` en `generate_lead_financiering` zijn autoleads (besluit 29-11-2026).

## Andere interessante events (udenhout.nl)
Geen leads, wel context (besluit 29-11-2026). Noem ze in de stap waar ze passen, bijv. "daarnaast 40 klikken op het telefoonnummer in sessies die op de campagnepagina begonnen". Tel ze met `event_count` op dezelfde manier als lead-events (`landing_page` × `event_name`) en tel ze nooit op bij de leads.

| Event | Wat het is | September–november 2026 |
|---|---|---|
| `click_telephone` | klik op een telefoonnummer | 3.634 |
| `click_whatsapp` | klik op WhatsApp | 228 |
| `click_email` | klik op een e-mailadres | 862 |
| `click_cta_vdp` | klik op de knop op een voorraadpagina | 3.552 |
| `click_stock_finder` | gebruik van de voorraadzoeker | 3.269 |
| `file_download` | download van een bestand (bijv. een brochure of prijslijst) | 509 |

Events voor een routebeschrijving of een gestart formulier meet udenhout.nl niet (gecontroleerd 29-11-2026).
$n$) as ga4, replace(replace((s.inhoud->'blokken'->>'algemeen'), $o$- Facebook: "Instra Bedrijfswagen- en Werkplaatsinrichtingen" (274218899266126) · overige accounts (controleren)$o$, $n$- Facebook: "Instra Bedrijfswagen- en Werkplaatsinrichtingen" (274218899266126)
- Geen advertentieaccount, Instagram of GA4 gekoppeld: zeg "niet gekoppeld", nooit 0. Wervingscampagnes van Instra lopen via het Meta-account van Van den Udenhout (blok Werving; besluit 29-11-2026).$n$), $o$- Instra: de overige accounts (alleen Facebook is bekend).
- Blok Google Analytics 4: of `generate_lead_contact`, `generate_lead_overige`, `generate_lead_inruilwaarde` en `generate_lead_financiering` als autolead tellen.
- Blok Google Analytics 4: andere interessante events (bijv. klik op telefoonnummer, WhatsApp, routebeschrijving, formulier gestart): nog in te vullen door de eigenaar.$o$, $n$- Op dit moment geen open punten: de accounts van Instra, de vier lead-events met "(controleren)" en de andere interessante events in GA4 zijn op 29-11-2026 bevestigd.$n$) as algemeen
    from dataloket.marketing_analyse_semantiek s
   where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)),
ins as (
  insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
  select versie + 1, jsonb_set(jsonb_set(inhoud, '{blokken,ga4}', to_jsonb(ga4)), '{blokken,algemeen}', to_jsonb(algemeen)), null
    from nieuw
   where versie = 18 and md5(ga4) = '268f7a3b7f19f55b012b7ce12cfa0242' and md5(algemeen) = 'd65cc43bf0d692fa1bc6fbb26c931c41'
  returning id, versie)
select (select versie from nieuw) as was, (select md5(ga4) from nieuw) as ga4, (select md5(algemeen) from nieuw) as algemeen, ins.* from (select 1) x left join ins on true;
