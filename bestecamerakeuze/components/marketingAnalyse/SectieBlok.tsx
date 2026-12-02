"use client";

import { isWeekKolom, periodeCel, weekLang } from "@/lib/marketingAnalyse/periodeLabels";
import { useMemo, useState } from "react";
import Markdown from "@/components/chat/Markdown";
import { IconCheck, IconChevronDown, IconClose, IconInfo } from "@/components/icons";
import { MetInfo, StapBronProvider } from "@/components/marketingAnalyse/CijferInfo";
import AnalyseGrafiek, { vasteKleur } from "@/components/marketingAnalyse/AnalyseGrafiek";
import { useGrafiekKleuren } from "@/components/ThemeProvider";
import {
  benchmarkOordeel,
  benchmarkSchaal,
  formatWaarde,
  vergelijkingVerschil,
  type BenchmarkOordeel,
  type VergelijkingOordeel,
} from "@/lib/marketingAnalyse/rekenen";
import { datasetsVan } from "@/lib/marketingAnalyse/stapTabel";
import type { Kerncijfer, Sectie, Tabel } from "@/lib/marketingAnalyse/types";

const BENCHMARK: Record<BenchmarkOordeel, { naam: string; tekst: string; stip: string }> = {
  beter: { naam: "Beter", tekst: "text-positive", stip: "bg-positive" },
  gemiddeld: { naam: "Gemiddeld", tekst: "text-ink-muted", stip: "bg-ink-muted" },
  slechter: { naam: "Slechter", tekst: "text-negative", stip: "bg-negative" },
};

/**
 * Hoe een kerncijfer zich verhoudt tot soortgelijke campagnes of posts (plan §20): een label en
 * een dunne balk. Het grijze vlak is de middelste helft van de vergelijkingsgroep, het streepje
 * de mediaan, de stip het cijfer zelf; rechts is altijd beter, ook bij kosten.
 */
export function BenchmarkRegel({ cijfer }: { cijfer: Kerncijfer }) {
  const b = cijfer.benchmark;
  if (!b || typeof cijfer.waarde !== "number") return null;
  const oordeel = benchmarkOordeel(cijfer.waarde, b);
  if (!oordeel) return null;
  const schaal = benchmarkSchaal(cijfer.waarde, b);
  const stijl = BENCHMARK[oordeel];
  const uitleg = `Vergeleken met ${b.groep}. Mediaan ${formatWaarde(b.mediaan, cijfer.eenheid)}, middelste helft ${formatWaarde(b.p25, cijfer.eenheid)} tot ${formatWaarde(b.p75, cijfer.eenheid)}${b.hogerIsBeter === false ? " (lager is beter)" : ""}.`;
  return (
    <div className="mt-2.5 border-t border-line-soft pt-2" data-tip={uitleg}>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`shrink-0 text-meta font-semibold ${stijl.tekst}`}>{stijl.naam}</span>
        <span className="truncate text-meta tabular-nums text-ink-faint">mediaan {formatWaarde(b.mediaan, cijfer.eenheid)}</span>
      </div>
      <div className="relative mt-1.5 h-1.5 rounded-pill bg-surface" aria-hidden="true">
        <div className="absolute inset-y-0 rounded-pill bg-ink/15" style={{ left: `${schaal.bandVan}%`, width: `${schaal.bandTot - schaal.bandVan}%` }} />
        <div className="absolute -bottom-0.5 -top-0.5 w-px bg-ink/45" style={{ left: `${schaal.mediaan}%` }} />
        <div
          className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${stijl.stip}`}
          style={{ left: `${schaal.waarde}%` }}
        />
      </div>
      <p className="mt-1 truncate text-meta text-ink-faint">vs. {b.aantal} vergelijkbare</p>
      <p className="sr-only">{uitleg}</p>
    </div>
  );
}

const VERSCHIL: Record<VergelijkingOordeel, string> = {
  gunstig: "text-positive",
  ongunstig: "text-negative",
  neutraal: "text-ink",
};

/**
 * De regel onder een kerncijfer met een vergelijking: het verschil (in procenten, bij een
 * percentage in procentpunten) en het cijfer van de vorige periode. De kleur zegt "gunstig", niet
 * "hoger": bij kosten per lead is een daling goed nieuws, uitgaven krijgen geen kleur.
 */
export function VergelijkingRegel({ cijfer }: { cijfer: Kerncijfer }) {
  const v = cijfer.vergelijking;
  if (!v) return null;
  // C6: een vergelijking met het doel zegt "Doel gehaald" of hoeveel er nog nodig is, niet
  // "Gelijk t.o.v. Doel: 20".
  if (/doel/i.test(v.label) && typeof cijfer.waarde === "number" && typeof v.waarde === "number" && v.waarde > 0) {
    const gehaald = cijfer.waarde >= v.waarde;
    return (
      <p className={`mt-0.5 flex items-center gap-1 text-meta font-semibold ${gehaald ? "text-positive" : "text-ink-muted"}`}>
        {gehaald && <IconCheck className="h-3.5 w-3.5" />}
        {gehaald
          ? `Doel gehaald (${formatWaarde(v.waarde, cijfer.eenheid)})`
          : `Nog ${formatWaarde(v.waarde - cijfer.waarde, cijfer.eenheid)} tot het doel van ${formatWaarde(v.waarde, cijfer.eenheid)}`}
      </p>
    );
  }
  const verschil = vergelijkingVerschil(cijfer.waarde, v, cijfer.eenheid);
  return (
    <p className="mt-0.5 text-meta tabular-nums text-ink-muted">
      {verschil && (
        <span className={`font-semibold ${VERSCHIL[verschil.oordeel]}`}>
          {verschil.tekst === "gelijk" ? "Gelijk" : verschil.tekst}
        </span>
      )}
      {verschil ? " t.o.v. " : ""}
      {v.label}: {formatWaarde(v.waarde, cijfer.eenheid)}
    </p>
  );
}

/**
 * H9: hoeveel tegels er naast elkaar staan, zodat er geen gaten vallen: 5 of 6 tegels in rijen van
 * drie, 7 of 8 in rijen van vier. De laatste rij rekt op (flex-grow), dus ook bij 7 is hij vol.
 */
function tegelsPerRij(n: number): number {
  if (n <= 4) return n;
  if (n <= 6) return 3;
  return 4;
}

/**
 * H8: een kerncijfer dat tekst is in plaats van een getal ("4. Vacatures - Schade Functies - Leads").
 * Begint de toelichting met een bedrag of aantal ("€ 723, 6 leads"), dan staat dat groot en de naam
 * klein erboven; anders staat de tekst in een kleinere letter, niet in het cijferlettertype.
 */
function TekstCijfer({ c }: { c: Kerncijfer }) {
  const m = c.toelichting?.match(/^\s*((?:€\s?)?\d[\d.]*(?:,\d+)?%?)\s*[,·]?\s*(.*)$/);
  if (m) {
    return (
      <>
        <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-ink" data-tip={String(c.waarde)}>
          {c.waarde}
        </p>
        <p className="mt-0.5 font-sans-w7 text-xl font-bold tabular-nums text-ink">{m[1]}</p>
        {m[2] && <p className="mt-0.5 text-meta text-ink-muted">{m[2]}</p>}
      </>
    );
  }
  return (
    <>
      <p className="mt-1 text-base font-semibold leading-snug text-ink">{c.waarde}</p>
      {c.toelichting && <p className="mt-1 text-meta text-ink-muted">{c.toelichting}</p>}
    </>
  );
}

/** Eén rij kerncijfers: het cijfer groot, de toelichting en vergelijking eronder. */
export function KerncijferRij({ cijfers }: { cijfers: Kerncijfer[] }) {
  if (cijfers.length === 0) return null;
  const perRij = tegelsPerRij(cijfers.length);
  const basis = `calc(${100 / perRij}% - ${(12 * (perRij - 1)) / perRij}px)`;
  return (
    <div className="flex flex-wrap gap-3">
      {cijfers.map((c, i) => {
        // H8: "Niet gemeten" is een waarschuwing, geen cijfer.
        const nietGemeten = /niet gemeten/i.test(c.label);
        const tekst = typeof c.waarde === "string";
        // C21: een tegel met alleen een label en een cijfer zet het cijfer onderaan, zodat hij
        // naast tegels met een toelichting niet half leeg oogt.
        const kaal = !nietGemeten && !tekst && !c.vergelijking && !c.benchmark;
        return (
          <MetInfo key={`${c.label}-${i}`} cijfer={c} style={{ flex: `1 1 ${basis}` }} className="min-w-0">
          <div
            className={`flex h-full min-w-0 flex-col rounded-card border px-4 py-3 ${kaal ? "justify-center" : ""} ${
              nietGemeten ? "border-orange/30 bg-orange/[0.06]" : "border-line-soft bg-surface-tint"
            }`}
          >
            <p className={`label-theme flex items-center gap-1.5 text-label ${nietGemeten ? "text-orange-dark" : "text-ink-faint"}`}>
              {nietGemeten && <IconInfo className="h-3.5 w-3.5 shrink-0" />}
              {c.label}
            </p>
            {nietGemeten ? (
              <>
                <p className="mt-1 text-sm font-semibold leading-snug text-ink">{formatWaarde(c.waarde, c.eenheid)}</p>
                {c.toelichting && <p className="mt-1 text-meta text-ink-muted">{c.toelichting}</p>}
              </>
            ) : tekst ? (
              <TekstCijfer c={c} />
            ) : (
              <>
                <p className={`font-sans-w7 font-bold tabular-nums text-ink ${kaal ? "mt-1.5 text-2xl" : "mt-1 text-xl"}`}>
                  {formatWaarde(c.waarde, c.eenheid)}
                </p>
                <VergelijkingRegel cijfer={c} />
              </>
            )}
            <BenchmarkRegel cijfer={c} />
          </div>
          </MetInfo>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tabellen
// ---------------------------------------------------------------------------

type Cel = string | number | null;
type Richting = "hoger" | "lager" | "neutraal";

/**
 * H5: welke kant is goed voor het verschil in deze rij? Kosten per lead (of per sollicitatie, per
 * klik): lager is beter. Uitgaven en andere bedragen: geen oordeel. De rest (leads, sollicitaties,
 * sessies, weergaven): hoger is beter.
 */
function richtingVoor(rij: Cel[], kolommen: Tabel["kolommen"], verschilKolom: number): Richting {
  const label = typeof rij[0] === "string" ? rij[0] : "";
  if (/kosten per|per lead|per sollicitatie|per klik|\bcpl\b|\bcpc\b/i.test(label)) return "lager";
  if (/uitgaven|waarvan|budget|kosten/i.test(label)) return "neutraal";
  const ervoor = kolommen[verschilKolom - 1];
  if (ervoor?.eenheid === "euro" || /uitgaven/i.test(ervoor?.label ?? "")) return "neutraal";
  return "hoger";
}

/** Het teken van een verschil: "+23%", "−3,7%", 0,23 of "gelijk"/"n.v.t." (geen teken). */
function tekenVan(w: Cel): 1 | -1 | 0 {
  if (typeof w === "number") return w > 0 ? 1 : w < 0 ? -1 : 0;
  if (typeof w !== "string") return 0;
  if (/^\s*\+\s*\d/.test(w)) return 1;
  if (/^\s*[−-]\s*\d/.test(w)) return -1;
  return 0;
}

function verschilKleur(w: Cel, richting: Richting): string {
  const t = tekenVan(w);
  if (t === 0 || richting === "neutraal") return "";
  const goed = richting === "hoger" ? t > 0 : t < 0;
  return goed ? "text-positive font-medium" : "text-negative font-medium";
}

const isSubtotaal = (rij: Cel[]) => typeof rij[0] === "string" && /^subtotaal\b/i.test(rij[0]);
const isTotaal = (rij: Cel[]) => typeof rij[0] === "string" && /^totaal\b/i.test(rij[0]);

function mediaan(waarden: number[]): number | null {
  if (waarden.length === 0) return null;
  const s = [...waarden].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const DAG = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * C16: lange kolomkoppen korter, zodat de kop op één regel past. De volledige naam staat in de
 * tooltip van de kop.
 */
const KORTER: [RegExp, string][] = [
  [/^kosten per conversie of lead$/i, "€ per conversie"],
  [/^klikken die een sessie werden$/i, "Klik → sessie"],
  [/^betrokkenheidstijd per sessie(\s*\(s\))?$/i, "Tijd per sessie"],
  [/^sessies op (de )?campagnepagina$/i, "Sessies"],
  [/^proefritten per 100 sessies$/i, "Per 100 sessies"],
  [/^mediakosten per proefrit$/i, "€ per proefrit"],
  [/^kosten per /i, "€ per "],
];
function korteKop(label: string): string {
  for (const [patroon, kort] of KORTER) if (patroon.test(label)) return label.replace(patroon, kort);
  return label;
}

/** C11: een seconden-kolom ("… (s)", "tijd per sessie") toont minuten:seconden. */
const isSecondenKolom = (label: string) => /\(s\)\s*$|tijd per sessie/i.test(label);
/** C12/C19: de eerste kolom noemt een kanaal, platform of bron. */
const isKanaalKolom = (label: string) => /^(kanaal|platform|bron|herkomst)$/i.test(label.trim());

/**
 * C9: een tabel met alleen een naam, een aantal en een aandeel leest beter als balkjes. En een
 * tabel van twee regels waarvan er één 0 is ("Nieuw 50, Gebruikt 0") als één regel.
 */
function AandeelBalken({ tabel }: { tabel: Tabel }) {
  const k = tabel.kolommen;
  const aandeelKolom = k.findIndex((x) => /aandeel/i.test(x.label));
  const aantalKolom = k.findIndex((x, i) => i > 0 && i !== aandeelKolom);
  const getal = (w: Cel) => (typeof w === "number" ? w : 0);
  const max = Math.max(1, ...tabel.rijen.map((r) => getal(r[aantalKolom])));
  return (
    <div>
      {tabel.titel && <p className="mb-3 text-sm font-semibold text-ink">{tabel.titel}</p>}
      <ul className="flex flex-col gap-2.5">
        {tabel.rijen.map((r, i) => {
          const aantal = getal(r[aantalKolom]);
          const pct = aandeelKolom >= 0 && typeof r[aandeelKolom] === "number" ? (r[aandeelKolom] as number) : (aantal / max) * 100;
          return (
            <li key={i} className="grid grid-cols-[minmax(8rem,14rem)_minmax(0,1fr)_4.5rem_3.5rem] items-center gap-3 text-sm">
              <span className="truncate text-ink">{r[0]}</span>
              <span className="h-2 rounded-pill bg-surface">
                <span className="block h-full rounded-pill bg-primary/70" style={{ width: `${Math.min(100, Math.max(aantal > 0 ? 1.5 : 0, (aantal / max) * 100))}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums text-ink">{formatWaarde(aantal, k[aantalKolom]?.eenheid ?? "aantal")}</span>
              <span className="text-right tabular-nums text-ink-muted">{aandeelKolom >= 0 ? formatWaarde(pct, "procent") : ""}</span>
            </li>
          );
        })}
      </ul>
      {tabel.totaal && (
        <p className="mt-3 flex justify-between border-t border-line-soft pt-2 text-sm font-semibold text-ink">
          <span>{tabel.totaal[0]}</span>
          <span className="tabular-nums">{formatWaarde(tabel.totaal[aantalKolom], k[aantalKolom]?.eenheid ?? "aantal")}</span>
        </p>
      )}
      {tabel.voetnoot && <p className="mt-1.5 text-meta text-ink-faint">{tabel.voetnoot}</p>}
    </div>
  );
}

function isAandeelTabel(t: Tabel): boolean {
  const k = t.kolommen;
  return k.length === 3 && k.some((x) => /aandeel/i.test(x.label)) && t.rijen.length >= 2 && t.rijen.length <= 12 && t.rijen.every((r) => typeof r[0] === "string");
}

function isTweeRegels(t: Tabel): boolean {
  return t.kolommen.length === 2 && t.rijen.length === 2 && t.rijen.some((r) => r[1] === 0);
}

/** Zoveel rijen staan er standaard; een langere tabel klapt open met "Toon alle" (H7). */
const EERSTE_RIJEN = 10;
const LANG_VANAF = 13;

/** Een tabel uit de analyse: getallen rechts uitgelijnd in de eenheid van hun kolom. */
export function AnalyseTabel({ tabel, verbergTitel = false }: { tabel: Tabel; verbergTitel?: boolean }) {
  const [alles, setAlles] = useState(false);
  const [sortering, setSortering] = useState<{ kolom: number; op: 1 | -1 } | null>(null);
  const k = tabel.kolommen;

  // H11: Cluster en Bedrijf in één kolom ("PGZ · Porsche Groep Zuid"), zodat een rij op één regel past.
  const clusterKolom = k.findIndex((x) => /^cluster$/i.test(x.label.trim()));
  const bedrijfKolom = k.findIndex((x) => /^bedrijf$/i.test(x.label.trim()));
  const samenvoegen = clusterKolom > 0 && bedrijfKolom > 0;
  const zichtbaar = k.map((_, i) => i).filter((i) => !(samenvoegen && i === clusterKolom));

  const verschilKolommen = new Set(k.map((x, i) => (/^verschil/i.test(x.label.trim()) ? i : -1)).filter((i) => i >= 0));
  const heeftGroepen = tabel.rijen.some((r) => isSubtotaal(r) || isTotaal(r));

  // H12: uitschieters. Kosten per lead boven 2,5 keer de mediaan en campagnes met uitgaven maar 0 leads.
  const perLeadKolom = k.findIndex((x) => /^per lead$/i.test(x.label.trim()));
  const leadsKolom = k.findIndex((x) => /^leads$/i.test(x.label.trim()));
  const uitgavenKolom = k.findIndex((x) => /^uitgaven$/i.test(x.label.trim()));
  const perLeadMediaan =
    perLeadKolom >= 0 ? mediaan(tabel.rijen.map((r) => r[perLeadKolom]).filter((w): w is number => typeof w === "number" && w > 0)) : null;
  const isZonderLeads = (r: Cel[]) =>
    leadsKolom >= 0 && r[leadsKolom] === 0 && (uitgavenKolom < 0 || (typeof r[uitgavenKolom] === "number" && (r[uitgavenKolom] as number) > 0));
  // C10: alleen een uitschieter als het de uitzondering is. Hebben de meeste rijen 0 leads (Meta-leads
  // per advertentie, terwijl het doel in GA4 telt), dan markeren we niets.
  const aantalZonder = tabel.rijen.filter(isZonderLeads).length;
  const zonderLeads = (r: Cel[]) => aantalZonder > 0 && aantalZonder <= Math.max(1, tabel.rijen.length / 3) && isZonderLeads(r);

  // H7: sorteren op een kolom (niet in een tabel met subtotalen: dan valt de opbouw uit elkaar).
  const rijen = useMemo(() => {
    if (!sortering || heeftGroepen) return tabel.rijen;
    const { kolom, op } = sortering;
    return [...tabel.rijen].sort((a, b) => {
      const x = a[kolom];
      const y = b[kolom];
      if (typeof x === "number" && typeof y === "number") return (x - y) * op;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return String(x).localeCompare(String(y), "nl") * op;
    });
  }, [tabel.rijen, sortering, heeftGroepen]);
  const lang = rijen.length >= LANG_VANAF;
  const getoond = lang && !alles ? rijen.slice(0, EERSTE_RIJEN) : rijen;
  const kleuren = useGrafiekKleuren();

  // C19: in een tabel per kanaal of bron een zacht balkje achter de eerste getallenkolom.
  const balkKolom =
    isKanaalKolom(k[0]?.label ?? "") && tabel.rijen.length <= 12
      ? k.findIndex((x, i) => i > 0 && tabel.rijen.some((r) => typeof r[i] === "number") && !/aandeel|%|per |verschil/i.test(x.label))
      : -1;
  const balkMax = balkKolom >= 0 ? Math.max(1, ...tabel.rijen.map((r) => (typeof r[balkKolom] === "number" ? (r[balkKolom] as number) : 0))) : 1;

  const cel = (rij: Cel[], i: number, nadruk: boolean) => {
    const waarde = rij[i];
    const kolom = k[i];
    const getal = typeof waarde === "number";
    // Een getallenkolom lijnt rechts uit, ook een cel met tekst als "n.v.t.".
    const rechts = getal || (i > 0 && kolom?.eenheid !== undefined && kolom.eenheid !== "tekst");
    const eenheid = getal && isSecondenKolom(kolom?.label ?? "") ? "seconden" : (kolom?.eenheid ?? "aantal");
    let inhoud: React.ReactNode = getal ? formatWaarde(waarde, eenheid) : (waarde ?? "—");
    let kleur = i === 0 ? "font-medium text-ink" : getal ? "text-ink" : "text-ink-muted";
    let stijl: React.CSSProperties | undefined;
    // C11: een datum als "2 okt" in plaats van "2026-10-02"; sinds 2 december 2026 in een weekkolom het weeknummer
    // ("wk 48", met de dagen in de tooltip) en een maand bij naam.
    if (typeof waarde === "string") {
      const periode = periodeCel(kolom?.label ?? "", waarde);
      if (periode) inhoud = isWeekKolom(kolom?.label ?? "") ? <span data-tip={weekLang(waarde.trim())}>{periode}</span> : periode;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(waarde)) inhoud = DAG.format(new Date(`${waarde}T00:00:00Z`));
    }
    // C12: "niet opgehaald" is geen waarde; een rustig streepje met uitleg.
    if (typeof waarde === "string" && /^niet opgehaald$/i.test(waarde.trim())) {
      inhoud = (
        <span className="text-ink-faint" data-tip="Niet opgehaald">
          –
        </span>
      );
    }
    // C12: een kanaal of platform met zijn vaste kleur als stipje.
    if (typeof waarde === "string" && isKanaalKolom(kolom?.label ?? "")) {
      const kl = vasteKleur(waarde, kleuren.categorieen);
      if (kl) {
        inhoud = (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: kl }} />
            {waarde}
          </span>
        );
      }
    }
    // C19: het balkje achter de cel (rechts uitgelijnd, dus van rechts naar links).
    if (i === balkKolom && getal && !nadruk) {
      const pct = Math.max(0, Math.min(100, ((waarde as number) / balkMax) * 100));
      stijl = {
        backgroundImage: `linear-gradient(to left, color-mix(in srgb, var(--color-primary) 11%, transparent) ${pct}%, transparent ${pct}%)`,
      };
    }
    // H19: een nul is geen nieuws; lichter, zodat de echte waarden opvallen.
    if (getal && waarde === 0) kleur = "text-ink-faint";
    if (verschilKolommen.has(i)) kleur = `${kleur} ${verschilKleur(waarde, richtingVoor(rij, k, i))}`;
    // H14: Ja/Nee als vinkje of kruisje.
    if (typeof waarde === "string" && /^(ja|nee)$/i.test(waarde.trim())) {
      const ja = /^ja$/i.test(waarde.trim());
      inhoud = (
        <span className={`inline-flex items-center gap-1.5 ${ja ? "text-positive" : "text-orange-dark"}`}>
          {ja ? <IconCheck className="h-3.5 w-3.5" /> : <IconClose className="h-3.5 w-3.5" />}
          {ja ? "Ja" : "Nee"}
        </span>
      );
    }
    if (samenvoegen && i === bedrijfKolom) {
      const cluster = rij[clusterKolom];
      if (cluster && String(cluster) !== String(waarde)) {
        inhoud = (
          <>
            <span className="text-ink-faint">{cluster} · </span>
            {inhoud}
          </>
        );
      }
    }
    if (i === perLeadKolom && getal && perLeadMediaan !== null && (waarde as number) > 2.5 * perLeadMediaan) {
      kleur = "font-semibold text-negative";
    }
    if (i === leadsKolom && zonderLeads(rij)) kleur = "font-semibold text-orange-dark";
    return (
      <td
        key={i}
        style={stijl}
        className={`px-3 py-2 ${rechts ? "text-right tabular-nums" : ""} ${i === 0 ? "min-w-[14rem]" : "whitespace-nowrap"} ${kleur} ${
          nadruk ? "font-semibold" : ""
        }`}
      >
        {inhoud}
      </td>
    );
  };

  const kop = (i: number) => {
    const x = k[i];
    const links = i === 0 || x.eenheid === "tekst" || (samenvoegen && i === bedrijfKolom);
    const kan = !heeftGroepen && rijen.length > 3;
    const actief = sortering?.kolom === i;
    const label = samenvoegen && i === bedrijfKolom ? "Bedrijf" : korteKop(x.label);
    const ingekort = label !== x.label && !(samenvoegen && i === bedrijfKolom);
    return (
      <th
        key={i}
        aria-sort={actief ? (sortering?.op === 1 ? "ascending" : "descending") : undefined}
        data-tip={ingekort ? x.label : undefined}
        className={`label-theme sticky top-0 z-10 border-b border-line-soft bg-surface-tint px-3 py-2 text-label font-normal text-ink-faint ${
          label.length <= 14 ? "whitespace-nowrap" : ""
        } ${
          links ? "text-left" : "text-right"
        }`}
      >
        {kan ? (
          <button
            type="button"
            onClick={() =>
              setSortering((s) => (s?.kolom === i ? (s.op === -1 ? { kolom: i, op: 1 } : null) : { kolom: i, op: x.eenheid === "tekst" || i === 0 ? 1 : -1 }))
            }
            className={`inline-flex items-center gap-1 [text-transform:inherit] transition-colors hover:text-ink ${actief ? "text-ink" : ""} ${links ? "" : "flex-row-reverse"}`}
          >
            {label}
            <span aria-hidden="true" className={`text-[9px] ${actief ? "opacity-100" : "opacity-0"}`}>
              {sortering?.op === 1 ? "▲" : "▼"}
            </span>
          </button>
        ) : (
          label
        )}
      </th>
    );
  };

  if (isAandeelTabel(tabel)) return <AandeelBalken tabel={verbergTitel ? { ...tabel, titel: undefined } : tabel} />;
  if (isTweeRegels(tabel)) {
    return (
      <div>
        {tabel.titel && !verbergTitel && <p className="mb-2 text-sm font-semibold text-ink">{tabel.titel}</p>}
        <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-muted">
          {tabel.rijen.map((r, i) => (
            <span key={i}>
              {r[0]}: <span className={`font-semibold tabular-nums ${r[1] === 0 ? "text-ink-faint" : "text-ink"}`}>{formatWaarde(r[1], k[1]?.eenheid ?? "aantal")}</span>
            </span>
          ))}
        </p>
        {tabel.voetnoot && <p className="mt-1.5 text-meta text-ink-faint">{tabel.voetnoot}</p>}
      </div>
    );
  }

  return (
    <div>
      {tabel.titel && !verbergTitel && <p className="mb-2 text-sm font-semibold text-ink">{tabel.titel}</p>}
      <div className={`overflow-x-auto rounded-card border border-line-soft ${lang && alles ? "max-h-[70vh] overflow-y-auto" : ""}`}>
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>{zichtbaar.map((i) => kop(i))}</tr>
          </thead>
          <tbody className="[&_tr:not(:last-child)_td]:border-b [&_td]:border-line-soft">
            {getoond.map((rij, r) => {
              // H10: subtotalen en een totaalregel herkenbaar: halfvet met een licht vlak, en een
              // lijn boven het totaal.
              const sub = isSubtotaal(rij);
              const tot = isTotaal(rij);
              return (
                <tr
                  key={r}
                  className={`${sub ? "bg-surface-tint" : ""} ${tot ? "bg-surface-tint [&_td]:border-t [&_td]:!border-t-line" : ""}`}
                >
                  {zichtbaar.map((i) => cel(rij, i, sub || tot))}
                </tr>
              );
            })}
          </tbody>
          {tabel.totaal && (
            <tfoot>
              <tr className="bg-surface-tint font-semibold [&_td]:border-t [&_td]:border-line">{zichtbaar.map((i) => cel(tabel.totaal!, i, true))}</tr>
            </tfoot>
          )}
        </table>
      </div>
      {lang && (
        <button
          type="button"
          onClick={() => setAlles((x) => !x)}
          aria-expanded={alles}
          className="mt-2 inline-flex items-center gap-1.5 rounded-button px-2 py-1 -ml-2 text-sm font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-surface hover:text-ink"
        >
          <IconChevronDown className={`h-4 w-4 transition-transform duration-[var(--duur-snel)] ${alles ? "rotate-180" : ""}`} />
          {alles ? "Toon minder" : `Toon alle ${rijen.length} rijen`}
        </button>
      )}
      {tabel.voetnoot && <p className="mt-1.5 text-meta text-ink-faint">{tabel.voetnoot}</p>}
    </div>
  );
}

/**
 * De linkerkant (3/4) van een tabblad: kop, kerncijfers, de leeswijzer, grafieken en tabellen.
 * Alle blokken zijn optioneel; de prompt bepaalt welke een sectie gebruikt. Bevindingen en
 * acties staan niet hier maar in de rechterkolom van het tabblad.
 */
export default function SectieBlok({ sectie }: { sectie: Sectie }) {
  const bron = useMemo(() => ({ datasets: datasetsVan([sectie]), grafieken: sectie.grafieken ?? [] }), [sectie]);
  return (
    <StapBronProvider value={bron}>
    <section className="rounded-panel border border-line bg-card shadow-subtle">
      <header className="border-b border-line-soft px-6 py-4">
        <h3 className="font-sans-w7 text-base font-bold text-ink">{sectie.titel}</h3>
        {sectie.ondertitel && <p className="mt-0.5 text-meta text-ink-muted">{sectie.ondertitel}</p>}
      </header>
      <div className="flex flex-col gap-5 px-6 py-5">
        {sectie.kerncijfers && <KerncijferRij cijfers={sectie.kerncijfers} />}
        {sectie.tekst && (
          <div className="max-w-[90ch] text-sm text-ink-muted">
            <Markdown tekst={sectie.tekst} />
          </div>
        )}
        {sectie.grafieken && sectie.grafieken.length > 0 && (
          <div className={`grid gap-4 ${sectie.grafieken.length > 1 ? "xl:grid-cols-2" : ""}`}>
            {sectie.grafieken.map((g, i) => (
              <AnalyseGrafiek key={i} grafiek={g} />
            ))}
          </div>
        )}
        {sectie.tabellen?.map((t, i) => <AnalyseTabel key={i} tabel={t} />)}
      </div>
    </section>
    </StapBronProvider>
  );
}
