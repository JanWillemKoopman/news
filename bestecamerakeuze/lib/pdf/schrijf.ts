/**
 * Een kleine PDF-schrijver, zonder afhankelijkheid: hij zet een lijst tekstregels op A4-pagina's
 * en levert de bytes van het bestand. Alleen tekst in de ingebouwde letters (Helvetica,
 * Helvetica-Bold, Courier, zie `metrics.ts`), want het bestand is bedoeld om in Claude te uploaden
 * en daar vragen over te stellen: de tekst moet dus echte tekst zijn en de pagina's klein blijven.
 *
 * Wie hem gebruikt levert regels die al zijn afgebroken op breedte (`opmaak.ts` doet dat met de
 * maten uit `metrics.ts`); deze module doet de paginering, de letters en het wegschrijven.
 */

import { deflateSync } from "node:zlib";
import { tekstBreedte, winAnsiBytes, type Letter } from "@/lib/pdf/metrics";

/** Eén regel op de pagina. */
export interface PdfRegel {
  tekst: string;
  letter?: Letter;
  grootte?: number;
  /** Inspringen vanaf de linkermarge, in punten. */
  links?: number;
  /** Gedempte tekst (bronregels, voetnoten). */
  grijs?: boolean;
  /** Witruimte boven deze regel, in punten. */
  ruimteBoven?: number;
  /** Een haarlijn over de volle breedte onder deze regel. */
  streepOnder?: boolean;
  /** Niet als laatste regel van een pagina: houd zoveel volgende regels bij elkaar (koppen). */
  houdBijElkaar?: number;
  /** Begin op een nieuwe pagina. */
  nieuwePagina?: boolean;
}

export const PAGINA_BREEDTE = 595.28;
export const PAGINA_HOOGTE = 841.89;
export const MARGE_LINKS = 46;
export const MARGE_RECHTS = 46;
const MARGE_BOVEN = 54;
const MARGE_ONDER = 52;

/** De breedte waarin tekst past. */
export const TEKST_BREEDTE = PAGINA_BREEDTE - MARGE_LINKS - MARGE_RECHTS;

const FONT_NAAM: Record<Letter, string> = { normaal: "/F1", vet: "/F2", mono: "/F3" };

function escape(tekst: string): string {
  return tekst.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** Een regel tekst als PDF-tekenopdracht. */
function tekenRegel(regel: PdfRegel, y: number): string {
  const letter = regel.letter ?? "normaal";
  const grootte = regel.grootte ?? 9.5;
  const x = MARGE_LINKS + (regel.links ?? 0);
  const bytes = winAnsiBytes(regel.tekst);
  const tekst = escape(String.fromCharCode(...bytes));
  const kleur = regel.grijs ? "0.35 0.35 0.35 rg\n" : "0 0 0 rg\n";
  let uit = `${kleur}BT ${FONT_NAAM[letter]} ${grootte} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${tekst}) Tj ET\n`;
  if (regel.streepOnder) {
    const ly = y - 4.5;
    uit += `0.78 0.78 0.78 RG 0.6 w ${MARGE_LINKS} ${ly.toFixed(2)} m ${(PAGINA_BREEDTE - MARGE_RECHTS).toFixed(2)} ${ly.toFixed(2)} l S\n`;
  }
  return uit;
}

function regelHoogte(regel: PdfRegel): number {
  return (regel.grootte ?? 9.5) * 1.34 + (regel.streepOnder ? 4 : 0);
}

/** De regels over pagina's verdelen; een kop blijft bij zijn eerste regels. */
function paginaOpdeling(regels: PdfRegel[]): PdfRegel[][] {
  const ruimte = PAGINA_HOOGTE - MARGE_BOVEN - MARGE_ONDER;
  const paginas: PdfRegel[][] = [];
  let huidig: PdfRegel[] = [];
  let gebruikt = 0;
  const nieuwe = () => {
    if (huidig.length > 0) paginas.push(huidig);
    huidig = [];
    gebruikt = 0;
  };
  for (let i = 0; i < regels.length; i++) {
    const regel = regels[i];
    if (regel.nieuwePagina && huidig.length > 0) nieuwe();
    const boven = huidig.length === 0 ? 0 : (regel.ruimteBoven ?? 0);
    let nodig = boven + regelHoogte(regel);
    // Een kop die onderaan de pagina valt gaat mee naar de volgende, met de regels eronder.
    for (let j = 1; j <= (regel.houdBijElkaar ?? 0) && i + j < regels.length; j++) {
      const mee = regels[i + j];
      nodig += (mee.ruimteBoven ?? 0) + regelHoogte(mee);
    }
    if (gebruikt + nodig > ruimte && huidig.length > 0) nieuwe();
    huidig.push(regel);
    gebruikt += (huidig.length === 1 ? 0 : (regel.ruimteBoven ?? 0)) + regelHoogte(regel);
  }
  if (huidig.length > 0) paginas.push(huidig);
  return paginas;
}

/** De inhoud van één pagina als stream-tekst. */
function paginaInhoud(regels: PdfRegel[], voettekst: string | undefined, nr: number, totaal: number): string {
  let y = PAGINA_HOOGTE - MARGE_BOVEN;
  let uit = "";
  regels.forEach((regel, i) => {
    if (i > 0) y -= regel.ruimteBoven ?? 0;
    y -= regelHoogte(regel);
    uit += tekenRegel(regel, y + (regel.grootte ?? 9.5) * 0.28);
  });
  const voet = [voettekst, `pagina ${nr} van ${totaal}`].filter(Boolean).join("  ·  ");
  const breedte = tekstBreedte(voet, "normaal", 7.5);
  uit += `0.5 0.5 0.5 rg\nBT /F1 7.5 Tf 1 0 0 1 ${(PAGINA_BREEDTE - MARGE_RECHTS - breedte).toFixed(2)} ${(MARGE_ONDER - 24).toFixed(2)} Tm (${escape(
    String.fromCharCode(...winAnsiBytes(voet)),
  )}) Tj ET\n`;
  return uit;
}

/** De bytes van het PDF-bestand. */
export function schrijfPdf(regels: PdfRegel[], opties: { titel?: string; voettekst?: string } = {}): Uint8Array {
  const paginas = paginaOpdeling(regels);
  if (paginas.length === 0) paginas.push([{ tekst: "Geen inhoud." }]);
  const objecten: Buffer[] = [];
  /** Een object toevoegen en zijn nummer teruggeven (objectnummers beginnen bij 1). */
  const voegToe = (inhoud: string | Buffer) => {
    objecten.push(typeof inhoud === "string" ? Buffer.from(inhoud, "latin1") : inhoud);
    return objecten.length;
  };

  const catalogNr = voegToe("<< /Type /Catalog /Pages 2 0 R >>");
  const paginasNr = voegToe("");           // 2: wordt hieronder gevuld
  const f1 = voegToe("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = voegToe("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const f3 = voegToe("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
  // De titel in de documentgegevens staat als UTF-16: die velden lezen geen WinAnsi, dus een
  // gedachtestreepje of een accent zou daar een ander teken worden.
  const titelHex = [0xfeff, ...[...(opties.titel ?? "Marketing analyse")].map((t) => t.charCodeAt(0))]
    .map((c) => c.toString(16).padStart(4, "0"))
    .join("");
  const info = voegToe(`<< /Title <${titelHex}> /Producer (Campagnedashboard) >>`);
  const bronnen = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >>`;

  const paginaNummers: number[] = [];
  paginas.forEach((regels, i) => {
    const stream = Buffer.from(paginaInhoud(regels, opties.voettekst, i + 1, paginas.length), "latin1");
    const gepakt = deflateSync(stream);
    const inhoudNr = voegToe(
      Buffer.concat([
        Buffer.from(`<< /Length ${gepakt.length} /Filter /FlateDecode >>\nstream\n`, "latin1"),
        gepakt,
        Buffer.from("\nendstream", "latin1"),
      ]),
    );
    paginaNummers.push(
      voegToe(
        `<< /Type /Page /Parent ${paginasNr} 0 R /MediaBox [0 0 ${PAGINA_BREEDTE.toFixed(2)} ${PAGINA_HOOGTE.toFixed(
          2,
        )}] /Resources ${bronnen} /Contents ${inhoudNr} 0 R >>`,
      ),
    );
  });
  objecten[paginasNr - 1] = Buffer.from(
    `<< /Type /Pages /Count ${paginaNummers.length} /Kids [${paginaNummers.map((n) => `${n} 0 R`).join(" ")}] >>`,
    "latin1",
  );

  const delen: Buffer[] = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let lengte = delen[0].length;
  const posities: number[] = [];
  objecten.forEach((inhoud, i) => {
    posities.push(lengte);
    const deel = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), inhoud, Buffer.from("\nendobj\n", "latin1")]);
    delen.push(deel);
    lengte += deel.length;
  });
  let xref = `xref\n0 ${objecten.length + 1}\n0000000000 65535 f \n`;
  for (const p of posities) xref += `${String(p).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${objecten.length + 1} /Root ${catalogNr} 0 R /Info ${info} 0 R >>\nstartxref\n${lengte}\n%%EOF\n`;
  delen.push(Buffer.from(xref, "latin1"));
  return new Uint8Array(Buffer.concat(delen));
}
