import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien } from "@/lib/beperkteTabbladen";
import { createClient } from "@/lib/supabase/server";
import { isGeldigeDatum, lijstChangelog, MAX_WIJZIGING, voegChangelogToe } from "@/lib/changelog";

export const dynamic = "force-dynamic";

/** Toevoegen en verwijderen alleen voor de eigenaar (beheerder); de database dwingt hetzelfde af met RLS. Lezen mag elke ingelogde gebruiker. */
async function eigenaar() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return { fout: NextResponse.json({ fout: "Log eerst in." }, { status: 401 }) };
  if (!magBeperkteTabbladenZien(gebruiker.email)) {
    return { fout: NextResponse.json({ fout: "Alleen voor de beheerder." }, { status: 403 }) };
  }
  return { gebruiker };
}

export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  try {
    const supabase = await createClient();
    return NextResponse.json({ regels: await lijstChangelog(supabase) });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : "Kon de changelog niet ophalen." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const { gebruiker, fout } = await eigenaar();
  if (fout || !gebruiker) return fout;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const wijziging = typeof body.wijziging === "string" ? body.wijziging.trim() : "";
  if (!isGeldigeDatum(body.datum)) {
    return NextResponse.json({ fout: "Geef een geldige datum op." }, { status: 400 });
  }
  if (!wijziging) return NextResponse.json({ fout: "Vul in wat er veranderd is." }, { status: 400 });
  if (wijziging.length > MAX_WIJZIGING) {
    return NextResponse.json({ fout: "De tekst is te lang." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const regel = await voegChangelogToe(supabase, gebruiker.id, { datum: body.datum, wijziging });
    return NextResponse.json({ regel });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : "Kon de regel niet opslaan." },
      { status: 500 },
    );
  }
}
