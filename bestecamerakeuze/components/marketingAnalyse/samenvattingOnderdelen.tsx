"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Markdown from "@/components/chat/Markdown";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import { IconChevronDown, IconKolomKeuze } from "@/components/icons";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { datumKort, formatWaarde } from "@/lib/marketingAnalyse/rekenen";
import type { Verbeterpunt } from "@/lib/marketingAnalyse/terugblik";
import { korteWeek, type WeekGebeurtenissen } from "@/lib/marketingAnalyse/gebeurtenissen";
import { GEBEURTENIS_SOORT_NAAM, SAMENVATTING_ONDERDELEN, type Gebeurtenis, type MaActieKlaar, type MaResultaat } from "@/lib/marketingAnalyse/types";

/**
 * De bouwstenen van de samenvatting van een Campagne analyse (30 november 2026), gedeeld met de samenvatting van een
 * rapportage (1 december 2026) en de stappen, zodat ze er precies hetzelfde uitzien: de kop met het oranje streepje,
 * het navy conclusieblok, het mini grafiekje in een scorekaartje, de filterknop "Kaartjes", de staafgrafiek met twee
 * schalen, "Wat ging goed, wat kan beter" en "Verbeteren en aanpassen".
 */

export const KAART = "rounded-card border border-line bg-card";

/** Kop in de stijl van het voorbeeld: een klein oranje streepje, de titel en een regel uitleg. */
export function Kop({ titel, uitleg }: { titel: string; uitleg?: ReactNode }) {
  return (
    <div>
      <span aria-hidden="true" className="mb-2 block h-[3px] w-6 rounded-pill bg-orange" />
      <h2 className="font-sans-w7 text-lg font-bold text-ink">{titel}</h2>
      {uitleg && <p className="mt-1 max-w-[80ch] text-meta text-ink-muted">{uitleg}</p>}
    </div>
  );
}

/** Het navy conclusieblok over de volle breedte: een regel context, de titel, de conclusie en de toelichting. */
export function ConclusieBlok({ meta, titel, samenvatting }: { meta: string; titel: string; samenvatting: MaResultaat["samenvatting"] }) {
  const [toelichtingOpen, setToelichtingOpen] = useState(false);
  return (
    <section className="rounded-panel bg-brand px-9 py-8 text-on-primary">
      <p className="text-meta text-on-primary/70">{meta}</p>
      {/* De kleur staat inline: VDU V2 zet koppen in de inhoud op navy (globals.css), en dat wint van een klasse. */}
      <h1 className="mt-3 font-sans-w7 text-[34px] font-bold leading-tight" style={{ color: "var(--color-on-primary)" }}>
        {titel}
      </h1>
      {samenvatting.kop && <p className="mt-4 font-sans-w7 text-lg font-bold leading-snug text-on-primary">{samenvatting.kop}</p>}
      {samenvatting.onderdelen ? (
        // Vanaf 2 december 2026: vaste regels, elk met een eigen kop, in een vaste volgorde. Benchmark (sinds
        // 4 december 2026) ontbreekt bij oudere analyses en valt dan weg.
        <dl className="mt-4 grid grid-cols-[180px_1fr] gap-x-6 gap-y-2 text-sm leading-relaxed">
          {SAMENVATTING_ONDERDELEN.filter(({ sleutel }) => samenvatting.onderdelen![sleutel]).map(({ sleutel, naam }) => (
            <div key={sleutel} className="contents">
              <dt className="font-semibold text-on-primary/70">{naam}</dt>
              <dd className="text-on-primary/95">{samenvatting.onderdelen![sleutel]}</dd>
            </div>
          ))}
        </dl>
      ) : samenvatting.regels.length > 0 && (
        // Over de volle breedte, net als de vaste regels van een Campagne analyse (8 december 2026, op verzoek).
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-on-primary/90">
          {samenvatting.regels.map((regel, i) => (
            <li key={i}>{regel}</li>
          ))}
        </ul>
      )}
      {samenvatting.tekst && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setToelichtingOpen((x) => !x)}
            aria-expanded={toelichtingOpen}
            className="flex items-center gap-1.5 text-meta text-on-primary/80 transition-colors hover:text-on-primary"
          >
            <IconChevronDown className={`h-3.5 w-3.5 transition-transform duration-[var(--duur-snel)] ease-merk ${toelichtingOpen ? "rotate-180" : ""}`} />
            {toelichtingOpen ? "Toelichting inklappen" : "Lees toelichting"}
          </button>
          {toelichtingOpen && (
            <div className="mt-2 max-w-[80ch] rounded-card bg-card px-5 py-4 text-sm text-ink">
              <Markdown tekst={samenvatting.tekst} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Het mini grafiekje onder een cijfer: een rustige lijn met licht vlak, geen assen. */
export function Minigrafiek({ reeks, leegTip = "Geen weekcijfers in deze analyse" }: { reeks: (number | null)[]; leegTip?: string }) {
  const waarden = reeks.filter((x): x is number => x !== null);
  if (reeks.length < 2 || waarden.length < 2) {
    return <div aria-hidden="true" className="mt-3 h-7 border-b border-dashed border-line" data-tip={leegTip} />;
  }
  const min = Math.min(...waarden);
  const max = Math.max(...waarden);
  const span = max - min || 1;
  const B = 100;
  const H = 28;
  const punten = reeks.map((w, i) => (w === null ? null : { x: (i / (reeks.length - 1)) * B, y: H - 3 - ((w - min) / span) * (H - 6) }));
  const gevuld = punten.filter((p): p is { x: number; y: number } => p !== null);
  const lijn = gevuld.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const vlak = `${gevuld[0].x},${H} ${lijn} ${gevuld[gevuld.length - 1].x},${H}`;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${B} ${H}`} preserveAspectRatio="none" className="mt-3 h-7 w-full overflow-visible">
      <polygon points={vlak} className="fill-brand/10" />
      <polyline points={lijn} fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-brand" />
    </svg>
  );
}

export interface KaartjeOptie {
  id: string;
  label: string;
  tip?: string;
}

/** De filterknop: kies welke (hoogstens `max`) cijfers als kaartje bovenaan staan. */
export function KaartjesKiezer({
  opties,
  keuze,
  max,
  onChange,
  onStandaard,
}: {
  opties: readonly KaartjeOptie[];
  keuze: string[];
  max: number;
  onChange: (k: string[]) => void;
  onStandaard: () => void;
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
  const vol = keuze.length >= max;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        aria-haspopup="true"
        aria-expanded={open}
        data-tip="Kies de cijfers in de kaartjes"
        className="flex h-full min-h-[44px] items-center gap-2 rounded-control border border-line bg-card px-3.5 text-sm font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] hover:border-ink-faint hover:text-ink"
      >
        <IconKolomKeuze className="h-4 w-4" />
        Kaartjes
      </button>
      {open && (
        <div role="group" aria-label="Cijfers in de kaartjes" className="absolute right-0 top-full z-30 mt-2 max-h-[420px] w-[300px] overflow-y-auto rounded-card border border-line bg-card p-2 shadow-dropdown">
          <p className="px-2 pb-1.5 pt-1 text-meta text-ink-muted">
            Kies er {max}: {keuze.length} van {max}
          </p>
          {opties.map((o) => {
            const aan = keuze.includes(o.id);
            const geblokkeerd = !aan && vol;
            return (
              <label
                key={o.id}
                data-tip={geblokkeerd ? "Zet eerst een ander kaartje uit" : o.tip}
                data-tip-plaats="links"
                className={`flex items-center gap-2.5 rounded-control px-2 py-1.5 text-sm ${geblokkeerd ? "cursor-not-allowed text-ink-faint" : "cursor-pointer text-ink hover:bg-surface"}`}
              >
                <input
                  type="checkbox"
                  checked={aan}
                  disabled={geblokkeerd}
                  onChange={() => onChange(aan ? keuze.filter((x) => x !== o.id) : [...keuze, o.id])}
                  className="h-4 w-4 shrink-0 accent-ink"
                />
                <span className="min-w-0">{o.label}</span>
              </label>
            );
          })}
          <div className="mt-1 flex justify-end border-t border-line-soft px-2 pb-1 pt-2">
            <button type="button" onClick={onStandaard} className="text-meta font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline">
              Standaard herstellen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** De gekozen kaartjes, per browser onthouden onder `sleutel`; pas na het laden, want de server rendert de standaard. */
export function useKaartjesKeuze(sleutel: string, lees: (tekst: string | null) => string[], standaard: string[]) {
  const [keuze, setKeuze] = useState<string[]>(standaard);
  useEffect(() => {
    try {
      setKeuze(lees(window.localStorage.getItem(sleutel)));
    } catch {
      setKeuze(standaard);
    }
    // `lees` en `standaard` wisselen van identiteit bij elke render; de sleutel bepaalt de opslag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel]);
  function kies(k: string[]) {
    setKeuze(k);
    try {
      window.localStorage.setItem(sleutel, JSON.stringify(k));
    } catch {
      // Niet te bewaren: de keuze geldt dan tot herladen.
    }
  }
  return [keuze, kies] as const;
}

/** Eén scorekaartje: label, groot cijfer met een korte regel ernaast, en het mini grafiekje. */
export function Scorekaartje({
  label,
  waarde,
  naast,
  reeks,
  leegTip,
  tweeRegels = false,
}: {
  label: string;
  waarde: ReactNode;
  naast?: ReactNode;
  reeks: (number | null)[];
  leegTip?: string;
  /** Ruimte voor een label van twee regels, zodat de cijfers in een rij kaartjes op dezelfde hoogte staan. */
  tweeRegels?: boolean;
}) {
  return (
    <div className="h-full rounded-control border border-line bg-card px-4 py-3.5">
      <p className={`text-meta text-ink-muted ${tweeRegels ? "line-clamp-2 min-h-[2lh]" : ""}`}>{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-sans-w7 text-[22px] font-bold leading-tight tabular-nums text-ink">
        {waarde}
        {naast && <span className="font-sans text-meta font-normal text-ink-muted">{naast}</span>}
      </p>
      <Minigrafiek reeks={reeks} leegTip={leegTip} />
    </div>
  );
}

/** Een korte verdeling van één punt in de tooltip (bijv. de leads van oktober per cluster). */
export interface PuntDeel {
  titel: string;
  rijen: { label: string; waarde: number; aandeel: number | null }[];
}

export interface TweeReeksenPunt {
  label: string;
  a: number | null;
  b: number | null;
  detailA?: PuntDeel[];
  detailB?: PuntDeel[];
}

/** De staafgrafiek met twee reeksen, elk met een eigen schaal en het getal boven de staaf. */
export function TweeReeksenGrafiek({
  data,
  a,
  b,
  tooltipLabel,
  eenheidA = "aantal",
  eenheidB = "aantal",
  gebeurtenissen = [],
}: {
  data: TweeReeksenPunt[];
  a: string | null;
  b: string | null;
  tooltipLabel: (label: string) => string;
  eenheidA?: "aantal" | "euro";
  eenheidB?: "aantal" | "euro";
  /** Vanaf 2 december 2026: per staaf (op `label`) de gebeurtenissen van die week, als genummerde stippellijn. */
  gebeurtenissen?: (WeekGebeurtenissen & { label: string })[];
}) {
  const kleuren = useGrafiekKleuren();
  const perLabel = new Map(gebeurtenissen.map((g) => [g.label, g]));
  const eenheid: Record<string, "aantal" | "euro"> = { a: eenheidA, b: eenheidB };
  const naam: Record<string, string> = { a: a ?? "", b: b ?? "" };
  return (
    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: 8 }} barCategoryGap="22%" barGap={4}>
          <CartesianGrid stroke={kleuren.raster} vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: kleuren.raster }} tick={{ fill: kleuren.as, fontSize: AS_GROOTTE }} />
          <YAxis yAxisId="a" hide domain={[0, "dataMax"]} />
          <YAxis yAxisId="b" hide orientation="right" domain={[0, "dataMax"]} />
          <Tooltip
            cursor={{ fill: "transparent" }}
            content={({ active, label, payload }) => {
              if (!active || !payload?.length) return null;
              const punt = (payload[0] as { payload?: TweeReeksenPunt }).payload;
              const reeksen = (["a", "b"] as const).filter((k) => (k === "a" ? a : b) && punt?.[k] !== null && punt?.[k] !== undefined);
              return (
                <div className="max-w-[340px] rounded-control border border-line bg-card px-3.5 py-3 text-meta shadow-dropdown">
                  <p className="font-sans-w7 font-bold text-ink">{tooltipLabel(String(label))}</p>
                  {perLabel.get(String(label)) && <TooltipGebeurtenissen week={perLabel.get(String(label))!} />}
                  {reeksen.map((k) => {
                    const delen = punt?.[k === "a" ? "detailA" : "detailB"] ?? [];
                    return (
                      <div key={k} className="mt-2">
                        <p className="flex items-baseline justify-between gap-4">
                          <span className="flex items-center gap-1.5 text-ink">
                            <span aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ background: kleuren.categorieen[k === "a" ? 0 : 3] }} />
                            {naam[k]}
                          </span>
                          <span className="font-semibold tabular-nums text-ink">{formatWaarde(punt?.[k] ?? null, eenheid[k])}</span>
                        </p>
                        {delen.map((d) => (
                          <div key={d.titel} className="mt-1 border-l border-line pl-2.5">
                            <p className="text-ink-faint">{d.titel}</p>
                            {d.rijen.map((r) => (
                              <p key={r.label} className="flex justify-between gap-4 tabular-nums text-ink-muted">
                                <span className="truncate">{r.label}</span>
                                <span className="shrink-0">
                                  {formatWaarde(r.waarde, eenheid[k])}
                                  {r.aandeel !== null && <span className="ml-1.5 text-ink-faint">{formatWaarde(r.aandeel, "procent")}</span>}
                                </span>
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            }}
          />
          <Legend verticalAlign="bottom" iconType="square" iconSize={10} wrapperStyle={{ paddingTop: 12, fontSize: AS_GROOTTE, color: kleuren.as }} />
          {/* Gebeurtenissen: een stippellijn aan het begin van de week, met bovenaan het nummer uit de lijst onder de grafiek. */}
          {gebeurtenissen.map((g) => (
            <ReferenceLine
              key={`g-${g.start}`}
              yAxisId="a"
              x={g.label}
              position="start"
              stroke={kleuren.as}
              strokeDasharray="2 4"
              strokeWidth={1.25}
              ifOverflow="visible"
              label={(props: { viewBox?: { x?: number; y?: number } }) => <GebeurtenisNummer x={props.viewBox?.x ?? 0} y={props.viewBox?.y ?? 0} nr={g.nr} kleur={kleuren.as} />}
            />
          ))}
          {a && (
            <Bar yAxisId="a" dataKey="a" name={a} fill={kleuren.categorieen[0]} radius={[kleuren.staafradius, kleuren.staafradius, 0, 0]} maxBarSize={44}>
              <LabelList dataKey="a" position="top" fill={kleuren.label} fontSize={AS_GROOTTE} fontWeight={700} formatter={(v: unknown) => (typeof v === "number" ? formatWaarde(v, eenheidA) : "")} />
            </Bar>
          )}
          {b && (
            <Bar yAxisId="b" dataKey="b" name={b} fill={kleuren.categorieen[3]} radius={[kleuren.staafradius, kleuren.staafradius, 0, 0]} maxBarSize={44}>
              <LabelList dataKey="b" position="top" fill={kleuren.label} fontSize={AS_GROOTTE} fontWeight={700} formatter={(v: unknown) => (typeof v === "number" ? formatWaarde(v, eenheidB) : "")} />
            </Bar>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Het genummerde bolletje boven aan een gebeurtenislijn. */
function GebeurtenisNummer({ x, y, nr, kleur }: { x: number; y: number; nr: number; kleur: string }) {
  return (
    <g aria-hidden="true">
      <circle cx={x} cy={y - 12} r={8} fill="var(--color-card)" stroke={kleur} strokeWidth={1} />
      <text x={x} y={y - 12} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={kleur}>
        {nr}
      </text>
    </g>
  );
}

function gebeurtenisDatum(g: Gebeurtenis): string {
  return GEBEURTENIS_DATUM.format(new Date(`${g.datum}T00:00:00Z`)).replace(".", "");
}
const GEBEURTENIS_DATUM = new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function TooltipGebeurtenissen({ week }: { week: WeekGebeurtenissen }) {
  return (
    <div className="mt-2 border-l border-line pl-2.5">
      <p className="text-ink-faint">Gebeurtenissen ({week.nr})</p>
      {week.items.slice(0, 6).map((g, i) => (
        <p key={i} className="text-ink-muted">
          <span className="tabular-nums">{gebeurtenisDatum(g)}</span> · {g.label}
        </p>
      ))}
      {week.items.length > 6 && <p className="text-ink-faint">en nog {week.items.length - 6}, zie de lijst onder de grafiek</p>}
    </div>
  );
}

/** De tooltip van een gebeurtenis in de korte lijst: datum, soort en toelichting. */
function gebeurtenisTip(g: Gebeurtenis): string {
  return [`${gebeurtenisDatum(g)}${g.soort ? ` · ${GEBEURTENIS_SOORT_NAAM[g.soort]}` : ""} · ${g.label}`, g.toelichting].filter(Boolean).join("\n");
}

/**
 * De lijst onder de grafiek "Verloop per week" (2 december 2026, tweede ronde op verzoek "veel simpeler"): per
 * genummerde week één regel met de belangrijke gebeurtenissen met naam en de kleine dingen geteld ("4 posts"), de
 * toelichting in de tooltip. De volledige lijst met datum, soort en toelichting staat ingeklapt eronder. Het nummer
 * staat ook bovenaan de stippellijn in de grafiek.
 */
export function GebeurtenisLijst({ weken }: { weken: (WeekGebeurtenissen & { label?: string })[] }) {
  const [open, setOpen] = useState(false);
  if (weken.length === 0) return null;
  const totaal = weken.reduce((n, w) => n + w.items.length, 0);
  return (
    <div className="mt-5 border-t border-line-soft pt-4">
      <p className="text-meta font-semibold text-ink-muted">Gebeurtenissen</p>
      <ol className="mt-2 flex flex-col gap-1.5">
        {weken.map((w) => {
          const { benoemd, geteld } = korteWeek(w.items);
          return (
            <li key={w.start} className="flex items-baseline gap-3 text-sm leading-snug">
              <WeekNummer nr={w.nr} />
              {w.label && <span className="w-12 shrink-0 tabular-nums text-ink-muted">{w.label}</span>}
              <span className="min-w-0 text-ink">
                {[
                  ...benoemd.map((g, i) => (
                    <span key={`b${i}`} data-tip={gebeurtenisTip(g)} tabIndex={0} className="rounded-sm">
                      {g.label}
                    </span>
                  )),
                  ...geteld.map((t) => (
                    <span key={t.soort} data-tip={t.items.map(gebeurtenisTip).join("\n\n")} tabIndex={0} className="rounded-sm text-ink-muted">
                      {t.tekst}
                    </span>
                  )),
                ].map((el, i) => (
                  <span key={i}>
                    {i > 0 && <span className="text-ink-faint"> · </span>}
                    {el}
                  </span>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="mt-2 flex items-center gap-1.5 rounded-control px-1 py-1 text-meta text-ink-muted hover:text-ink"
      >
        {open ? "Verberg alle gebeurtenissen" : `Toon alle ${totaal} gebeurtenissen`}
        <IconChevronDown className={`h-3.5 w-3.5 transition-transform duration-[var(--duur-snel)] ease-merk ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ol className="mt-2 grid grid-cols-2 gap-x-8 gap-y-3">
          {weken.map((w) => (
            <li key={w.start} className="flex gap-3">
              <WeekNummer nr={w.nr} />
              <ul className="flex min-w-0 flex-col gap-1 text-sm leading-snug">
                {w.items.map((g, i) => (
                  <li key={i} className="text-ink">
                    <span className="tabular-nums text-ink-muted">{gebeurtenisDatum(g)}</span>
                    {g.soort && <span className="text-ink-faint"> · {GEBEURTENIS_SOORT_NAAM[g.soort]}</span>}
                    <span> · {g.label}</span>
                    {g.toelichting && <span className="block text-meta text-ink-muted">{g.toelichting}</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function WeekNummer({ nr }: { nr: number }) {
  return (
    <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center self-start rounded-full border border-ink-muted text-[10px] font-bold text-ink-muted">
      {nr}
    </span>
  );
}

function Lijst({ items, leeg, marker }: { items: string[]; leeg: string; marker: string }) {
  return items.length > 0 ? (
    <ul className={`mt-3 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink ${marker}`}>
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  ) : (
    <p className="mt-3 text-sm text-ink-muted">{leeg}</p>
  );
}

/** "Wat ging goed, wat kan beter": een groen en een rood vlak. */
export function GoedBeter({ goed, beter }: { goed: string[]; beter: string[] }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4">
      <div className="rounded-card bg-open-light px-6 py-5">
        <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat ging goed</h3>
        <Lijst items={goed} leeg="Niets bijzonders om te melden." marker="marker:text-positive" />
      </div>
      <div className="rounded-card bg-negative/10 px-6 py-5">
        <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat kan beter</h3>
        <Lijst items={beter} leeg="Geen verbeterpunten gevonden." marker="marker:text-negative" />
      </div>
    </div>
  );
}

/** "Verbeteren en aanpassen": Nu direct en Volgende keer, met vinkjes die voor het hele team gelden. */
export function VerbeterBlok({
  versieId,
  nu,
  later,
  afgevinkt,
  wissel,
  fout,
}: {
  versieId: string;
  nu: Verbeterpunt[];
  later: Verbeterpunt[];
  afgevinkt: Map<string, MaActieKlaar>;
  wissel: (sleutel: string) => void;
  fout: string | null;
}) {
  const aantalAfgevinkt = [...nu, ...later].filter((a) => afgevinkt.has(a.sleutel)).length;
  return (
    <section>
      <Kop
        titel="Verbeteren en aanpassen"
        uitleg={nu.length + later.length > 0 ? `${aantalAfgevinkt} van ${nu.length + later.length} afgevinkt. Een vinkje geldt voor het hele team.` : undefined}
      />
      {fout && <p className="mt-2 text-meta text-negative">{fout}</p>}
      {nu.length + later.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">Geen overkoepelende acties in deze versie.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 items-start gap-4">
          {[
            { titel: "Nu direct", lijst: nu },
            { titel: "Volgende keer", lijst: later },
          ].map((kolom) => (
            <div key={kolom.titel} className={`${KAART} px-6 py-5`}>
              <h3 className="font-sans-w7 text-sm font-bold text-ink">{kolom.titel}</h3>
              {kolom.lijst.length === 0 ? (
                <p className="mt-3 text-sm text-ink-muted">Niets in deze kolom.</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-4">
                  {kolom.lijst.map((a) => {
                    const klaar = afgevinkt.get(a.sleutel);
                    const id = `actie-${versieId}-${a.sleutel}`;
                    return (
                      <li key={a.sleutel} className="flex items-start gap-3">
                        <input id={id} type="checkbox" checked={!!klaar} onChange={() => wissel(a.sleutel)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
                        <div className="min-w-0">
                          <label htmlFor={id} className={`cursor-pointer text-sm font-bold ${klaar ? "text-ink-faint line-through" : "text-ink"}`}>
                            {a.titel}
                          </label>
                          {a.toelichting && <p className={`mt-0.5 text-sm leading-relaxed ${klaar ? "text-ink-faint" : "text-ink-muted"}`}>{a.toelichting}</p>}
                          {klaar && (
                            <p className="mt-0.5 text-meta text-ink-faint">
                              Afgevinkt{klaar.door ? ` door ${klaar.door}` : ""} op {datumKort(klaar.afgevinktOp)}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
