import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { isSelligentMailGeconfigureerd } from "@/lib/config";
import { haalMailStand, mailBlobPad } from "@/lib/selligentMail/bron";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Het mailbestand van Selligent (verzendingen, opens en kliks per mail per dag) voor
 * Tools → Selligent mail. Alle rijen in één keer: het zijn er een paar duizend, zonder
 * persoonsgegevens, en de pagina filtert zelf. `?vers=1` haalt het bestand opnieuw op.
 */
export async function GET(request: Request) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Niet ingelogd." }, { status: 401 });

  if (!isSelligentMailGeconfigureerd()) {
    return NextResponse.json(
      {
        fout:
          "Selligent mail is niet aangesloten. Zet SELLIGENT_AZURE_CONNECTION_STRING (dezelfde " +
          "als voor Selligent database) of een eigen SAS-URL in SELLIGENT_MAIL_BLOB_URL — zie " +
          "README-selligent.md.",
      },
      { status: 503 },
    );
  }

  try {
    const stand = await haalMailStand(new URL(request.url).searchParams.get("vers") === "1");
    return NextResponse.json({
      rijen: stand.rijen,
      overgeslagen: stand.overgeslagen,
      bestand: { pad: stand.pad, bytes: stand.bytes, gewijzigdOp: stand.gewijzigdOp },
    });
  } catch (err) {
    return NextResponse.json(
      { fout: err instanceof Error ? err.message : String(err), pad: mailBlobPad() },
      { status: 500 },
    );
  }
}
