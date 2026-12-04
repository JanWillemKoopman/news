"use client";

import type { DashboardView } from "@/components/Sidebar";

/** De vier pagina's onder KPI's 2027, in de volgorde van de sidebar (`navigatie.tsx`). */
export const KPI_2027_VIEWS = ["kpi-2027", "kpi-2027-syntec", "kpi-2027-social", "kpi-2027-crm"] as const;
export type Kpi2027View = (typeof KPI_2027_VIEWS)[number];

export function isKpi2027View(view: DashboardView): view is Kpi2027View {
  return (KPI_2027_VIEWS as readonly string[]).includes(view);
}

const OPTIES: { view: Kpi2027View; naam: string }[] = [
  { view: "kpi-2027", naam: "Google Analytics" },
  { view: "kpi-2027-syntec", naam: "Syntec" },
  { view: "kpi-2027-social", naam: "Social media" },
  { view: "kpi-2027-crm", naam: "CRM" },
];

/**
 * Onder de titel op elke pagina van KPI's 2027 (4 december 2026, op verzoek): vier knoppen naast
 * elkaar om tussen die pagina's te wisselen. De actieve knop is blauw (`primary`), de andere grijs.
 * Staat één keer in `AppShell`.
 */
export default function Kpi2027Switch({
  actief,
  onKies,
}: {
  actief: Kpi2027View;
  onKies: (view: Kpi2027View) => void;
}) {
  return (
    <nav aria-label="KPI's 2027" className="mt-5 flex flex-wrap items-center gap-2">
      {OPTIES.map((o) => {
        const aan = o.view === actief;
        return (
          <button
            key={o.view}
            type="button"
            aria-current={aan ? "page" : undefined}
            onClick={() => {
              if (!aan) onKies(o.view);
            }}
            className={`h-9 rounded-control px-4 text-sm font-medium transition-colors duration-[var(--duur-snel)] ease-merk ${
              aan
                ? "bg-primary text-on-primary"
                : "bg-closed-light text-ink-muted hover:bg-accent hover:text-ink"
            }`}
          >
            {o.naam}
          </button>
        );
      })}
    </nav>
  );
}
