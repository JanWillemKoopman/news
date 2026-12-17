/**
 * Het automerk van een Selligent-mail, afgeleid uit de titel (de mailnaam).
 *
 * Het merk staat in de titel, maar niet altijd op dezelfde manier: "VW", "Volkswagen",
 * "Skoda" of "Škoda", "LKW" voor VW Bedrijfswagens, en soms alleen het model ("ID-Polo",
 * "Epiq-Peaq-Previews"). Nagelopen op de 189 mails in het dashboard van 17 december 2026. Daarom
 * geen vaste lijst met mails maar een herkenning op de tekst: een nieuwe mail valt vanzelf
 * onder het juiste merk. Staat er geen merk in, dan is het "Overig".
 *
 * Werkwijze:
 * - De titel wordt genormaliseerd: accenten eraf, camelCase en cijfers los ("AudiQ4" →
 *   "audi q4"), alles wat geen letter of cijfer is wordt een spatie.
 * - Elke schrijfwijze van een merk moet aan het begin van een woord staan. Lange namen
 *   (vier letters of meer) mogen doorlopen ("skodaoctavia"); korte afkortingen ("vw",
 *   "vwb") moeten een heel woord zijn of direct door een cijfer gevolgd worden, zodat "vw"
 *   niet in "vwo" wordt gevonden.
 * - Staan er meerdere merken in de titel, dan telt het merk dat het eerst staat; op
 *   dezelfde plek wint de langste schrijfwijze ("VW Bedrijfswagens" boven "VW").
 */

export const OVERIG = "Overig";

/**
 * De merken van de groep eerst (in deze volgorde in het filter), daarna overige automerken
 * die in een occasion- of inruilmail kunnen staan. Merk- en modelnamen die ook een gewoon
 * woord of een naam zijn ("Mini", "Smart", "Golf", "Leon", "Born") staan er bewust niet in:
 * die zouden een golfdag of een mail aan Leon verkeerd indelen. VELOO (fietsen) is geen
 * automerk maar staat op verzoek wel als eigen merk in het filter; Apostle valt onder "Overig".
 */
const MERKEN: { merk: string; namen: string[] }[] = [
  {
    merk: "Volkswagen Bedrijfswagens",
    namen: [
      "volkswagen bedrijfswagens",
      "volkswagenbedrijfswagens",
      "vw bedrijfswagens",
      "vwbedrijfswagens",
      "vw bedrijfswagen",
      "bedrijfswagens",
      // LKW (Leichte Nutzfahrzeuge) is intern de naam voor VW Bedrijfswagens: "20260130_LKW".
      "lkw",
      "vwbw",
      "vwb",
      "vwcv",
      "vw cv",
      "amarok",
      "crafter",
      "transporter",
      "multivan",
    ],
  },
  {
    merk: "Volkswagen",
    // Ook de ID-modellen: "20260212_ID-Polo-Roadshow" noemt het merk niet.
    namen: ["volkswagen", "vw", "vwpc", "id polo", "idpolo", "id buzz", "idbuzz", "tiguan", "touareg", "passat"],
  },
  { merk: "Audi", namen: ["audi", "etron", "e tron"] },
  {
    merk: "Škoda",
    // De modellen staan soms zonder merk in de titel: "20260501_Epiq-Peaq-Previews".
    namen: ["skoda", "epiq", "peaq", "elroq", "enyaq", "octavia", "kodiaq", "karoq", "kamiq", "fabia"],
  },
  { merk: "SEAT", namen: ["seat", "ibiza", "arona", "ateca"] },
  { merk: "CUPRA", namen: ["cupra", "raval", "formentor", "tavascan"] },
  { merk: "Porsche", namen: ["porsche", "taycan", "macan", "cayenne", "panamera"] },
  { merk: "Bentley", namen: ["bentley"] },
  // VELOO (fietsen) is geen automerk, maar wel een eigen bedrijf met eigen mails (op verzoek).
  { merk: "VELOO", namen: ["veloo"] },
  { merk: "Lamborghini", namen: ["lamborghini"] },
  { merk: "BMW", namen: ["bmw"] },
  { merk: "Mercedes-Benz", namen: ["mercedes"] },
  { merk: "Opel", namen: ["opel"] },
  { merk: "Peugeot", namen: ["peugeot"] },
  { merk: "Renault", namen: ["renault"] },
  { merk: "Citroën", namen: ["citroen"] },
  { merk: "Toyota", namen: ["toyota"] },
  { merk: "Kia", namen: ["kia"] },
  { merk: "Hyundai", namen: ["hyundai"] },
  { merk: "Ford", namen: ["ford"] },
  { merk: "Tesla", namen: ["tesla"] },
  { merk: "Volvo", namen: ["volvo"] },
  { merk: "Nissan", namen: ["nissan"] },
  { merk: "Mazda", namen: ["mazda"] },
  { merk: "Fiat", namen: ["fiat"] },
  { merk: "Polestar", namen: ["polestar"] },
  { merk: "BYD", namen: ["byd"] },
];

/** De volgorde van de merken in het filter; onbekende merken achteraan, "Overig" als laatste. */
export const MERK_VOLGORDE: readonly string[] = [...MERKEN.map((m) => m.merk), OVERIG];

/** "Škoda_AudiQ4-etron 2026" → " skoda audi q 4 etron 2026 " (met spatie ervoor en erna). */
export function normaliseer(titel: string): string {
  const los = titel
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // "AudiQ4" → "Audi Q4", "VWBedrijfswagens" → "VW Bedrijfswagens"
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${los} `;
}

/** Waar de schrijfwijze in de genormaliseerde titel staat, of -1. */
function vind(tekst: string, naam: string): number {
  let vanaf = 0;
  for (;;) {
    const i = tekst.indexOf(` ${naam}`, vanaf);
    if (i < 0) return -1;
    const na = tekst[i + 1 + naam.length];
    const geldig = naam.length >= 4 || na === " " || (na >= "0" && na <= "9");
    if (geldig) return i;
    vanaf = i + 1;
  }
}

const GEZIEN = new Map<string, string>();

/**
 * Het merk van een mail op basis van de titel; "Overig" als er geen merk in staat. Per titel
 * één keer uitgerekend: het filter vraagt het voor elke rij bij elke klik.
 */
export function merkVanMail(titel: string): string {
  let merk = GEZIEN.get(titel);
  if (merk === undefined) {
    merk = bepaalMerk(titel);
    GEZIEN.set(titel, merk);
  }
  return merk;
}

function bepaalMerk(titel: string): string {
  const tekst = normaliseer(titel);
  let beste: { plek: number; lengte: number; merk: string } | null = null;
  for (const { merk, namen } of MERKEN) {
    for (const naam of namen) {
      const plek = vind(tekst, naam);
      if (plek < 0) continue;
      if (!beste || plek < beste.plek || (plek === beste.plek && naam.length > beste.lengte)) {
        beste = { plek, lengte: naam.length, merk };
      }
    }
  }
  return beste?.merk ?? OVERIG;
}

/** Merken in filtervolgorde: de groep eerst, dan overige merken, "Overig" als laatste. */
export function sorteerMerken(merken: Iterable<string>): string[] {
  const plek = (m: string) => {
    const i = MERK_VOLGORDE.indexOf(m);
    return i < 0 ? MERK_VOLGORDE.length : i;
  };
  return [...new Set(merken)].sort((a, b) => plek(a) - plek(b) || a.localeCompare(b, "nl"));
}
