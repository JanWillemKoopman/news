---
name: benchmark-cijfers-ophalen
description: Haal 12 maanden Windsor-data op van alle bedrijven van de groep Van den Udenhout en reken daaruit de benchmarkcijfers (mediaan, kwartielen, min, max, gemiddelden, aantal) per bedrijf × bron × soort campagne × subtype × metric uit; alleen die getallen gaan naar de tabel dataloket.marketing_analyse_benchmarks, die het dashboard (hovers) en de Marketing analyse lezen. Gebruik dit als de gebruiker vraagt om de benchmarks op te halen of bij te werken ("benchmark cijfers ophalen", "werk de benchmarks bij", "vernieuw de benchmarks", "benchmarks voor Meta opnieuw").
---

# Benchmarkcijfers ophalen

Het plan en alle besluiten van de eigenaar staan in `bestecamerakeuze/benchmark-cijfers-plan.md` (vooral §3, §4,
§5 en §8). Supabase-project `pzpoptfljgrskebnuggt`, schema `dataloket`. De eigenaar start dit zelf, in de chat; er is
geen cron en geen knop in het dashboard.

**Er wordt niets bewaard behalve de benchmarkcijfers.** Geen campagne, post of pagina: de Windsor-antwoorden staan
alleen tijdelijk in de scratchpad en het script schrijft alleen de verdeling per groep weg.

## Vaste besluiten (niet opnieuw vragen)

- **Periode**: de 12 volle maanden vóór de lopende maand (op 4 december 2026: 1 december 2025 t/m 30 november 2026).
  Het script rekent hem zelf uit; geef `--van/--tot` alleen mee als de eigenaar een andere periode noemt.
- **Elk bedrijf staat op zichzelf.** Van den Udenhout zit altijd alleen (Audi Sport en Instra horen erbij). Alleen
  Porsche Centrum Brabant en Porsche Centrum Maastricht worden ook samen berekend ("Porsche Brabant en Maastricht");
  er is geen stap "alle bedrijven".
- **Soorten**: actie, werving, branding, always-on, after-sales, verhuur, overig (indeling in
  `bestecamerakeuze/lib/benchmarks/indeling.ts`, getest).
- **Ook kleine groepen worden bewaard** (vanaf 1 item); de hover toont dan de cijfers met het aantal, zonder oordeel.
  Een oordeel komt pas vanaf 5 items.

## Werkwijze: per bron, één voor één

Volgorde: Meta Ads, Google Ads, LinkedIn Ads, GA4, Facebook, Instagram, LinkedIn organisch. Per bron:
**ophalen → bestand in de scratchpad → proefrun → `--schrijf`**. Een bron die faalt laat de vorige benchmarks van
die bron staan (de rpc vervangt pas als het script regels heeft); ga dan door met de volgende en meld het.

### 1. Ophalen bij Windsor (MCP `get_data`)

Altijd **zonder `date` als dimensie** (dan geeft Windsor één regel per campagne/post/pagina met de totalen over de
hele periode; alleen zo klopt het bereik) en **nooit een filter op een metric** (`spend > 50` filtert dagen, niet
campagnes — plan §3.3). Drempels past het script toe ná het optellen. Haal alle accounts van de connector op (geen
accountfilter); onbekende accounts slaat het script over en meldt ze.

| Bron (`<bron>` in het script) | Connector | Velden |
|---|---|---|
| `meta_ads` | `facebook` | `account_id, account_name, campaign_id, campaign, campaign_objective, spend, impressions, reach, clicks, actions_link_click, actions_landing_page_view, actions_post_engagement, actions_video_view, actions_lead` |
| `google_ads` | `google_ads` | `account_id, account_name, campaign_id, campaign, campaign_type, spend, impressions, clicks, conversions` |
| `linkedin_ads` | `linkedin` | `account_id, account_name, campaign_id, campaign, spend, impressions, clicks, total_engagements, oneclickleads` (geen bereik: LinkedIn geeft dat alleen tot 92 dagen) |
| `ga4` | `googleanalytics4` | opvraging 1 per property: `account_id, account_name, landing_page, sessions, engaged_sessions, user_engagement_duration, screen_page_views, conversions`; opvraging 2 per property: `account_id, account_name, landing_page, event_name, event_count` met filter `event_name` begint met `generate_lead` |
| `facebook` | `facebook_organic` | `account_id, account_name, page_id, post_id, post_created_time, post_message_oneline, type, post_impressions, post_impressions_unique, post_impressions_paid, post_engagements` — **per paginagroep** (Porsche samen, VELOO met Instra en Audi Sport, Van den Udenhout per half jaar); 12 maanden voor alle pagina's tegelijk loopt na 60 s vast |
| `instagram` | `instagram` | `account_id, account_name, username, media_id, timestamp, media_product_type, media_caption, media_views, media_reach, media_engagement` — **per account per kwartaal** (12 maanden in één keer loopt vast) |
| `linkedin_organisch` | `linkedin_organic` | `account_id, account_name, organization_name, post_id, share_text, share_post_type, share_created_time, share_impression_count, share_total_engagements, share_clicks_count` (`share_created_time` is nodig voor de datum, het veld heet `share_clicks_count` en niet `share_click_count`) |

GA4: alleen de properties van de bedrijven (semantic layer, blok Algemeen): udenhout.nl (255949462),
porschecentrumbrabant.nl (306403800), porschecentrummaastricht.nl (306394313), pgz.nl (405407306), Bentley
Maastricht (435349999), veloo.nl (381559171). Alle properties van één run gaan **samen** in één aanroep van het
script (de rpc vervangt alle GA4-regels tegelijk): geef alle bestanden achter elkaar mee.

Posts: het script telt alleen posts die minstens 14 dagen voor het einde van de periode zijn geplaatst en niet met
budget zijn opgehoogd (`post_impressions_paid` > 0). Instagram kent geen betaald-veld; dat is een bekende beperking.

### 2. Het antwoord in een bestand

Zet het antwoord van `get_data` zoals het komt (array, of object met `data`) in de scratchpad, één bestand per
opvraging, bijvoorbeeld `<scratchpad>/benchmarks/meta_ads.json`. Bij Instagram per kwartaal en GA4 per property
meerdere bestanden. Niet in de repository zetten.

### 3. Proefrun, dan wegschrijven

```bash
node bestecamerakeuze/scripts/benchmarks-berekenen.mjs <bron> <bestand> [<bestand> …]
node bestecamerakeuze/scripts/benchmarks-berekenen.mjs <bron> <bestand> [<bestand> …] --schrijf
```

De proefrun toont het aantal Windsor-regels, items en meegetelde items, de overgeslagen accounts, per bedrijf en
soort het aantal items (onder de 5 gemarkeerd) en een paar medianen. Kijk ernaar vóór `--schrijf`:
- een bekend account bij "Overgeslagen" → het ontbreekt in `ACCOUNTS` (`indeling.ts`); voeg het toe met een test
  en draai opnieuw;
- een bedrijf zonder items terwijl het wel campagnes had → de accountnaam of het id klopt niet;
- medianen die er vreemd uitzien (CTR > 20%, kosten per klik > € 20) → eerst uitzoeken.

De sleutel voor Supabase hoeft niet ingevuld te worden: de netwerkproxy zet hem op het verzoek. Vraag nooit om een
sleutel in de chat.

### 4. Eerste GA4-run: de campagnepagina's laten bevestigen

Bij de **eerste** GA4-run (of als de eigenaar erom vraagt) draai de proefrun met `--paginas`: die toont per website
welke landingspagina's als campagnepagina meetellen, met soort en sessies. Leg die lijst per website aan de eigenaar
voor en schrijf GA4 pas weg na zijn akkoord. Wijzigt hij iets, pas dan `soortVanPagina` in `indeling.ts` aan, met een
testgeval in `indeling.test.ts`, en commit dat. Is de lijst eenmaal bevestigd, dan hoeft dat niet elke run opnieuw
(zie de tabel in plan §10).

### 5. Controleren

Na alle bronnen één controlequery:

```sql
select r.bron, r.uitgevoerd_op, r.regels, r.samenvatting->>'items' as items, r.samenvatting->>'meegeteld' as meegeteld,
       (select count(*) from dataloket.marketing_analyse_benchmarks b where b.bron = r.bron and b.aantal < 5) as onder_5
from dataloket.marketing_analyse_benchmark_runs r
where r.id in (select max(id) from dataloket.marketing_analyse_benchmark_runs group by bron)
order by r.bron;
```

Vergelijk ook met de vorige run van dezelfde bron (`samenvatting` in de runs): wijkt het aantal items meer dan de
helft af, of een mediaan van een groep met ≥ 5 items meer dan 50%, meld het. Medianen van de vorige run staan niet
meer in de tabel (die is vervangen); leg ze daarom vóór `--schrijf` vast als je wilt vergelijken:
`select bedrijf, soort, subtype, metric, mediaan, aantal from dataloket.marketing_analyse_benchmarks where bron = '<bron>' and subtype = ''`.

### 6. Verslag in de chat

Kort, in gewone taal:
- per bron: periode, aantal items en regels, wat er is overgeslagen en waarom;
- per bedrijf de belangrijkste benchmarks (± 15 regels in totaal: CTR, kosten per klik, CPM per platform; de
  interactieratio per kanaal; betrokken sessies en leads per 100 sessies op de website), met het aantal items;
- waarschuwingen: bronnen die faalden, groepen die onder de 5 bleven, grote verschuivingen.

### 7. Plan bijwerken en committen

Voeg een regel toe aan de tabel in `bestecamerakeuze/benchmark-cijfers-plan.md` §10 (datum, periode, items per bron,
opmerkingen) en commit die wijziging (plus eventuele aanpassingen aan `indeling.ts` met hun tests) op de
ontwikkelbranch.

## Waar het gelezen wordt

- **Dashboard**: `GET /api/benchmarks` → hovers op de resultatenpagina's, het overzicht AI analyses en de tabellen
  Campagnes, Posts en Landingspagina's (`lib/benchmarks/zoeken.ts`, `koppeling.ts`).
- **Marketing analyse**: de skill `marketing-analyse` zet bij elk kerncijfer `metric` (bijv. `meta_ads.ctr_link`);
  het dashboard zoekt de benchmark daarbij zelf op.
