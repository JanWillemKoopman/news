import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { OVERZICHT_SLEUTEL } from "@/lib/totaaloverzicht/definities";
import type { Overzicht } from "@/lib/totaaloverzicht/rekenen";

export const dynamic = "force-dynamic";

/** De dagcijfers achter de drie totaalkaarten op Campagne analyse (zie `lib/totaaloverzicht/`). Voor elke ingelogde collega. */
export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Niet ingelogd." }, { status: 401 });
  try {
    const { data, error } = await createAdminClient().schema("dataloket").from("instellingen").select("waarde").eq("sleutel", OVERZICHT_SLEUTEL).maybeSingle();
    if (error) throw new Error(error.message);
    const overzicht = data?.waarde ? (JSON.parse(String(data.waarde)) as Overzicht) : null;
    return NextResponse.json({ overzicht }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
