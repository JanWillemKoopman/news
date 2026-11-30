"use client";

import { useEffect, useMemo, useState } from "react";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import { datumKort, formatWaarde } from "@/lib/marketingAnalyse/rekenen";
import { METRICS, type MetricId } from "@/lib/totaaloverzicht/definities";
import { totaalkaart, type BedrijfCijfer, type Overzicht, type Totaalkaart } from "@/lib/totaaloverzicht/rekenen";

/**
 * De drie totaalkaarten op Campagne analyse (30 november 2026, op verzoek): totale uitgaven, totaal aantal leads en
 * onbetaalde social impressies, over alle bedrijven en los van de campagnes in de tabel eronder (de filters hebben er
 * geen invloed op). Elke kaart toont het jaar tot nu toe (YTD), het verschil met dezelfde periode vorig jaar en het
 * verschil tussen de laatste vier weken en de vier weken ervoor; met de muis erop staat de verdeling per bedrijf.
 * De cijfers komen uit `lib/totaaloverzicht/`, wekelijks bijgewerkt.
 */

const procent = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${new Intl.NumberFormat("nl-NL", { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }).format(Math.abs(n))}%`;

/** De kleur van een verschil: bij uitgaven geen oordeel (meer geld is niet slecht of goed), anders hoger = groen. */
function kleur(metric: MetricId, n: number | null): string {
  if (n === null || metric === "uitgaven" || Math.abs(n) < 0.05) return "text-ink-muted";
  return n > 0 ? "text-positive" : "text-negative";
}

function Verschil({ metric, waarde, tekst }: { metric: MetricId; waarde: number | null; tekst: string }) {
  return (
    <p className="flex items-baseline gap-1.5 text-meta">
      <span className={`min-w-[44px] font-sans-w7 font-bold tabular-nums ${waarde === null ? "text-ink-faint" : kleur(metric, waarde)}`}>
        {waarde === null ? "n.v.t." : procent(waarde)}
      </span>
      <span className="text-ink-muted">{tekst}</span>
    </p>
  );
}

function Verdeling({ kaart, eenheid, jaar }: { kaart: Totaalkaart; eenheid: "euro" | "aantal"; jaar: number }) {
  const rijen = kaart.perBedrijf.filter((b) => b.ytd !== null && b.ytd > 0);
  const totaal = kaart.totaal.ytd ?? 0;
  if (rijen.length === 0) return <p className="text-sm text-ink-muted">Geen cijfers per bedrijf.</p>;
  return (
    <div>
      <ul className="flex flex-col gap-3">
        {rijen.map((b: BedrijfCijfer) => (
          <li key={b.sleutel}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm text-ink">{b.naam}</span>
              <span className="shrink-0 font-sans-w7 text-sm font-bold tabular-nums text-ink">{formatWaarde(b.ytd, eenheid)}</span>
            </div>
            <div className="mt-1 h-1 rounded-pill bg-progress-track">
              <div className="h-full rounded-pill bg-progress-fill" style={{ width: `${totaal > 0 ? Math.min(100, ((b.ytd ?? 0) / totaal) * 100) : 0}%` }} />
            </div>
            <p className="mt-1 text-meta text-ink-muted">
              <span className={b.ytdVerschil === null ? "" : kleur(kaart.metric, b.ytdVerschil)}>{b.ytdVerschil === null ? "n.v.t." : procent(b.ytdVerschil)}</span> t.o.v. {jaar - 1}
              {" · "}
              <span className={b.vierVerschil === null ? "" : kleur(kaart.metric, b.vierVerschil)}>{b.vierVerschil === null ? "n.v.t." : procent(b.vierVerschil)}</span> laatste 4 weken
            </p>
          </li>
        ))}
      </ul>
      {kaart.vergelijkDeel && (
        <p className="mt-3 border-t border-line-soft pt-2 text-meta text-ink-faint">
          Het verschil met {jaar - 1} gaat over {kaart.vergelijkDeel.met} van de {kaart.vergelijkDeel.van} bedrijven: van de andere zijn geen cijfers uit {jaar - 1}.
        </p>
      )}
    </div>
  );
}

export default function Totaalkaarten() {
  const [overzicht, setOverzicht] = useState<Overzicht | null | undefined>(undefined);
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    let actief = true;
    fetch("/api/totaaloverzicht")
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { overzicht?: Overzicht | null; fout?: string };
        if (!res.ok) throw new Error(data.fout ?? "Kon de totalen niet laden.");
        if (actief) setOverzicht(data.overzicht ?? null);
      })
      .catch((err) => actief && setFout(err instanceof Error ? err.message : String(err)));
    return () => {
      actief = false;
    };
  }, []);

  const jaar = useMemo(() => {
    const jaren = Object.keys(overzicht?.jaren ?? {}).map(Number).filter((n) => Number.isFinite(n));
    return jaren.length > 0 ? Math.max(...jaren) : new Date().getFullYear();
  }, [overzicht]);

  if (fout) return <p className="rounded-card border border-line bg-card px-5 py-3 text-sm text-ink-muted">{fout}</p>;
  if (overzicht === undefined) {
    return (
      <div className="grid grid-cols-3 gap-4" aria-hidden="true">
        {METRICS.map((m) => (
          <div key={m.id} className="h-[148px] rounded-card border border-line bg-card" />
        ))}
      </div>
    );
  }
  if (overzicht === null) {
    return (
      <p className="rounded-card border border-dashed border-line bg-card px-5 py-4 text-sm text-ink-muted">
        De totalen over alle bedrijven zijn nog niet opgehaald. Dat gebeurt elke zondag; de eerste keer kan een beheerder het starten via /api/totaaloverzicht/bijwerken.
      </p>
    );
  }

  return (
    <section aria-label="Totalen over alle bedrijven" className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-4">
        {METRICS.map((m) => {
          const kaart = totaalkaart(overzicht, m.id, jaar);
          const inhoud = (
            <div className="h-full rounded-card border border-line bg-card px-6 py-5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-ink-muted" data-tip={m.uitleg}>
                  {m.label}
                </p>
                <p className="text-meta text-ink-faint">{kaart?.tot ? `YTD · t/m ${datumKort(kaart.tot)}` : "YTD"}</p>
              </div>
              <p className="mt-2 font-sans-w7 text-[30px] font-bold leading-none tabular-nums text-ink">
                {kaart?.totaal.ytd == null ? <span className="text-ink-faint">—</span> : formatWaarde(kaart.totaal.ytd, m.eenheid)}
              </p>
              {kaart ? (
                <div className="mt-4 flex flex-col gap-1.5">
                  <Verschil metric={m.id} waarde={kaart.totaal.ytdVerschil} tekst={`YTD t.o.v. dezelfde periode in ${jaar - 1}`} />
                  <Verschil metric={m.id} waarde={kaart.totaal.vierVerschil} tekst="laatste 4 weken t.o.v. de 4 weken ervoor" />
                </div>
              ) : (
                <p className="mt-4 text-meta text-ink-muted">Nog geen cijfers.</p>
              )}
            </div>
          );
          return kaart ? (
            <HoverKaart key={m.id} titel={`${m.label} per bedrijf (YTD)`} kaart={<Verdeling kaart={kaart} eenheid={m.eenheid} jaar={jaar} />} className="h-full">
              {inhoud}
            </HoverKaart>
          ) : (
            <div key={m.id} className="h-full">
              {inhoud}
            </div>
          );
        })}
      </div>
      {overzicht.fouten.length > 0 && (
        <p className="text-meta text-ink-faint" data-tip={overzicht.fouten.join("\n")}>
          Bij de laatste bijwerking ging {overzicht.fouten.length === 1 ? "één onderdeel" : `${overzicht.fouten.length} onderdelen`} niet goed; de cijfers hierboven kunnen daardoor onvolledig zijn.
        </p>
      )}
    </section>
  );
}
