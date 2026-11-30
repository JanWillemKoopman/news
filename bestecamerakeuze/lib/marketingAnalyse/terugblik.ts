/**
 * De blokken "Wat ging goed, wat kan beter" en "Verbeteren en aanpassen" op de samenvatting van een Campagne
 * analyse (30 november 2026). Puur rekenwerk, zonder React.
 *
 * Wat goed ging en wat beter kan schrijft de analyse zelf (`resultaat.terugblik`, vanaf 30 november 2026).
 * Oudere analyses hebben dat niet; dan leiden we het af uit wat ze wél hebben: de kernpunten, het oordeel en de kop van
 * elke stap, en bij formaat 1 de inzichten. Er wordt niets verzonnen: een stap zonder oordeel levert niets op.
 */

import { sorteerOpPrioriteit } from "@/lib/marketingAnalyse/rekenen";
import type { Aanbeveling, MaResultaat } from "@/lib/marketingAnalyse/types";

export interface Terugblik {
  goed: string[];
  beter: string[];
}

const MAX = 6;

const tekstLijst = (ruw: unknown): string[] =>
  Array.isArray(ruw) ? ruw.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim()) : [];

/** `resultaat.terugblik` zoals de analyse het schreef. */
export function leesTerugblik(ruw: unknown): Terugblik | null {
  if (!ruw || typeof ruw !== "object") return null;
  const r = ruw as { goed?: unknown; beter?: unknown };
  const goed = tekstLijst(r.goed).slice(0, MAX);
  const beter = tekstLijst(r.beter).slice(0, MAX);
  return goed.length > 0 || beter.length > 0 ? { goed, beter } : null;
}

const uniek = (lijst: string[]) => [...new Set(lijst)].slice(0, MAX);

export function terugblikVan(r: Pick<MaResultaat, "secties" | "inzichten" | "kernpunten"> & { terugblik?: unknown }): Terugblik {
  const eigen = leesTerugblik(r.terugblik);
  if (eigen) return eigen;

  const goed: string[] = [];
  const beter: string[] = [];
  if (r.kernpunten?.plus?.titel) goed.push(r.kernpunten.plus.titel);
  if (r.kernpunten?.min?.titel) beter.push(r.kernpunten.min.titel);

  for (const s of r.secties ?? []) {
    const regel = (s.kop ?? s.bevindingen?.[0] ?? "").trim();
    if (!regel) continue;
    if (s.oordeel === "goed") goed.push(regel);
    else if (s.oordeel === "aandacht" || s.oordeel === "probleem") beter.push(regel);
  }
  for (const z of r.inzichten ?? []) {
    const regel = `${z.titel}${z.toelichting ? `: ${z.toelichting}` : ""}`.trim();
    if (z.soort === "sterk" || z.soort === "kans") goed.push(regel);
    else beter.push(regel);
  }
  return { goed: uniek(goed), beter: uniek(beter) };
}

export interface Verbeterpunt extends Aanbeveling {
  /** Sleutel van het vinkje (`geheel-<plek in de opgeslagen lijst>`), gelijk aan die van de oude pagina. */
  sleutel: string;
}

/**
 * De acties in twee kolommen: "Nu direct" (hoge prioriteit) en "Volgende keer" (de rest). Staat er niets op hoog,
 * dan gaat de eerste actie naar "Nu direct", zodat die kolom nooit leeg is als er wel acties zijn.
 */
export function verbeterKolommen(aanbevelingen: readonly Aanbeveling[] | null | undefined): { nu: Verbeterpunt[]; later: Verbeterpunt[] } {
  const lijst = sorteerOpPrioriteit(
    (aanbevelingen ?? []).map((a, i) => ({ ...a, sleutel: `geheel-${i}` })),
    (a) => a.prioriteit,
  );
  const nu = lijst.filter((a) => a.prioriteit === "hoog");
  const later = lijst.filter((a) => a.prioriteit !== "hoog");
  if (nu.length === 0 && later.length > 0) nu.push(later.shift()!);
  return { nu, later };
}
