"use client";

import { useEffect, useMemo, useState } from "react";
import { IconArrowLeft, IconArrowRight } from "@/components/icons";
import { SkeletTabel } from "@/components/Skelet";
import { TITLES } from "@/components/AppShell";
import {
  duurTekst,
  klokTijd,
  subtabbladNaam,
  totaalPerPagina,
  vandaag,
  verschuifDag,
  type Bezoek,
} from "@/lib/activiteit/weergave";

type Gebruiker = { id: string; email: string; naam: string | null };
type Antwoord = { gebruikers: Gebruiker[]; bezoeken: Bezoek[]; analyseNamen: Record<string, string> };

const DAG = new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function dagTitel(datum: string): string {
  const [j, m, d] = datum.split("-").map(Number);
  return DAG.format(new Date(j, m - 1, d));
}

function paginaNaam(pagina: string): string {
  return (TITLES as Record<string, { title: string } | undefined>)[pagina]?.title ?? pagina;
}

function naamVan(g: Gebruiker): string {
  return g.naam?.trim() || g.email;
}

/**
 * Activiteit (alleen de eigenaar, 7 december 2026): vink een of meer gebruikers aan, kies een dag
 * en zie per gebruiker de tijdlijn (begin, eind, pagina, tabblad, actieve tijd) en de tijd per
 * pagina. Gegevens uit `/api/activiteit`; zie `lib/activiteit/bezoek.ts` voor wat er gemeten wordt.
 */
export default function Activiteit() {
  const [datum, setDatum] = useState(() => vandaag());
  const [gekozen, setGekozen] = useState<string[]>([]);
  const [antwoord, setAntwoord] = useState<Antwoord | null>(null);
  const [laden, setLaden] = useState(true);
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    let actueel = true;
    setLaden(true);
    setFout(null);
    const params = new URLSearchParams({ datum, gebruikers: gekozen.join(",") });
    fetch(`/api/activiteit?${params}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.fout ?? "Kon de activiteit niet ophalen.");
        if (actueel) setAntwoord(j as Antwoord);
      })
      .catch((e) => actueel && setFout(e instanceof Error ? e.message : "Kon de activiteit niet ophalen."))
      .finally(() => actueel && setLaden(false));
    return () => {
      actueel = false;
    };
  }, [datum, gekozen]);

  const gebruikers = antwoord?.gebruikers ?? [];
  const isVandaag = datum === vandaag();

  function wissel(id: string) {
    setGekozen((eerder) => (eerder.includes(id) ? eerder.filter((x) => x !== id) : [...eerder, id]));
  }

  return (
    <div className="flex items-start gap-6">
      {/* Links: de gebruikers om aan te vinken. */}
      <aside className="w-64 shrink-0 overflow-hidden rounded-panel border border-line bg-card">
        <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <span className="text-label font-medium text-ink-muted">Gebruikers</span>
          {gekozen.length > 0 && (
            <button
              type="button"
              onClick={() => setGekozen([])}
              className="text-meta text-ink-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Wis keuze
            </button>
          )}
        </div>
        <ul className="max-h-[70vh] overflow-y-auto py-1">
          {antwoord === null && laden && (
            <li className="px-4 py-3 text-sm text-ink-faint">Gebruikers laden…</li>
          )}
          {gebruikers.map((g) => (
            <li key={g.id}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-2 text-sm text-ink hover:bg-surface">
                <input
                  type="checkbox"
                  checked={gekozen.includes(g.id)}
                  onChange={() => wissel(g.id)}
                  className="mt-0.5 h-4 w-4 accent-[var(--color-ink)]"
                />
                <span className="min-w-0">
                  <span className="block truncate">{naamVan(g)}</span>
                  {g.naam && <span className="block truncate text-meta text-ink-faint">{g.email}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </aside>

      {/* Rechts: dag kiezen en de tijdlijn. */}
      <section className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDatum((d) => verschuifDag(d, -1))}
            aria-label="Vorige dag"
            data-tip="Vorige dag"
            className="rounded-control border border-line bg-card p-2 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
          >
            <IconArrowLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={datum}
            max={vandaag()}
            onChange={(e) => e.target.value && setDatum(e.target.value)}
            aria-label="Dag"
            className="rounded-control border border-line bg-card px-3 py-1.5 text-sm text-ink focus:border-primary focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setDatum((d) => verschuifDag(d, 1))}
            disabled={isVandaag}
            aria-label="Volgende dag"
            data-tip="Volgende dag"
            className="rounded-control border border-line bg-card p-2 text-ink-muted transition-colors hover:border-ink/40 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconArrowRight className="h-4 w-4" />
          </button>
          {!isVandaag && (
            <button
              type="button"
              onClick={() => setDatum(vandaag())}
              className="rounded-button border border-line bg-card px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
            >
              Vandaag
            </button>
          )}
          <span className="ml-2 text-sm text-ink-muted first-letter:uppercase">{dagTitel(datum)}</span>
        </div>

        {fout && (
          <p className="mb-4 rounded-card border border-orange bg-card px-3 py-2 text-sm text-orange-dark">{fout}</p>
        )}

        {gekozen.length === 0 ? (
          <p className="rounded-panel border border-line bg-card px-5 py-6 text-sm text-ink-muted">
            Vink links een of meer gebruikers aan om te zien welke pagina&apos;s ze op deze dag bekeken. Alleen
            actieve tijd telt: het dashboard in beeld en in de laatste vijf minuten muis of toetsenbord gebruikt.
            Gegevens blijven 90 dagen bewaard.
          </p>
        ) : laden && !antwoord?.bezoeken.length ? (
          <SkeletTabel rijen={6} kolommen={5} />
        ) : (
          <div className="flex flex-col gap-6">
            {gekozen
              .map((id) => gebruikers.find((g) => g.id === id))
              .filter((g): g is Gebruiker => Boolean(g))
              .map((g) => (
                <GebruikerDag
                  key={g.id}
                  gebruiker={g}
                  bezoeken={(antwoord?.bezoeken ?? []).filter((b) => b.gebruikerId === g.id)}
                  analyseNamen={antwoord?.analyseNamen ?? {}}
                />
              ))}
          </div>
        )}
      </section>
    </div>
  );
}

function GebruikerDag({
  gebruiker,
  bezoeken,
  analyseNamen,
}: {
  gebruiker: Gebruiker;
  bezoeken: Bezoek[];
  analyseNamen: Record<string, string>;
}) {
  const totaal = bezoeken.reduce((som, b) => som + b.actieveSeconden, 0);
  const perPagina = useMemo(() => totaalPerPagina(bezoeken, analyseNamen), [bezoeken, analyseNamen]);

  return (
    <article className="overflow-hidden rounded-panel border border-line bg-card">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
        <h2 className="text-base font-semibold text-ink">{naamVan(gebruiker)}</h2>
        <p className="text-sm text-ink-muted">
          {bezoeken.length === 0
            ? "Geen activiteit op deze dag"
            : `${duurTekst(totaal)} actief, van ${klokTijd(bezoeken[0].begonnenOp)} tot ${klokTijd(
                bezoeken.reduce((laatst, b) => (b.laatstActiefOp > laatst ? b.laatstActiefOp : laatst), bezoeken[0].laatstActiefOp),
              )}`}
        </p>
      </header>

      {bezoeken.length > 0 && (
        <div className="grid grid-cols-1 gap-0 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {/* Tijdlijn */}
          <div className="xl:border-r xl:border-line">
            <h3 className="px-5 pt-4 text-label font-medium text-ink-muted">Tijdlijn</h3>
            <table className="mt-2 w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-label text-ink-muted">
                  <th className="border-b border-line px-5 py-2 font-medium">Begin</th>
                  <th className="border-b border-line px-3 py-2 font-medium">Eind</th>
                  <th className="border-b border-line px-3 py-2 font-medium">Pagina</th>
                  <th className="border-b border-line px-3 py-2 font-medium">Tabblad</th>
                  <th className="border-b border-line px-5 py-2 text-right font-medium">Actief</th>
                </tr>
              </thead>
              <tbody>
                {bezoeken.map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap border-b border-line-soft px-5 py-2 text-ink">{klokTijd(b.begonnenOp)}</td>
                    <td className="whitespace-nowrap border-b border-line-soft px-3 py-2 text-ink-muted">
                      {klokTijd(b.laatstActiefOp)}
                    </td>
                    <td className="border-b border-line-soft px-3 py-2 text-ink">{paginaNaam(b.pagina)}</td>
                    <td className="border-b border-line-soft px-3 py-2 text-ink-muted">
                      {subtabbladNaam(b.pagina, b.details, analyseNamen) ?? "—"}
                    </td>
                    <td className="whitespace-nowrap border-b border-line-soft px-5 py-2 text-right text-ink">
                      {duurTekst(b.actieveSeconden)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Per pagina */}
          <div>
            <h3 className="px-5 pt-4 text-label font-medium text-ink-muted">Tijd per pagina</h3>
            <table className="mt-2 w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-label text-ink-muted">
                  <th className="border-b border-line px-5 py-2 font-medium">Pagina en tabblad</th>
                  <th className="border-b border-line px-3 py-2 text-right font-medium">Bezoeken</th>
                  <th className="border-b border-line px-5 py-2 text-right font-medium">Actief</th>
                </tr>
              </thead>
              <tbody>
                {perPagina.map((p) => (
                  <tr key={`${p.pagina}-${p.subtabblad ?? ""}`}>
                    <td className="border-b border-line-soft px-5 py-2">
                      <span className="text-ink">{paginaNaam(p.pagina)}</span>
                      {p.subtabblad && <span className="block text-meta text-ink-muted">{p.subtabblad}</span>}
                    </td>
                    <td className="border-b border-line-soft px-3 py-2 text-right text-ink-muted">{p.bezoeken}</td>
                    <td className="whitespace-nowrap border-b border-line-soft px-5 py-2 text-right">
                      <span className="text-ink">{duurTekst(p.seconden)}</span>
                      <span className="ml-2 inline-block h-1.5 w-16 overflow-hidden rounded-pill bg-line-soft align-middle">
                        <span
                          className="block h-full rounded-pill bg-ink/60"
                          style={{ width: `${totaal > 0 ? Math.max(4, (p.seconden / totaal) * 100) : 0}%` }}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </article>
  );
}
