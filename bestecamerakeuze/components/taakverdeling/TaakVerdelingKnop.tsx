"use client";

import { IconUsers } from "@/components/icons";

/**
 * De knop "Taken verdeling" rechtsboven op AI analyses (naast de schakelaar Overzicht / Timeline) en op de
 * resultatenpagina van een analyse (7 december 2026, op verzoek). Zelfde hoogte en rand als de schakelaar.
 */
export default function TaakVerdelingKnop({ onKlik }: { onKlik: () => void }) {
  return (
    <button
      type="button"
      onClick={onKlik}
      data-tip="Wie welke taken krijgt, per automerk en stap in de funnel"
      className="flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-card hover:text-ink"
    >
      <IconUsers className="h-4 w-4" />
      Taken verdeling
    </button>
  );
}
