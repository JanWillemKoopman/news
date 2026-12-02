import type { SupabaseClient } from "@supabase/supabase-js";

/** Eén regel in de changelog van het dashboard. */
export interface ChangelogRegel {
  id: string;
  /** ISO-datum, `YYYY-MM-DD`. */
  datum: string;
  wijziging: string;
}

export const MAX_WIJZIGING = 2000;

const SCHEMA = "dataloket";
const TABEL = "changelog";
const KOLOMMEN = "id, datum, wijziging";

/** Een geldige kalenderdatum `YYYY-MM-DD`? */
export function isGeldigeDatum(waarde: unknown): waarde is string {
  if (typeof waarde !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(waarde)) return false;
  const d = new Date(`${waarde}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === waarde;
}

export async function lijstChangelog(supabase: SupabaseClient): Promise<ChangelogRegel[]> {
  const { data, error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .select(KOLOMMEN)
    .order("datum", { ascending: false })
    .order("aangemaakt_op", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ChangelogRegel[];
}

export async function voegChangelogToe(
  supabase: SupabaseClient,
  gebruikerId: string,
  regel: { datum: string; wijziging: string },
): Promise<ChangelogRegel> {
  const { data, error } = await supabase
    .schema(SCHEMA)
    .from(TABEL)
    .insert({ datum: regel.datum, wijziging: regel.wijziging, aangemaakt_door: gebruikerId })
    .select(KOLOMMEN)
    .single();
  if (error) throw new Error(error.message);
  return data as ChangelogRegel;
}

export async function verwijderChangelog(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.schema(SCHEMA).from(TABEL).delete().eq("id", id);
  if (error) throw new Error(error.message);
}
