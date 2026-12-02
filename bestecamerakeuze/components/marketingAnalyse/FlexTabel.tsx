"use client";

import { periodeCel, weekLang } from "@/lib/marketingAnalyse/periodeLabels";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconArrowDown, IconArrowUp, IconChevronUpDown, IconKolomKeuze } from "@/components/icons";
import { formatWaarde } from "@/lib/marketingAnalyse/rekenen";
import { groepeer, leesKeuze, sorteer, standaardKeuze, type Keuze, type Sortering } from "@/lib/marketingAnalyse/stapTabel";
import type { DataSet } from "@/lib/marketingAnalyse/types";

/**
 * De flexibele tabel onder de grafiek op een stap van een Campagne analyse (30 november 2026, op verzoek): de lezer kiest
 * zelf de dimensies (waarop gegroepeerd wordt) en de metrics (de kolommen). Eén tabel, geen schakelaar tussen vaste
 * tabellen; staan er meer datasets (bijvoorbeeld per bron), dan kies je die bovenaan. De keuze onthoudt de browser per stap.
 */

const SHOW = 12;

/** Een knop met een uitklaplijst van vinkjes. */
function Kiezer({
  label,
  opties,
  gekozen,
  onChange,
  min = 0,
}: {
  label: string;
  opties: { id: string; label: string }[];
  gekozen: string[];
  onChange: (ids: string[]) => void;
  min?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const klik = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const toets = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", klik);
    document.addEventListener("keydown", toets);
    return () => {
      document.removeEventListener("mousedown", klik);
      document.removeEventListener("keydown", toets);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        aria-haspopup="true"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-control border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] hover:border-ink-faint hover:text-ink"
      >
        <IconKolomKeuze className="h-4 w-4" />
        {label}
        <span className="tabular-nums text-ink-faint">{gekozen.length}/{opties.length}</span>
      </button>
      {open && (
        <div role="group" aria-label={label} className="absolute left-0 top-full z-30 mt-2 max-h-[340px] w-[260px] overflow-y-auto rounded-card border border-line bg-card p-2 shadow-dropdown">
          {opties.map((o) => {
            const aan = gekozen.includes(o.id);
            const vast = aan && gekozen.length <= min;
            return (
              <label key={o.id} className={`flex items-center gap-2.5 rounded-control px-2 py-1.5 text-sm ${vast ? "cursor-not-allowed text-ink-muted" : "cursor-pointer text-ink hover:bg-surface"}`}>
                <input
                  type="checkbox"
                  checked={aan}
                  disabled={vast}
                  onChange={() => onChange(aan ? gekozen.filter((x) => x !== o.id) : [...gekozen, o.id])}
                  className="h-4 w-4 shrink-0 accent-ink"
                />
                <span className="min-w-0 truncate">{o.label}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function FlexTabel({ datasets, opslagSleutel }: { datasets: DataSet[]; opslagSleutel: string }) {
  const [dsIndex, setDsIndex] = useState(0);
  const ds = datasets[Math.min(dsIndex, datasets.length - 1)];
  const sleutel = `analyse-tabel:${opslagSleutel}:${ds.titel ?? dsIndex}`;
  const [keuze, setKeuze] = useState<Keuze>(() => standaardKeuze(ds));
  const [sortering, setSortering] = useState<Sortering>(null);
  const [alles, setAlles] = useState(false);

  // De keuze per stap en dataset; pas na het laden uit de opslag, want de server rendert de standaard.
  useEffect(() => {
    try {
      setKeuze(leesKeuze(window.localStorage.getItem(sleutel), ds));
    } catch {
      setKeuze(standaardKeuze(ds));
    }
    setSortering(null);
    setAlles(false);
  }, [sleutel, ds]);

  function kies(k: Keuze) {
    setKeuze(k);
    try {
      window.localStorage.setItem(sleutel, JSON.stringify(k));
    } catch {
      // Niet te bewaren: de keuze geldt dan tot herladen.
    }
  }

  const afwijkend = JSON.stringify(keuze) !== JSON.stringify(standaardKeuze(ds));
  const dims = useMemo(() => ds.dimensies.filter((d) => keuze.dimensies.includes(d.id)), [ds, keuze.dimensies]);
  const metrics = useMemo(() => ds.metrics.filter((m) => keuze.metrics.includes(m.id)), [ds, keuze.metrics]);
  const { rijen, totaal } = useMemo(() => groepeer(ds, keuze), [ds, keuze]);
  // Standaard: de eerste metric aflopend, zodat het belangrijkste bovenaan staat.
  const effectief: Sortering = sortering ?? (metrics[0] ? { id: metrics[0].id, richting: "af" } : null);
  const gesorteerd = useMemo(() => sorteer(rijen, dims, effectief), [rijen, dims, effectief]);
  const getoond = alles ? gesorteerd : gesorteerd.slice(0, SHOW);

  function klikKop(id: string) {
    setSortering((s) => {
      const nu = s ?? effectief;
      return nu?.id === id ? { id, richting: nu.richting === "af" ? "op" : "af" } : { id, richting: id.startsWith("dim:") ? "op" : "af" };
    });
  }
  const kopTeken = (id: string) =>
    effectief?.id === id ? effectief.richting === "af" ? <IconArrowDown className="h-3 w-3" /> : <IconArrowUp className="h-3 w-3" /> : <IconChevronUpDown className="h-3 w-3 opacity-40" />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Kiezer label="Groeperen op" opties={ds.dimensies} gekozen={keuze.dimensies} onChange={(d) => kies({ ...keuze, dimensies: ds.dimensies.map((x) => x.id).filter((id) => d.includes(id)) })} />
          <Kiezer label="Kolommen" opties={ds.metrics} gekozen={keuze.metrics} min={1} onChange={(m) => kies({ ...keuze, metrics: ds.metrics.map((x) => x.id).filter((id) => m.includes(id)) })} />
          {afwijkend && (
            <button
              type="button"
              onClick={() => kies(standaardKeuze(ds))}
              className="px-2 text-meta font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Herstellen
            </button>
          )}
        </div>
        {datasets.length > 1 && (
          <div role="tablist" aria-label="Kies de gegevens" className="flex flex-wrap items-center gap-0.5 rounded-control bg-surface p-0.5">
            {datasets.map((d, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === dsIndex}
                onClick={() => setDsIndex(i)}
                className={`rounded-[8px] px-3 py-1 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
                  i === dsIndex ? "bg-card font-medium text-ink shadow-subtle vdu:bg-ink vdu:text-card" : "text-ink-muted hover:text-ink"
                }`}
              >
                {(d.titel ?? `Gegevens ${i + 1}`).replace(/\s*\(.*\)\s*$/, "")}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto rounded-card border border-line bg-card">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr className="bg-surface-tint">
              {dims.length === 0 && <th className="border-b border-line px-4 py-3 text-meta font-semibold text-ink-muted">Totaal</th>}
              {dims.map((d) => (
                <th key={d.id} className="border-b border-line px-4 py-3 text-meta font-semibold text-ink-muted">
                  <button type="button" onClick={() => klikKop(`dim:${d.id}`)} className="inline-flex items-center gap-1 hover:text-ink">
                    {d.label}
                    {kopTeken(`dim:${d.id}`)}
                  </button>
                </th>
              ))}
              {metrics.map((m) => (
                <th key={m.id} className="whitespace-nowrap border-b border-line px-4 py-3 text-right text-meta font-semibold text-ink-muted">
                  <button type="button" onClick={() => klikKop(m.id)} className="inline-flex items-center gap-1 hover:text-ink">
                    {m.label}
                    {kopTeken(m.id)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {getoond.map((r) => (
              <tr key={r.sleutel}>
                {dims.length === 0 && <td className="border-b border-line-soft px-4 py-2.5 text-ink">Alle rijen</td>}
                {r.dims.map((w, i) => {
                  // Sinds 2 december 2026: een week als weeknummer ("wk 48", de dagen in de tooltip), een maand bij naam.
                  const d = dims[i];
                  const periode = w ? periodeCel(d?.id === "week" ? "week" : (d?.label ?? ""), w) : null;
                  return (
                    <td key={i} className="border-b border-line-soft px-4 py-2.5 text-ink" data-tip={periode && /^wk /.test(periode) ? weekLang(w) : undefined}>
                      {periode ?? (w || "—")}
                    </td>
                  );
                })}
                {metrics.map((m) => (
                  <td key={m.id} className="whitespace-nowrap border-b border-line-soft px-4 py-2.5 text-right tabular-nums text-ink">
                    {formatWaarde(r.waarden[m.id] ?? null, m.eenheid)}
                  </td>
                ))}
              </tr>
            ))}
            {dims.length > 0 && (
              <tr className="bg-surface-tint font-semibold">
                <td colSpan={dims.length} className="px-4 py-2.5 text-ink">
                  Totaal
                </td>
                {metrics.map((m) => (
                  <td key={m.id} className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-ink">
                    {formatWaarde(totaal[m.id] ?? null, m.eenheid)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {gesorteerd.length > SHOW && (
        <button type="button" onClick={() => setAlles((x) => !x)} className="mt-3 text-sm font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline">
          {alles ? "Toon minder" : `Toon alle ${gesorteerd.length} regels`}
        </button>
      )}
    </div>
  );
}
