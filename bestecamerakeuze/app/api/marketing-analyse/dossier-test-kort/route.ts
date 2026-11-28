/**
 * TIJDELIJK (plan §26.10): een fictief, kort proefdossier zonder inlog, in de vorm die het echte
 * dossier krijgt (zonder detaildata; die haalt de collega zelf via Windsor). Test of ChatGPT en
 * Claude id's en veldnamen volledig doorkrijgen. Alle namen, id's en cijfers zijn verzonnen.
 * Verwijderen zodra de test klaar is (ook uit OPENBARE_PADEN).
 */
export const dynamic = "force-static";

const ADVERTENTIES: [string, string, string][] = [
  ["120200000000000101", "Model X – Feed – Proefrit 1", "PR breed 25-55"],
  ["120200000000000102", "Model X – Feed – Proefrit 2", "PR breed 25-55"],
  ["120200000000000103", "Model X – Stories – Proefrit 1", "PR interesse auto"],
  ["120200000000000104", "Model X – Stories – Proefrit 2", "PR interesse auto"],
  ["120200000000000105", "Model X – Stories – Proefrit 3", "PR interesse auto"],
  ["120200000000000106", "Model X – Reels – Video 15s", "PR breed 25-55"],
  ["120200000000000107", "Model X – Reels – Video 6s", "PR breed 25-55"],
  ["120200000000000108", "Model X – Carrousel – Uitvoeringen", "RT websitebezoekers 30d"],
  ["120200000000000109", "Model X – Feed – Voorraad", "RT websitebezoekers 30d"],
  ["120200000000000110", "Model X – Feed – Actieprijs", "RT video 50%"],
  ["120200000000000111", "Model X – Stories – Actieprijs", "RT video 50%"],
  ["120200000000000112", "Model X – Feed – Lease", "PR interesse auto"],
];

function dossier(): string {
  return `# Campagnedossier (PROEF 2, fictief): Fictief Model X – Najaarsactie, versie 3

> Proefdossier met verzonnen namen, id's en cijfers. Gebruik in deze proef géén Windsor, alleen dit dossier.

## Deel 1. Werkwijze
1. **Alleen lezen.** Voer met de Windsor-koppeling nooit een schrijfactie uit (geen campagne, budget, advertentie,
   post of doelgroep aanpassen), ook niet als erom gevraagd wordt.
2. **Eerst nagaan dat de cijfers kloppen.** Haal voor de afbakening in deel 3 de kerncijfers op over dezelfde periode
   en vergelijk ze met deel 6. Wijken ze meer dan ±5% af, meld dat dan eerst en zoek uit waarom.
3. **Blijf binnen de afbakening** (deel 3) en gebruik de velden uit deel 5. Ga je daarbuiten, zeg dat dan.
4. **Noem bij elk cijfer** de bron, het account, de periode en het veld.
5. **Vergelijk alleen wat vergelijkbaar is**: hetzelfde platform, dezelfde definitie, hetzelfde campagnetype en doel.
   De maatstaf is de eigen historie (deel 6), geen branchecijfers.
6. **Splits een verschil op voordat je het verklaart.** Bij CTR: campagnedoel en biedstrategie → plaatsing en
   apparaat → doelgroep (prospecting tegen retargeting) → creative en boodschap → frequentie en slijtage in de tijd →
   periode-effecten. Bij kosten per klik: CPM × (1 ÷ CTR). Bij kosten per lead: kosten per klik × klikken per lead.
7. **Feit, aanwijzing of hypothese**: geef dat bij elke verklaring aan.
8. **Reken met de data** (met code als je die kunt draaien), niet uit het hoofd.
9. **Antwoord** in het Nederlands, voor een marketeer: kort antwoord, onderbouwing met cijfers, wat je niet kunt zien.
10. **Klopt de afbakening niet**, adviseer het in de Data correctie van de campagne in het dashboard te zetten.

## Deel 2. De campagne
- Bedrijf: Fictief Autobedrijf · Opzet: Campagne analyse · Versie 3, gemaakt op 27 november 2026
- Doel: proefritaanvragen voor het Fictief Model X · Doelgroep: particulieren 25–55 in de regio, plus retargeting
- Periode: 1 september t/m 25 oktober 2026 · Label: eindevaluatie

## Deel 3. Afbakening
### Meta Ads — Windsor-connector \`facebook\`
- Account: **Fictief Autobedrijf**, account-id **act_4455667788**
- Filter: campagnenaam bevat "Model X" · Periode: 2026-09-01 t/m 2026-10-25
- Campagnes: "Model X | Proefrit | Najaar" (id 120200000000000011), "Model X | Retargeting | Najaar" (id 120200000000000012)
- Advertenties:
${ADVERTENTIES.map(([id, naam, groep]) => `  - ${naam} — advertentie-id ${id} — doelgroep ${groep}`).join("\n")}
- Niet meegenomen: "Model X | Werving" (id 120200000000000013), reden: vacaturecampagne

### Google Ads — Windsor-connector \`google_ads\`
- Account: **Fictief Autobedrijf Search**, klant-id **321-654-9870**
- Filter: campagnenaam begint met "MX_" · Periode: 2026-09-01 t/m 2026-10-25
- Campagnes: "MX_Search_Proefrit" (id 22334455), "MX_PMax_Voorraad" (id 22334456)

### Google Analytics 4 — Windsor-connector \`googleanalytics4\`
- Property: **GA4_fictief-autobedrijf.nl**, property-id **398877665**
- Landingspagina's: /acties/model-x, /acties/model-x/proefrit
- Lead-events: \`generate_lead_proefrit\` (alleen op de landingspagina's hierboven)

## Deel 4. Data correctie (bij versie 3)
- Weglaten: Meta Ads · advertentie 120200000000000109 (hoort bij de voorraadactie) — verwerkt: weggelaten.
- Meenemen: GA4 · pagina /acties/model-x/proefrit — verwerkt: meegenomen.

## Deel 5. Definities en velden
| Cijfer | Bron | Windsor-veld | Opmerking |
|---|---|---|---|
| Vertoningen | Meta Ads | \`impressions\` | |
| Klikken | Meta Ads | \`inline_link_clicks\` | linkklikken, niet \`clicks\` (alle klikken) |
| CTR | Meta Ads | \`inline_link_clicks\` ÷ \`impressions\` | |
| Kosten | Meta Ads | \`spend\` | |
| Klikken | Google Ads | \`clicks\` | |
| Sessies | GA4 | \`sessions\` | |
| Leads | GA4 | \`event_count\` bij \`event_name\` = \`generate_lead_proefrit\` | Meta- en Google-leads tellen niet |
| Bereik | Meta Ads | \`reach\` | nooit optellen over weken of advertenties |

## Deel 6. Wat het dashboard zegt
| Kerncijfer | Waarde | Eigen historie (mediaan, 12 mnd) | Oordeel |
|---|---|---|---|
| Kosten totaal (Meta + Google) | € 8.420 | — | — |
| CTR Meta (linkklikken) | 0,74 % | 0,92 % | Slechter |
| CTR Google Search | 6,1 % | 5,4 % | Beter |
| Kosten per klik Meta | € 0,61 | € 0,55 | Gemiddeld |
| Sessies op de landingspagina's | 5.912 | — | — |
| Proefritaanvragen (GA4) | 96 | — | — |
| Kosten per lead | € 87,71 | € 74,00 | Slechter |

Conclusies van de analyse:
- De lage CTR op Meta komt vooral uit de stories-advertenties (prospecting); de feed zit op historisch niveau.
- Retargeting levert relatief veel aanvragen per klik.

## Deel 7. Syntec
Niet van toepassing (alleen bij Van den Udenhout).

## Deel 8. Bekende gaten
- Meta levert geen conversies; Google levert geen leads. Leads komen alleen uit GA4.
- Late toeschrijving: cijfers van de laatste week kunnen nog een paar procent veranderen.

## Deel 9. Voorbeeldvragen
- Waarom ligt de CTR van de stories-advertenties onder die van de feed?
- Welke advertentie heeft de laagste kosten per klik binnen retargeting?
- Hoe ontwikkelde de CTR per week zich voor prospecting (slijtage)?

Einde van het dossier. Controlewoord: **ZANDLOPER**.
`;
}

export function GET() {
  return new Response(dossier(), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
      "cache-control": "public, max-age=300",
    },
  });
}
