import { Client, type ClientConfig } from "pg";

/**
 * Verbinden met de Supabase pooler (Supavisor), met herhaling bij een tijdelijke fout.
 *
 * Supavisor controleert bij een nieuwe verbinding het wachtwoord via een `auth_query` op de
 * database. Is die cache koud (na een rustige periode) of komen er veel verbindingen tegelijk
 * binnen (een tabblad dat meerdere routes parallel opent), dan kan die controle verlopen:
 * `EAUTHQUERY auth_query secret check timed out`. Dat is een hapering van de pooler, geen
 * fout in het wachtwoord: een tweede poging lukt vrijwel altijd. Daarom hier tot drie
 * pogingen, met een korte, oplopende pauze. Een echte fout (verkeerd wachtwoord, rechten)
 * wordt niet herhaald en komt meteen terug.
 *
 * Een pg Client kan na een mislukte `connect()` niet opnieuw verbinden; elke poging maakt
 * daarom een nieuwe Client.
 */

const POGINGEN = 3;
const PAUZE_MS = [300, 1000];

const TIJDELIJK = [
  "eauthquery",
  "auth_query",
  "connection terminated",
  "timeout expired",
  "econnreset",
  "etimedout",
  "econnrefused",
  "max client connections",
  "too many clients",
];

/** Of een verbindingsfout tijdelijk is en een nieuwe poging zin heeft. */
export function isTijdelijkeVerbindingsfout(fout: unknown): boolean {
  if (!fout || typeof fout !== "object") return false;
  const f = fout as { message?: unknown; code?: unknown };
  const tekst = `${String(f.code ?? "")} ${String(f.message ?? "")}`.toLowerCase();
  return TIJDELIJK.some((t) => tekst.includes(t));
}

export async function verbindMetHerhaling(
  config: ClientConfig,
  opties: { pogingen?: number; wacht?: (ms: number) => Promise<void> } = {},
): Promise<Client> {
  const pogingen = opties.pogingen ?? POGINGEN;
  const wacht = opties.wacht ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let laatste: unknown;
  for (let i = 0; i < pogingen; i++) {
    const client = new Client(config);
    try {
      await client.connect();
      return client;
    } catch (fout) {
      laatste = fout;
      await client.end().catch(() => {});
      if (!isTijdelijkeVerbindingsfout(fout) || i === pogingen - 1) break;
      await wacht(PAUZE_MS[Math.min(i, PAUZE_MS.length - 1)]);
    }
  }
  throw laatste;
}
