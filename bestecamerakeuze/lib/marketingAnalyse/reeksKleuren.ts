/**
 * Welke kleur een reeks in een grafiek van een analyse krijgt (H1, 28 november 2026; per bedrijf sinds
 * 10 december 2026).
 *
 * Eén vaste kleur per bedrijf, website en platform, in elke grafiek van elke analyse, zodat een bedrijf overal in
 * een rapport dezelfde kleur heeft. De nummers wijzen in het palet van het theme (`categorieen`), zodat het in elk
 * theme klopt. Plek 1 (oranje in de huisstijl) blijft vrij, want oranje is ook "Aandacht". "Groep" en "Totaal"
 * krijgen het neutrale grijs van de as.
 *
 * Eerst kregen PGZ, Porsche en Bentley samen één kleur (het cluster PGZ). Sinds HRM in twee rapporten per bedrijf
 * uitsplitst (HRM PGZ: Porsche Groep Zuid, Porsche Centrum Brabant, Porsche Centrum Maastricht, Bentley Maastricht)
 * waren die staven dan niet uit elkaar te houden. Nu heeft elk bedrijf een eigen kleur, en binnen één rapport
 * verschillen ze altijd:
 *  - HRM VDU: Van den Udenhout 0 (navy), VELOO 2 (groen), Instra 3 (lichtblauw), Caromi 5 (oker);
 *  - HRM PGZ: PGZ 4 (rood), Bentley Maastricht 2 (groen), Porsche Centrum Maastricht 3 (lichtblauw),
 *    Porsche Centrum Brabant 5 (oker).
 * Websites volgen hun bedrijf (udenhout.nl, veloo.nl, pgz.nl). Komen twee reeksen met dezelfde vaste plek toch in
 * één grafiek (bijvoorbeeld VELOO en Bentley in een overzicht van de hele groep), dan houdt de eerste zijn kleur en
 * krijgt de volgende de eerste vrije plek (`reeksPlekken`): in één grafiek hebben twee reeksen nooit dezelfde kleur.
 */

export type Plek = number | "neutraal";

/** Volgorde waarin vrije plekken worden uitgedeeld; oranje (1) als laatste. */
const VRIJE_VOLGORDE = [0, 2, 4, 5, 3, 1];

const VASTE_KLEUR: { patroon: RegExp; plek: Plek }[] = [
  { patroon: /^(hele )?groep$|^totaal|^alle |^overig|^rest\b|^doel/i, plek: "neutraal" },
  // Bedrijven (en hun websites). De Porsche Centra en Bentley vóór het algemene /porsche/ van PGZ.
  { patroon: /udenhout|^vdu\b/i, plek: 0 },
  { patroon: /veloo/i, plek: 2 },
  { patroon: /instra/i, plek: 3 },
  { patroon: /caromi/i, plek: 5 },
  { patroon: /porsche ?centrum ?brabant|\bpcb\b/i, plek: 5 },
  { patroon: /porsche ?centrum ?maastricht|\bpcm\b/i, plek: 3 },
  { patroon: /bentley/i, plek: 2 },
  { patroon: /^pgz|pgz\.nl|porsche/i, plek: 4 },
  // C5: platforms herkenbaar: Meta en Facebook blauw, Google groen, LinkedIn paars, Instagram rood,
  // e-mail goud. Eerst waren Meta goud en Google donkerrood, en dat rood las als "probleem".
  { patroon: /^meta|^facebook/i, plek: 0 },
  { patroon: /^google/i, plek: 2 },
  { patroon: /^linkedin/i, plek: 4 },
  { patroon: /^instagram/i, plek: 3 },
  { patroon: /^e-?mail/i, plek: 5 },
];

/** De vaste plek van een naam, of null als hij er geen heeft. */
export function vastePlek(naam: string): Plek | null {
  return VASTE_KLEUR.find((k) => k.patroon.test(naam.trim()))?.plek ?? null;
}

/**
 * De plek van elke reeks in één grafiek: eerst de vaste plekken (bij een dubbele houdt de eerste hem), daarna
 * krijgen de andere reeksen de eerste vrije plek in `VRIJE_VOLGORDE`. Zijn alle plekken op, dan wordt er rondgegaan.
 */
export function reeksPlekken(namen: readonly string[], aantalKleuren = 6): Plek[] {
  const uit: (Plek | null)[] = namen.map(() => null);
  const bezet = new Set<number>();
  namen.forEach((naam, i) => {
    const plek = vastePlek(naam);
    if (plek === "neutraal") uit[i] = plek;
    else if (plek !== null && !bezet.has(plek)) {
      uit[i] = plek;
      bezet.add(plek);
    }
  });
  const volgorde = VRIJE_VOLGORDE.filter((p) => p < aantalKleuren);
  let rond = 0;
  return uit.map((plek) => {
    if (plek !== null) return plek;
    const vrij = volgorde.find((p) => !bezet.has(p));
    if (vrij !== undefined) {
      bezet.add(vrij);
      return vrij;
    }
    const p = volgorde[rond % Math.max(1, volgorde.length)] ?? 0;
    rond += 1;
    return p;
  });
}
