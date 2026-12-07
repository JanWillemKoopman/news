import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien } from "@/lib/beperkteTabbladen";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { haalAlleProfielen } from "@/lib/profielen";
import { isGeldigeDatum } from "@/lib/changelog";
import { leesBezoekInvoer } from "@/lib/activiteit/bezoek";
import { analyseNamen, bewaarBezoek, lijstBezoeken } from "@/lib/activiteit/opslag";
import { dagGrenzen } from "@/lib/activiteit/weergave";

export const dynamic = "force-dynamic";

/**
 * Paginabezoeken (migratie 0071).
 *
 * - POST: de meter in de browser (`BezoekMeter`) bewaart het lopende bezoek van de ingelogde
 *   gebruiker. Elke ingelogde gebruiker, alleen voor zichzelf.
 * - GET: het overzicht Activiteit, alleen voor de eigenaar. `?datum=YYYY-MM-DD` (Nederlandse dag)
 *   en `?gebruikers=id,id`. Geeft altijd de lijst gebruikers mee (voor de vinkjes).
 */

export async function POST(request: Request) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });

  const invoer = leesBezoekInvoer(await request.json().catch(() => null));
  if (!invoer) return NextResponse.json({ fout: "Ongeldig bezoek." }, { status: 400 });

  try {
    const supabase = await createClient();
    await bewaarBezoek(supabase, gebruiker, invoer);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : "Kon het bezoek niet bewaren." },
      { status: 500 },
    );
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  if (!magBeperkteTabbladenZien(gebruiker.email)) {
    return NextResponse.json({ fout: "Alleen voor de beheerder." }, { status: 403 });
  }

  const url = new URL(request.url);
  const datum = url.searchParams.get("datum");
  if (!isGeldigeDatum(datum)) return NextResponse.json({ fout: "Geef een geldige datum op." }, { status: 400 });
  const gekozen = (url.searchParams.get("gebruikers") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => UUID.test(id))
    .slice(0, 100);

  try {
    // Gebruikers via de admin-API (Supabase Auth heeft geen leesbare tabel), namen uit de profielen.
    const admin = createAdminClient();
    const [{ data: auth, error: authFout }, profielen] = await Promise.all([
      admin.auth.admin.listUsers({ perPage: 1000 }),
      haalAlleProfielen(admin),
    ]);
    if (authFout) throw new Error(authFout.message);
    const naamPerId = Object.fromEntries(profielen.map((p) => [p.id, p.naam]));
    const gebruikers = auth.users
      .filter((u) => u.email)
      .map((u) => ({ id: u.id, email: u.email as string, naam: naamPerId[u.id] ?? null }))
      .sort((a, b) => (a.naam ?? a.email).localeCompare(b.naam ?? b.email, "nl"));

    // Lezen met de sessie van de eigenaar: de RLS-policy laat hem alles zien.
    const supabase = await createClient();
    const { van, tot } = dagGrenzen(datum);
    const bezoeken = await lijstBezoeken(supabase, gekozen, van, tot);
    const namen = await analyseNamen(supabase, bezoeken);

    return NextResponse.json({ gebruikers, bezoeken, analyseNamen: namen });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : "Kon de activiteit niet ophalen." },
      { status: 500 },
    );
  }
}
