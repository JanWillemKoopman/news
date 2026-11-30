"use client";

import { getBrandLogo } from "@/components/brandLogos";
import { useTheme } from "@/components/ThemeProvider";
import { IconCheck } from "@/components/icons";
import { THEMES } from "@/lib/themes";

/**
 * De keuze van de vormgeving van het dashboard: VDU V2 (de standaard), de huisstijl van Udenhout of die van
 * een van de merken uit de Volkswagen Groep. Stond tot 30 november 2026 als oogje rechtsboven in het scherm
 * (`ThemeSwitcher`) en staat sinds dan op Instellingen: het is een persoonlijke kijkinstelling, geen
 * dashboardfunctie. De keuze wordt per gebruiker onthouden (zie `ThemeProvider`).
 */
export default function VormgevingKeuze() {
  const { theme, kiesTheme } = useTheme();

  return (
    <div className="rounded-panel border border-line bg-card p-6 shadow-card">
      <p className="font-sans-w7 text-base font-bold text-ink">Vormgeving</p>
      <p className="mt-1 text-sm text-ink-muted">
        Kies hoe het dashboard eruitziet. Dit geldt alleen voor jou en wordt onthouden op elk apparaat waarop je inlogt.
      </p>

      <div role="radiogroup" aria-label="Vormgeving" className="mt-5 grid grid-cols-2 gap-2">
        {THEMES.map((t) => {
          const actief = t.id === theme;
          const MerkLogo = getBrandLogo(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={actief}
              onClick={() => kiesTheme(t.id)}
              className={`flex items-start gap-2.5 rounded-control border px-3 py-2.5 text-left transition-colors duration-[var(--duur-snel)] ${
                actief ? "border-ink bg-surface" : "border-line bg-card hover:bg-surface"
              }`}
            >
              {/* Het merklogo op het eigen vlak van dat merk; zonder logo (VDU V2, Udenhout, CUPRA) de
                  accentkleur als stip. */}
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-line"
                style={{ background: t.staal[0], color: t.staal[2] }}
              >
                {MerkLogo ? (
                  <MerkLogo className="h-4 w-4" />
                ) : (
                  <span className="h-3 w-3 rounded-full" style={{ background: t.staal[2] }} />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-ink">{t.naam}</span>
                  {actief && <IconCheck className="h-3.5 w-3.5 shrink-0 text-ink" />}
                </span>
                <span className="mt-0.5 block text-meta leading-snug text-ink-muted">{t.omschrijving}</span>
                <span aria-hidden="true" className="mt-1.5 flex h-[3px] w-full overflow-hidden rounded-pill">
                  {t.staal.map((kleur) => (
                    <span key={kleur} className="block h-full flex-1" style={{ background: kleur }} />
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
