/**
 * Het mailbestand ophalen bij Azure en bewaren tussen verzoeken, op dezelfde manier als de
 * klantenexport (`lib/selligent/bron.ts`): rechtstreeks uit het blob, geen kopie in Supabase,
 * en alleen opnieuw downloaden als de ETag veranderd is.
 *
 * Zelfde storage-account en dezelfde sleutel als Tools → Selligent database. Met de
 * connection string werkt het meteen; wie met SAS-URL's werkt, zet voor dit bestand een eigen
 * `SELLIGENT_MAIL_BLOB_URL` (een SAS-token geldt voor één bestand).
 */

import { leesMailCsv, type MailBestand } from "./data";
import {
  haalBlobKop,
  haalBlobTekst,
  STANDAARD_CONTAINER,
  type BlobBron,
} from "@/lib/selligent/verbinding";

export const STANDAARD_MAIL_BLOB = "autoline/dashboard.csv";

export function mailBron(): BlobBron {
  return {
    sasVariabele: "SELLIGENT_MAIL_BLOB_URL",
    container: process.env.SELLIGENT_BLOB_CONTAINER || STANDAARD_CONTAINER,
    blob: process.env.SELLIGENT_MAIL_BLOB_PAD || STANDAARD_MAIL_BLOB,
  };
}

export function mailBlobPad(): string {
  const b = mailBron();
  return `${b.container}/${b.blob}`;
}

export interface MailStand extends MailBestand {
  pad: string;
  bytes: number;
  gewijzigdOp: string | null;
  etag: string | null;
}

let bewaard: MailStand | null = null;
let bezig: Promise<MailStand> | null = null;

async function bouw(): Promise<MailStand> {
  const bron = mailBron();
  const kop = await haalBlobKop(undefined, bron);
  const tekst = await haalBlobTekst(undefined, bron);
  bewaard = { ...leesMailCsv(tekst), pad: mailBlobPad(), ...kop };
  return bewaard;
}

export async function haalMailStand(vers = false): Promise<MailStand> {
  if (bezig) return bezig;
  if (!vers && bewaard?.etag) {
    try {
      const kop = await haalBlobKop(undefined, mailBron());
      if (kop.etag === bewaard.etag) return bewaard;
    } catch {
      // Liever de vorige stand dan een foutmelding; een echte fout komt bij het opbouwen.
      return bewaard;
    }
  }
  bezig = bouw().finally(() => {
    bezig = null;
  });
  return bezig;
}
