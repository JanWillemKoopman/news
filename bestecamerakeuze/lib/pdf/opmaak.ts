/**
 * Van inhoud naar regels: dit zet de onderdelen van een document (koppen, alinea's, lijsten,
 * tabellen) om in de regels die `schrijf.ts` op de pagina's zet. Hier zit het afbreken op breedte
 * en de opmaak van een tabel.
 *
 * Een tabel staat in Courier met uitgelijnde kolommen, zodat hij ook als platte tekst (zoals een
 * taalmodel hem leest) nog een tabel is. Past hij niet op de breedte, dan wordt elke rij een
 * blokje "kolom: waarde" — liever leesbaar en volledig dan afgekapt.
 */

import { monoTekens, tekstBreedte } from "@/lib/pdf/metrics";
import { TEKST_BREEDTE, type PdfRegel } from "@/lib/pdf/schrijf";

export type Onderdeel =
  | { soort: "titel"; tekst: string }
  | { soort: "kop1"; tekst: string }
  | { soort: "kop2"; tekst: string }
  | { soort: "kop3"; tekst: string }
  | { soort: "alinea"; tekst: string }
  | { soort: "meta"; tekst: string }
  | { soort: "lijst"; items: string[]; genummerd?: boolean }
  | { soort: "paren"; paren: { label: string; waarde: string }[] }
  | { soort: "tabel"; titel?: string; kolommen: string[]; rijen: (string | null)[][]; voetnoot?: string };

/** De maten waarin een tabel gezet kan worden: pas als hij niet past, wordt hij een maat kleiner. */
const TABEL_MATEN = [7.6, 6.8, 6] as const;
const TABEL_MIN = 10;
const TABEL_MAX = 52;

/** Tekst afbreken op een breedte, met woorden heel waar dat kan. */
export function breekAf(tekst: string, breedte: number, letter: "normaal" | "vet" | "mono", grootte: number): string[] {
  const regels: string[] = [];
  for (const stuk of String(tekst).split("\n")) {
    // Splitsen op een gewone spatie, niet op \s: een vaste spatie (zoals in "€ 12.000") hoort bij het woord.
    const woorden = stuk.split(/[ \t\r\f\v]+/).filter((w) => w !== "");
    if (woorden.length === 0) {
      regels.push("");
      continue;
    }
    let regel = "";
    for (let woord of woorden) {
      // Een woord dat zelf te lang is (een URL) wordt hard geknipt.
      while (tekstBreedte(woord, letter, grootte) > breedte) {
        let knip = 1;
        while (knip < woord.length && tekstBreedte(woord.slice(0, knip + 1), letter, grootte) <= breedte) knip++;
        if (regel) {
          regels.push(regel);
          regel = "";
        }
        regels.push(woord.slice(0, knip));
        woord = woord.slice(knip);
      }
      const poging = regel ? `${regel} ${woord}` : woord;
      if (tekstBreedte(poging, letter, grootte) <= breedte) regel = poging;
      else {
        if (regel) regels.push(regel);
        regel = woord;
      }
    }
    if (regel) regels.push(regel);
  }
  return regels.length > 0 ? regels : [""];
}

/**
 * Een cel over zoveel tekens als de kolom breed is, met de rest op de volgende regels. Er wordt
 * nooit iets afgekapt: de PDF is bedoeld om vragen over de data te stellen, dus elk woord blijft
 * staan. De staande streep scheidt de kolommen, dus een streep in de tekst zelf (Google-campagnes
 * heten "T | Audi A2 | Search") wordt een gebroken streep.
 */
function celRegels(waarde: string, tekens: number): string[] {
  const schoon = waarde.replace(/\|/g, "¦").replace(/\s+/g, " ").trim();
  if (schoon === "") return [""];
  const regels: string[] = [];
  let regel = "";
  for (let woord of schoon.split(" ")) {
    while (woord.length > tekens) {
      if (regel) {
        regels.push(regel);
        regel = "";
      }
      regels.push(woord.slice(0, tekens));
      woord = woord.slice(tekens);
    }
    const poging = regel ? `${regel} ${woord}` : woord;
    if (poging.length <= tekens) regel = poging;
    else {
      if (regel) regels.push(regel);
      regel = woord;
    }
  }
  if (regel) regels.push(regel);
  return regels;
}

/** De kolombreedtes van een tabel in tekens, of null als de tabel niet op de breedte past. */
export function kolomBreedtes(kolommen: string[], rijen: (string | null)[][], beschikbaar: number): number[] | null {
  const breedtes = kolommen.map((kop, i) =>
    Math.min(TABEL_MAX, Math.max(kop.length, ...rijen.map((r) => (r[i] ?? "").length), TABEL_MIN)),
  );
  const scheiding = (kolommen.length - 1) * 3;
  let totaal = breedtes.reduce((t, b) => t + b, 0) + scheiding;
  // Te breed: steeds de breedste kolom een teken smaller, tot alles op het minimum staat.
  while (totaal > beschikbaar) {
    const breedste = breedtes.indexOf(Math.max(...breedtes));
    if (breedtes[breedste] <= TABEL_MIN) return null;
    breedtes[breedste] -= 1;
    totaal -= 1;
  }
  return breedtes;
}

/** Een getalkolom lijnt rechts uit; dat leest in een tabel beter. */
function isGetal(waarde: string): boolean {
  return /^[-+(]?\s*[€%]?\s*[\d.,]+\s*(%|min|x|€)?\)?$/.test(waarde.trim()) && /\d/.test(waarde);
}

function tabelRegels(onderdeel: Extract<Onderdeel, { soort: "tabel" }>): PdfRegel[] {
  const uit: PdfRegel[] = [];
  const kolommen = onderdeel.kolommen.map((k) => String(k ?? ""));
  const rijen = onderdeel.rijen.map((r) => kolommen.map((_, i) => (r[i] ?? "").toString()));
  if (onderdeel.titel) {
    uit.push({ tekst: onderdeel.titel, letter: "vet", grootte: 9, ruimteBoven: 9, houdBijElkaar: 3 });
  }
  if (rijen.length === 0) {
    uit.push({ tekst: "Geen regels.", grootte: 8.5, grijs: true, ruimteBoven: 2 });
    return uit;
  }
  // Een brede tabel (een dataset met drie dimensies en vijf cijfers) wordt eerst een maat kleiner
  // gezet; dat leest beter dan alle tekstkolommen tot twintig tekens terugbrengen.
  let grootte = TABEL_MATEN[TABEL_MATEN.length - 1];
  let breedtes: number[] | null = null;
  for (const maat of TABEL_MATEN) {
    const passend = kolomBreedtes(kolommen, rijen, monoTekens(TEKST_BREEDTE, maat));
    const ruim = passend !== null && passend.every((b, i) => b >= Math.min(TABEL_MAX, Math.max(kolommen[i].length, ...rijen.map((r) => r[i].length))));
    if (passend && (ruim || maat === TABEL_MATEN[TABEL_MATEN.length - 1])) {
      grootte = maat;
      breedtes = passend;
      break;
    }
    if (passend && !breedtes) {
      grootte = maat;
      breedtes = passend;
    }
  }
  if (!breedtes) {
    // Past niet: elke rij als blokje kolom: waarde, zodat er geen cijfer verdwijnt.
    rijen.forEach((rij, i) => {
      uit.push({ tekst: `${i + 1}.`, letter: "vet", grootte: 8, ruimteBoven: i === 0 ? 4 : 5, houdBijElkaar: 2 });
      kolommen.forEach((kop, k) => {
        if ((rij[k] ?? "") === "") return;
        for (const regel of breekAf(`${kop}: ${rij[k]}`, TEKST_BREEDTE - 14, "normaal", 8.5)) {
          uit.push({ tekst: regel, grootte: 8.5, links: 14 });
        }
      });
    });
    if (onderdeel.voetnoot) uit.push({ tekst: onderdeel.voetnoot, grootte: 8, grijs: true, ruimteBoven: 4 });
    return uit;
  }
  const rechts = kolommen.map((_, i) => rijen.filter((r) => r[i] !== "").length > 0 && rijen.every((r) => r[i] === "" || isGetal(r[i])));
  /** Eén rij over zoveel regels als de breedste cel nodig heeft. */
  const rijRegels = (waarden: string[]): string[] => {
    const cellen = waarden.map((w, i) => celRegels(w, breedtes[i]));
    const hoog = Math.max(...cellen.map((c) => c.length));
    return Array.from({ length: hoog }, (_, r) =>
      cellen
        .map((cel, i) => {
          const deel = cel[r] ?? "";
          return rechts[i] ? deel.padStart(breedtes[i]) : deel.padEnd(breedtes[i]);
        })
        .join(" | ")
        .replace(/\s+$/, ""),
    );
  };
  rijRegels(kolommen).forEach((regel, i) =>
    uit.push({ tekst: regel, letter: "mono", grootte, ruimteBoven: i === 0 ? 4 : 0, houdBijElkaar: i === 0 ? 2 : 0 }),
  );
  uit.push({ tekst: breedtes.map((b) => "-".repeat(b)).join("-+-"), letter: "mono", grootte, grijs: true });
  for (const rij of rijen) {
    rijRegels(rij).forEach((regel, i) =>
      uit.push({ tekst: regel, letter: "mono", grootte, houdBijElkaar: i === 0 ? 1 : 0 }),
    );
  }
  if (onderdeel.voetnoot) uit.push({ tekst: onderdeel.voetnoot, grootte: 8, grijs: true, ruimteBoven: 4 });
  return uit;
}

/** De onderdelen van het document als regels voor de PDF-schrijver. */
export function opmaak(onderdelen: Onderdeel[]): PdfRegel[] {
  const uit: PdfRegel[] = [];
  for (const onderdeel of onderdelen) {
    switch (onderdeel.soort) {
      case "titel":
        for (const [i, regel] of breekAf(onderdeel.tekst, TEKST_BREEDTE, "vet", 17).entries()) {
          uit.push({ tekst: regel, letter: "vet", grootte: 17, ruimteBoven: i === 0 ? 0 : 2 });
        }
        break;
      case "kop1": {
        const regels = breekAf(onderdeel.tekst, TEKST_BREEDTE, "vet", 13.5);
        regels.forEach((regel, i) =>
          uit.push({
            tekst: regel,
            letter: "vet",
            grootte: 13.5,
            ruimteBoven: i === 0 ? 20 : 2,
            streepOnder: i === regels.length - 1,
            houdBijElkaar: i === 0 ? regels.length + 1 : 0,
            nieuwePagina: i === 0,
          }),
        );
        break;
      }
      case "kop2": {
        const regels = breekAf(onderdeel.tekst, TEKST_BREEDTE, "vet", 11);
        regels.forEach((regel, i) =>
          uit.push({ tekst: regel, letter: "vet", grootte: 11, ruimteBoven: i === 0 ? 14 : 2, houdBijElkaar: i === 0 ? regels.length + 2 : 0 }),
        );
        break;
      }
      case "kop3": {
        const regels = breekAf(onderdeel.tekst, TEKST_BREEDTE, "vet", 9.5);
        regels.forEach((regel, i) =>
          uit.push({ tekst: regel, letter: "vet", grootte: 9.5, ruimteBoven: i === 0 ? 10 : 2, houdBijElkaar: i === 0 ? regels.length + 2 : 0 }),
        );
        break;
      }
      case "alinea":
        breekAf(onderdeel.tekst, TEKST_BREEDTE, "normaal", 9.5).forEach((regel, i) =>
          uit.push({ tekst: regel, grootte: 9.5, ruimteBoven: i === 0 ? 6 : 0 }),
        );
        break;
      case "meta":
        breekAf(onderdeel.tekst, TEKST_BREEDTE, "normaal", 8.5).forEach((regel, i) =>
          uit.push({ tekst: regel, grootte: 8.5, grijs: true, ruimteBoven: i === 0 ? 4 : 0 }),
        );
        break;
      case "lijst":
        onderdeel.items.forEach((item, i) => {
          const bolletje = onderdeel.genummerd ? `${i + 1}. ` : "- ";
          const regels = breekAf(item, TEKST_BREEDTE - 14, "normaal", 9.5);
          regels.forEach((regel, j) =>
            uit.push({ tekst: j === 0 ? `${bolletje}${regel}` : regel, grootte: 9.5, links: j === 0 ? 2 : 14, ruimteBoven: i === 0 && j === 0 ? 5 : 1 }),
          );
        });
        break;
      case "paren": {
        // Elk paar als "Label: waarde", met de vervolgregels ingesprongen. Zo leest het ook als
        // platte tekst (en dus voor een taalmodel) als een veld met een waarde.
        onderdeel.paren.forEach((paar, i) => {
          const regels = breekAf(`${paar.label}: ${paar.waarde}`, TEKST_BREEDTE - 14, "normaal", 9.5);
          regels.forEach((regel, j) =>
            uit.push({ tekst: regel, grootte: 9.5, links: j === 0 ? 0 : 14, ruimteBoven: i === 0 && j === 0 ? 5 : j === 0 ? 2 : 0 }),
          );
        });
        break;
      }
      case "tabel":
        uit.push(...tabelRegels(onderdeel));
        break;
    }
  }
  return uit;
}
