"use client";

import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import { weeknummer, type Korrel, type TijdPunt } from "@/lib/selligentMail/berekening";
import { getal, kortDatum, procent, STATISTIEKEN, type StatistiekId } from "./opmaak";

const KORRELS: { id: Korrel; label: string }[] = [
  { id: "dag", label: "Dag" },
  { id: "week", label: "Week" },
  { id: "maand", label: "Maand" },
];

const MAAND_KORT = new Intl.DateTimeFormat("nl-NL", { month: "short", timeZone: "UTC" });
const MAAND_LANG = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" });
const DAG_LANG = new Intl.DateTimeFormat("nl-NL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function datum(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** Het label onder de as. */
function asLabel(p: TijdPunt, metJaar: boolean): string {
  if (p.korrel === "dag") return kortDatum(p.start);
  if (p.korrel === "week") return `wk ${weeknummer(p.start).week}`;
  const maand = MAAND_KORT.format(datum(p.start)).replace(".", "");
  return metJaar ? `${maand} '${p.start.slice(2, 4)}` : maand;
}

/** De kop van de tooltip. */
function tipKop(p: TijdPunt): string {
  if (p.korrel === "dag") return DAG_LANG.format(datum(p.start));
  if (p.korrel === "week") return `Week ${weeknummer(p.start).week} · ${kortDatum(p.start)} – ${kortDatum(p.eind)}`;
  const m = MAAND_LANG.format(datum(p.start));
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/**
 * Verzonden mails per dag, week of maand (staven) met de gekozen ratio als lijn op de
 * rechteras. Standaard per maand; de knopjes rechtsboven zetten hem op dag of week. Een vak
 * dat maar half in de gekozen periode valt (de lopende maand, of een maand waarin de periode
 * begint) tekent lichter, met een zin eronder.
 *
 * De staven zijn het volume, de lijn het resultaat; samen laten ze zien of een drukke week
 * ook een goede week was. De lijn kies je met de tegels erboven. Een week zonder mail heeft
 * geen ratio en breekt de lijn niet (`connectNulls`): een gat in het resultaat is daar geen
 * informatie, de lege staaf is dat al.
 */
/** Onder dit aantal verzonden mails in een vak tekenen we geen ratio. */
const MINIMUM_VOOR_LIJN = 100;

export default function MailTijdGrafiek({
  punten,
  korrel,
  onKorrel,
  lijn,
}: {
  punten: TijdPunt[];
  korrel: Korrel;
  onKorrel: (k: Korrel) => void;
  lijn: StatistiekId;
}) {
  const kleuren = useGrafiekKleuren();
  const statistiek = STATISTIEKEN.find((s) => s.id === lijn)!;
  const metLijn = statistiek.soort === "ratio";
  const metJaar = new Set(punten.map((p) => p.start.slice(0, 4))).size > 1;
  const data = punten.map((w) => ({
    ...w,
    label: asLabel(w, metJaar),
    // Een week met een handvol verzendingen geeft een ratio die alle kanten op schiet.
    lijn: metLijn && w.verzonden >= MINIMUM_VOOR_LIJN ? statistiek.waarde(w) : null,
  }));
  const staafKleur = kleuren.categorieen[0];
  const lijnKleur = kleuren.categorieen[1 % kleuren.categorieen.length];

  return (
    <section className="kaart-omlijst rounded-panel border border-line bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="label-theme text-label text-ink-faint">
            Verzonden e-mails per {korrel === "dag" ? "dag" : korrel === "week" ? "week" : "maand"}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Staven: verzonden mails.{" "}
            {metLijn
              ? `Lijn: ${statistiek.label} (alleen waar minstens ${MINIMUM_VOOR_LIJN} mails verzonden zijn). Klik op een andere tegel hierboven om de lijn te wisselen.`
              : "Klik op een ratio hierboven om die als lijn toe te voegen."}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
        <div className="flex rounded-control border border-line p-0.5">
          {KORRELS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => onKorrel(k.id)}
              aria-pressed={k.id === korrel}
              className={`whitespace-nowrap rounded-control px-2.5 py-1 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
                k.id === korrel
                  ? "bg-primary text-on-primary vdu:bg-ink vdu:text-card"
                  : "text-ink-muted hover:bg-surface vdu:hover:text-ink"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-meta text-ink-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: staafKleur }} />
            Verzonden
          </span>
          {metLijn && (
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4" style={{ background: lijnKleur }} />
              {statistiek.label}
            </span>
          )}
        </div>
        </div>
      </div>

      {data.length === 0 ? (
        <p className="mt-6 text-sm text-ink-muted">Geen verzendingen in deze selectie.</p>
      ) : (
        <div className="mt-4 h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={kleuren.raster} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
                tickLine={false}
                axisLine={{ stroke: kleuren.raster }}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis
                yAxisId="aantal"
                tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v: number) => getal(v)}
              />
              {metLijn && (
                <YAxis
                  yAxisId="ratio"
                  orientation="right"
                  tick={{ fontSize: AS_GROOTTE, fill: kleuren.as }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => procent(v, (statistiek.cijfers ?? 1) - 1)}
                />
              )}
              <Tooltip
                cursor={{ fill: kleuren.raster, opacity: 0.4 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const w = payload[0].payload as TijdPunt;
                  return (
                    <div className="rounded-card border border-line bg-card px-3 py-2 text-sm shadow-dropdown">
                      <p className="font-medium text-ink">{tipKop(w)}</p>
                      {!w.volledig && (
                        <p className="text-meta text-ink-faint">Valt maar deels in de gekozen periode</p>
                      )}
                      <p className="mt-1 text-ink-muted">
                        {getal(w.verzonden)} verzonden · {getal(w.mails)}{" "}
                        {w.mails === 1 ? "mail" : "mails"}
                      </p>
                      <p className="text-ink-muted">
                        Open rate {procent(w.openRatio)} · CTR {procent(w.ctr, 2)} · CTOR{" "}
                        {procent(w.ctor)}
                      </p>
                      {w.afmeldSignaal !== null && (
                        <p className="text-ink-muted">
                          Afmeldsignaal {procent(w.afmeldSignaal, 2)}
                          {w.afmelders !== null && ` · ${getal(w.afmelders)} afmelders`}
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Bar
                yAxisId="aantal"
                dataKey="verzonden"
                fill={staafKleur}
                radius={[Math.min(kleuren.staafradius, 4), Math.min(kleuren.staafradius, 4), 0, 0]}
                maxBarSize={korrel === "maand" ? 56 : 36}
              >
                {data.map((p) => (
                  <Cell key={p.start} fillOpacity={p.volledig ? 1 : 0.45} />
                ))}
              </Bar>
              {metLijn && (
                <Line
                  yAxisId="ratio"
                  dataKey="lijn"
                  type={kleuren.lijnvorm}
                  stroke={lijnKleur}
                  strokeWidth={kleuren.lijndikte}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: kleuren.vlak }}
                  connectNulls
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {data.some((p) => !p.volledig) && (
        <p className="mt-2 text-meta text-ink-faint">
          Lichtere staven vallen maar deels in de gekozen periode, bijvoorbeeld de lopende{" "}
          {korrel === "maand" ? "maand" : korrel === "week" ? "week" : "dag"}. Vergelijk ze niet een op een met de rest.
        </p>
      )}
    </section>
  );
}
