"use client";

import { kortGebeurtenisLabel } from "@/lib/marketingAnalyse/gebeurtenissen";
import { isDatum, isMaand, isWeekReeks, maandLang, maandNaam, weekKort, weekLang } from "@/lib/marketingAnalyse/periodeLabels";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import { formatWaarde } from "@/lib/marketingAnalyse/rekenen";
import type { Gebeurtenis, Grafiek } from "@/lib/marketingAnalyse/types";

/** Hoogstens zes reeksen: een zevende kleur bestaat niet in het palet (zie CLAUDE.md). */
const MAX_REEKSEN = 6;

const DAG_KORT = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Een label op de x-as. Sinds 2 december 2026 (verzoek van de eigenaar) overal weeknummers en maandnamen: een reeks
 * weken (maandagen, 7 dagen na elkaar) als "wk 48", een maand "2026-10" als "oktober" (vanaf negen maanden "okt"),
 * een losse dag als "1 okt". Andere labels blijven zoals ze zijn.
 */
function kortLabel(x: string, opties: { week: boolean; maanden: number }): string {
  if (isDatum(x)) return opties.week ? weekKort(x) : DAG_KORT.format(new Date(`${x}T00:00:00Z`)).replace(".", "");
  if (isMaand(x)) return maandNaam(x, opties.maanden > 8);
  return x;
}

/** Hetzelfde, maar voluit voor de tooltip: "Week 48 · 23–29 nov 2026" of "oktober 2026". */
function langLabel(x: string, opties: { week: boolean; maanden: number }): string {
  if (isMaand(x)) return maandLang(x);
  if (isDatum(x) && opties.week) return weekLang(x);
  return kortLabel(x, opties);
}

/**
 * H1: één vaste kleur per bedrijf, cluster en platform, in elke grafiek van elke analyse. Eerst
 * kreeg een reeks de kleur van zijn plek in de grafiek, waardoor oranje op één pagina "Google
 * Ads", "PGZ" en "Van den Udenhout" kon betekenen. De nummers wijzen in het palet van het theme
 * (`categorieen`), zodat het in elk theme klopt; plek 1 (oranje in de huisstijl) blijft vrij, want
 * oranje is ook "Aandacht". "Groep" en "Totaal" krijgen het neutrale grijs van de as.
 */
const VASTE_KLEUR: { patroon: RegExp; plek: number | "neutraal" }[] = [
  { patroon: /^(hele )?groep$|^totaal|^alle |^overig|^rest\b|^doel/i, plek: "neutraal" },
  { patroon: /udenhout|^vdu\b/i, plek: 0 },
  { patroon: /^pgz|pgz\.nl|porsche|bentley/i, plek: 4 },
  { patroon: /veloo/i, plek: 2 },
  // C5: platforms herkenbaar: Meta en Facebook blauw, Google groen, LinkedIn paars, Instagram rood,
  // e-mail goud. Eerst waren Meta goud en Google donkerrood, en dat rood las als "probleem".
  { patroon: /^meta|^facebook/i, plek: 0 },
  { patroon: /^google/i, plek: 2 },
  { patroon: /^linkedin/i, plek: 4 },
  { patroon: /^instagram/i, plek: 3 },
  { patroon: /^e-?mail/i, plek: 5 },
];

/** C12: de kleur van een platform of kanaal buiten een grafiek (het stipje in een tabel). */
export function vasteKleur(naam: string, palet: readonly string[]): string | null {
  const vast = VASTE_KLEUR.find((k) => k.patroon.test(naam.trim()));
  return vast && vast.plek !== "neutraal" ? palet[vast.plek % palet.length] : null;
}

const IS_DATUM = /^\d{4}-\d{2}-\d{2}$/;
const IS_MAAND = /^\d{4}-\d{2}$/;

/**
 * C3: op welk punt van de x-as een gebeurtenis valt: de week (of dag) waarin de datum valt, of de
 * maand. Valt hij buiten de grafiek, dan geen lijn.
 */
function puntVoor(x: string[], datum: string): string | null {
  if (x.length === 0) return null;
  if (IS_MAAND.test(x[0])) return x.find((m) => m === datum.slice(0, 7)) ?? null;
  if (!IS_DATUM.test(x[0])) return null;
  const voor = x.filter((d) => d <= datum);
  if (voor.length === 0) return null;
  const laatste = voor[voor.length - 1];
  const stap = x.length > 1 ? (Date.parse(x[1]) - Date.parse(x[0])) / 86_400_000 : 7;
  return (Date.parse(datum) - Date.parse(laatste)) / 86_400_000 < Math.max(1, stap) ? laatste : null;
}

/**
 * C17: zegt de voetnoot dat de eerste en/of laatste week (of maand) niet vol is? Dan krijgen die
 * staven een lichtere tint, zodat een halve week niet als een dip leest.
 */
function onvolledig(voetnoot: string | undefined): { eerste: boolean; laatste: boolean } {
  const v = voetnoot ?? "";
  if (!/niet vol|onvolledig|loopt t\/m|alleen \d/i.test(v)) return { eerste: false, laatste: false };
  const eerste = /eerste/i.test(v);
  const laatste = /laatste/i.test(v);
  return { eerste, laatste: laatste || (!eerste && /loopt t\/m/i.test(v)) };
}

function kleurVoor(naam: string, j: number, palet: readonly string[], neutraal: string, bezet: Set<number>): string {
  const vast = VASTE_KLEUR.find((k) => k.patroon.test(naam.trim()));
  if (vast) return vast.plek === "neutraal" ? neutraal : palet[vast.plek % palet.length];
  // Onbekende reeks: de eerste vrije plek, oranje (1) als laatste.
  const volgorde = [0, 2, 4, 5, 3, 1].filter((i) => !bezet.has(i));
  const plek = volgorde[j % Math.max(1, volgorde.length)] ?? j;
  return palet[plek % palet.length];
}

/** Vanaf zoveel punten worden staven gestapeld (H24): anders zijn het streepjes van een paar pixels. */
const STAPELEN_VANAF = 20;

/**
 * Een grafiek uit een analyse: lijn of staaf, één as (alle reeksen in dezelfde eenheid),
 * kleuren in vaste volgorde uit het palet van het theme. Eén reeks heeft geen legenda nodig:
 * de titel zegt wat het is.
 */
export default function AnalyseGrafiek({
  grafiek,
  gestapeld: stapel = false,
  gebeurtenissen = [],
}: {
  grafiek: Grafiek;
  gestapeld?: boolean;
  /** C3: momenten uit de campagne (roadshow, introductie) als verticale lijn met label. */
  gebeurtenissen?: Gebeurtenis[];
}) {
  const kleuren = useGrafiekKleuren();
  const reeksen = grafiek.reeksen.slice(0, MAX_REEKSEN);
  const data = grafiek.x.map((x, i) => {
    const punt: Record<string, string | number | null> = { x };
    reeksen.forEach((r, j) => {
      punt[`r${j}`] = r.waarden[i] ?? null;
    });
    return punt;
  });
  const metLegenda = reeksen.length > 1;
  const bezet = new Set(
    reeksen
      .map((r) => VASTE_KLEUR.find((k) => k.patroon.test(r.naam.trim()))?.plek)
      .filter((p): p is number => typeof p === "number"),
  );
  const kleur = reeksen.map((r, j) => kleurVoor(r.naam, j, kleuren.categorieen, kleuren.as, bezet));
  const gestapeld = grafiek.type === "staaf" && reeksen.length > 1 && (stapel || data.length >= STAPELEN_VANAF);

  // C3: gebeurtenissen die binnen de grafiek vallen, één lijn per punt (labels samengevoegd).
  const lijnen = new Map<string, string[]>();
  for (const g of gebeurtenissen) {
    const punt = puntVoor(grafiek.x, g.datum);
    if (punt) lijnen.set(punt, [...(lijnen.get(punt) ?? []), g.label]);
  }
  // Sinds 2 december 2026 levert de analyse veel meer gebeurtenissen: per punt het eerste label en "+n"
  // (de volledige lijst staat op de samenvatting, onder "Verloop per week").
  // Twee gebeurtenissen vlak na elkaar: het tweede label een regel lager, zodat ze niet in elkaar lopen.
  const gebeurtenisLijnen = [...lijnen.entries()].map(([x, labels], i) => (
    <ReferenceLine
      key={`g-${x}`}
      x={x}
      stroke={kleuren.as}
      strokeDasharray="3 3"
      strokeOpacity={0.7}
      label={{ value: kortGebeurtenisLabel(labels), position: "insideTopLeft", fontSize: 10, fill: kleuren.as, offset: 6, dy: (i % 2) * 13 }}
    />
  ));

  // C6: een reeks "Doel" is een grijze stippellijn, en waar een andere reeks hem haalt staat een stip.
  const doelIndex = reeksen.findIndex((r) => /^doel/i.test(r.naam.trim()));
  let doelGehaald: { x: string; y: number } | null = null;
  if (doelIndex >= 0) {
    for (let i = 0; i < data.length && !doelGehaald; i += 1) {
      const doel = reeksen[doelIndex].waarden[i];
      if (typeof doel !== "number") continue;
      const haalt = reeksen.some((r, j) => j !== doelIndex && typeof r.waarden[i] === "number" && (r.waarden[i] as number) >= doel);
      if (haalt) doelGehaald = { x: grafiek.x[i], y: doel };
    }
  }

  // C17: lichtere staven voor een onvolledige eerste of laatste week, en een grijs stipje op de
  // as voor een week zonder enige waarde (0), zodat "niets" niet als "geen data" leest.
  const datumAs = grafiek.x.length > 0 && (IS_DATUM.test(grafiek.x[0]) || IS_MAAND.test(grafiek.x[0]));
  const half = datumAs ? onvolledig(grafiek.voetnoot) : { eerste: false, laatste: false };
  const isHalf = (i: number) => (half.eerste && i === 0) || (half.laatste && i === data.length - 1);
  const nulPunten =
    grafiek.type === "staaf" && datumAs
      ? grafiek.x.filter((_, i) => reeksen.every((r) => r.waarden[i] === 0))
      : [];
  const as = { fontSize: AS_GROOTTE, fill: kleuren.as };
  const labelOpties = { week: isWeekReeks(grafiek.x), maanden: grafiek.x.length };
  const tooltip = (
    <Tooltip
      labelFormatter={(x) => langLabel(String(x), labelOpties)}
      formatter={(waarde, naam) => {
        const index = Number(String(naam).slice(1));
        return [formatWaarde(waarde as number | null, grafiek.eenheid), reeksen[index]?.naam ?? String(naam)];
      }}
      contentStyle={{ fontSize: 12, borderRadius: 8 }}
    />
  );
  const legenda = metLegenda ? (
    <Legend formatter={(naam) => reeksen[Number(String(naam).slice(1))]?.naam ?? naam} wrapperStyle={{ fontSize: 12 }} />
  ) : null;
  const assen = (
    <>
      <CartesianGrid stroke={kleuren.raster} vertical={false} />
      <XAxis dataKey="x" tick={as} tickFormatter={(x: string) => kortLabel(x, labelOpties)} tickLine={false} axisLine={{ stroke: kleuren.raster }} minTickGap={16} />
      <YAxis
        tick={as}
        tickLine={false}
        axisLine={false}
        width={64}
        tickFormatter={(v: number) => formatWaarde(v, grafiek.eenheid)}
      />
    </>
  );

  return (
    // H21: de figuur vult zijn kaart, zodat twee grafieken naast elkaar even hoog zijn; de
    // voetnoot staat onderaan.
    <figure className="flex h-full flex-col rounded-card border border-line-soft p-4">
      <figcaption className="mb-3 text-sm font-semibold text-ink">{grafiek.titel}</figcaption>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          {grafiek.type === "staaf" ? (
            <BarChart data={data} barGap={2} barCategoryGap={gestapeld ? "18%" : "10%"}>
              {assen}
              {tooltip}
              {legenda}
              {gebeurtenisLijnen}
              {reeksen.map((_, j) => (
                <Bar
                  key={j}
                  dataKey={`r${j}`}
                  fill={kleur[j]}
                  stackId={gestapeld ? "a" : undefined}
                  radius={gestapeld && j < reeksen.length - 1 ? 0 : [kleuren.staafradius, kleuren.staafradius, 0, 0]}
                  isAnimationActive={false}
                >
                  {(half.eerste || half.laatste) && data.map((_, i) => <Cell key={i} fillOpacity={isHalf(i) ? 0.4 : 1} />)}
                </Bar>
              ))}
              {nulPunten.map((x) => (
                <ReferenceDot key={`nul-${x}`} x={x} y={0} r={2.5} fill={kleuren.as} stroke="none" ifOverflow="visible" />
              ))}
            </BarChart>
          ) : (
            <LineChart data={data}>
              {assen}
              {tooltip}
              {legenda}
              {gebeurtenisLijnen}
              {reeksen.map((_, j) => (
                <Line
                  key={j}
                  dataKey={`r${j}`}
                  type={j === doelIndex ? "linear" : kleuren.lijnvorm}
                  stroke={kleur[j]}
                  strokeWidth={j === doelIndex ? 1.5 : kleuren.lijndikte}
                  strokeDasharray={j === doelIndex ? "6 4" : undefined}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
              {doelGehaald && (
                <ReferenceDot
                  x={doelGehaald.x}
                  y={doelGehaald.y}
                  r={5}
                  fill="var(--color-positive)"
                  stroke="var(--color-card)"
                  strokeWidth={2}
                  label={{ value: `doel gehaald · ${kortLabel(doelGehaald.x, labelOpties)}`, position: "left", fontSize: 11, fill: kleuren.as, offset: 10, dy: 14 }}
                />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {grafiek.voetnoot && <p className="mt-auto pt-2 text-meta text-ink-faint">{grafiek.voetnoot}</p>}
    </figure>
  );
}
