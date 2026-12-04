"use client";

import { benchmarkOordeel, benchmarkSchaal, BENCHMARK_MIN_AANTAL, formatWaarde, type BenchmarkOordeel } from "@/lib/marketingAnalyse/rekenen";
import type { Eenheid, KerncijferBenchmark } from "@/lib/marketingAnalyse/types";

/**
 * Het benchmarkdeel van een hover, overal in het dashboard hetzelfde (plan benchmark-cijfers-plan.md §7; besluit van de
 * eigenaar 4 december 2026): altijd de cijfers van de vergelijking mét het aantal campagnes, posts of pagina's; een
 * oordeel (Goed, Gemiddeld, Aandachtspunt) alleen vanaf 5 items en alleen in de hover, nooit in de tabelcel.
 */

export const OORDEEL: Record<BenchmarkOordeel, { kop: string; tekst: string; kleur: string; stip: string; uitleg: string }> = {
  beter: {
    kop: "Goed",
    tekst: "Beter dan de meeste vergelijkbare",
    kleur: "text-positive",
    stip: "bg-positive",
    uitleg: "Dit cijfer zit in de beste kwart van de vergelijking. Hier hoef je niets aan te doen; onderzoek eerder wat er werkt, zodat je het kunt herhalen.",
  },
  gemiddeld: {
    kop: "Gemiddeld",
    tekst: "Zoals de meeste vergelijkbare",
    kleur: "text-ink",
    stip: "bg-ink-muted",
    uitleg: "Dit cijfer zit in de middelste helft van de vergelijking: gebruikelijk, geen probleem en geen uitblinker.",
  },
  slechter: {
    kop: "Aandachtspunt",
    tekst: "Slechter dan de meeste vergelijkbare",
    kleur: "text-negative",
    stip: "bg-negative",
    uitleg: "Dit cijfer zit in de zwakste kwart van de vergelijking. Hier valt winst te halen.",
  },
};

/** "18 organische posts" staat al in de groep; een oudere groep zonder aantal krijgt het erachter. */
function groepMetAantal(b: KerncijferBenchmark): string {
  return /^(maar )?\d/.test(b.groep) ? b.groep : `${b.groep} (${b.aantal} vergelijkbare)`;
}

export interface BenchmarkBlokProps {
  waarde: number | string | null | undefined;
  eenheid: Eenheid;
  benchmark: KerncijferBenchmark | null;
  /** Als er geen benchmark is: waarom niet ("Geen vergelijkbare actiecampagnes van PGZ op Meta …"). Zonder tekst: niets. */
  geenTekst?: string | null;
  /** Deze regel zelf is te klein om te beoordelen (onder de drempel van de benchmark): cijfers wel, oordeel niet. */
  drempelTekst?: string | null;
  /** Uitleg bij het oordeel tonen (op de resultatenpagina's wel, in een smalle tabelhover niet). */
  metUitleg?: boolean;
}

export default function BenchmarkBlok({ waarde, eenheid, benchmark: b, geenTekst, drempelTekst, metUitleg = true }: BenchmarkBlokProps) {
  if (!b) {
    if (!geenTekst) return null;
    return (
      <div>
        <p className="font-sans-w7 font-bold text-ink">Benchmark</p>
        <p className="mt-1 text-meta leading-snug text-ink-muted">{geenTekst}</p>
      </div>
    );
  }
  const oordeel = drempelTekst ? null : benchmarkOordeel(waarde, b);
  const stijl = oordeel ? OORDEEL[oordeel] : null;
  const schaal = typeof waarde === "number" && Number.isFinite(waarde) ? benchmarkSchaal(waarde, b) : null;
  const waaromGeenOordeel = stijl
    ? null
    : drempelTekst
      ? `Geen oordeel: de benchmark telt alleen ${drempelTekst}, en deze regel valt daaronder.`
      : b.zonderOordeel
        ? "Geen oordeel: bij dit cijfer is hoger niet beter of slechter."
        : b.aantal < BENCHMARK_MIN_AANTAL
          ? `Geen oordeel: pas vanaf ${BENCHMARK_MIN_AANTAL} vergelijkbare is er genoeg om te zeggen of dit goed is.`
          : null;
  const lager = b.hogerIsBeter === false;

  return (
    <div>
      {stijl ? (
        <>
          <p className={`flex items-center gap-2 font-sans-w7 font-bold ${stijl.kleur}`}>
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${stijl.stip}`} />
            {stijl.kop}
          </p>
          <p className="mt-1 leading-snug text-ink">{stijl.tekst}.</p>
        </>
      ) : (
        <p className="font-sans-w7 font-bold text-ink">Benchmark</p>
      )}
      {schaal && b.aantal > 1 && (
        <div className="mt-3">
          <div className="relative h-2 rounded-pill bg-surface" aria-hidden="true">
            <div className="absolute inset-y-0 rounded-pill bg-ink/15" style={{ left: `${schaal.bandVan}%`, width: `${Math.max(schaal.bandTot - schaal.bandVan, 1)}%` }} />
            <div className="absolute -bottom-0.5 -top-0.5 w-px bg-ink/45" style={{ left: `${schaal.mediaan}%` }} />
            <div
              className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${stijl?.stip ?? "bg-ink"}`}
              style={{ left: `${schaal.waarde}%` }}
            />
          </div>
          {!b.zonderOordeel && (
            <div className="mt-1.5 flex justify-between text-meta text-ink-faint">
              <span>{lager ? "duurder" : "lager"}</span>
              <span>{lager ? "goedkoper" : "hoger"}</span>
            </div>
          )}
        </div>
      )}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-meta">
        <dt className="text-ink-muted">Dit cijfer</dt>
        <dd className="text-right font-semibold tabular-nums text-ink">{formatWaarde(waarde, eenheid)}</dd>
        <dt className="text-ink-muted">{b.aantal === 1 ? "De vergelijkbare" : "Mediaan"}</dt>
        <dd className="text-right tabular-nums text-ink">{formatWaarde(b.mediaan, eenheid)}</dd>
        {b.aantal >= 3 && (
          <>
            <dt className="text-ink-muted">Middelste helft</dt>
            <dd className="text-right tabular-nums text-ink">
              {formatWaarde(b.p25, eenheid)} – {formatWaarde(b.p75, eenheid)}
            </dd>
          </>
        )}
        {b.aantal >= 2 && b.min !== undefined && b.max !== undefined && (
          <>
            <dt className="text-ink-muted">Laagste – hoogste</dt>
            <dd className="text-right tabular-nums text-ink">
              {formatWaarde(b.min, eenheid)} – {formatWaarde(b.max, eenheid)}
            </dd>
          </>
        )}
      </dl>
      {stijl && metUitleg && <p className="mt-2 text-meta leading-snug text-ink-muted">{stijl.uitleg}</p>}
      {waaromGeenOordeel && <p className="mt-2 text-meta leading-snug text-ink-muted">{waaromGeenOordeel}</p>}
      <p className="mt-1 text-meta leading-snug text-ink-faint">
        Vergeleken met {groepMetAantal(b)}
        {b.periode ? `, ${b.periode}` : ""}
        {lager && !b.zonderOordeel ? "; bij dit cijfer is lager beter" : ""}.
      </p>
    </div>
  );
}

export interface BenchmarkRegel {
  label: string;
  waarde: number | null;
  eenheid: Eenheid;
  benchmark: KerncijferBenchmark | null;
  geenTekst?: string | null;
}

/**
 * Compacte variant voor een hover met meerdere platforms (CTR per platform): per regel het cijfer, de mediaan met de
 * middelste helft, de groep met het aantal en, vanaf 5 vergelijkbare, het oordeel in één woord.
 */
export function BenchmarkRegels({ regels }: { regels: BenchmarkRegel[] }) {
  const zichtbaar = regels.filter((r) => r.benchmark || r.geenTekst);
  if (zichtbaar.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2.5">
      {zichtbaar.map((r) => {
        const b = r.benchmark;
        const o = b ? benchmarkOordeel(r.waarde, b) : null;
        const s = o ? OORDEEL[o] : null;
        return (
          <li key={r.label} className="text-meta">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm text-ink">{r.label}</span>
              <span className="shrink-0 tabular-nums text-sm font-medium text-ink">
                {formatWaarde(r.waarde, r.eenheid)}
                {s && <span className={`ml-2 font-semibold ${s.kleur}`}>{s.kop}</span>}
              </span>
            </div>
            {b ? (
              <p className="leading-snug text-ink-muted">
                {b.aantal === 1 ? "De vergelijkbare" : "Mediaan"} {formatWaarde(b.mediaan, r.eenheid)}
                {b.aantal >= 3 ? ` · middelste helft ${formatWaarde(b.p25, r.eenheid)} – ${formatWaarde(b.p75, r.eenheid)}` : ""}
                <span className="text-ink-faint">
                  {" "}
                  · {groepMetAantal(b)}
                  {b.periode ? `, ${b.periode}` : ""}
                  {!s && !b.zonderOordeel && b.aantal < BENCHMARK_MIN_AANTAL ? " (te weinig voor een oordeel)" : ""}
                </span>
              </p>
            ) : (
              <p className="leading-snug text-ink-faint">{r.geenTekst}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
