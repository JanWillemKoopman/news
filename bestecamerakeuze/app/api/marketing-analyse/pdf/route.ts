import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { haalAnalyse } from "@/lib/marketingAnalyse/opslag";
import { pdfBestandsnaam, pdfOnderdelen, pdfTitel } from "@/lib/marketingAnalyse/pdfInhoud";
import { opmaak } from "@/lib/pdf/opmaak";
import { schrijfPdf } from "@/lib/pdf/schrijf";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
// De PDF-schrijver gebruikt zlib en Buffer uit Node.
export const runtime = "nodejs";

/**
 * De PDF van één analyse (knop "PDF" rechtsboven op de resultatenpagina, 8 december 2026, op
 * verzoek): de hele analyse als tekst, om in Claude te uploaden en er vragen over te stellen. De
 * inhoud staat in `lib/marketingAnalyse/pdfInhoud.ts`, het tekenen in `lib/pdf/`.
 *
 * GET ?id=… → application/pdf
 */
export async function GET(request: Request) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Niet ingelogd." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ fout: "Geen analyse opgegeven." }, { status: 400 });
  try {
    const analyse = await haalAnalyse(await createClient(), id);
    if (!analyse) return NextResponse.json({ fout: "Analyse niet gevonden." }, { status: 404 });
    const { titel, voettekst } = pdfTitel(analyse);
    const bytes = schrijfPdf(opmaak(pdfOnderdelen(analyse)), { titel, voettekst });
    return new NextResponse(bytes as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        // attachment: de browser bewaart hem meteen, klaar om in Claude te uploaden.
        "Content-Disposition": `attachment; filename="${pdfBestandsnaam(analyse)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
