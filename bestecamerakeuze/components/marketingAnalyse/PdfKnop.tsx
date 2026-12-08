"use client";

import { IconDownload } from "@/components/icons";

/**
 * De knop "PDF" rechtsboven op de resultatenpagina van een analyse (8 december 2026, op verzoek):
 * de hele analyse als één PDF — eerst de dataverantwoording, dan de briefing, dan alle resultaten
 * van de samenvatting en van elk tabblad. Bedoeld om in Claude te uploaden en er vragen over te
 * stellen; de route maakt hem (`app/api/marketing-analyse/pdf`).
 *
 * Een gewone link, zodat de browser hem meteen bewaart (de route stuurt Content-Disposition
 * attachment) en er geen laadstand in de knop nodig is.
 */
export default function PdfKnop({ analyseId }: { analyseId: string }) {
  return (
    <a
      href={`/api/marketing-analyse/pdf?id=${encodeURIComponent(analyseId)}`}
      data-tip="De hele analyse als PDF: dataverantwoording, briefing en alle resultaten. Om in Claude te uploaden en vragen over te stellen."
      className="flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-card hover:text-ink"
    >
      <IconDownload className="h-4 w-4" />
      PDF
    </a>
  );
}
