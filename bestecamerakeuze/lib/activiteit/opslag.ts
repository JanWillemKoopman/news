import type { SupabaseClient } from "@supabase/supabase-js";
import type { BezoekInvoer } from "@/lib/activiteit/bezoek";
import type { Bezoek } from "@/lib/activiteit/weergave";

/**
 * Opslag van paginabezoeken (`dataloket.paginabezoeken`, migratie 0071). Schrijven doet elke
 * ingelogde gebruiker voor zichzelf; alles lezen alleen de eigenaar (RLS, en de route controleert
 * het ook zelf).
 */

const SCHEMA = "dataloket";
const TABEL = "paginabezoeken";

/** Een bezoek toevoegen of bijwerken (zelfde id = zelfde bezoek). */
export async function bewaarBezoek(
  supabase: SupabaseClient,
  gebruiker: { id: string; email: string | null },
  bezoek: BezoekInvoer,
): Promise<void> {
  const { error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .upsert(
      {
        id: bezoek.id,
        gebruiker_id: gebruiker.id,
        email: gebruiker.email,
        pagina: bezoek.pagina,
        details: bezoek.details,
        begonnen_op: bezoek.begonnenOp,
        laatst_actief_op: bezoek.laatstActiefOp,
        actieve_seconden: bezoek.actieveSeconden,
        bijgewerkt_op: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  if (error) throw new Error(error.message);
}

type Rij = {
  id: string;
  gebruiker_id: string;
  email: string | null;
  pagina: string;
  details: Record<string, string> | null;
  begonnen_op: string;
  laatst_actief_op: string;
  actieve_seconden: number;
};

/** De bezoeken van deze gebruikers die in [van, tot) begonnen, oud naar nieuw. */
export async function lijstBezoeken(
  supabase: SupabaseClient,
  gebruikerIds: readonly string[],
  van: string,
  tot: string,
): Promise<Bezoek[]> {
  if (gebruikerIds.length === 0) return [];
  const { data, error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .select("id, gebruiker_id, email, pagina, details, begonnen_op, laatst_actief_op, actieve_seconden")
    .in("gebruiker_id", gebruikerIds)
    .gte("begonnen_op", van)
    .lt("begonnen_op", tot)
    .order("begonnen_op", { ascending: true })
    .limit(5000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Rij[]).map((r) => ({
    id: r.id,
    gebruikerId: r.gebruiker_id,
    email: r.email,
    pagina: r.pagina,
    details: r.details ?? {},
    begonnenOp: r.begonnen_op,
    laatstActiefOp: r.laatst_actief_op,
    actieveSeconden: r.actieve_seconden,
  }));
}

/** De namen van de analyses waar deze bezoeken naar keken (id → naam). */
export async function analyseNamen(
  supabase: SupabaseClient,
  bezoeken: readonly Bezoek[],
): Promise<Record<string, string>> {
  const ids = [...new Set(bezoeken.map((b) => b.details.analyse).filter((id): id is string => Boolean(id)))].filter(
    (id) => /^[0-9a-f-]{36}$/i.test(id),
  );
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .schema(SCHEMA)
    .from("marketing_analyse_campagnes")
    .select("id, naam")
    .in("id", ids);
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { id: string; naam: string }[]).map((r) => [r.id, r.naam]));
}
