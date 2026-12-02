import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien } from "@/lib/beperkteTabbladen";
import { createClient } from "@/lib/supabase/server";
import { verwijderChangelog } from "@/lib/changelog";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Ctx) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  if (!magBeperkteTabbladenZien(gebruiker.email)) {
    return NextResponse.json({ fout: "Alleen voor de beheerder." }, { status: 403 });
  }
  const { id } = await params;
  try {
    await verwijderChangelog(await createClient(), id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : "Kon de regel niet verwijderen." },
      { status: 500 },
    );
  }
}
