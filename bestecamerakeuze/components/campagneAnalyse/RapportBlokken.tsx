"use client";

import { IconArrowRight } from "@/components/icons";
import { navigeerIntern } from "@/lib/interneNavigatie";
import { rapportBlokken, type RapportIcoon } from "@/lib/campagneAnalyseRapporten";
import type { MaOpzet, MaOverzichtRegel } from "@/lib/marketingAnalyse/types";

/**
 * Vijf blokken naast elkaar boven de tabel op Campagne analyse (1 december 2026, op verzoek): de
 * maatwerk rapportages, zonder cijfers. Titel, de periode van de laatste analyse en "Naar analyse".
 * Een blok zonder analyse staat er wel, zonder link, met "Binnenkort beschikbaar" in fel oranje. Los van de
 * filters: de blokken gaan niet over de campagnes in de tabel. Welke opzet bij welk blok hoort en hoe
 * de periode wordt bepaald: `lib/campagneAnalyseRapporten.ts`.
 */
export default function RapportBlokken({
  regels,
  opzetten,
}: {
  regels: readonly MaOverzichtRegel[];
  opzetten: readonly MaOpzet[];
}) {
  const blokken = rapportBlokken(regels, opzetten);
  return (
    <div className="grid grid-cols-5 gap-4">
      {blokken.map((b) => {
        const inhoud = (
          <>
            <AchtergrondIcoon soort={b.icoon} />
            <span className="relative text-base font-semibold leading-snug text-ink">{b.titel}</span>
            {b.campagneId ? (
              <>
                <span className="relative mt-1 text-sm text-ink-muted">{b.label}</span>
                <span className="relative mt-auto inline-flex items-center gap-1.5 pt-4 text-meta font-medium text-ink-faint">
                  Naar analyse
                  <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-[var(--duur-snel)] ease-merk group-hover:translate-x-0.5" />
                </span>
              </>
            ) : (
              // Op verzoek in fel oranje (de merkkleur, niet orange-dark), ook al is oranje elders één accent.
              <span className="relative mt-1 text-sm font-semibold text-orange">Binnenkort beschikbaar</span>
            )}
          </>
        );
        const vorm =
          "group relative flex min-h-[132px] flex-col overflow-hidden rounded-card border border-line bg-card px-5 py-4 shadow-subtle";
        if (!b.campagneId) {
          return (
            <div key={b.sleutel} className={vorm}>
              {inhoud}
            </div>
          );
        }
        const href = `/?tab=marketing-analyse&analyse=${encodeURIComponent(b.campagneId)}`;
        return (
          <a
            key={b.sleutel}
            href={href}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              // Zonder herladen, net als de rijen in de tabel (lib/interneNavigatie.ts).
              navigeerIntern(href);
            }}
            className={`${vorm} transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink`}
          >
            {inhoud}
          </a>
        );
      })}
    </div>
  );
}

/**
 * Een groot lijnicoon rechtsonder in het blok, bijna doorzichtig: herkenbaar onderwerp zonder dat het
 * opvalt. Dunne lijn in de inktkleur (`currentColor`), dus hij wisselt mee met elk theme.
 */
function AchtergrondIcoon({ soort }: { soort: RapportIcoon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-5 -right-4 h-32 w-32 text-ink opacity-[0.07] [&_*]:[vector-effect:non-scaling-stroke]"
    >
      {soort === "kwartaal" && (
        // Een cirkel met één kwart uitgelicht.
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 3.5V12h8.5" />
          <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" strokeWidth={3} />
        </>
      )}
      {soort === "maand" && (
        // Een maandkalender met dagen.
        <>
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" />
          <path d="M7.5 13h1M11.5 13h1M15.5 13h1M7.5 16.5h1M11.5 16.5h1" />
        </>
      )}
      {soort === "hrm" && (
        // Twee mensen.
        <>
          <path d="M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19" />
          <circle cx="9.5" cy="8" r="3" />
          <path d="M20 19v-1.5a3.5 3.5 0 0 0-2.6-3.4" />
          <path d="M15.5 5.2a3 3 0 0 1 0 5.6" />
        </>
      )}
      {soort === "email" && (
        // Een envelop.
        <>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
          <path d="M4.5 7.5 12 13l7.5-5.5" />
        </>
      )}
      {soort === "seo" && (
        // Een vergrootglas met een wereldbol erin: gevonden worden in zoekmachines en AI.
        <>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M4 10.5h13M10.5 4c1.6 1.8 2.4 4 2.4 6.5s-.8 4.7-2.4 6.5c-1.6-1.8-2.4-4-2.4-6.5S8.9 5.8 10.5 4Z" />
          <path d="m15.4 15.4 5 5" />
        </>
      )}
    </svg>
  );
}
