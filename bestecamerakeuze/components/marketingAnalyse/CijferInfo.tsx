"use client";

import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import {
  benchmarkOordeel,
  benchmarkSchaal,
  formatWaarde,
  vergelijkingVerschil,
  type BenchmarkOordeel,
} from "@/lib/marketingAnalyse/rekenen";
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
 * De verdiepende informatie bij een scorekaartje (30 november 2026, op verzoek): met de muis erover staat er of het cijfer
 * goed is of niet, waarmee het vergeleken is, waar het op de schaal van soortgelijke campagnes staat en hoe het zich
 * verhoudt tot de periode ervoor of het doel. Alleen waar de analyse daar iets over zegt; een kaartje zonder benchmark,
 * vergelijking of toelichting krijgt geen hover.
 */

const OORDEEL: Record<BenchmarkOordeel, { kop: string; tekst: string; kleur: string; stip: string; uitleg: string }> = {
  beter: {
    kop: "Goed",
    tekst: "Beter dan de meeste vergelijkbare campagnes",
    kleur: "text-positive",
    stip: "bg-positive",
    uitleg: "Dit cijfer zit in de beste kwart van de vergelijking. Hier hoef je niets aan te doen; onderzoek eerder wat er werkt, zodat je het kunt herhalen.",
  },
  gemiddeld: {
    kop: "Gemiddeld",
    tekst: "Zoals de meeste vergelijkbare campagnes",
    kleur: "text-ink",
    stip: "bg-ink-muted",
    uitleg: "Dit cijfer zit in de middelste helft van de vergelijking: gebruikelijk, geen probleem en geen uitblinker.",
  },
  slechter: {
    kop: "Aandachtspunt",
    tekst: "Slechter dan de meeste vergelijkbare campagnes",
    kleur: "text-negative",
    stip: "bg-negative",
    uitleg: "Dit cijfer zit in de zwakste kwart van de vergelijking. Hier valt winst te halen; kijk bij Verbeteren en aanpassen wat de analyse adviseert.",
  },
};

/** De volledige uitleg bij één kerncijfer; null als er niets te vertellen valt. */
export function cijferInfo(c: Kerncijfer, bron: StapBron | null = null): ReactNode | null {
  const b = c.benchmark;
  const verdelingen = uitsplitsingenVan(c, bron);
  const verloop = verloopVan(c, bron);
  const oordeel = b ? benchmarkOordeel(c.waarde, b) : null;
  const verschil = c.vergelijking ? vergelijkingVerschil(c.waarde, c.vergelijking, c.eenheid) : null;
  if (!oordeel && !c.vergelijking && !c.toelichting && verdelingen.length === 0 && !verloop) return null;

  const schaal = b && typeof c.waarde === "number" ? benchmarkSchaal(c.waarde, b) : null;
  const stijl = oordeel ? OORDEEL[oordeel] : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      {c.toelichting && (
        <div>
          <p className="font-sans-w7 font-bold text-ink">Wat telt mee</p>
          <p className="mt-1 leading-snug text-ink-muted">{c.toelichting}</p>
        </div>
      )}
      {stijl && b && (
        <div>
          <p className={`flex items-center gap-2 font-sans-w7 font-bold ${stijl.kleur}`}>
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${stijl.stip}`} />
            {stijl.kop}
          </p>
          <p className="mt-1 leading-snug text-ink">{stijl.tekst}.</p>
          {schaal && (
            <div className="mt-3">
              <div className="relative h-2 rounded-pill bg-surface" aria-hidden="true">
                <div className="absolute inset-y-0 rounded-pill bg-ink/15" style={{ left: `${schaal.bandVan}%`, width: `${schaal.bandTot - schaal.bandVan}%` }} />
                <div className="absolute -bottom-0.5 -top-0.5 w-px bg-ink/45" style={{ left: `${schaal.mediaan}%` }} />
                <div className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${stijl.stip}`} style={{ left: `${schaal.waarde}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-meta text-ink-faint">
                <span>{b.hogerIsBeter === false ? "duurder" : "lager"}</span>
                <span>{b.hogerIsBeter === false ? "goedkoper" : "hoger"}</span>
              </div>
            </div>
          )}
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-meta">
            <dt className="text-ink-muted">Dit cijfer</dt>
            <dd className="text-right font-semibold tabular-nums text-ink">{formatWaarde(c.waarde, c.eenheid)}</dd>
            <dt className="text-ink-muted">Mediaan</dt>
            <dd className="text-right tabular-nums text-ink">{formatWaarde(b.mediaan, c.eenheid)}</dd>
            <dt className="text-ink-muted">Middelste helft</dt>
            <dd className="text-right tabular-nums text-ink">
              {formatWaarde(b.p25, c.eenheid)} – {formatWaarde(b.p75, c.eenheid)}
            </dd>
          </dl>
          <p className="mt-2 text-meta leading-snug text-ink-muted">{stijl.uitleg}</p>
          <p className="mt-1 text-meta leading-snug text-ink-faint">
            Vergeleken met {b.groep} ({b.aantal} vergelijkbare){b.hogerIsBeter === false ? "; bij dit cijfer is lager beter" : ""}.
          </p>
        </div>
      )}
      {c.vergelijking && (
        <div className={stijl || c.toelichting ? "border-t border-line-soft pt-3" : ""}>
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
  const o = cijfer.benchmark ? benchmarkOordeel(cijfer.waarde, cijfer.benchmark) : null;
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
  const info = cijferInfo(cijfer, bron);
  if (!info) return <div className={className} style={style}>{children}</div>;
  return (
    <HoverKaart titel={cijfer.label} kaart={info} className={className} style={style}>
      {children}
    </HoverKaart>
  );
}
