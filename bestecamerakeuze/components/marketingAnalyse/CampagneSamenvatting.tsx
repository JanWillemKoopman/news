"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import {
  analyseDatumLabel,
  kaartBezoekers,
  kaartCpm,
  kaartCtr,
  kaartDoel,
  kaartKostenPerBezoeker,
  kaartKostenPerKlik,
  kaartKostenPerLead,
  kaartUitgaven,
  kaartVertoningen,
  type Kaart,
  type KaartBron,
} from "@/components/campagneAnalyse/hoverKaarten";
import Markdown from "@/components/chat/Markdown";
import { IconChevronDown, IconKolomKeuze } from "@/components/icons";
import { cijferInfo } from "@/components/marketingAnalyse/CijferInfo";
import { useAfgevinkt } from "@/components/marketingAnalyse/SamenvattingPagina";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import { AS_GROOTTE } from "@/components/chat/chartTheme";
import { tijdVoortgang } from "@/lib/campagneAnalyseOverzicht";
import { budgetTempo, datumKort, formatWaarde, looptijdLabel, overzichtCijfers } from "@/lib/marketingAnalyse/rekenen";
import {
  AANTAL_KAARTJES,
  SCORES,
  SCORES_SLEUTEL,
  leesScoreKeuze,
  scoreDef,
  scoreReeks,
  scoreWaarde,
  weekReeksen,
  type ScoreId,
} from "@/lib/marketingAnalyse/scorekaarten";
import { terugblikVan, verbeterKolommen } from "@/lib/marketingAnalyse/terugblik";
import { leesUitsplitsing } from "@/lib/marketingAnalyse/uitsplitsing";
import type { MaAnalyse, MaOverzichtRegel, MaResultaat } from "@/lib/marketingAnalyse/types";
import { LABEL_NAAM } from "@/lib/marketingAnalyse/types";

/**
 * De samenvatting van een Campagne analyse (30 november 2026, op verzoek), in de opmaak van het voorbeeldrapport
 * (Evaluatie actieshow): een navy conclusieblok over de volle breedte, vijf scorekaartjes met een mini
 * weekgrafiekje (te wisselen met de filterknop), de weekgrafiek van sessies en leads, "Wat ging goed, wat kan
 * beter" in een groen en een rood vlak, en "Verbeteren en aanpassen" met vinkjes. Het blok "Belangrijkste learnings"
 * uit het voorbeeld ontbreekt bewust. De kleine oranje streep boven elke kop is uit het voorbeeld overgenomen.
 */

const KAART = "rounded-card border border-line bg-card";

/** Kop in de stijl van het voorbeeld: een klein oranje streepje, de titel en een regel uitleg. */
function Kop({ titel, uitleg }: { titel: string; uitleg?: ReactNode }) {
  return (
    <div>
      <span aria-hidden="true" className="mb-2 block h-[3px] w-6 rounded-pill bg-orange" />
      <h2 className="font-sans-w7 text-lg font-bold text-ink">{titel}</h2>
      {uitleg && <p className="mt-1 max-w-[80ch] text-meta text-ink-muted">{uitleg}</p>}
    </div>
  );
}

/** "JJJJ-MM-DD" van de dag vóór een tijdstip; een analyse telt tot en met gisteren. */
function dagErvoor(tijdstip: string): string {
  const d = new Date(`${tijdstip.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const WEEK_LABEL = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });
const weekLabel = (start: string) => WEEK_LABEL.format(new Date(`${start}T00:00:00Z`)).replace(".", "");

/** Het mini weekgrafiekje onder een cijfer: een rustige lijn met licht vlak, geen assen. */
function Minigrafiek({ reeks }: { reeks: (number | null)[] }) {
  const waarden = reeks.filter((x): x is number => x !== null);
  if (reeks.length < 2 || waarden.length < 2) {
    return <div aria-hidden="true" className="mt-3 h-7 border-b border-dashed border-line" data-tip="Geen weekcijfers in deze analyse" />;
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

/** De filterknop: kies welke (hoogstens vijf) cijfers als kaartje bovenaan staan. */
function KaartjesKiezer({ keuze, onChange }: { keuze: ScoreId[]; onChange: (k: ScoreId[]) => void }) {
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
  const vol = keuze.length >= AANTAL_KAARTJES;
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
        <div role="group" aria-label="Cijfers in de kaartjes" className="absolute right-0 top-full z-30 mt-2 w-[260px] rounded-card border border-line bg-card p-2 shadow-dropdown">
          <p className="px-2 pb-1.5 pt-1 text-meta text-ink-muted">
            Kies er {AANTAL_KAARTJES}: {keuze.length} van {AANTAL_KAARTJES}
          </p>
          {SCORES.map((s) => {
            const aan = keuze.includes(s.id);
            const geblokkeerd = !aan && vol;
            return (
              <label
                key={s.id}
                data-tip={geblokkeerd ? "Zet eerst een ander kaartje uit" : s.uitleg}
                data-tip-plaats="links"
                className={`flex items-center gap-2.5 rounded-control px-2 py-1.5 text-sm ${geblokkeerd ? "cursor-not-allowed text-ink-faint" : "cursor-pointer text-ink hover:bg-surface"}`}
              >
                <input
                  type="checkbox"
                  checked={aan}
                  disabled={geblokkeerd}
                  onChange={() => onChange(aan ? keuze.filter((x) => x !== s.id) : [...keuze, s.id])}
                  className="h-4 w-4 shrink-0 accent-ink"
                />
                {s.label}
              </label>
            );
          })}
          <div className="mt-1 flex justify-end border-t border-line-soft px-2 pb-1 pt-2">
            <button type="button" onClick={() => onChange(leesScoreKeuze(null))} className="text-meta font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline">
              Standaard herstellen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function kaartVoor(id: ScoreId, b: KaartBron): Kaart | null {
  switch (id) {
    case "uitgaven":
      return kaartUitgaven(b);
    case "leads":
    case "doelGehaald":
      return kaartDoel(b);
    case "sessies":
      return kaartBezoekers(b);
    case "ctr":
      return kaartCtr(b);
    case "cpc":
      return kaartKostenPerKlik(b);
    case "vertoningen":
      return kaartVertoningen(b);
    case "cpm":
      return kaartCpm(b);
    case "kostenPerLead":
      return kaartKostenPerLead(b);
    case "kostenPerBezoeker":
      return kaartKostenPerBezoeker(b);
  }
}

/** Een oordeel met een kleur en een zin uitleg, bovenaan de hover van een kaartje. */
function Oordeel({ kop, kleur, stip, tekst }: { kop: string; kleur: string; stip: string; tekst: string }) {
  return (
    <div className="text-sm">
      <p className={`flex items-center gap-2 font-sans-w7 font-bold ${kleur}`}>
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${stip}`} />
        {kop}
      </p>
      <p className="mt-1 leading-snug text-ink-muted">{tekst}</p>
    </div>
  );
}

const GOED = { kleur: "text-positive", stip: "bg-positive" };
const AANDACHT = { kleur: "text-negative", stip: "bg-negative" };
const NEUTRAAL = { kleur: "text-ink", stip: "bg-ink-muted" };

/** Welk kerncijfer uit de stappen bij welk kaartje hoort, voor de benchmark (alleen kerncijfers mét benchmark). */
const BENCHMARK_VOOR: Partial<Record<ScoreId, RegExp>> = {
  ctr: /^ctr\b/i,
  cpc: /^kosten per klik/i,
  cpm: /^cpm/i,
  kostenPerLead: /^kosten per lead/i,
  kostenPerBezoeker: /^kosten per (bezoeker|sessie)/i,
  sessies: /^sessies/i,
  vertoningen: /^vertoningen/i,
};

export default function CampagneSamenvatting({
  analyse,
  resultaat: r,
  campagne,
}: {
  analyse: MaAnalyse;
  resultaat: MaResultaat;
  campagne: MaOverzichtRegel;
}) {
  const [toelichtingOpen, setToelichtingOpen] = useState(false);
  const [keuze, setKeuze] = useState<ScoreId[]>(() => leesScoreKeuze(null));
  const { afgevinkt, wissel, fout } = useAfgevinkt(analyse.id);
  const kleuren = useGrafiekKleuren();

  // De keuze van de kaartjes onthoudt de browser; pas na het laden, want de server rendert de standaard.
  useEffect(() => {
    try {
      setKeuze(leesScoreKeuze(window.localStorage.getItem(SCORES_SLEUTEL)));
    } catch {
      // Geen opslag: de standaard.
    }
  }, []);
  function kiesKaartjes(k: ScoreId[]) {
    setKeuze(k);
    try {
      window.localStorage.setItem(SCORES_SLEUTEL, JSON.stringify(k));
    } catch {
      // Niet te bewaren: de keuze geldt dan tot herladen.
    }
  }

  const k = analyse.kerncijfers ?? null;
  const o = useMemo(() => overzichtCijfers(campagne, k), [campagne, k]);
  const weken = useMemo(() => weekReeksen(r), [r]);
  const kaartBron: KaartBron = useMemo(
    () => ({
      c: campagne,
      o,
      k,
      u: leesUitsplitsing(k),
      dataTot: tijdVoortgang(campagne.startdatum, campagne.einddatum, dagErvoor(analyse.geanalyseerdOp)),
      analyseDatum: analyseDatumLabel(analyse.geanalyseerdOp),
    }),
    [campagne, o, k, analyse.geanalyseerdOp],
  );
  const terugblik = useMemo(() => terugblikVan(r), [r]);
  const { nu, later } = useMemo(() => verbeterKolommen(r.aanbevelingen), [r.aanbevelingen]);
  const looptijd = looptijdLabel(campagne.startdatum, campagne.einddatum);
  const meta = [analyse.label ? LABEL_NAAM[analyse.label] : null, looptijd, `Geanalyseerd op ${datumKort(analyse.geanalyseerdOp)}`].filter(Boolean).join(" · ");

  /** De beoordeling van een kaartje: goed of niet, en waarom. Doel en budget uit de looptijd, de rest uit de benchmark van de analyse. */
  function beoordeling(id: ScoreId): ReactNode | null {
    const tijdPct = kaartBron.dataTot?.pct ?? null;
    if (id === "uitgaven" && o.besteedPct !== null) {
      const t = budgetTempo(o.besteedPct, tijdPct);
      const stand = `${formatWaarde(o.besteedPct, "procent")} van het budget besteed${tijdPct !== null ? ` na ${formatWaarde(tijdPct, "procent")} van de looptijd` : ""}.`;
      if (t === "op-schema") return <Oordeel kop="Goed" {...GOED} tekst={`${stand} De uitgaven lopen gelijk met de looptijd.`} />;
      if (t === "te-langzaam") return <Oordeel kop="Aandachtspunt" {...AANDACHT} tekst={`${stand} Er is minder besteed dan bij deze stand hoort: het budget raakt bij dit tempo niet op, en er blijft bereik liggen.`} />;
      if (t === "te-snel") return <Oordeel kop="Aandachtspunt" {...AANDACHT} tekst={`${stand} Er is sneller besteed dan de looptijd: het budget is eerder op dan de campagne.`} />;
      return <Oordeel kop="Stand" {...NEUTRAAL} tekst={stand} />;
    }
    if ((id === "leads" || id === "doelGehaald") && o.gehaaldPct !== null && o.doelLeads !== null) {
      const stand = `${formatWaarde(o.leads)} van ${formatWaarde(o.doelLeads)} leads (${formatWaarde(o.gehaaldPct, "procent")} van het doel)${tijdPct !== null ? ` na ${formatWaarde(tijdPct, "procent")} van de looptijd` : ""}.`;
      if (o.gehaaldPct >= 100) return <Oordeel kop="Goed" {...GOED} tekst={`${stand} Het doel is gehaald.`} />;
      if (tijdPct === null) return <Oordeel kop="Stand" {...NEUTRAAL} tekst={stand} />;
      if (o.gehaaldPct >= tijdPct - 10) return <Oordeel kop="Goed" {...GOED} tekst={`${stand} Dat is op koers voor het doel.`} />;
      return <Oordeel kop="Aandachtspunt" {...AANDACHT} tekst={`${stand} Dat loopt achter op de looptijd: zonder bijsturing wordt het doel niet gehaald.`} />;
    }
    const regex = BENCHMARK_VOOR[id];
    if (regex) {
      const c = r.secties.flatMap((s) => s.kerncijfers ?? []).find((k) => k.benchmark && regex.test(k.label));
      if (c) return cijferInfo(c);
    }
    return null;
  }

  const grafiekData = weken.map((w) => ({ week: weekLabel(w.start), start: w.start, sessies: w.sessies, leads: w.leads }));
  const heeftSessies = grafiekData.some((d) => d.sessies !== null);
  const heeftLeads = grafiekData.some((d) => d.leads !== null);
  const aantalAfgevinkt = [...nu, ...later].filter((a) => afgevinkt.has(a.sleutel)).length;

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Conclusie: de titel van de campagne en wat de analyse concludeert, navy over de volle breedte. */}
      <section className="rounded-panel bg-brand px-9 py-8 text-on-primary">
        <p className="text-meta text-on-primary/70">{meta}</p>
        {/* De kleur staat inline: VDU V2 zet koppen in de inhoud op navy (globals.css), en dat wint van een klasse. */}
        <h1 className="mt-3 font-sans-w7 text-[34px] font-bold leading-tight" style={{ color: "var(--color-on-primary)" }}>
          {campagne.naam}
        </h1>
        {r.samenvatting.kop && <p className="mt-4 max-w-[75ch] font-sans-w7 text-lg font-bold leading-snug text-on-primary">{r.samenvatting.kop}</p>}
        {r.samenvatting.regels.length > 0 && (
          <ul className="mt-3 flex max-w-[80ch] list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-on-primary/90">
            {r.samenvatting.regels.map((regel, i) => (
              <li key={i}>{regel}</li>
            ))}
          </ul>
        )}
        {r.samenvatting.tekst && (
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
                <Markdown tekst={r.samenvatting.tekst} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Vijf scorekaartjes met een mini weekgrafiekje, en rechts de filterknop. */}
      <section aria-label="Scorekaartjes" className="flex items-stretch gap-3">
        <div className="grid min-w-0 flex-1 grid-cols-5 gap-3">
          {keuze.map((id) => {
            const def = scoreDef(id);
            const waarde = scoreWaarde(id, o, k);
            const kaart = kaartVoor(id, kaartBron);
            const oordeel = beoordeling(id);
            const hover: ReactNode | null =
              oordeel || kaart ? (
                <div className="flex flex-col gap-3">
                  {oordeel}
                  {kaart && (
                    <div className={oordeel ? "border-t border-line-soft pt-3" : ""}>
                      {oordeel && <p className="mb-2 text-meta font-semibold text-ink-muted">Verdeling</p>}
                      {kaart.inhoud}
                    </div>
                  )}
                </div>
              ) : null;
            const van =
              id === "uitgaven" && o.budget !== null
                ? `van ${formatWaarde(o.budget, "euro")}`
                : id === "leads" && o.doelLeads !== null
                  ? `van ${formatWaarde(o.doelLeads)}`
                  : null;
            const inhoud = (
              <div className="h-full rounded-control border border-line bg-card px-4 py-3.5">
                <p className="text-meta text-ink-muted">{def.label}</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 font-sans-w7 text-[22px] font-bold leading-tight tabular-nums text-ink">
                  {waarde === null ? <span className="text-ink-faint">—</span> : formatWaarde(waarde, def.eenheid)}
                  {van && <span className="font-sans text-meta font-normal text-ink-muted">{van}</span>}
                </p>
                <Minigrafiek reeks={scoreReeks(id, weken)} />
              </div>
            );
            return hover ? (
              <HoverKaart key={id} titel={def.label} kaart={hover} className="h-full">
                {inhoud}
              </HoverKaart>
            ) : (
              <div key={id} className="h-full">
                {inhoud}
              </div>
            );
          })}
        </div>
        <KaartjesKiezer keuze={keuze} onChange={kiesKaartjes} />
      </section>

      {/* 3. Verloop per week: sessies op de campagnepagina en leads. */}
      <section>
        <Kop
          titel="Verloop per week"
          uitleg={
            heeftSessies || heeftLeads
              ? "Sessies op de campagnepagina en leads per week, vanaf de maandag. Elke reeks heeft zijn eigen schaal, want sessies zijn er veel meer dan leads."
              : undefined
          }
        />
        <div className={`${KAART} mt-4 px-6 pb-4 pt-6`}>
          {grafiekData.length === 0 || (!heeftSessies && !heeftLeads) ? (
            <p className="py-10 text-center text-sm text-ink-muted">Deze analyse heeft geen weekcijfers van sessies en leads. De volgende analyse levert ze mee.</p>
          ) : (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={grafiekData} margin={{ top: 24, right: 8, bottom: 0, left: 8 }} barCategoryGap="22%" barGap={4}>
                  <CartesianGrid stroke={kleuren.raster} vertical={false} />
                  <XAxis dataKey="week" tickLine={false} axisLine={{ stroke: kleuren.raster }} tick={{ fill: kleuren.as, fontSize: AS_GROOTTE }} />
                  <YAxis yAxisId="sessies" hide domain={[0, "dataMax"]} />
                  <YAxis yAxisId="leads" hide orientation="right" domain={[0, "dataMax"]} />
                  <Tooltip
                    cursor={{ fill: "transparent" }}
                    formatter={(v, naam) => [formatWaarde(typeof v === "number" ? v : null), String(naam)]}
                    labelFormatter={(l) => `Week van ${String(l)}`}
                  />
                  <Legend verticalAlign="bottom" iconType="square" iconSize={10} wrapperStyle={{ paddingTop: 12, fontSize: AS_GROOTTE, color: kleuren.as }} />
                  {heeftSessies && (
                    <Bar yAxisId="sessies" dataKey="sessies" name="Sessies op de campagnepagina" fill={kleuren.categorieen[0]} radius={[kleuren.staafradius, kleuren.staafradius, 0, 0]} maxBarSize={44}>
                      <LabelList dataKey="sessies" position="top" fill={kleuren.label} fontSize={AS_GROOTTE} fontWeight={700} formatter={(v: unknown) => (typeof v === "number" ? formatWaarde(v) : "")} />
                    </Bar>
                  )}
                  {heeftLeads && (
                    <Bar yAxisId="leads" dataKey="leads" name="Leads" fill={kleuren.categorieen[3]} radius={[kleuren.staafradius, kleuren.staafradius, 0, 0]} maxBarSize={44}>
                      <LabelList dataKey="leads" position="top" fill={kleuren.label} fontSize={AS_GROOTTE} fontWeight={700} formatter={(v: unknown) => (typeof v === "number" ? formatWaarde(v) : "")} />
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* 4. Wat ging goed, wat kan beter: een groen en een rood vlak, zoals in het voorbeeld. */}
      {(terugblik.goed.length > 0 || terugblik.beter.length > 0) && (
        <section>
          <Kop titel="Wat ging goed, wat kan beter" />
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-card bg-open-light px-6 py-5">
              <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat ging goed</h3>
              {terugblik.goed.length > 0 ? (
                <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink marker:text-positive">
                  {terugblik.goed.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-muted">Niets bijzonders om te melden.</p>
              )}
            </div>
            <div className="rounded-card bg-negative/10 px-6 py-5">
              <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat kan beter</h3>
              {terugblik.beter.length > 0 ? (
                <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink marker:text-negative">
                  {terugblik.beter.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-muted">Geen verbeterpunten gevonden.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 5. Afsluitblok: verbeteren en aanpassen, af te vinken door het team. */}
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
                      const id = `actie-${analyse.id}-${a.sleutel}`;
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
    </div>
  );
}
