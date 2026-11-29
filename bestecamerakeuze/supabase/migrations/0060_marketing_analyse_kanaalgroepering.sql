-- Marketing analyse: semantic layer versie 17, blok Kanaalgroepering (GA4)
--
-- WAAROM DIT BESTAAT
-- Verzoek van de eigenaar, 29 november 2026: een vaste kanaalgroepering van sessiebron/medium voor alle
-- GA4-websites in Windsor, met organisch gesplitst in search en social en betaald per platform. Opgesteld
-- op twaalf maanden verkeer (december 2025 t/m november 2026); de twijfelgevallen uit de top 20 per website
-- zijn met de eigenaar nagelopen (Gaspedaal en alle portals betaald behalve Pepper, Google Bedrijfsprofiel
-- bij Search organisch, Intern & test apart maar meetellen, werkplaatsplanners en merksites als eigen groep
-- Merk & importeur, JP.cars clicks niet gebruiken, optout / cpc een betaalde e-mail/leadpartner, ntp.msn.com
-- bij Search organisch, (data not available) Onbekend, linktr.ee bij Instagram, AI-assistenten als eigen
-- groep, Google Ads en e-mail elk één kanaal).
--
-- WAT ER KOMT
-- Een nieuwe versie van de semantic layer: de vorige plus het blok kanaalgroepering (gelijk aan
-- `kanaalgroepering` in lib/marketingAnalyse/standaardSemantiek.ts; houd ze gelijk).
-- Idempotent: staat het blok er al in de laatste versie, dan gebeurt er niets.

insert into dataloket.marketing_analyse_semantiek (versie, inhoud, opgeslagen_door)
select s.versie + 1,
       jsonb_set(s.inhoud, '{blokken,kanaalgroepering}', to_jsonb($kanaal$## Wat dit blok is
De vaste kanaalindeling van websiteverkeer in GA4, voor **elke website van de groep** (besluiten van de eigenaar, 29 november 2026). Gebruik hem in elke analyse en rapportage die sessies, leads of andere GA4-cijfers per kanaal laat zien, met de namen precies zoals hieronder. Verzin geen eigen groepen en gebruik niet GA4's eigen kanaalgroep (`session_default_channel_group`): die zet Gaspedaal bij Referral, Meta-advertenties met de plaatsing als medium bij Unassigned en Google en Bing samen bij Paid Search. Uitzondering: het **Maandrapport Jana** deelt in met `kanaalVoor` uit `lib/kpi2027/kanalen.ts` (de indeling van het dashboard), zoals de skill zegt.

Twee niveaus: een **kanaalgroep** en daaronder een **kanaal**. Je deelt in op `session_source_medium` (bron / medium, hoofdletterongevoelig). Opgesteld op twaalf maanden verkeer (december 2025 t/m november 2026, 2,04 miljoen sessies, 600 verschillende bron/media); de top 20 per website is met de eigenaar nagelopen.

## De indeling
| Kanaalgroep | Kanaal | Wat erin zit |
|---|---|---|
| Paid Search | Google Ads | google / cpc (Search, Performance Max, Demand Gen, Display en YouTube samen; niet uitsplitsen), google / paid, Google / Ads… |
| Paid Search | Microsoft Ads (Bing) | bing / cpc |
| Paid Social | Meta Ads | facebook / paid, fb / paid, ig / paid, meta / paid, l.facebook.com / paid, m.facebook.com / paid, facebook-… / paid, en een Meta-bron (facebook, fb, ig, instagram) met de plaatsing als medium (fb / Facebook_Mobile_Feed, ig / Instagram_Reels …) |
| Paid Social | LinkedIn Ads | linkedin / paid, linkedin / cpc |
| Paid portals | Gaspedaal | alles van Gaspedaal: gaspedaal.nl / referral, gaspedaal / app, ook met een ander medium |
| Paid portals | Overige autoportals | nl.jp.cars, autotrack, autoscout24 (.nl/.be/.com), marktplaats, 2dehands/2ememain, autowereld, viabovag, mobile.de, elferspot, finder.porsche.com, autouncle, nederlandmobiel en de regionale …mobiel.nl, autodealerzoeker, autokopen.nl, carkijker, trovit, autotrader, leasingscout, deleasegids, 0800autolease, verhuur.nl, fietsvergelijkers |
| Paid overig | Betaalde e-mail & leadpartners | optout / cpc (mailings van een leadpartner: actieshow, groeilease, voorjaarsshow …) |
| Paid overig | Display, programmatic & overig betaald | DPG / cpc, hurennl / cpc en elk ander betaald medium (cpc, ppc, cpm, cpv, display, paid) van een bron die hierboven niet staat |
| Search organisch | Google organisch | google / organic |
| Search organisch | Google Bedrijfsprofiel | gmb / organic, googlemijnbedrijf / vermelding, google_mijn_bedrijf / vermelding, gmb&… , maps.apple.com |
| Search organisch | Bing & Microsoft organisch | bing / organic, ntp.msn.com / referral (de nieuwe-tabbladpagina van Edge), msn.com, cn.bing.com |
| Search organisch | Overige zoekmachines | duckduckgo, ecosia, yahoo (ook nl.search.yahoo.com / referral en de andere landen), qwant, yandex, avg, search.brave.com, startpage, privacywall, kagi, syndicatedsearch.goog, search.google.com, google_jobs_apply / organic, en elk ander medium organic van een bron die geen AI-assistent is |
| Search organisch | Google Shopping (gratis vermeldingen) | google / product_sync (VELOO-webshop) |
| Social organisch | Facebook | facebook.com, m.facebook.com, l.facebook.com, lm.facebook.com / referral |
| Social organisch | Instagram | instagram.com, l.instagram.com / referral, ig / social, **linktr.ee / referral** (de link in de bio) |
| Social organisch | LinkedIn | linkedin.com, nl.linkedin.com, lnkd.in / referral |
| Social organisch | WhatsApp | whatsapp / social, web.whatsapp.com |
| Social organisch | YouTube | youtube.com, m.youtube.com / referral |
| Social organisch | Overige social | tiktok, snapchat, x/t.co, threads, reddit, pinterest, flipboard, quora, trustpilot, tripadvisor, bit.ly/tinyurl, en elk ander medium social |
| AI-assistenten | ChatGPT | chatgpt.com, met elk medium (ai-assistant, organic, referral, (not set) …) |
| AI-assistenten | Overige AI-assistenten | gemini, perplexity, copilot, claude.ai, mistral, en elk medium ai-assistant |
| E-mail | E-mail | medium email (Nieuwsbrief / email, SAPHybris / email, campaign / email, vwpfsmc / email, aftersales / email, shopify_email …), newsletter / …, mailarchieven en webmail (campaign-archive.com, mailchi.mp, outlook.live.com, mail.google.com, webmail…, mail.telenet.be …). **Eén kanaal**, ook voor mailings van de importeur. Op udenhout.nl ook de M_BT-regel uit het blok Google Analytics 4 |
| Direct & offline | Direct | (direct) / (none), en elk medium (none) |
| Direct & offline | QR-code & drukwerk | medium qr, flyer, leaflet of rt_scan, en bron qr (qr / auto, werkplaatsplanner / qr, Prijskaart / qr) |
| Merk & importeur | Werkplaatsplanners van de merken | werkplaats.volkswagen.nl, werkplaats.audi.nl, werkplaats.skoda.nl, werkplaats.seat.nl, werkplaats.vwbedrijfswagens.nl, werkplaats.cupraofficial.nl |
| Merk & importeur | Merk-, importeurs- en financiersites | volkswagen.nl, audi.nl, skoda.nl, seat.nl, cupraofficial.nl, vwbedrijfswagens.nl, porsche.com en de subdomeinen (behalve finder.porsche.com: portal), bentley, de fietsmerken (kalkhoff, urbanarrow, gazelle, pegasus, cube, bulls, flyer, simson …), abt-sportsline, auth.vwfs.com en vwpfs.nl |
| Verwijzingen | Eigen websites van de groep | udenhout.nl, udenhoutlease.nl, udenhoutprivatelease.nl, udenhout.shop, pgz.nl, porschecentrumbrabant.nl, porschecentrummaastricht.nl, bentley-maastricht.nl, veloo.nl, nieuws.veloo.nl, tb.nl en de andere TB-sites, eigen actiesites (udenhout.a2e-tronpreview.nl …) |
| Verwijzingen | Deal- en communitysites | nl.pepper.com (onbetaald, ook al is het een dealsite), gathering.tweakers.net, merk- en autoforums (porscheforum, audiforum, skodaforum, porsche-club-holland) |
| Verwijzingen | Vacaturesites | onze-jobs, indeed, nationale/automotive vacaturebank, stagemarkt, leerbanenmarkt, uw-stad-werkt, jobleads, vacatures.roc, recruitee, carerix, bullhorn |
| Verwijzingen | Overige verwijzingen | al het andere met medium referral: startpagina's (startgoogle.startpagina.nl, kadaza, symbaloo), verzekeraars en schadeherstel (schadegarant, glasgarant, centraal beheer, interpolis), bovag.nl, lokale sites |
| Intern & test | Intern & test | het kantoornetwerk (192.168.200.1:1000 / referral en andere IP-adressen), SharePoint, Teams, Office (officeapps), SaySimple, Trengo, Salesforce (lightning.force.com), Realworks, Asana, Atlassian, Canva, beheeromgevingen (adsmanager.facebook.com, ads.google.com, admin.shopify.com, shopify.com, admin.gaspedaal.nl, adverteren.autotelexpro.nl), betaalpagina's (payment-links.mollie.com, ideal.ing.nl), e-mailbouwers (app.getbee.io, app.reloadify.com), staging en test (vdu.acc10.steets.nl, *.test, *.loc), mailscanners en Google-advertentieframes (safeframe.googlesyndication.com, doubleclick) |
| Onbekend | Onbekend | (not set), (data not available), leeg. Niet raden: ook al is (data not available) vermoedelijk Google Ads, het blijft Onbekend |

## Volgorde van de regels (de eerste die past, wint)
1. Leeg, (not set) of (data not available) → Onbekend.
2. Medium qr, flyer, leaflet, rt_scan of bron qr → QR-code & drukwerk.
3. Betaald medium (cpc, ppc, cpm, cpv, display, iets met paid, of een medium dat met "ads" begint): google → Google Ads; bing → Microsoft Ads; Meta-bron → Meta Ads; linkedin → LinkedIn Ads; optout → Betaalde e-mail & leadpartners; anders → Display, programmatic & overig betaald. Een Meta-bron met een medium dat geen referral, social, organic of email is, is ook Meta Ads (de plaatsingsnamen).
4. Medium email, bron newsletter/nieuwsbrief, mailarchief of webmail → E-mail.
5. AI-assistent (bron of medium ai-assistant) → AI-assistenten, vóór organisch: chatgpt.com / organic is geen zoekmachine.
6. Autoportal (lijst hierboven), met elk medium → Paid portals. Volgens de eigenaar is al het portalverkeer betaald, behalve Pepper.
7. (direct) of medium (none) → Direct.
8. Google Bedrijfsprofiel → Search organisch › Google Bedrijfsprofiel.
9. Zoekmachine of medium organic → Search organisch (google / product_sync → Google Shopping).
10. Medium social of socialmediabron → Social organisch, per platform.
11. Vacaturesite → Vacaturesites; intern of test → Intern & test; eigen site → Eigen websites; werkplaatsplanner → Werkplaatsplanners; merk-, importeurs- of financiersite → Merk-, importeurs- en financiersites; Pepper, Tweakers of een forum → Deal- en communitysites.
12. Al het andere → Verwijzingen › Overige verwijzingen.

## Regels bij het gebruik
- **Intern & test telt mee in het totaal** van de website, maar staat apart, zodat kantoorverkeer niet als verwijzing leest (besluit van de eigenaar). Zeg in een analyse niet dat het "uitgesloten" is.
- **E-mail is één kanaal**, ook als een mailing van de importeur komt (SAPHybris bij Porsche, campaign / email bij Bentley). Op udenhout.nl tel je de directe sessies met M_BT= in de landingspagina erbij, zoals het blok Google Analytics 4 zegt; die verschuiven van Direct naar E-mail en het totaal blijft gelijk.
- **Google Ads is één kanaal.** Splits google / cpc niet op naar campagnetype in een kanaaloverzicht; per campagnetype kijk je in Google Ads zelf (blok Google Ads).
- **Paid portals** zijn betaald, maar de kosten staan niet in een advertentieaccount: bij een rapportage komen ze uit `lead_kanaalkosten` (blok Extra kanaalkosten), bij een campagne-analyse tellen ze niet mee in de kosten.
- Een kanaal zonder sessies in de periode laat je weg. Kanalen met heel weinig sessies mag je in een tabel samenvoegen tot "Overig binnen <kanaalgroep>", nooit over kanaalgroepen heen.
- Kom je een bron/medium tegen die nergens past en meer dan 1% van de sessies heeft, deel hem dan volgens de regels in en noem hem in de datakwaliteit, met een voorstel in `semantiekVoorstellen`.

## Welke websites (GA4-properties in Windsor)
- **In gebruik**: udenhout.nl (255949462), www.porschecentrumbrabant.nl (306403800), www.porschecentrummaastricht.nl (306394313), www.pgz.nl (405407306), PON Bentley Maastricht (435349999), www.veloo.nl (381559171). Hostregels per website: zie Algemeen.
- **Klein, alleen als de vraag erover gaat**: Udenhoutlease.nl (344604643, gestopt eind maart 2026), www.udenhout.shop (371078499), www.udenhoutprivatelease.nl (251676153), Kalkhoff fietsen (404775128). Dezelfde indeling.
- **Niet gebruiken**: "JP.cars clicks" (469094476) meet alleen www.porschecentrumbrabant.nl, een tweede meting van dezelfde site (dubbeltelling); "Porsche Centrum Brabant (inactief)" (442472211); en zonder verkeer in de afgelopen twaalf maanden: https://www.udenhout.nl - Data property (404784989), vdu-site (414100849), veloo-117e7 (414107852), BIC Bedrijfswagen Inbouw Centrum (348203200).

## Ter controle: aandeel sessies per kanaalgroep (december 2025 t/m november 2026)
- udenhout.nl (1,33 mln): Paid Search 45%, Paid portals 17%, Search organisch 16%, Direct & offline 12%, Paid Social 4%, Merk & importeur 2%, Onbekend 2%, Verwijzingen 1%, Intern & test 1%, E-mail 1% (zonder de M_BT-regel), Social organisch 0,5%.
- Porsche Centrum Brabant (279.000): Search organisch 29%, Paid Social 25%, Paid Search 15%, Direct & offline 11%, Paid portals 9%, Onbekend 6%, Social organisch 3%.
- Porsche Centrum Maastricht (125.000): Search organisch 31%, Paid Social 29%, Paid Search 15%, Direct & offline 12%, Paid portals 10%, Social organisch 2%.
- Bentley Maastricht (84.000): Paid Social 63%, Paid Search 16%, Search organisch 8%, Direct & offline 7%, Paid portals 3%, Onbekend 1,5%, E-mail 1%.
- VELOO (132.000): Paid Search 49%, Onbekend 16%, Search organisch 15%, Paid Social 9%, Direct & offline 7%, E-mail 1%, Verwijzingen 1%.
- PGZ (18.500): Search organisch 34%, Paid portals 27%, Direct & offline 20%, Paid Social 6%, Paid Search 5%, Verwijzingen 2,5%, Onbekend 2%, Social organisch 2%.
Wijkt een periode sterk af van dit beeld, kijk dan eerst of de indeling klopt voordat je het verschil verklaart.$kanaal$::text)),
       null
  from dataloket.marketing_analyse_semantiek s
 where s.versie = (select max(versie) from dataloket.marketing_analyse_semantiek)
   and not (s.inhoud->'blokken' ? 'kanaalgroepering');
