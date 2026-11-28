/**
 * TIJDELIJK (plan §26.10): een fictief proefdossier zonder inlog, om te testen of ChatGPT en
 * Claude een dossier via een link volledig lezen. Alle namen en cijfers zijn verzonnen; er
 * staat geen echte campagnedata in. Verwijderen zodra de test klaar is (ook uit OPENBARE_PADEN).
 */
export const dynamic = "force-static";

const WEKEN = ["2026-W36", "2026-W37", "2026-W38", "2026-W39", "2026-W40", "2026-W41", "2026-W42", "2026-W43"];
const PLAATSINGEN = ["Facebook feed", "Instagram feed", "Instagram stories", "Instagram reels", "Audience Network"];
const DOELGROEPEN = ["PR breed 25-55", "PR interesse auto", "RT websitebezoekers 30d", "RT video 50%"];

/** Vast, herhaalbaar pseudo-toeval, zodat het dossier elke keer hetzelfde is. */
function getal(n: number): number {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function advertentieRegels(): string[] {
  const regels: string[] = [];
  for (let a = 1; a <= 90; a++) {
    const id = `T-${String(a).padStart(3, "0")}`;
    const plaatsing = PLAATSINGEN[a % PLAATSINGEN.length];
    const doelgroep = DOELGROEPEN[a % DOELGROEPEN.length];
    const vertoningen = 4000 + Math.round(getal(a) * 26000);
    const klikken = Math.round(vertoningen * (0.004 + getal(a + 100) * 0.018));
    const kosten = Math.round(vertoningen * (0.004 + getal(a + 200) * 0.006) * 100) / 100;
    regels.push(
      `| ${id} | Fictief Model X – ${doelgroep} – variant ${a} | ${plaatsing} | ${doelgroep} | ${vertoningen} | ${klikken} | € ${kosten.toFixed(2).replace(".", ",")} |`,
    );
  }
  return regels;
}

function weekRegels(): string[] {
  const regels: string[] = [];
  for (let a = 1; a <= 90; a++) {
    const id = `T-${String(a).padStart(3, "0")}`;
    WEKEN.forEach((week, w) => {
      const vertoningen = 500 + Math.round(getal(a * 10 + w) * 3500);
      // Advertentie T-047 in week 3 krijgt een vaste, controleerbare waarde.
      const klikken = id === "T-047" && w === 2 ? 77 : Math.round(vertoningen * (0.003 + getal(a * 10 + w + 7) * 0.02));
      const vert = id === "T-047" && w === 2 ? 3500 : vertoningen;
      regels.push(`| ${id} | ${week} | ${vert} | ${klikken} |`);
    });
  }
  return regels;
}

function dossier(): string {
  return `# Campagnedossier (PROEF, fictief): Fictief Model X – Najaarsactie

> Dit is een **proefdossier met verzonnen cijfers**. Het dient alleen om te testen of je een dossier via een link
> volledig leest. Controlewoord deel 1: **KOMPAS**.

## Deel 1. Werkwijze
1. **Alleen lezen.** Voer met de Windsor-koppeling nooit een schrijfactie uit.
2. **Eerst nagaan dat de cijfers kloppen.** Haal voor de afbakening in deel 3 de kerncijfers op en vergelijk ze met
   deel 6. Bij een afwijking van meer dan ±5%: meld dat eerst. (In deze proef: gebruik géén Windsor, alleen dit dossier.)
3. **Blijf binnen de afbakening** uit deel 3 en de definities uit deel 5.
4. **Noem bij elk cijfer** de bron, het account, de periode en het veld.
5. **Vergelijk alleen wat vergelijkbaar is**; de maatstaf is de eigen historie (deel 6).
6. **Splits een verschil op voordat je het verklaart.** Bij CTR: campagnedoel en biedstrategie → plaatsing en
   apparaat → doelgroep (prospecting tegen retargeting) → creative en boodschap → frequentie en slijtage in de tijd
   → periode-effecten.
7. **Feit, aanwijzing of hypothese**: geef dat bij elke verklaring aan.
8. **Reken met de data**, niet uit het hoofd.
9. **Antwoord** in het Nederlands, voor een marketeer: kort antwoord, onderbouwing met cijfers, wat je niet kunt zien.
10. **Klopt de afbakening niet**, adviseer het in de Data correctie van het dashboard te zetten.

## Deel 2. De campagne
- Bedrijf: Fictief Autobedrijf (proef)
- Doel: proefritaanvragen voor het Fictief Model X
- Doelgroep: particulieren 25–55 in de regio, plus retargeting van websitebezoekers
- Periode: 1 september t/m 25 oktober 2026 (8 weken), tussentijdse evaluatie

## Deel 3. Afbakening
- **Meta Ads** (\`facebook\`), account "Fictief Autobedrijf" (id 000000001), filter: campagnenaam bevat "Model X",
  periode 1 sep – 25 okt 2026. Veld klikken: \`link_clicks\`.
- **GA4** (\`googleanalytics4\`), property "GA4_fictief" (id 000000002), landingspagina /acties/model-x.

### 3.1 Advertenties
| Id | Naam | Plaatsing | Doelgroep | Vertoningen | Linkklikken | Kosten |
|---|---|---|---|---|---|---|
${advertentieRegels().join("\n")}

## Deel 4. Data correctie
- Weglaten: Meta Ads · advertentie T-013 (hoort bij een andere actie).

## Deel 5. Definities
- CTR (Meta) = linkklikken ÷ vertoningen. Bereik nooit optellen over weken.
- Lead = GA4-event \`generate_lead_proefrit\` op /acties/model-x.

## Deel 6. Wat het dashboard zegt
- Totale kosten: zie de som in tabel 3.1. Gemiddelde CTR eigen historie (12 maanden, Meta, feed): 0,9 %.
- Conclusie dashboard (fictief): de CTR op Instagram stories ligt onder de eigen historie.

> Controlewoord halverwege: **LANTAARN**.

## Deel 7. Detail per week (Meta Ads, per advertentie)
| Id | Week | Vertoningen | Linkklikken |
|---|---|---|---|
${weekRegels().join("\n")}

## Deel 8. Bekende gaten
- Meta levert geen conversies; leads komen uit GA4.

## Deel 9. Voorbeeldvragen
- Waarom is de CTR op Instagram stories lager dan op de feed?
- Welke doelgroep levert de laagste kosten per klik?

> Controlewoord aan het eind: **VUURTOREN**. Einde van het dossier.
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
