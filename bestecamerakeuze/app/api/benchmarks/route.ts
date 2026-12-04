import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * De benchmarkcijfers (migratie 0068) voor de hovers in het dashboard: de hele tabel (400–800 regels, alleen getallen)
 * en per bron de laatste run. Lezen mag elke ingelogde gebruiker; schrijven gebeurt alleen door de skill
 * benchmark-cijfers-ophalen via de rpc. Een lege tabel is geen fout: dan tonen de hovers geen benchmark.
 */
export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  try {
    const supabase = await createClient();
    const db = supabase.schema("dataloket");
    const [regels, runs] = await Promise.all([
      db
        .from("marketing_analyse_benchmarks")
        .select(
          "bedrijf, bron, soort, subtype, metric, label, eenheid, hoger_is_beter, aantal, eenheid_item, mediaan, p25, p75, min, max, gemiddelde, gewogen_gemiddelde, groep_tekst, periode_van, periode_tot",
        )
        .limit(5000),
      db.from("marketing_analyse_benchmark_runs").select("bron, periode_van, periode_tot, regels, uitgevoerd_op").order("id", { ascending: false }).limit(50),
    ]);
    if (regels.error) throw new Error(regels.error.message);
    const laatste: Record<string, unknown> = {};
    for (const r of runs.data ?? []) if (!(r.bron in laatste)) laatste[r.bron] = r;
    return NextResponse.json(
      { regels: regels.data ?? [], runs: laatste },
      { headers: { "Cache-Control": "private, max-age=300" } },
    );
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : "Kon de benchmarks niet ophalen." }, { status: 500 });
  }
}
