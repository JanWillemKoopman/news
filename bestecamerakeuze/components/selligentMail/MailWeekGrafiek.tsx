"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import { plusDagen, type WeekPunt } from "@/lib/selligentMail/berekening";
import { getal, kortDatum, procent, STATISTIEKEN, type StatistiekId } from "./opmaak";

/**
 * Verzonden mails per week (staven) met de gekozen ratio als lijn op de rechteras.
 *
 * De staven zijn het volume, de lijn het resultaat; samen laten ze zien of een drukke week
 * ook een goede week was. De lijn kies je met de tegels erboven. Een week zonder mail heeft
 * geen ratio en breekt de lijn niet (`connectNulls`): een gat in het resultaat is daar geen
 * informatie, de lege staaf is dat al.
 */
/** Onder dit aantal verzonden mails in een week tekenen we geen ratio. */
const MINIMUM_VOOR_LIJN = 100;

export default function MailWeekGrafiek({
  weken,
  lijn,
}: {
  weken: WeekPunt[];
  lijn: StatistiekId;
}) {
  const kleuren = useGrafiekKleuren();
  const statistiek = STATISTIEKEN.find((s) => s.id === lijn)!;
  const metLijn = statistiek.soort === "ratio";
  const data = weken.map((w) => ({
    ...w,
    label: `wk ${w.week}`,
    // Een week met een handvol verzendingen geeft een ratio die alle kanten op schiet.
    lijn: metLijn && w.verzonden >= MINIMUM_VOOR_LIJN ? statistiek.waarde(w) : null,
  }));
  const staafKleur = kleuren.categorieen[0];
  const lijnKleur = kleuren.categorieen[1 % kleuren.categorieen.length];

  return (
    <section className="kaart-omlijst rounded-panel border border-line bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="label-theme text-label text-ink-faint">Verzonden e-mails per week</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Staven: verzonden mails.{" "}
            {metLijn
              ? `Lijn: ${statistiek.label} per week (alleen weken met minstens ${MINIMUM_VOOR_LIJN} verzonden). Klik op een andere tegel hierboven om de lijn te wisselen.`
              : "Klik op een ratio hierboven om die als lijn toe te voegen."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 text-meta text-ink-muted">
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
                  tickFormatter={(v: number) => procent(v, 0)}
                />
              )}
              <Tooltip
                cursor={{ fill: kleuren.raster, opacity: 0.4 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const w = payload[0].payload as WeekPunt;
                  return (
                    <div className="rounded-card border border-line bg-card px-3 py-2 text-sm shadow-dropdown">
                      <p className="font-medium text-ink">
                        Week {w.week} · {kortDatum(w.maandag)} – {kortDatum(plusDagen(w.maandag, 6))}
                      </p>
                      <p className="mt-1 text-ink-muted">
                        {getal(w.verzonden)} verzonden · {getal(w.mails)}{" "}
                        {w.mails === 1 ? "mail" : "mails"}
                      </p>
                      <p className="text-ink-muted">
                        Open rate {procent(w.openRatio)} · CTR {procent(w.ctr, 2)} · CTOR{" "}
                        {procent(w.ctor)}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                yAxisId="aantal"
                dataKey="verzonden"
                fill={staafKleur}
                radius={[Math.min(kleuren.staafradius, 4), Math.min(kleuren.staafradius, 4), 0, 0]}
                maxBarSize={36}
              />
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
    </section>
  );
}
