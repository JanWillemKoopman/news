"use client";

import type { ReactNode } from "react";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import {
  benchmarkOordeel,
  benchmarkSchaal,
  formatWaarde,
  vergelijkingVerschil,
  type BenchmarkOordeel,
} from "@/lib/marketingAnalyse/rekenen";
import type { Kerncijfer } from "@/lib/marketingAnalyse/types";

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
export function cijferInfo(c: Kerncijfer): ReactNode | null {
  const b = c.benchmark;
  const oordeel = b ? benchmarkOordeel(c.waarde, b) : null;
  const verschil = c.vergelijking ? vergelijkingVerschil(c.waarde, c.vergelijking, c.eenheid) : null;
  if (!oordeel && !c.vergelijking && !c.toelichting) return null;

  const schaal = b && typeof c.waarde === "number" ? benchmarkSchaal(c.waarde, b) : null;
  const stijl = oordeel ? OORDEEL[oordeel] : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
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
        <div className={stijl ? "border-t border-line-soft pt-3" : ""}>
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
      {c.toelichting && (
        <div className={stijl || c.vergelijking ? "border-t border-line-soft pt-3" : ""}>
          <p className="leading-snug text-ink-muted">{c.toelichting}</p>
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
export function MetInfo({ cijfer, children, className = "" }: { cijfer: Kerncijfer; children: ReactNode; className?: string }) {
  const info = cijferInfo(cijfer);
  if (!info) return <div className={className}>{children}</div>;
  return (
    <HoverKaart titel={cijfer.label} kaart={info} className={className}>
      {children}
    </HoverKaart>
  );
}
