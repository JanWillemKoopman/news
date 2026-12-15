"use client";

import { useState } from "react";
import { IconBook } from "@/components/icons";
import SemantiekZijbalk from "@/components/marketingAnalyse/SemantiekZijbalk";

/**
 * Knop Semantic layer rechtsboven op AI analyses (15 december 2026, op verzoek), alleen voor de eigenaar, Floor en
 * Jana (`magBedrijfsblokkenBewerken`). Opent dezelfde zijbalk als in Marketing analyse; welke blokken erin staan,
 * zegt de API (de eigenaar alles, Floor en Jana alleen Porsche en Bentley). Zelfde vorm als de knop Status.
 */
export default function SemantiekKnop() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-tip="Wat de analyse per bedrijf moet weten, zoals waar Porsche en Bentley wel en geen invloed op hebben"
        className="flex h-9 items-center gap-2 rounded-control border border-line bg-surface px-3 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-card hover:text-ink"
      >
        <IconBook className="h-4 w-4" />
        Semantic layer
      </button>
      {open && <SemantiekZijbalk onClose={() => setOpen(false)} />}
    </>
  );
}
