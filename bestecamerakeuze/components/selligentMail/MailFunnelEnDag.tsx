"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import type { Totaal, WeekdagPunt } from "@/lib/selligentMail/berekening";
import { getal, procent } from "./opmaak";

/**
 * Twee kaarten naast elkaar: de funnel van de selectie (waar haken ontvangers af) en de
 * prestatie per verzenddag (welke dag werkt het best).
 */
export default function MailFunnelEnDag({
  totaal,
  dagen,
}: {
  totaal: Totaal;
  dagen: WeekdagPunt[];
}) {
  return (
    <div className="grid grid-cols-2 gap-6">
      <Funnel totaal={totaal} />
      <PerDag dagen={dagen} />
    </div>
  );
}

/**
 * Registraties → verzonden → geopend → geklikt, elk als balk ten opzichte van de eerste.
 * Rechts het percentage ten opzichte van de stap ervoor: daar zie je waar het lekt.
 */
function Funnel({ totaal }: { totaal: Totaal }) {
  const kleuren = useGrafiekKleuren();
  const stappen = [
    { label: "Verzendregistraties", waarde: totaal.registraties, stap: null as string | null },
    { label: "Verzonden", waarde: totaal.verzonden, stap: "afgeleverd" },
    { label: "Unieke opens", waarde: totaal.uniekeOpens, stap: "opende" },
    { label: "Unieke klikken", waarde: totaal.uniekeKlikken, stap: "klikte" },
  ];
  const basis = stappen[0].waarde || 1;

  return (
    <section className="kaart-omlijst rounded-panel border border-line bg-card p-5 shadow-card">
      <h2 className="label-theme text-label text-ink-faint">Funnel</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Van verzendregistratie tot klik. Rechts het deel dat de volgende stap haalde.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        {stappen.map((s, i) => {
          const vorige = i > 0 ? stappen[i - 1].waarde : null;
          const aandeel = vorige ? s.waarde / vorige : null;
          return (
            <div key={s.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink">{s.label}</span>
                <span className="text-ink-muted">
                  <span className="font-sans-w7 font-semibold text-ink">{getal(s.waarde)}</span>
                  {s.stap && aandeel !== null && (
                    <span className="ml-2 inline-block w-28 text-right text-meta">
                      {procent(aandeel)} {s.stap}
                    </span>
                  )}
                  {!s.stap && <span className="ml-2 inline-block w-28" />}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-pill bg-surface">
                <div
                  className="h-full rounded-pill"
                  style={{
                    width: `${Math.max(0.5, (s.waarde / basis) * 100)}%`,
                    background: kleuren.categorieen[0],
                    opacity: 1 - i * 0.18,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-meta text-ink-faint">
        Totaal {getal(totaal.opens)} opens en {getal(totaal.klikken)} klikken; gemiddeld{" "}
        {totaal.klikkenPerKlikker === null
          ? "–"
          : totaal.klikkenPerKlikker.toLocaleString("nl-NL", { maximumFractionDigits: 1 })}{" "}
        klikken per klikker.
      </p>
    </section>
  );
}

/** Open rate en CTR per verzenddag. Het bestand heeft geen tijdstip, dus per uur kan niet. */
function PerDag({ dagen }: { dagen: WeekdagPunt[] }) {
  const kleuren = useGrafiekKleuren();
  const data = dagen.map((d) => ({ ...d, open: d.openRatio ?? 0, klik: d.ctr ?? 0 }));
  const kleurOpen = kleuren.context;
  const kleurKlik = kleuren.categorieen[0];

  return (
    <section className="kaart-omlijst rounded-panel border border-line bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="label-theme text-label text-ink-faint">Per verzenddag</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Open rate (linkeras) en CTR (rechteras) naar de dag waarop de mail verzonden is.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 text-meta text-ink-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: kleurOpen }} />
            Open rate
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: kleurKlik }} />
            CTR
          </span>
        </div>
      </div>
      <div className="mt-4 h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid stroke={kleuren.raster} vertical={false} />
            <XAxis
              dataKey="dag"
              tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
              tickLine={false}
              axisLine={{ stroke: kleuren.raster }}
            />
            <YAxis
              yAxisId="open"
              tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(v: number) => procent(v, 0)}
            />
            <YAxis
              yAxisId="klik"
              orientation="right"
              tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(v: number) => procent(v, 1)}
            />
            <Tooltip
              cursor={{ fill: kleuren.raster, opacity: 0.4 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as WeekdagPunt;
                return (
                  <div className="rounded-card border border-line bg-card px-3 py-2 text-sm shadow-dropdown">
                    <p className="font-medium text-ink">
                      {d.dag} · {getal(d.mails)} {d.mails === 1 ? "mail" : "mails"}
                    </p>
                    <p className="mt-1 text-ink-muted">{getal(d.verzonden)} verzonden</p>
                    <p className="text-ink-muted">
                      Open rate {procent(d.openRatio)} · CTR {procent(d.ctr, 2)}
                    </p>
                  </div>
                );
              }}
            />
            <Bar yAxisId="open" dataKey="open" fill={kleurOpen} radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar yAxisId="klik" dataKey="klik" fill={kleurKlik} radius={[3, 3, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-meta text-ink-faint">
        Een dag met weinig mails zegt weinig: kijk in de tooltip hoeveel mails erachter zitten.
      </p>
    </section>
  );
}
