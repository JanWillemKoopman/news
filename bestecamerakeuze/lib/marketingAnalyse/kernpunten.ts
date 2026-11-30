/**
 * De kernpunten van een campagne voor de kolom Signaal op Campagne analyse (30 november 2026, op verzoek):
 * één plus (het belangrijkste positieve) en één min (het belangrijkste verbeterpunt), die met de meeste impact.
 *
 * **Wie bepaalt wat het belangrijkste is?** De analyse zelf: wie de hele campagne heeft doorgerekend kan
 * wegen wat het doel het meest raakt. Die zet ze in `resultaat.kernpunten` (zie de skill marketing-analyse).
 * Het dashboard rekent niets uit over wat "belangrijk" is, het kiest alleen:
 * - Staat er een kernpunt in de analyse, dan dat.
 * - Analyses van vóór deze kolom hebben het niet. Dan een terugval die zichzelf zo noemt (`afgeleid`):
 *   de min is de actie met de hoogste prioriteit uit de analyse zelf (`aanbevelingen`, dus nog steeds
 *   haar eigen oordeel); de plus volgt uit de cijfers, en alleen als het leaddoel op koers ligt of het
 *   budget gelijk loopt met de looptijd. Is er niets dat die test haalt, dan staat er geen plus: liever
 *   leeg dan een plus die niets zegt. De volgende analyse levert het echte kernpunt.
 *
 * Puur rekenwerk, zonder React en zonder database, zodat het te testen is.
 */

import type { Aanbeveling, Prioriteit } from "@/lib/marketingAnalyse/types";

export interface Kernpunt {
  /** Kort, met het cijfer erbij ("80 van 100 leads, voor op de looptijd"). */
  titel: string;
  /** Waarom dit het belangrijkste punt is en wat het oplevert of kan opleveren. */
  toelichting: string;
  /** True als het dashboard dit afleidde in plaats van de analyse. */
  afgeleid?: boolean;
}

export interface Kernpunten {
  plus: Kernpunt | null;
  min: Kernpunt | null;
}

const MAX_TITEL = 90;

function leesKernpunt(ruw: unknown): Kernpunt | null {
  if (!ruw || typeof ruw !== "object") return null;
  const r = ruw as { titel?: unknown; toelichting?: unknown };
  if (typeof r.titel !== "string" || !r.titel.trim()) return null;
  return {
    titel: r.titel.trim().slice(0, MAX_TITEL),
    toelichting: typeof r.toelichting === "string" ? r.toelichting.trim() : "",
  };
}

/** `resultaat.kernpunten` zoals de analyse het schreef; alles wat niet klopt telt niet. */
export function leesKernpunten(ruw: unknown): Kernpunten | null {
  if (!ruw || typeof ruw !== "object") return null;
  const r = ruw as { plus?: unknown; min?: unknown };
  const plus = leesKernpunt(r.plus);
  const min = leesKernpunt(r.min);
  return plus || min ? { plus, min } : null;
}

const GEWICHT: Record<Prioriteit, number> = { hoog: 0, middel: 1, laag: 2 };

/** De actie met de hoogste prioriteit; bij gelijke prioriteit de eerste, want zo zet de analyse ze neer. */
export function belangrijksteAanbeveling(lijst: readonly Aanbeveling[] | null | undefined): Aanbeveling | null {
  let beste: Aanbeveling | null = null;
  for (const a of lijst ?? []) {
    if (!a || typeof a.titel !== "string" || !a.titel.trim()) continue;
    const g = GEWICHT[a.prioriteit] ?? GEWICHT.laag;
    if (beste === null || g < (GEWICHT[beste.prioriteit] ?? GEWICHT.laag)) beste = a;
  }
  return beste;
}

export interface KernpuntInvoer {
  /** Wat de analyse zelf als kernpunten schreef (`resultaat.kernpunten`), indien aanwezig. */
  kernpunten: unknown;
  /** De acties voor de campagne als geheel (`resultaat.aanbevelingen`). */
  aanbevelingen: readonly Aanbeveling[] | null | undefined;
  /** Percentage van het leaddoel dat gehaald is (null = onbekend). */
  gehaaldPct: number | null;
  /** Percentage van het budget dat besteed is (null = onbekend). */
  besteedPct: number | null;
  /** Percentage van de looptijd dat verstreken is (null = niet lopend of onbekend). */
  tijdPct: number | null;
  /** De behaalde en de gewenste leads, voor de tekst. */
  leads: number | null;
  doelLeads: number | null;
}

const nl = (n: number) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 }).format(n);

export function bepaalKernpunten(i: KernpuntInvoer): Kernpunten {
  const eigen = leesKernpunten(i.kernpunten);
  let plus = eigen?.plus ?? null;
  let min = eigen?.min ?? null;

  if (!min) {
    const a = belangrijksteAanbeveling(i.aanbevelingen);
    if (a) min = { titel: a.titel.trim().slice(0, MAX_TITEL), toelichting: a.toelichting ?? "", afgeleid: true };
  }

  if (!plus) {
    const t = i.tijdPct;
    if (i.gehaaldPct !== null && i.doelLeads !== null && i.leads !== null && (i.gehaaldPct >= 100 || (t !== null && i.gehaaldPct >= t))) {
      plus = {
        titel:
          i.gehaaldPct >= 100
            ? `Leaddoel gehaald: ${nl(i.leads)} van ${nl(i.doelLeads)}`
            : `Leads voor op de looptijd: ${nl(i.leads)} van ${nl(i.doelLeads)}`,
        toelichting: "Afgeleid uit de cijfers: de leads liggen op of voor op koers voor het doel uit de briefing.",
        afgeleid: true,
      };
    } else if (i.besteedPct !== null && t !== null && i.besteedPct <= 100 && Math.abs(i.besteedPct - t) <= 10) {
      plus = {
        titel: `Budget loopt gelijk met de looptijd: ${nl(i.besteedPct)}% besteed`,
        toelichting: "Afgeleid uit de cijfers: de besteding wijkt hooguit 10 procentpunten af van het verstreken deel van de looptijd.",
        afgeleid: true,
      };
    }
  }
  return { plus, min };
}
