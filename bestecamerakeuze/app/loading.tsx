import { IconMenu } from "@/components/icons";

/**
 * Laadscherm bij het eerste openen van het dashboard (1 december 2026, op verzoek).
 *
 * - Geen donkere sidebarkolom meer: die bestaat na het laden niet (de navigatie zit achter de
 *   hamburgerknop, zie AppShell.tsx). Het laadscherm toont daarom dezelfde opbouw als de
 *   geladen pagina — knop linksboven, dezelfde marges — zodat er bij het wisselen niets
 *   verspringt.
 * - Een dunne laadbalk bovenin en een Porsche 911 met draaiende wielen boven een voorbijschuivende weg laten zien dat er
 *   echt iets gebeurt; de vlakken eronder ademen rustig (`.skelet`). Bij "minder beweging"
 *   staat alles stil (globals.css).
 */
/** Volgorde van de wisselende laadtekst; de cyclus in globals.css (`.laadtekst`) is 5 × 1,6 s. */
const LAADMERKEN = ["Audi", "Porsche", "Volkswagen", "Bentley", "Škoda"];
const LAADTEKST_STAP = 1.6;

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
              viewBox="0 0 64 24"
              className="laadauto-auto absolute bottom-[2px] left-1/2 h-8 w-[5.25rem] -translate-x-1/2 text-ink"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Porsche 911 in zijaanzicht (op verzoek): de aflopende fastback, korte neus en
                  ronde koplamp, in dezelfde dunne lijn als de iconenset. Rijdt naar rechts. */}
              <path d="M11.2 19H5.5Q3.2 19 3.1 17L3 15.2Q3 13.6 4.6 12.9C9.5 11.2 14.5 7 21 5.1Q27 3.4 31.5 4.3Q34.5 5 38 9.4L46 10.6Q50.5 11.1 52.6 10.4Q56.2 9.6 58 11.8Q59.8 13.6 59.8 15.6V17.2Q59.8 19 58 19H53.8A4.8 4.8 0 0 0 44.2 19H20.8A4.8 4.8 0 0 0 11.2 19Z" />
              <path d="M18.4 10.2C21.4 7.8 25.2 6.2 29.6 6.1Q33.2 6.2 35.8 9.7Z" />
              <path d="M29.2 6.2V9.8" />
              <path d="M37.9 9.9V16.4" />
              <path d="M54 10.3Q56.9 10.2 58 12.1" />
              <g className="laadauto-wiel">
                <circle cx="16" cy="19" r="4.2" />
                <circle cx="16" cy="19" r="1.2" />
                <path d="M16 14.8v3M16 20.2v3M11.8 19h3M17.2 19h3" />
              </g>
              <g className="laadauto-wiel">
                <circle cx="49" cy="19" r="4.2" />
                <circle cx="49" cy="19" r="1.2" />
                <path d="M49 14.8v3M49 20.2v3M44.8 19h3M50.2 19h3" />
              </g>
            </svg>
          </div>
          <p className="text-sm text-ink-muted" role="status">
            {/* De merken wisselen elkaar af met een korte cross-fade (1 december 2026, op verzoek).
                Pure CSS, zodat het ook loopt voordat de JavaScript geladen is: alle regels staan
                op dezelfde plek in één gridcel, elk met een eigen vertraging (`.laadtekst`). */}
            <span className="sr-only">Dashboard laden…</span>
            <span className="laadtekst grid justify-items-center" aria-hidden="true">
              {LAADMERKEN.map((merk, i) => (
                <span
                  key={merk}
                  className="col-start-1 row-start-1 whitespace-nowrap"
                  style={{ animationDelay: `${i * LAADTEKST_STAP}s` }}
                >
                  {merk} data laden…
                </span>
              ))}
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
