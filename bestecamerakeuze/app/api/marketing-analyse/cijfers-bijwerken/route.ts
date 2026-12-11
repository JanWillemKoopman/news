import { NextResponse } from "next/server";
import { werkCijfersBij } from "@/lib/marketingAnalyse/cijferUpdateBron";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * De nachtelijke cijferupdate van de live Campagne analyses (11 december 2026, besluit van de eigenaar), aangeroepen
 * door Vercel Cron (zie `vercel.json`) na de advertentiesync. Staat buiten de inlog (`CRON_PADEN` in `lib/toegang.ts`)
 * en legitimeert zich met `CRON_SECRET`. Zie `lib/marketingAnalyse/cijferUpdate.ts`.
 */
function isGeautoriseerd(request: Request): boolean {
  const geheim = process.env.CRON_SECRET;
  if (!geheim) return false;
  return request.headers.get("authorization") === `Bearer ${geheim}`;
}

export async function POST(request: Request) {
  if (!isGeautoriseerd(request)) return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  try {
    const uitkomst = await werkCijfersBij();
    return NextResponse.json(uitkomst, { status: uitkomst.ok ? 200 : 500 });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** Vercel Cron doet een GET; dezelfde autorisatie, dezelfde afhandeling. */
export async function GET(request: Request) {
  return POST(request);
}
