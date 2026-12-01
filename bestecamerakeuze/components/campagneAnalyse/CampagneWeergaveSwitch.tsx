"use client";

import type { DashboardView } from "@/components/Sidebar";
import { IconCalendarRange, IconColumns } from "@/components/icons";

/** De twee pagina's waartussen de schakelaar wisselt. */
export const CAMPAGNE_WEERGAVEN = ["campagne-analyse", "campagne-timeline"] as const;
export type CampagneWeergave = (typeof CAMPAGNE_WEERGAVEN)[number];

export function isCampagneWeergave(view: DashboardView): view is CampagneWeergave {
  return (CAMPAGNE_WEERGAVEN as readonly string[]).includes(view);
}

const OPTIES: { view: CampagneWeergave; naam: string; tip: string; icoon: React.ReactNode }[] = [
  {
    view: "campagne-analyse",
    naam: "Overzicht",
    tip: "Alle campagne-analyses in één tabel",
    icoon: <IconColumns className="h-4 w-4" />,
  },
  {
    view: "campagne-timeline",
    naam: "Timeline",
    tip: "De looptijd van alle campagne-analyses in één jaaroverzicht",
    icoon: <IconCalendarRange className="h-4 w-4" />,
  },
];

/**
 * Rechtsboven op Campagne analyse en Campagne timeline (1 december 2026, op verzoek): één
 * schakelaar tussen het overzicht en de timeline, op dezelfde vaste plek op beide pagina's.
 * Campagne timeline staat daarom niet meer in de sidebar. Staat één keer in `AppShell`, zodat
 * het bolletje bij het wisselen meeschuift.
 */
export default function CampagneWeergaveSwitch({
  actief,
  onKies,
}: {
  actief: CampagneWeergave;
  onKies: (view: CampagneWeergave) => void;
}) {
  const rechts = actief === "campagne-timeline";
  return (
    <div
      role="radiogroup"
      aria-label="Campagne overzicht of timeline"
      className="relative grid h-9 grid-cols-2 items-center rounded-control border border-line bg-surface p-0.5"
    >
      {/* Het schuivende bolletje onder de gekozen kant. */}
      <span
        aria-hidden="true"
        className={`absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-[8px] bg-card shadow-subtle ring-1 ring-ink/10 transition-transform duration-[var(--duur)] ease-merk vdu:bg-ink vdu:ring-0 ${
          rechts ? "translate-x-full" : "translate-x-0"
        }`}
      />
      {OPTIES.map((o) => {
        const aan = o.view === actief;
        return (
          <button
            key={o.view}
            type="button"
            role="radio"
            aria-checked={aan}
            onClick={() => {
              if (!aan) onKies(o.view);
            }}
            data-tip={o.tip}
            className={`relative z-10 flex h-full items-center justify-center gap-1.5 px-3 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
              aan ? "text-ink vdu:text-card" : "text-ink-muted hover:text-ink"
            }`}
          >
            {o.icoon}
            {o.naam}
          </button>
        );
      })}
    </div>
  );
}
