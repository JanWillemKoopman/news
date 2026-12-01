import { IconMenu } from "@/components/icons";

/**
 * Laadscherm bij het eerste openen van het dashboard (1 december 2026, op verzoek).
 *
 * - Geen donkere sidebarkolom meer: die bestaat na het laden niet (de navigatie zit achter de
 *   hamburgerknop, zie AppShell.tsx). Het laadscherm toont daarom dezelfde opbouw als de
 *   geladen pagina — knop linksboven, dezelfde marges — zodat er bij het wisselen niets
 *   verspringt.
 * - Een dunne laadbalk bovenin en een autootje met draaiende wielen boven een voorbijschuivende weg laten zien dat er
 *   echt iets gebeurt; de vlakken eronder ademen rustig (`.skelet`). Bij "minder beweging"
 *   staat alles stil (globals.css).
 */
function Skelet({ className }: { className?: string }) {
  return <div className={`skelet rounded-card ${className ?? ""}`} />;
}

export default function Loading() {
  return (
    <div className="flex min-h-screen pagina-vlak" aria-busy="true">
      <div className="laadbalk fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden" aria-hidden="true">
        <span />
      </div>

      <span
        aria-hidden="true"
        className="fixed left-4 top-4 z-30 flex h-12 w-12 items-center justify-center text-ink/30"
      >
        <IconMenu className="h-6 w-6" />
      </span>

      <main className="min-w-0 flex-1 py-6 pl-24 pr-16">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Skelet className="h-8 w-48" />
            <Skelet className="mt-2 h-4 w-80" />
          </div>
          <Skelet className="h-8 w-40 rounded-control" />
        </div>

        <Skelet className="mt-6 h-14 w-full rounded-panel" />

        <div className="relative mt-4 flex h-96 w-full flex-col items-center justify-center gap-5 rounded-panel border border-line bg-surface/60">
          <div className="relative h-12 w-56 overflow-hidden" aria-hidden="true">
            <span className="laadauto-weg absolute inset-x-0 bottom-1 h-px" />
            <svg
              viewBox="0 0 64 28"
              className="laadauto-auto absolute bottom-px left-1/2 h-9 w-[5.25rem] -translate-x-1/2 text-ink"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Zijaanzicht, in dezelfde dunne lijn als de iconenset. */}
              <path d="M6 20H3.5a1.5 1.5 0 0 1-1.5-1.5V15a2 2 0 0 1 1.6-2l8.4-1.7 7.2-5.6A4 4 0 0 1 21.7 5h15.6a4 4 0 0 1 3 1.4l5.2 5.6 12 1.8A3 3 0 0 1 60 16.8v1.7a1.5 1.5 0 0 1-1.5 1.5H55" />
              <path d="M21 20h22" />
              <path d="M19.5 11.3h23.5l-4.6-4.6a2.4 2.4 0 0 0-1.7-.7H23a2.4 2.4 0 0 0-1.5.5Z" />
              <path d="M31 6v5.3" />
              <g className="laadauto-wiel">
                <circle cx="13.5" cy="20" r="5" />
                <path d="M13.5 15.8v8.4M9.3 20h8.4" />
              </g>
              <g className="laadauto-wiel">
                <circle cx="49" cy="20" r="5" />
                <path d="M49 15.8v8.4M44.8 20h8.4" />
              </g>
            </svg>
          </div>
          <p className="text-sm text-ink-muted" role="status">
            Dashboard laden…
          </p>
        </div>
      </main>
    </div>
  );
}
