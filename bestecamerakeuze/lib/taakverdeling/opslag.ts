import type { SupabaseClient } from "@supabase/supabase-js";
import { haalAlleProfielen } from "@/lib/profielen";
import { leesLijsten, type OnderwerpSleutel, type StapSleutel, type TaakRegel } from "@/lib/taakverdeling/regels";

/** Opslag van de taken verdeling (`dataloket.taakverdeling`, migratie 0072). Rekenwerk staat in `regels.ts`. */

const SCHEMA = "dataloket";
const TABEL = "taakverdeling";
const KOLOMMEN = "id, profiel_id, onderwerpen, stappen, volgorde";

/** Een persoon die je aan een regel kunt koppelen: iedereen met een profiel, dus toegang tot het dashboard. */
export interface Persoon {
  id: string;
  naam: string | null;
  avatarUrl: string | null;
}

export interface TaakVerdelingData {
  regels: TaakRegel[];
  personen: Persoon[];
}

function naarRegel(r: Record<string, unknown>): TaakRegel {
  return { id: r.id as string, profielId: r.profiel_id as string, ...leesLijsten(r.onderwerpen, r.stappen) };
}

export async function haalTaakVerdeling(supabase: SupabaseClient): Promise<TaakVerdelingData> {
  const [{ data, error }, profielen] = await Promise.all([
    supabase.schema(SCHEMA).from(TABEL).select(KOLOMMEN).order("volgorde").order("bijgewerkt_op"),
    haalAlleProfielen(supabase),
  ]);
  if (error) throw new Error(error.message);
  return {
    regels: (data ?? []).map(naarRegel),
    personen: profielen.map((p) => ({ id: p.id, naam: p.naam, avatarUrl: p.avatarUrl })),
  };
}

export async function voegRegelToe(supabase: SupabaseClient, gebruikerId: string, profielId: string): Promise<void> {
  const { data: laatste } = await supabase.schema(SCHEMA).from(TABEL).select("volgorde").order("volgorde", { ascending: false }).limit(1);
  const volgorde = ((laatste?.[0]?.volgorde as number | undefined) ?? 0) + 1;
  const { error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .insert({ profiel_id: profielId, volgorde, bijgewerkt_door: gebruikerId });
  if (error) throw new Error(error.code === "23505" ? "Deze persoon staat er al in." : error.message);
}

export async function wijzigRegel(
  supabase: SupabaseClient,
  gebruikerId: string,
  id: string,
  velden: { onderwerpen: OnderwerpSleutel[]; stappen: StapSleutel[] },
): Promise<void> {
  const { error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .update({ ...velden, bijgewerkt_op: new Date().toISOString(), bijgewerkt_door: gebruikerId })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function verwijderRegel(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.schema(SCHEMA).from(TABEL).delete().eq("id", id);
  if (error) throw new Error(error.message);
}
