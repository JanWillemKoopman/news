/**
 * De maten van de drie ingebouwde PDF-letters (base 14), zodat de PDF-schrijver weet waar hij
 * een regel moet afbreken. Er zit geen letterbestand in de PDF: Helvetica, Helvetica-Bold en
 * Courier zitten in elke PDF-lezer, dus het bestand blijft klein en er is geen afhankelijkheid
 * nodig. De breedtes komen uit de AFM-tabellen van die letters (duizendsten van de lettergrootte).
 *
 * Doel van de PDF is dat een gebruiker hem in Claude uploadt en er vragen over stelt, dus de tekst
 * moet echte tekst zijn (geen plaatje) en in de leesrichting staan. Daarom tekent de schrijver
 * alleen tekstregels.
 */

export type Letter = "normaal" | "vet" | "mono";

/** Helvetica, per teken van 32 t/m 126. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278,
  278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
  667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
  556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** Helvetica-Bold, per teken van 32 t/m 126. */
const HELVETICA_VET = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333,
  333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722,
  667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611,
  611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** Een teken met een accent is net zo breed als de letter eronder; alles daarbuiten schatten we. */
const ZONDER_ACCENT: Record<string, string> = {
  à: "a", á: "a", â: "a", ã: "a", ä: "a", å: "a", è: "e", é: "e", ê: "e", ë: "e", ì: "i", í: "i", î: "i", ï: "i", ò: "o", ó: "o", ô: "o",
  õ: "o", ö: "o", ù: "u", ú: "u", û: "u", ü: "u", ý: "y", ÿ: "y", ñ: "n", ç: "c", À: "A", Á: "A", Â: "A", Ã: "A", Ä: "A", Å: "A", È: "E",
  É: "E", Ê: "E", Ë: "E", Ì: "I", Í: "I", Î: "I", Ï: "I", Ò: "O", Ó: "O", Ô: "O", Õ: "O", Ö: "O", Ù: "U", Ú: "U", Û: "U", Ü: "U", Ý: "Y",
  Ñ: "N", Ç: "C", ß: "s", "’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-", "·": ".", "€": "E", "•": ".", "→": "-", "↗": "-",
  "\u00a0": " ", "±": "+", "≥": "=", "≤": "=", "…": "...", "™": "TM", "°": "o", "×": "x",
};

function tekenBreedte(teken: string, letter: Letter): number {
  if (letter === "mono") return 600;
  const tabel = letter === "vet" ? HELVETICA_VET : HELVETICA;
  const code = teken.charCodeAt(0);
  if (code >= 32 && code <= 126) return tabel[code - 32];
  const vervang = ZONDER_ACCENT[teken];
  if (vervang) return [...vervang].reduce((t, c) => t + tekenBreedte(c, letter), 0);
  return letter === "vet" ? 611 : 556;
}

/** De breedte van een stuk tekst in punten. */
export function tekstBreedte(tekst: string, letter: Letter, grootte: number): number {
  let duizendsten = 0;
  for (const teken of tekst) duizendsten += tekenBreedte(teken, letter);
  return (duizendsten * grootte) / 1000;
}

/** Hoeveel tekens van een monospace regel er in een breedte passen. */
export function monoTekens(breedte: number, grootte: number): number {
  return Math.max(8, Math.floor(breedte / (grootte * 0.6)));
}

/**
 * De tekens die WinAnsi (de codering van de ingebouwde letters) buiten Latin-1 op een eigen plek
 * heeft staan. Alles tussen 0xA0 en 0xFF is in WinAnsi gelijk aan Latin-1 en gaat dus rechtstreeks.
 */
const WIN_ANSI: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, Š: 0x8a, "‹": 0x8b, Œ: 0x8c,
  Ž: 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, š: 0x9a, "›": 0x9b,
  œ: 0x9c, ž: 0x9e, Ÿ: 0x9f,
};

/** Tekens die WinAnsi niet kent, maar die in deze analyses voorkomen. */
const VERVANG: Record<string, string> = { "→": "->", "↗": "^", "≥": ">=", "≤": "<=", "⌀": "o", "σ": "s", "∑": "som", "≈": "~" };

/** Eén tekstregel als WinAnsi-bytes, met de tekens die er niet in passen vervangen. */
export function winAnsiBytes(tekst: string): number[] {
  const uit: number[] = [];
  for (const teken of tekst) {
    const code = teken.codePointAt(0) ?? 63;
    if (code === 9) {
      uit.push(32, 32);
      continue;
    }
    if (code >= 32 && code <= 126) uit.push(code);
    else if (WIN_ANSI[teken] !== undefined) uit.push(WIN_ANSI[teken]);
    else if (code >= 0xa0 && code <= 0xff) uit.push(code);
    else if (VERVANG[teken]) uit.push(...winAnsiBytes(VERVANG[teken]));
    else uit.push(63);
  }
  return uit;
}
