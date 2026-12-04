"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import BenchmarkBlok, { OORDEEL } from "@/components/benchmarks/BenchmarkBlok";
import { useBenchmarks } from "@/components/benchmarks/useBenchmarks";
import { metricUitLabel, parseMetric } from "@/lib/benchmarks/koppeling";
import type { Soort } from "@/lib/benchmarks/indeling";
import { hoverBenchmark, type HoverBenchmark } from "@/lib/benchmarks/zoeken";
import { benchmarkOordeel, formatWaarde, vergelijkingVerschil } from "@/lib/marketingAnalyse/rekenen";
import { uitsplitsingenVan, verloopVan, type StapBron, type Uitsplitsing, type Verloop } from "@/lib/marketingAnalyse/cijferUitsplitsing";
import type { Kerncijfer } from "@/lib/marketingAnalyse/types";

/** De data en grafieken van de stap waarin een kaartje staat: daaruit haalt de hover de uitsplitsing en het verloop. */
const StapBronContext = createContext<StapBron | null>(null);
export const StapBronProvider = StapBronContext.Provider;

function UitsplitsingBlok({ u }: { u: Uitsplitsing }) {
  const max = Math.max(...u.rijen.map((r) => r.waarde), 0);
  return (
    <div>
      <p className="font-sans-w7 font-bold text-ink">{u.titel}</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {u.rijen.map((r) => (
          <li key={r.label} className="text-meta">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-ink">{r.label}</span>
              <span className="shrink-0 tabular-nums text-ink">
                <span className="font-semibold">{formatWaarde(r.waarde, u.eenheid)}</span>
                {r.aandeel !== null && <span className="ml-1.5 text-ink-muted">{formatWaarde(r.aandeel, "procent")}</span>}
              </span>
            </div>
            <div className="mt-0.5 h-1 rounded-pill bg-surface" aria-hidden="true">
              <div className="h-full rounded-pill bg-ink/35" style={{ width: `${max > 0 ? Math.max(2, (r.waarde / max) * 100) : 0}%` } as CSSProperties} />
            </div>
          </li>
        ))}
      </ul>
      {u.meer > 0 && <p className="mt-1.5 text-meta text-ink-faint">en nog {u.meer} andere</p>}
    </div>
  );
}

function VerloopBlok({ v }: { v: Verloop }) {
  const waarden = v.punten.map((p) => p.waarde).filter((w): w is number => typeof w === "number");
  const max = Math.max(...waarden, 0);
  const hoog = v.punten.reduce((a, p) => ((p.waarde ?? -Infinity) > (a.waarde ?? -Infinity) ? p : a), v.punten[0]);
  const laag = v.punten.reduce((a, p) => ((p.waarde ?? Infinity) < (a.waarde ?? Infinity) ? p : a), v.punten[0]);
  return (
    <div>
      <p className="font-sans-w7 font-bold text-ink">Verloop</p>
      <div className="mt-2 flex h-10 items-end gap-0.5" aria-hidden="true">
        {v.punten.map((p, i) => (
          <div key={i} className="min-w-0 flex-1 rounded-t-sm bg-ink/35" style={{ height: `${p.waarde === null || max <= 0 ? 0 : Math.max(4, (p.waarde / max) * 100)}%` }} />
        ))}
      </div>
      <p className="mt-1.5 text-meta leading-snug text-ink-muted">
        Hoogst in {hoog.label} ({formatWaarde(hoog.waarde, v.eenheid)}), laagst in {laag.label} ({formatWaarde(laag.waarde, v.eenheid)}), over {v.punten.length} perioden.
      </p>
    </div>
  );
}

/**
 * Bij welk bedrijf en welke soort campagne de kerncijfers van deze pagina horen, voor de benchmarks uit de tabel
 * (4 december 2026). Een kerncijfer met eigen `bedrijf` of `soort` gaat voor.
 */
export interface BenchmarkAnalyse {
  bedrijf: string | null;
  soort: Soort;
}
const BenchmarkAnalyseContext = createContext<BenchmarkAnalyse | null>(null);
export const BenchmarkAnalyseProvider = BenchmarkAnalyseContext.Provider;
export function useBenchmarkAnalyse(): BenchmarkAnalyse | null {
  return useContext(BenchmarkAnalyseContext);
}

/**
 * De benchmark van een kerncijfer: eerst uit de benchmarktabel (via `metric`, of bij oudere analyses het label), anders
 * wat de analyse zelf meegaf. `geenTekst` als er in de tabel niets vergelijkbaars is.
 */
export function useBenchmarkVoor(c: Kerncijfer): HoverBenchmark {
  const tabel = useBenchmarks();
  const analyse = useContext(BenchmarkAnalyseContext);
  const eigen: HoverBenchmark = { benchmark: c.benchmark ?? null, geenTekst: null };
  if (!tabel || typeof c.waarde !== "number") return eigen;
  const m = parseMetric(c.metric) ?? metricUitLabel(c.label);
  const bedrijf = c.bedrijf ?? analyse?.bedrijf ?? null;
  const soort = (c.soort as Soort | undefined) ?? analyse?.soort;
  if (!m || !bedrijf || !soort) return eigen;
  const hb = hoverBenchmark(tabel.index, tabel.bronnen, { bedrijf, bron: m.bron, soort, subtype: c.subtype ?? "", metric: m.metric });
  if (hb.benchmark) return hb;
  return c.benchmark ? eigen : hb;
}

/**
 * De verdiepende informatie bij een scorekaartje (30 november 2026, op verzoek): met de muis erover staat er of het cijfer
 * goed is of niet, waarmee het vergeleken is, waar het op de schaal van soortgelijke campagnes staat en hoe het zich
 * verhoudt tot de periode ervoor of het doel. Sinds 4 december 2026 staat de benchmark er altijd, met het aantal
 * vergelijkbare; een oordeel pas vanaf 5 (`BenchmarkBlok`). Een kaartje zonder iets te vertellen krijgt geen hover.
 */

/** De volledige uitleg bij één kerncijfer; null als er niets te vertellen valt. */
export function cijferInfo(c: Kerncijfer, bron: StapBron | null = null, geenTekst: string | null = null): ReactNode | null {
  const b = c.benchmark;
  const verdelingen = uitsplitsingenVan(c, bron);
  const verloop = verloopVan(c, bron);
  const verschil = c.vergelijking ? vergelijkingVerschil(c.waarde, c.vergelijking, c.eenheid) : null;
  const metBenchmark = !!b || !!geenTekst;
  if (!metBenchmark && !c.vergelijking && !c.toelichting && verdelingen.length === 0 && !verloop) return null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      {c.toelichting && (
        <div>
          <p className="font-sans-w7 font-bold text-ink">Wat telt mee</p>
          <p className="mt-1 leading-snug text-ink-muted">{c.toelichting}</p>
        </div>
      )}
      {metBenchmark && (
        <div className={c.toelichting ? "border-t border-line-soft pt-3" : ""}>
          <BenchmarkBlok waarde={c.waarde} eenheid={c.eenheid} benchmark={b ?? null} geenTekst={geenTekst} />
        </div>
      )}
      {c.vergelijking && (
        <div className={metBenchmark || c.toelichting ? "border-t border-line-soft pt-3" : ""}>
          <p className="font-sans-w7 font-bold text-ink">Tegenover {c.vergelijking.label.toLowerCase()}</p>
          <p className="mt-1 leading-snug text-ink-muted">
            {formatWaarde(c.waarde, c.eenheid)} nu, {formatWaarde(c.vergelijking.waarde, c.eenheid)} {c.vergelijking.label.toLowerCase()}
            {verschil ? (
              <>
                {" "}
                (<span className={`font-semibold ${verschil.oordeel === "gunstig" ? "text-positive" : verschil.oordeel === "ongunstig" ? "text-negative" : "text-ink"}`}>{verschil.tekst === "gelijk" ? "gelijk" : verschil.tekst}</span>
                {verschil.oordeel === "gunstig" ? ", gunstig" : verschil.oordeel === "ongunstig" ? ", ongunstig" : ""})
              </>
            ) : null}
            .
          </p>
        </div>
      )}
      {verdelingen.map((u, i) => (
        <div key={i} className="border-t border-line-soft pt-3">
          <UitsplitsingBlok u={u} />
        </div>
      ))}
      {verloop && (
        <div className="border-t border-line-soft pt-3">
          <VerloopBlok v={verloop} />
        </div>
      )}
    </div>
  );
}

/** Het kleine oordeel onder een kaartje: een stip en één woord, de rest staat in de hover. */
export function OordeelRegel({ cijfer }: { cijfer: Kerncijfer }) {
  const { benchmark } = useBenchmarkVoor(cijfer);
  const o = benchmark ? benchmarkOordeel(cijfer.waarde, benchmark) : null;
  if (!o) return null;
  const s = OORDEEL[o];
  return (
    <p className={`mt-1.5 flex items-center gap-1.5 text-meta font-semibold ${s.kleur}`}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${s.stip}`} />
      {s.kop}
    </p>
  );
}

/** Een kaartje met de hover erbij als er iets te vertellen is. */
export function MetInfo({ cijfer, children, className = "", style }: { cijfer: Kerncijfer; children: ReactNode; className?: string; style?: CSSProperties }) {
  const bron = useContext(StapBronContext);
  const hb = useBenchmarkVoor(cijfer);
  const info = cijferInfo(hb.benchmark ? { ...cijfer, benchmark: hb.benchmark } : cijfer, bron, hb.geenTekst);
  if (!info) return <div className={className} style={style}>{children}</div>;
  return (
    <HoverKaart titel={cijfer.label} kaart={info} className={className} style={style}>
      {children}
    </HoverKaart>
  );
}
