import { NextResponse } from "next/server";
import { werkTotaaloverzichtBij } from "@/lib/totaaloverzicht/bijwerken";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * De wekelijkse bijwerking van de totaalkaarten op Campagne analyse, aangeroepen door Vercel Cron op zondag (zie
 * `vercel.json`). Staat buiten de inlog (`CRON_PADEN` in `lib/toegang.ts`) en legitimeert zich met `CRON_SECRET`.
 * `?forceer=1` haalt ook een afgesloten jaar opnieuw op.
 */
function isGeautoriseerd(request: Request): boolean {
  const geheim = process.env.CRON_SECRET;
  if (!geheim) return false;
  return request.headers.get("authorization") === `Bearer ${geheim}`;
}

export async function POST(request: Request) {
  if (!isGeautoriseerd(request)) return NextResponse.json({ fout: "Niet geautoriseerd." }, { status: 401 });
  try {
    const forceer = new URL(request.url).searchParams.get("forceer") === "1";
    const uitkomst = await werkTotaaloverzichtBij({ forceer });
    return NextResponse.json(uitkomst, { status: uitkomst.ok ? 200 : 500 });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** Vercel Cron doet een GET; dezelfde autorisatie, dezelfde afhandeling. */
export async function GET(request: Request) {
  return POST(request);
}
