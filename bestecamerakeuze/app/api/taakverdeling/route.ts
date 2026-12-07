import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien } from "@/lib/beperkteTabbladen";
import { createClient } from "@/lib/supabase/server";
import { haalTaakVerdeling, verwijderRegel, voegRegelToe, wijzigRegel } from "@/lib/taakverdeling/opslag";
import { leesLijsten } from "@/lib/taakverdeling/regels";

export const dynamic = "force-dynamic";

/**
 * Taken verdeling (migratie 0072). Lezen mag elke ingelogde gebruiker (de takenlijst heeft de regels nodig);
 * toevoegen, wijzigen en weghalen alleen de eigenaar. De database dwingt hetzelfde af met RLS.
 * Elk antwoord geeft de hele verdeling terug, zodat het scherm meteen klopt.
 */

const isUuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x);

async function antwoord(supabase: Awaited<ReturnType<typeof createClient>>) {
  return NextResponse.json(await haalTaakVerdeling(supabase));
}

function fout(err: unknown, standaard: string) {
  return NextResponse.json({ fout: err instanceof Error ? err.message : standaard }, { status: 500 });
}

async function eigenaar() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return { weiger: NextResponse.json({ fout: "Log eerst in." }, { status: 401 }) };
  if (!magBeperkteTabbladenZien(gebruiker.email)) {
    return { weiger: NextResponse.json({ fout: "Alleen de beheerder past de verdeling aan." }, { status: 403 }) };
  }
  return { gebruiker };
}

export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  try {
    return await antwoord(await createClient());
  } catch (err) {
    return fout(err, "Kon de taken verdeling niet ophalen.");
  }
}

/** Een persoon erbij: `{ profielId }`. */
export async function POST(request: Request) {
  const { gebruiker, weiger } = await eigenaar();
  if (weiger || !gebruiker) return weiger;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isUuid(body.profielId)) return NextResponse.json({ fout: "Kies een persoon." }, { status: 400 });
  try {
    const supabase = await createClient();
    await voegRegelToe(supabase, gebruiker.id, body.profielId);
    return await antwoord(supabase);
  } catch (err) {
    return fout(err, "Kon de persoon niet toevoegen.");
  }
}

/** Merken en stappen van een regel: `{ id, onderwerpen, stappen }`. */
export async function PATCH(request: Request) {
  const { gebruiker, weiger } = await eigenaar();
  if (weiger || !gebruiker) return weiger;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isUuid(body.id)) return NextResponse.json({ fout: "Onbekende regel." }, { status: 400 });
  try {
    const supabase = await createClient();
    await wijzigRegel(supabase, gebruiker.id, body.id, leesLijsten(body.onderwerpen, body.stappen));
    return await antwoord(supabase);
  } catch (err) {
    return fout(err, "Kon de wijziging niet opslaan.");
  }
}

export async function DELETE(request: Request) {
  const { gebruiker, weiger } = await eigenaar();
  if (weiger || !gebruiker) return weiger;
  const id = new URL(request.url).searchParams.get("id");
  if (!isUuid(id)) return NextResponse.json({ fout: "Onbekende regel." }, { status: 400 });
  try {
    const supabase = await createClient();
    await verwijderRegel(supabase, id);
    return await antwoord(supabase);
  } catch (err) {
    return fout(err, "Kon de persoon niet weghalen.");
  }
}
