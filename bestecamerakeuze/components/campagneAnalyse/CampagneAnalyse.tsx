"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import FilterBar from "@/components/FilterBar";
import FilterSelect from "@/components/FilterSelect";
import Inlogprompt from "@/components/Inlogprompt";
import { getBrandLogo } from "@/components/brandLogos";
import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCheck,
  IconChevronUpDown,
  IconKolomKeuze,
  IconPlus,
  IconSettings,
  IconWeergaveHorizontaal,
  IconWeergaveVerticaal,
} from "@/components/icons";
import CampagneZijbalk from "@/components/marketingAnalyse/CampagneZijbalk";
import VoorstellenBalk from "@/components/marketingAnalyse/VoorstellenBalk";
import { toonMelding } from "@/lib/meldingen";
import HoverKaart from "@/components/campagneAnalyse/HoverKaart";
import RapportBlokken from "@/components/campagneAnalyse/RapportBlokken";
import {
  analyseDatumLabel,
  kaartBezoekers,
  kaartCtr,
  kaartDoel,
  kaartKostenPerKlik,
  kaartKostenPerLead,
  kaartLeadsGa4,
  kaartSyntecLeads,
  kaartSyntecOrders,
  kaartUitgaven,
  kaartAlleLeadEvents,
  kaartBriefing,
  kaartCpm,
  kaartKostenPerBezoeker,
  kaartPlatform,
  kaartPrognoseLeads,
  kaartPrognoseUitgaven,
  kaartFrequentie,
  kaartVertoningen,
  type Kaart,
  type KaartBron,
} from "@/components/campagneAnalyse/hoverKaarten";
import { LabelBadge } from "@/components/marketingAnalyse/onderdelen";
import {
  filterOpOnline,
  isCampagneAnalyse,
  kolomZichtbaar,
  KOLOMMEN_SLEUTEL,
  leadEventsVerdeling,
  leesKolomKeuzes,
  leesWeergave,
  ONLINE_FILTERS,
  sorteerOpWaarde,
  telOnline,
  tijdVoortgang,
  vertoningenVerdeling,
  volgendeSortering,
  WEERGAVE_SLEUTEL,
  zetKolom,
  type KolomKeuzes,
  type OnlineFilter,
  type Sortering,
  type TijdVoortgang,
  type Weergave,
} from "@/lib/campagneAnalyseOverzicht";
import { bedrijfOpties, filterTimeline, merkOpties } from "@/lib/campagneTimeline";
import {
  bedrijvenLabel,
  budgetTempo,
  formatWaarde,
  isLive,
  looptijdLabel,
  overzichtCijfers,
  sorteerOpStatus,
  vandaagNL,
  versieLabel,
  type BudgetTempo,
  type OverzichtCijfers,
} from "@/lib/marketingAnalyse/rekenen";
import { bepaalKernpunten } from "@/lib/marketingAnalyse/kernpunten";
import { STANDAARD_SEMANTIEK } from "@/lib/marketingAnalyse/standaardSemantiek";
import type { MaCampagne, MaOpzet, MaOverzichtRegel, MaVoorstel, MaZoekronde } from "@/lib/marketingAnalyse/types";
import {
  aandeel,
  frequentieUit,
  kostenPer,
  leesUitsplitsing,
  prognoseBijHuidigTempo,
  vergelijkNaam,
} from "@/lib/marketingAnalyse/uitsplitsing";
import { SkeletTabel } from "@/components/Skelet";
import { navigeerIntern } from "@/lib/interneNavigatie";
import {
  haal,
  vergeet,
  haalAnalysesVoorafNaElkaar,
  KORT,
  OVERZICHT_URL,
  SEMANTIEK_URL,
  VOORSTELLEN_URL,
  type Overzicht,
} from "@/lib/marketingAnalyse/cache";

/**
 * Mag de gebruiker kiezen tussen Verticaal en Horizontaal? Sinds 30 november 2026 niet: de pagina is er
 * alleen nog in Horizontaal (één rij per campagne). De techniek van Verticaal staat er nog (de
 * schakelaar, de opgeslagen keuze en de kolomweergave): zet dit op true om hem terug te geven.
 */
const WEERGAVE_KEUZE_ZICHTBAAR = false;

const LABELKOLOM = 196;
const KOLOM_MIN = 280;
/** Weergave Horizontaal: de campagnekolom links, de minimale breedte per cijfer en de linkskolom rechts. */
const RIJKOP = 290;
const METRIEK_MIN = 150;
const ACTIES_KOLOM = 170;
/** Weergave Horizontaal: de vaste kolommen Looptijd en Signaal naast de gekozen cijfers. */
const LOOPTIJD_KOLOM = 170;
const SIGNAAL_KOLOM = 300;

type Toon = "neutraal" | "positief" | "negatief" | "waarschuwing";

const TOON_TEKST: Record<Toon, string> = {
  neutraal: "text-ink-faint",
  positief: "text-positive",
  negatief: "text-negative",
  waarschuwing: "text-orange-dark",
};

const TEMPO: Record<BudgetTempo, { naam: string; toon: Toon }> = {
  "op-schema": { naam: "Op schema", toon: "positief" },
  "te-snel": { naam: "Sneller dan de looptijd", toon: "negatief" },
  "te-langzaam": { naam: "Achter op de looptijd", toon: "waarschuwing" },
};

/**
 * A2: het budgettempo als klein label met icoon, in dezelfde vorm als het Online-label in de kop,
 * in plaats van losse gekleurde tekst. Groen = op schema, oranje = achter, rood = te snel.
 */
const PIL: Record<BudgetTempo, { vlak: string; icoon: ReactNode }> = {
  "op-schema": { vlak: "bg-positive/10 text-positive", icoon: <IconCheck className="h-3 w-3" /> },
  "te-snel": { vlak: "bg-negative/10 text-negative", icoon: <IconArrowUp className="h-3 w-3" /> },
  "te-langzaam": { vlak: "bg-orange/12 text-orange-dark vdu:bg-brand vdu:text-on-primary", icoon: <IconArrowDown className="h-3 w-3" /> },
};

function TempoPil({ tempo }: { tempo: BudgetTempo }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2 py-0.5 text-meta font-semibold leading-snug vdu:px-3 vdu:py-1 ${PIL[tempo].vlak}`}>
      <span aria-hidden="true">{PIL[tempo].icoon}</span>
      {TEMPO[tempo].naam}
    </span>
  );
}

/** Alles wat één kolom nodig heeft, één keer uitgerekend. */
type Kolom = {
  c: MaOverzichtRegel;
  o: OverzichtCijfers;
  geanalyseerd: boolean;
  online: boolean;
  tijd: TijdVoortgang | null;
  /** Wat de kaartjes bij het hoveren nodig hebben. */
  kaartBron: KaartBron;
};

/** "JJJJ-MM-DD" van de dag vóór een tijdstip; een analyse telt tot en met gisteren. */
function dagErvoor(tijdstip: string): string {
  const d = new Date(`${tijdstip.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** De link naar de analyse zelf: Marketing analyse opent hem uit de URL. */
function analyseHref(id: string): string {
  return `/?tab=marketing-analyse&analyse=${encodeURIComponent(id)}`;
}

/** Rechtstreeks naar de Dataverantwoording van de laatste analyse (de open stap staat in `mtab`). */
function verantwoordingHref(id: string): string {
  return `${analyseHref(id)}&mtab=verantwoording`;
}

// ---------------------------------------------------------------------------
// Kleine bouwstenen
// ---------------------------------------------------------------------------

/** Het grote getal van een cel. Zonder waarde een rustig streepje. */
function Groot({ children, toon = "neutraal" }: { children: ReactNode; toon?: Toon }) {
  const kleur = toon === "positief" ? "text-positive" : toon === "negatief" ? "text-negative" : "text-ink";
  return (
    <span className={`groot font-sans-w7 text-[22px] font-bold leading-none tabular-nums tracking-tight ${kleur}`}>
      {children}
    </span>
  );
}

function Leeg() {
  return <span className="font-sans-w7 text-[22px] font-bold leading-none text-ink-faint/60">—</span>;
}

function Meta({ children, toon = "neutraal" }: { children: ReactNode; toon?: Toon }) {
  return <span className={`text-meta ${TOON_TEKST[toon]}`}>{children}</span>;
}

/**
 * Een balk met wat er bereikt is, en optioneel een streepje voor het verstreken deel van de
 * looptijd (zoals op de analysepagina): zo zie je in één blik of het budget gelijk loopt met de tijd.
 */
function Meter({ pct, tijdPct, toon = "neutraal" }: { pct: number; tijdPct?: number | null; toon?: Toon }) {
  // A4: één kleurlogica voor elke balk: groen = gehaald, donker = op koers, oranje = achter, rood = over.
  const vul =
    toon === "negatief" ? "bg-negative" : toon === "positief" ? "bg-positive" : toon === "waarschuwing" ? "bg-orange vdu:bg-progress-fill" : "bg-progress-fill";
  const klem = (n: number) => Math.min(100, Math.max(0, n));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative h-1.5 w-full rounded-pill bg-progress-track"
    >
      <div
        className={`h-full rounded-pill ${vul} transition-[width] duration-[var(--duur-traag)] ease-merk`}
        style={{ width: `${klem(pct)}%` }}
      />
      {/* A5: waar de balk nu "hoort" te staan (verstreken deel van de looptijd): een driehoekje
          boven de balk met een lijntje erdoor, uitgelegd in de regel eronder ("▾ verwacht 35%"). */}
      {tijdPct != null && (
        <span aria-hidden="true" className="absolute -top-[7px] bottom-[-3px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${klem(tijdPct)}%` }}>
          <span className="h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent border-t-ink/60" />
          <span className="w-px flex-1 bg-ink/45" />
        </span>
      )}
    </div>
  );
}

/**
 * Een cel. Heeft hij een kaart, dan opent die bij de muis erboven en krijgt het grote getal een
 * stippellijntje: zo zie je welke cijfers meer te vertellen hebben (`HoverKaart`).
 */
function Cel({ children, kaart }: { children: ReactNode; kaart?: Kaart | null }) {
  const inhoud = <div className="flex flex-col items-start gap-2">{children}</div>;
  if (!kaart) return inhoud;
  return (
    <HoverKaart
      titel={kaart.titel}
      kaart={kaart.inhoud}
      // A3: geen stippellijn meer onder elk getal (te druk); de cel krijgt bij hover een zacht vlak.
      className="-m-2 cursor-default rounded-control p-2 transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-ink/[0.04]"
    >
      {inhoud}
    </HoverKaart>
  );
}

function StatusChip({ online }: { online: boolean }) {
  return online ? (
    <span
      data-tip="Online: vandaag valt binnen de looptijd"
      className="inline-flex items-center gap-1.5 rounded-pill bg-open-light px-2.5 py-1 text-meta font-semibold leading-none text-positive"
    >
      <span aria-hidden="true" className="live-stip h-1.5 w-1.5 rounded-full bg-open" />
      Online
    </span>
  ) : (
    <span
      data-tip="Offline: vandaag valt buiten de looptijd"
      className="inline-flex items-center gap-1.5 rounded-pill bg-closed-light px-2.5 py-1 text-meta font-semibold leading-none text-ink-muted"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-closed" />
      Offline
    </span>
  );
}

function MerkRegel({ merk }: { merk: string | null }) {
  if (!merk) return null;
  const Logo = getBrandLogo(merk);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {Logo && <Logo role="img" aria-label={merk} className="h-[18px] w-[18px] shrink-0 text-ink" />}
      <span className="truncate">{merk}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// De kop van een kolom: de hele kop is een link naar de analyse
// ---------------------------------------------------------------------------

/**
 * De briefing in het kort (doel, budget, modellen, campagnepagina's) als kaartje bij de campagne. Zonder
 * briefing alleen de tooltip "Open de analyse". Het kaartje omhult de link en is zelf geen tabstop: het
 * opent ook als de link de toetsfocus krijgt.
 */
function MetBriefing({ k, className = "", children }: { k: Kolom; className?: string; children: ReactNode }) {
  const kaart = kaartBriefing(k.c);
  if (!kaart) return <>{children}</>;
  return (
    <HoverKaart titel={kaart.titel} kaart={kaart.inhoud} focusbaar={false} className={className}>
      {children}
    </HoverKaart>
  );
}

function KolomKop({ k }: { k: Kolom }) {
  const { c, geanalyseerd, online, tijd } = k;
  const a = c.laatsteAnalyse;
  const briefing = kaartBriefing(c) !== null;
  return (
    <MetBriefing k={k} className="h-full rounded-none">
    <a
      href={analyseHref(c.id)}
      data-tip={briefing ? undefined : `Open de analyse van ${c.naam}`}
      className="group/kop flex h-full flex-col gap-3 px-5 pb-5 pt-5 text-left transition-colors duration-[var(--duur-snel)] hover:bg-surface-tint"
    >
      <div className="flex items-center justify-between gap-2">
        <StatusChip online={online} />
        <IconArrowRight className="h-4 w-4 -translate-x-1 text-primary opacity-0 transition-all duration-[var(--duur-snel)] ease-merk group-hover/kop:translate-x-0 group-hover/kop:opacity-100" />
      </div>

      <div className="min-w-0">
        <h3 className="line-clamp-2 min-h-[2.75em] text-[18px] font-semibold leading-snug text-ink transition-colors duration-[var(--duur-snel)] group-hover/kop:text-primary">
          {c.naam}
        </h3>
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-meta text-ink-muted">
          <MerkRegel merk={c.merk} />
          {c.merk && <span aria-hidden="true" className="text-ink-faint">·</span>}
          <span className="truncate">{bedrijvenLabel(c.bedrijven)}</span>
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 text-meta">
          <span className="text-ink-muted">{looptijdLabel(c.startdatum, c.einddatum)}</span>
          {tijd && online && (
            <span className="shrink-0 tabular-nums text-ink-faint">
              dag {tijd.dag} van {tijd.dagen}
            </span>
          )}
        </div>
        {tijd && <Meter pct={tijd.pct} toon="neutraal" />}
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-faint">
        {a ? (
          // A6: "tussentijds" als tekst in de regel (staat bij bijna elke campagne, dus geen label
          // waard); alleen een eindevaluatie krijgt een label, want die wijkt af.
          <>
            <span>
              Analyse {versieLabel(a.versie, a.geanalyseerdOp)}
              {a.label === "tussentijds" && " · tussentijds"}
            </span>
            {a.label === "eind" && <LabelBadge label={a.label} />}
          </>
        ) : (
          <span>{geanalyseerd ? "" : "Nog niet geanalyseerd"}</span>
        )}
      </div>
    </a>
    </MetBriefing>
  );
}

/**
 * Weergave Horizontaal: de eerste cel van een rij, in het schone ontwerp (VDU V2): een stip voor de
 * status, de naam als link en eronder bedrijf en merk op één regel. Looptijd, signaal en analyse staan
 * in eigen kolommen; er zijn nooit meer dan twee regels in een cel.
 */
function RijKop({ k }: { k: Kolom }) {
  const { c, online } = k;
  const sub = [bedrijvenLabel(c.bedrijven), c.merk].filter(Boolean).join(" · ");
  return (
    <div className="flex items-start gap-3">
      <span
        aria-label={online ? "Online" : "Offline"}
        data-tip={online ? "Online: vandaag valt binnen de looptijd" : "Offline: vandaag valt buiten de looptijd"}
        className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${online ? "live-stip bg-open" : "border-[1.5px] border-ink-faint"}`}
      />
      <div className="min-w-0">
        <MetBriefing k={k} className="self-start">
          <a
            href={analyseHref(c.id)}
            data-tip={kaartBriefing(c) ? undefined : `Open de resultaten van ${c.naam}`}
            className="text-[15px] font-bold leading-snug text-ink transition-colors duration-[var(--duur-snel)] ease-merk hover:text-primary"
          >
            {c.naam}
          </a>
        </MetBriefing>
        {sub && <p className="mt-0.5 truncate text-meta text-ink-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** Looptijd: alleen de datums (30 november 2026, op verzoek), zonder de dag in de looptijd. */
function LooptijdCel({ k }: { k: Kolom }) {
  const { c } = k;
  return <p className="whitespace-nowrap text-sm text-ink">{looptijdLabel(c.startdatum, c.einddatum)}</p>;
}

/**
 * Signaal (30 november 2026, op verzoek): één plus en één min per campagne, de twee punten met de meeste
 * impact. De analyse zelf bepaalt ze (`resultaat.kernpunten`); voor oudere analyses valt het terug op haar
 * hoogste actie (min) en op de cijfers (plus), zie `lib/marketingAnalyse/kernpunten.ts`. Elke regel is één
 * regel tekst; de toelichting staat in de tooltip. Zonder analyse staat er "Nog niet geanalyseerd".
 */
function SignaalCel({ k }: { k: Kolom }) {
  const { o, tijd, geanalyseerd, c } = k;
  if (!geanalyseerd || !c.laatsteAnalyse) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-pill bg-line-soft px-3 py-1 text-meta text-ink-muted">
        Nog niet geanalyseerd
      </span>
    );
  }
  const { plus, min } = bepaalKernpunten({
    kernpunten: c.laatsteAnalyse.kernpunten,
    aanbevelingen: c.laatsteAnalyse.aanbevelingen,
    gehaaldPct: o.gehaaldPct,
    besteedPct: o.besteedPct,
    tijdPct: tijd?.pct ?? null,
    leads: o.leads,
    doelLeads: o.doelLeads,
  });
  if (!plus && !min) return <span className="text-sm text-ink-faint">—</span>;
  const regel = (teken: "+" | "−", punt: typeof plus, kleur: string) =>
    punt ? (
      <p
        className="flex items-baseline gap-2"
        data-tip={`${punt.toelichting || punt.titel}${punt.afgeleid ? " (afgeleid; de volgende analyse geeft het kernpunt van de analist)" : ""}`}
      >
        <span aria-label={teken === "+" ? "Plus" : "Min"} className={`w-3 shrink-0 text-center font-sans-w7 text-sm font-bold ${kleur}`}>
          {teken}
        </span>
        <span className="line-clamp-2 text-sm leading-snug text-ink">{punt.titel}</span>
      </p>
    ) : null;
  return (
    <div className="flex max-w-[280px] flex-col gap-1.5">
      {regel("+", plus, "text-positive")}
      {regel("−", min, "text-negative")}
    </div>
  );
}

/**
 * Het tandwieltje rechts van Bekijk resultaten: opent de briefing (doel, budget, looptijd …) in de
 * zijbalk om aan te passen, dezelfde als het potlood op Marketing analyse.
 */
function BriefingKnop({ k, onBewerk }: { k: Kolom; onBewerk: (c: MaCampagne) => void }) {
  return (
    <button
      type="button"
      onClick={() => onBewerk(k.c)}
      data-tip="Briefing bewerken"
      aria-label={`Briefing van ${k.c.naam} bewerken`}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-line-soft hover:text-ink"
    >
      <IconSettings className="h-[18px] w-[18px]" />
    </button>
  );
}

/** De ene knop per rij: naar de resultaten van de campagne. De hele rij doet hetzelfde (zie `rijKlik`). */
function ResultatenKnop({ k }: { k: Kolom }) {
  return (
    <a
      href={analyseHref(k.c.id)}
      className="inline-block whitespace-nowrap rounded-button border border-line px-3.5 py-2 text-sm font-semibold text-ink transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink hover:bg-ink hover:text-card"
    >
      Bekijk resultaten
    </a>
  );
}

/**
 * Een klik ergens op de rij (ook op de budgetbalk) gaat naar de resultaten van die campagne. Links en
 * knoppen in de rij houden hun eigen werking, en een geselecteerde tekst telt niet als klik.
 */
function rijKlik(e: React.MouseEvent<HTMLElement>, id: string) {
  if ((e.target as HTMLElement).closest("a, button, input, select, textarea")) return;
  if (window.getSelection()?.toString()) return;
  const href = analyseHref(id);
  if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
  // Zonder herladen (lib/interneNavigatie.ts): de resultaten staan er meteen.
  else navigeerIntern(href);
}

/**
 * A12: een rustige tekstlink in plaats van vier gelijke knoppen; hij kleurt mee als je in zijn kolom
 * (of rij) bent. De kop opent de analyse ook. Daarnaast rechtstreeks naar de Dataverantwoording, om per
 * campagne snel iets weg te halen (−) of toe te voegen (+) voor de volgende analyse. Bewust subtiel (op
 * verzoek): een kleine grijze tekstlink zonder rand, donkerder bij hover. Alleen als er een analyse is.
 */
function AnalyseLinks({ k, actief, onderElkaar = false }: { k: Kolom; actief: boolean; onderElkaar?: boolean }) {
  return (
    <div
      className={
        onderElkaar
          ? "flex flex-col items-start gap-1.5"
          : "flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
      }
    >
      <a
        href={analyseHref(k.c.id)}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors duration-[var(--duur-snel)] ease-merk hover:text-primary ${
          actief ? "text-primary" : "text-ink-muted"
        }`}
      >
        Bekijk analyse
        <IconArrowRight className="h-3.5 w-3.5" />
      </a>
      {k.c.laatsteAnalyse && (
        <a
          href={verantwoordingHref(k.c.id)}
          data-tip="Bekijk per bron wat is meegenomen, en haal eraf of voeg toe voor de volgende analyse"
          className="whitespace-nowrap text-meta text-ink-faint underline-offset-2 transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink hover:underline"
        >
          Dataverantwoording
        </a>
      )}
    </div>
  );
}

/**
 * De knop Kolommen (sinds 1 december 2026 rechtsboven in de tabel, in de kop van de kolom met
 * "Bekijk resultaten"; rechtsboven in het scherm staat nu de schakelaar Overzicht / Timeline):
 * een lijstje met vinkjes per groep, om
 * kolommen (in Verticaal: rijen) te tonen of te verbergen. Elke kolom kan uit; de campagnekolom
 * staat er niet in en blijft altijd staan.
 */
function KolomKiezer({
  groepen,
  keuzes,
  onChange,
}: {
  groepen: Groep[];
  keuzes: KolomKeuzes;
  onChange: (k: KolomKeuzes) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lijstRef = useRef<HTMLDivElement>(null);
  // De knop staat in de tabelkop, en de tabel knipt af (overflow): de lijst gaat daarom via een
  // portal naar <body>, vast onder de knop, rechts uitgelijnd.
  const [plek, setPlek] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const zet = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPlek({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    };
    zet();
    const klik = (e: MouseEvent) => {
      const doel = e.target as Node;
      if (ref.current?.contains(doel) || lijstRef.current?.contains(doel)) return;
      setOpen(false);
    };
    const toets = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", klik);
    document.addEventListener("keydown", toets);
    window.addEventListener("scroll", zet, true);
    window.addEventListener("resize", zet);
    return () => {
      document.removeEventListener("mousedown", klik);
      document.removeEventListener("keydown", toets);
      window.removeEventListener("scroll", zet, true);
      window.removeEventListener("resize", zet);
    };
  }, [open]);

  const alle = groepen.flatMap((g) => g.rijen);
  const zichtbaar = (r: Rij) => kolomIn(keuzes, r);
  const aantal = alle.filter(zichtbaar).length;
  const afwijkend = Object.keys(keuzes).length > 0;

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        data-tip="Kies welke cijfers in de tabel staan"
        className={`flex h-9 items-center gap-1.5 rounded-control border bg-surface px-3 text-sm transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink vdu:hover:border-ink-faint ${
          open ? "border-ink-faint text-ink" : "border-line text-ink-muted"
        }`}
      >
        <IconKolomKeuze className="h-4 w-4" />
        Kolommen
        <span className="text-meta tabular-nums text-ink-faint">
          {aantal}/{alle.length}
        </span>
      </button>
      {open && plek && createPortal(
        <div
          ref={lijstRef}
          role="group"
          aria-label="Kolommen tonen of verbergen"
          style={{ top: plek.top, right: plek.right }}
          className="fixed z-50 max-h-[min(70vh,560px)] w-[280px] overflow-y-auto rounded-card border border-line bg-card p-2 text-left font-normal shadow-dropdown"
        >
          {groepen.map((g) => (
            <fieldset key={g.titel} className="px-1 pb-1 pt-2 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line-soft">
              <legend className="label-theme px-2 pb-1 text-label text-ink-faint">{g.titel}</legend>
              {g.rijen.map((r) => {
                const aan = zichtbaar(r);
                return (
                  <label
                    key={r.label}
                    data-tip={r.uitleg}
                    data-tip-plaats="links"
                    className="flex cursor-pointer items-center gap-2.5 rounded-control px-2 py-1.5 text-sm hover:bg-surface"
                  >
                    <input
                      type="checkbox"
                      checked={aan}
                      onChange={(e) => onChange(zetKolom(keuzes, r.label, r.standaard ?? false, e.target.checked))}
                      className="h-4 w-4 shrink-0 accent-ink"
                    />
                    <span className={aan ? "text-ink" : "text-ink-muted"}>{r.label}</span>
                  </label>
                );
              })}
            </fieldset>
          ))}
          <div className="mt-1 flex items-center justify-between border-t border-line-soft px-2 pb-1 pt-2">
            <span className="text-meta text-ink-faint">
              {aantal} van {alle.length} in beeld
            </span>
            <button
              type="button"
              disabled={!afwijkend}
              onClick={() => onChange({})}
              className="text-meta font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline disabled:cursor-default disabled:no-underline disabled:opacity-50"
            >
              Standaard herstellen
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * Rechtsboven in het scherm, links naast het oogje (zelfde vaste plek als het lampje op de
 * Kanalen-pagina's): wissel tussen campagnes als kolommen en campagnes als rijen. Staat in het
 * paneel zelf, dus alleen zichtbaar op dit tabblad.
 */
function WeergaveSchakelaar({ waarde, onChange }: { waarde: Weergave; onChange: (w: Weergave) => void }) {
  const opties: { id: Weergave; naam: string; tip: string; icoon: ReactNode }[] = [
    {
      id: "verticaal",
      naam: "Verticaal",
      tip: "Campagnes als kolommen naast elkaar, de cijfers als rijen",
      icoon: <IconWeergaveVerticaal className="h-4 w-4" />,
    },
    {
      id: "horizontaal",
      naam: "Horizontaal",
      tip: "Elke campagne één rij, de cijfers als kolommen",
      icoon: <IconWeergaveHorizontaal className="h-4 w-4" />,
    },
  ];
  return (
    <div
      role="group"
      aria-label="Weergave"
      className="flex h-9 items-center gap-0.5 rounded-control border border-line bg-surface p-0.5"
    >
      {opties.map((o) => {
        const actief = o.id === waarde;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={actief}
            data-tip={o.tip}
            className={`flex h-full items-center gap-1.5 rounded-[8px] px-2.5 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
              actief ? "bg-card vdu:bg-ink font-medium text-ink shadow-subtle vdu:text-card" : "text-ink-muted hover:text-ink"
            }`}
          >
            {o.icoon}
            {o.naam}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// De rijen
// ---------------------------------------------------------------------------

type Rij = {
  /** Ook de sleutel voor sorteren en voor de knop Kolommen (localStorage), dus uniek en liefst stabiel. */
  label: string;
  uitleg: string;
  render: (k: Kolom) => ReactNode;
  /** Het getal waarop de weergave Horizontaal sorteert; null = geen waarde (onderaan). Zonder: niet sorteerbaar. */
  waarde?: (k: Kolom) => number | null;
  /** Staat de kolom standaard in beeld? Sinds 30 november 2026 alleen Uitgaven en Leads; de rest via de knop Kolommen. */
  standaard?: boolean;
};

/** Is deze kolom in beeld: de keuze van de gebruiker, anders de standaard van de kolom. */
const kolomIn = (keuzes: KolomKeuzes, r: Rij): boolean => kolomZichtbaar(keuzes, r.label, r.standaard ?? false);

/** Alleen een cijfer als er een analyse is: zonder analyse toont de cel ook een streepje. */
const alsGeanalyseerd = (k: Kolom, w: number | null | undefined): number | null => (k.geanalyseerd ? (w ?? null) : null);

function syntecWaarde(k: Kolom, soort: "leads" | "orders"): number | null {
  const s = k.o.syntec;
  if (s.stand !== "cijfers") return null;
  return alsGeanalyseerd(k, soort === "leads" ? s.leads : s.orders);
}

type Groep = {
  titel: string;
  rijen: Rij[];
};

const BRON_UITLEG = {
  syntec:
    "Syntec, omdat het doel dat zegt: alleen leads met kanaalgroep Internet en udenhout.nl in Kanaal of Onderwerp, van de soort uit het doel",
  ga4: "Google Analytics (standaard): lead-events van de soort uit het doel, in sessies die op de campagnepagina('s) begonnen",
} as const;

function SyntecCel({
  k,
  soort,
}: {
  k: Kolom;
  soort: "leads" | "orders";
}) {
  const s = k.o.syntec;
  if (s.stand !== "cijfers") {
    return (
      <Cel>
        <span className="text-sm text-ink-faint">n.v.t.</span>
        <Meta>
          {s.stand === "briefing" ? `${s.mist[0].toUpperCase()}${s.mist.slice(1)} ontbreekt in de briefing` : "Geen Syntec-data voor dit bedrijf"}
        </Meta>
      </Cel>
    );
  }
  const waarde = soort === "leads" ? s.leads : s.orders;
  const toelichting = soort === "leads" ? s.leadsSoort : s.ordersSoort;
  const vdu = s.alleenVdu ? " · alleen Van den Udenhout" : "";
  return (
    <Cel kaart={soort === "leads" ? kaartSyntecLeads(k.kaartBron) : kaartSyntecOrders(k.kaartBron)}>
      {!k.geanalyseerd ? <Leeg /> : waarde === null ? <Leeg /> : <Groot>{formatWaarde(waarde)}</Groot>}
      <Meta>
        {k.geanalyseerd && waarde === null
          ? "Bij de volgende analyse"
          : `${toelichting ?? (soort === "leads" ? "Internetleads" : "Orders")}${vdu}`}
      </Meta>
    </Cel>
  );
}

// ---------------------------------------------------------------------------
// Kolommen van 29 november 2026 (op verzoek). Sinds 30 november staan ze net als de rest standaard
// in beeld. Alles komt uit dezelfde analyse (kerncijfers en de nagerekende uitsplitsing).
// ---------------------------------------------------------------------------

const PLATFORMS = ["Google Ads", "Meta Ads", "LinkedIn Ads"] as const;
type Platform = (typeof PLATFORMS)[number];

/**
 * Een platform uit een uitsplitsing. `undefined` = de analyse heeft geen (kloppende) uitsplitsing;
 * `null` = wel een uitsplitsing, maar dit platform is niet ingezet.
 */
function zoekPlatform<T extends { naam: string }>(lijst: readonly T[] | null, naam: Platform): T | null | undefined {
  if (!lijst) return undefined;
  return lijst.find((p) => vergelijkNaam(p.naam) === vergelijkNaam(naam)) ?? null;
}

function NietIngezet() {
  return <span className="text-sm text-ink-faint">Niet ingezet</span>;
}

function uitgavenPlatform(naam: Platform): Rij {
  return {
    label: `Uitgaven ${naam}`,
    uitleg: `Mediakosten in ${naam}, uit de uitsplitsing van de analyse (telt met de andere platforms op tot Uitgaven).`,
    waarde: (k) => {
      const p = zoekPlatform(k.kaartBron.u.kosten, naam);
      return k.geanalyseerd && p !== undefined ? (p?.kosten ?? 0) : null;
    },
    render: ({ o, geanalyseerd, kaartBron }) => {
      const p = zoekPlatform(kaartBron.u.kosten, naam);
      if (geanalyseerd && p === null) return <Cel><NietIngezet /></Cel>;
      return (
        <Cel kaart={geanalyseerd ? kaartPlatform(kaartBron, naam) : null}>
          {geanalyseerd && p ? <Groot>{formatWaarde(p.kosten, "euro")}</Groot> : <Leeg />}
          <Meta>
            {!geanalyseerd
              ? naam
              : p
                ? `${formatWaarde(aandeel(p.kosten, o.kosten), "procent")} van de uitgaven`
                : "Geen uitsplitsing in deze analyse"}
          </Meta>
        </Cel>
      );
    },
  };
}

const RIJ_KANAALKOSTEN: Rij = {
  label: "Extra kanaalkosten",
  uitleg:
    "De kosten uit de Kostenverdeling (Gaspedaal, Bing, DPG …), per maand verdeeld over de sessies van die bron/medium op de campagnepagina. Alleen Van den Udenhout; telt mee in Uitgaven.",
  waarde: (k) => (k.geanalyseerd ? k.o.kanaalkosten : null),
  render: ({ o, geanalyseerd, kaartBron }) => {
    const regels = kaartBron.u.kanaalkosten;
    return (
      <Cel>
        {geanalyseerd && o.kanaalkosten !== null ? <Groot>{formatWaarde(o.kanaalkosten, "euro")}</Groot> : <Leeg />}
        <Meta>
          {!geanalyseerd
            ? "Kostenverdeling"
            : o.kanaalkosten === null
              ? "Niet in deze analyse"
              : regels && regels.length > 0
                ? regels.map((r) => r.naam).join(", ")
                : `${formatWaarde(aandeel(o.kanaalkosten, o.kosten), "procent")} van de uitgaven`}
        </Meta>
      </Cel>
    );
  },
};

function ctrPlatform(naam: Platform): Rij {
  return {
    label: `CTR ${naam}`,
    uitleg: `Klikken ÷ vertoningen in ${naam}.${naam === "Meta Ads" ? " Meta telt linkklikken." : ""}`,
    waarde: (k) => (k.geanalyseerd ? (zoekPlatform(k.kaartBron.u.ctr, naam)?.ctr ?? null) : null),
    render: ({ geanalyseerd, kaartBron }) => {
      const p = zoekPlatform(kaartBron.u.ctr, naam);
      if (geanalyseerd && p === null) return <Cel><NietIngezet /></Cel>;
      return (
        <Cel>
          {geanalyseerd && p && p.ctr !== null ? <Groot>{formatWaarde(p.ctr, "procent")}</Groot> : <Leeg />}
          <Meta>
            {!geanalyseerd
              ? naam
              : p
                ? `${formatWaarde(p.klikken)} ${naam === "Meta Ads" ? "linkklikken" : "klikken"} · ${formatWaarde(p.vertoningen)} vertoningen`
                : "Geen uitsplitsing in deze analyse"}
          </Meta>
        </Cel>
      );
    },
  };
}

/** Een balk in twee delen: betaald (donker) en organisch (licht). */
function SplitBalk({ betaald, totaal }: { betaald: number; totaal: number }) {
  const pct = totaal > 0 ? Math.min(100, Math.max(0, (betaald / totaal) * 100)) : 0;
  return (
    <div aria-hidden="true" className="flex h-1.5 w-full overflow-hidden rounded-pill bg-progress-track">
      <div className="h-full bg-progress-fill" style={{ width: `${pct}%` }} />
      <div className="h-full flex-1 bg-progress-fill/30" />
    </div>
  );
}

const RIJ_VERTONINGEN: Rij = {
  label: "Vertoningen",
  uitleg: "Alle vertoningen, betaald (Google Ads, Meta Ads en LinkedIn Ads) en organisch. De balk: donker betaald, licht organisch.",
  waarde: (k) => alsGeanalyseerd(k, k.kaartBron.k?.vertoningen),
  render: ({ geanalyseerd, kaartBron }) => {
    const v = geanalyseerd ? vertoningenVerdeling(kaartBron.k?.vertoningen, kaartBron.k?.vertoningenAds) : null;
    return (
      <Cel kaart={kaartVertoningen(kaartBron)}>
        {v ? <Groot>{formatWaarde(v.totaal)}</Groot> : <Leeg />}
        {v && v.betaald !== null && <SplitBalk betaald={v.betaald} totaal={v.totaal} />}
        <Meta>
          {v && v.betaald !== null && v.organisch !== null
            ? `Betaald ${formatWaarde(v.betaald)} · organisch ${formatWaarde(v.organisch)}`
            : geanalyseerd && v
              ? "Betaald en organisch samen"
              : geanalyseerd
                ? "Bij de volgende analyse"
                : "Betaald en organisch"}
        </Meta>
      </Cel>
    );
  },
};

const RIJ_FREQUENTIE: Rij = {
  label: "Frequentie",
  uitleg:
    "Hoe vaak iemand gemiddeld een advertentie zag: vertoningen ÷ unieke mensen, gewogen over Google Ads, Meta Ads en LinkedIn Ads. Per platform bij de mouse-over.",
  waarde: (k) => (k.geanalyseerd ? (frequentieUit(k.kaartBron.u.bereik, k.kaartBron.k?.vertoningenAds)?.gemiddeld ?? null) : null),
  render: ({ geanalyseerd, kaartBron }) => {
    const f = geanalyseerd ? frequentieUit(kaartBron.u.bereik, kaartBron.k?.vertoningenAds) : null;
    return (
      <Cel kaart={kaartFrequentie(kaartBron)}>
        {f ? (
          <Groot>
            {new Intl.NumberFormat("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(f.gemiddeld)}×
          </Groot>
        ) : (
          <Leeg />
        )}
        <Meta>
          {f
            ? `Per persoon · ${f.perPlatform.length === 1 ? f.perPlatform[0].naam : `${f.perPlatform.length} platforms`}`
            : geanalyseerd
              ? "Bij de volgende analyse"
              : "Per persoon"}
        </Meta>
      </Cel>
    );
  },
};

const RIJ_ALLE_LEAD_EVENTS: Rij = {
  label: "Alle lead-events",
  uitleg:
    "Alle lead-events in sessies die op de campagnepagina('s) begonnen (GA4), ook van een andere soort dan het doel. Alleen de soort uit het doel telt in Doel leads; het deel dat niet meetelt staat er apart onder.",
  waarde: (k) => alsGeanalyseerd(k, k.kaartBron.k?.leadEvents),
  render: ({ o, geanalyseerd, kaartBron }) => {
    const v = geanalyseerd ? leadEventsVerdeling(kaartBron.k?.leadEvents, o) : null;
    return (
      <Cel kaart={kaartAlleLeadEvents(kaartBron)}>
        {v ? <Groot>{formatWaarde(v.alle)}</Groot> : <Leeg />}
        {!v ? (
          <Meta>{geanalyseerd ? "Bij de volgende analyse" : "Alle soorten lead"}</Meta>
        ) : v.doelUitSyntec ? (
          <span className="rounded-pill bg-surface px-2 py-0.5 text-meta font-semibold text-ink-muted">
            Telt niet mee in Doel leads (gemeten in Syntec)
          </span>
        ) : (
          <>
            {v.voorDoel !== null && <Meta>{formatWaarde(v.voorDoel)} in Doel leads</Meta>}
            {v.nietVoorDoel !== null && v.nietVoorDoel > 0 && (
              <span className="rounded-pill bg-surface px-2 py-0.5 text-meta font-semibold text-ink-muted">
                {formatWaarde(v.nietVoorDoel)} niet in Doel leads
              </span>
            )}
            {v.voorDoel === null && <Meta>Deel voor Doel leads onbekend</Meta>}
          </>
        )}
      </Cel>
    );
  },
};

const RIJ_CPM: Rij = {
  label: "CPM",
  uitleg: "Mediakosten per 1.000 vertoningen van de advertenties (Google Ads, Meta Ads en LinkedIn Ads samen).",
  waarde: (k) => alsGeanalyseerd(k, cpm(k)),
  render: (k) => {
    const w = k.geanalyseerd ? cpm(k) : null;
    return (
      <Cel kaart={w !== null ? kaartCpm(k.kaartBron) : null}>
        {w !== null ? <Groot>{formatWaarde(w, "euro")}</Groot> : <Leeg />}
        <Meta>{k.geanalyseerd && w === null ? "Nog geen vertoningen" : "Per 1.000 vertoningen"}</Meta>
      </Cel>
    );
  },
};

function cpm(k: Kolom): number | null {
  const per = kostenPer(k.o.mediakosten, k.kaartBron.k?.vertoningenAds);
  return per === null ? null : per * 1000;
}

const RIJ_KOSTEN_PER_BEZOEKER: Rij = {
  label: "Kosten per bezoeker",
  uitleg: "Uitgaven (mediakosten plus extra kanaalkosten) ÷ sessies die op de campagnepagina('s) begonnen (uit elk kanaal, GA4).",
  waarde: (k) => alsGeanalyseerd(k, kostenPer(k.o.kosten, k.o.bezoekers)),
  render: (k) => {
    const w = k.geanalyseerd ? kostenPer(k.o.kosten, k.o.bezoekers) : null;
    return (
      <Cel kaart={w !== null ? kaartKostenPerBezoeker(k.kaartBron) : null}>
        {w !== null ? <Groot>{formatWaarde(w, "euro")}</Groot> : <Leeg />}
        <Meta>{k.geanalyseerd && w === null ? "Nog geen bezoekers" : "Uitgaven ÷ bezoekers"}</Meta>
      </Cel>
    );
  },
};

/**
 * Prognose bij het huidige tempo, over de dagen waarover de analyse cijfers heeft (t/m de dag vóór de
 * analyse), net als in de hover-kaartjes. Na de einddatum is het het eindcijfer; in de eerste drie
 * dagen nog niets.
 */
type Prognose = { waarde: number; eind: boolean } | { waarde: null; reden: string };

function prognose(waarde: number | null, k: Kolom): Prognose {
  const t = k.kaartBron.dataTot;
  if (!k.geanalyseerd || waarde === null) return { waarde: null, reden: "Bij de volgende analyse" };
  if (!t) return { waarde: null, reden: "Geen looptijd" };
  if (t.dag >= t.dagen) return { waarde, eind: true };
  const p = prognoseBijHuidigTempo(waarde, t.dag, t.dagen);
  return p === null ? { waarde: null, reden: "Te vroeg: minder dan 3 dagen" } : { waarde: p, eind: false };
}

const RIJ_PROGNOSE_UITGAVEN: Rij = {
  label: "Prognose uitgaven",
  uitleg: "Waar de uitgaven op de einddatum uitkomen als het tempo tot nu toe gelijk blijft (een rechte lijn), tegen het budget.",
  waarde: (k) => prognose(k.o.kosten, k).waarde,
  render: (k) => {
    const p = prognose(k.o.kosten, k);
    if (p.waarde === null) return <Cel><Leeg /><Meta>{p.reden}</Meta></Cel>;
    const pct = k.o.budget ? (p.waarde / k.o.budget) * 100 : null;
    const boven = pct !== null && pct > 100;
    return (
      <Cel kaart={kaartPrognoseUitgaven(k.kaartBron)}>
        <Groot toon={boven ? "negatief" : "neutraal"}>
          {p.eind ? "" : "± "}
          {formatWaarde(Math.round(p.waarde), "euro")}
        </Groot>
        <Meta toon={boven ? "negatief" : "neutraal"}>
          {pct !== null ? `${formatWaarde(pct, "procent")} van ${formatWaarde(k.o.budget, "euro")}` : "Geen budget opgegeven"}
          {p.eind ? " · looptijd voorbij" : ""}
        </Meta>
      </Cel>
    );
  },
};

const RIJ_PROGNOSE_LEADS: Rij = {
  label: "Prognose leads",
  uitleg: "Waar Doel leads op de einddatum uitkomt als het tempo tot nu toe gelijk blijft (een rechte lijn), tegen het doel.",
  waarde: (k) => prognose(k.o.leads, k).waarde,
  render: (k) => {
    const p = prognose(k.o.leads, k);
    if (p.waarde === null) return <Cel><Leeg /><Meta>{p.reden}</Meta></Cel>;
    const doel = k.o.doelLeads;
    const gehaald = doel !== null && p.waarde >= doel;
    return (
      <Cel kaart={kaartPrognoseLeads(k.kaartBron)}>
        <Groot toon={gehaald ? "positief" : "neutraal"}>
          {p.eind ? "" : "± "}
          {formatWaarde(Math.round(p.waarde))}
        </Groot>
        <Meta toon={gehaald ? "positief" : "neutraal"}>
          {doel !== null ? `Doel ${formatWaarde(doel)} leads` : "Geen aantal in het doel"} · {k.o.bron === "syntec" ? "Syntec" : "GA4"}
          {p.eind ? " · looptijd voorbij" : ""}
        </Meta>
      </Cel>
    );
  },
};

const RIJ_MODELLEN: Rij = {
  label: "Modellen",
  uitleg: "De modellen uit de briefing.",
  render: ({ c }) => (
    <Cel>
      {c.modellen.length > 0 ? (
        <span className="text-sm leading-snug text-ink">{c.modellen.join(", ")}</span>
      ) : (
        <Meta>Geen model in de briefing</Meta>
      )}
    </Cel>
  ),
};

/**
 * De kolom Leads (30 november 2026, op verzoek): net als Budget een groot getal met "van …" ernaast en
 * een balk eronder: de behaalde leads tegen het leaddoel uit de briefing (dezelfde bron en hetzelfde
 * doel als de kolom Doel leads), met het streepje voor het verstreken deel van de looptijd.
 */
const RIJ_LEADS: Rij = {
  label: "Leads",
  standaard: true,
  waarde: (k) => alsGeanalyseerd(k, k.o.leads),
  uitleg: "Behaalde leads tegen het leaddoel uit de briefing, uit de bron die het doel noemt (Syntec of Google Analytics). Het streepje op de balk is waar het aantal nu zou staan als het gelijk opliep met de looptijd.",
  render: ({ o, geanalyseerd, tijd, kaartBron }) => {
    const gehaald = o.gehaaldPct !== null && o.gehaaldPct >= 100;
    const achter = !gehaald && budgetTempo(o.gehaaldPct, tijd?.pct ?? null) === "te-langzaam";
    const toon: Toon = gehaald ? "positief" : achter ? "waarschuwing" : "neutraal";
    return (
      <Cel kaart={kaartDoel(kaartBron)}>
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          {geanalyseerd && o.leads !== null ? <Groot toon={gehaald ? "positief" : "neutraal"}>{formatWaarde(o.leads)}</Groot> : <Leeg />}
          {o.doelLeads !== null ? (
            <span className="text-meta text-ink-muted">van {formatWaarde(o.doelLeads)}</span>
          ) : (
            <span className="text-meta text-ink-muted">Geen doel opgegeven</span>
          )}
        </div>
        {o.gehaaldPct !== null && (
          <div
            className="w-full"
            data-tip={`${formatWaarde(o.gehaaldPct, "procent")} van het doel${tijd ? `, verwacht ${formatWaarde(Math.round(tijd.pct), "procent")}` : ""}`}
          >
            <Meter pct={o.gehaaldPct} tijdPct={tijd?.pct} toon={toon} />
          </div>
        )}
      </Cel>
    );
  },
};

const GROEPEN: Groep[] = [
  {
    titel: "Briefing",
    rijen: [RIJ_MODELLEN],
  },
  {
    titel: "Budget",
    rijen: [
      {
        label: "Uitgaven",
        standaard: true,
        waarde: (k) => alsGeanalyseerd(k, k.o.kosten),
        uitleg: "Mediakosten uit Google Ads, Meta Ads en LinkedIn Ads plus de extra kanaalkosten (Gaspedaal, Bing e.d., naar de sessies op de campagnepagina), tegen het totaalbudget. Het driehoekje (▾) op de balk is waar de besteding nu zou staan als hij gelijk opliep met de looptijd.",
        render: ({ o, geanalyseerd, tijd, kaartBron }) => {
          const tempo = budgetTempo(o.besteedPct, tijd?.pct ?? null);
          const boven = o.besteedPct !== null && o.besteedPct > 100;
          const balk: Toon = boven || tempo === "te-snel" ? "negatief" : tempo === "te-langzaam" ? "waarschuwing" : "neutraal";
          return (
            <Cel kaart={kaartUitgaven(kaartBron)}>
              {/* Schoon: het bedrag met het budget ernaast en de balk eronder. De percentages staan in de
                  tooltip van de balk. Het tempo is in Horizontaal een eigen kolom (data-signaal). */}
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                {geanalyseerd && o.kosten !== null ? <Groot toon={boven ? "negatief" : "neutraal"}>{formatWaarde(o.kosten, "euro")}</Groot> : <Leeg />}
                {o.budget !== null ? (
                  <span className="text-meta text-ink-muted">van {formatWaarde(o.budget, "euro")}</span>
                ) : (
                  <span className="text-meta text-ink-muted">Geen budget opgegeven</span>
                )}
              </div>
              {o.besteedPct !== null && (
                <div
                  className="w-full"
                  data-tip={`${formatWaarde(o.besteedPct, "procent")} besteed${tijd ? `, verwacht ${formatWaarde(Math.round(tijd.pct), "procent")}` : ""}`}
                >
                  <Meter pct={o.besteedPct} tijdPct={tijd?.pct} toon={balk} />
                </div>
              )}
              {tempo && (
                <span data-signaal>
                  <TempoPil tempo={boven ? "te-snel" : tempo} />
                </span>
              )}
            </Cel>
          );
        },
      },
      ...PLATFORMS.map(uitgavenPlatform),
      RIJ_KANAALKOSTEN,
      RIJ_PROGNOSE_UITGAVEN,
    ],
  },
  {
    titel: "Bereik",
    rijen: [
      RIJ_VERTONINGEN,
      {
        label: "CTR",
        waarde: (k) => alsGeanalyseerd(k, k.o.ctr),
        uitleg: "Alle klikken ÷ alle vertoningen van Google Ads, Meta Ads en LinkedIn Ads samen.",
        render: ({ o, geanalyseerd, kaartBron }) => (
          <Cel kaart={kaartCtr(kaartBron)}>
            {geanalyseerd && o.ctr !== null ? <Groot>{formatWaarde(o.ctr, "procent")}</Groot> : <Leeg />}
            <Meta>{geanalyseerd && o.ctr === null ? "Bij de volgende analyse" : "Google, Meta en LinkedIn"}</Meta>
          </Cel>
        ),
      },
      ...PLATFORMS.map(ctrPlatform),
      RIJ_FREQUENTIE,
      {
        label: "Bezoekers",
        waarde: (k) => alsGeanalyseerd(k, k.o.bezoekers),
        uitleg: "Sessies die op de campagnepagina('s) begonnen, uit elk kanaal (GA4).",
        render: ({ o, geanalyseerd, kaartBron }) => (
          <Cel kaart={kaartBezoekers(kaartBron)}>
            {geanalyseerd && o.bezoekers !== null ? <Groot>{formatWaarde(o.bezoekers)}</Groot> : <Leeg />}
            <Meta>Op de campagnepagina</Meta>
          </Cel>
        ),
      },
    ],
  },
  {
    titel: "Leads",
    rijen: [
      RIJ_LEADS,
      {
        label: "Google Analytics",
        waarde: (k) => alsGeanalyseerd(k, k.o.ga4Leads),
        uitleg: "Leads in Google Analytics: lead-events van de soort uit het doel, in sessies die op de campagnepagina('s) begonnen.",
        render: ({ o, geanalyseerd, kaartBron }) => (
          <Cel kaart={kaartLeadsGa4(kaartBron)}>
            {geanalyseerd && o.ga4Leads !== null ? <Groot>{formatWaarde(o.ga4Leads)}</Groot> : <Leeg />}
            <Meta>{o.oudeTelling ? "Alle lead-events" : (o.ga4Soort ?? (geanalyseerd && o.ga4Leads === null ? "Bij de volgende analyse" : "Leads"))}</Meta>
          </Cel>
        ),
      },
      RIJ_ALLE_LEAD_EVENTS,
      {
        label: "Syntec internet",
        waarde: (k) => syntecWaarde(k, "leads"),
        uitleg: "Leads in Syntec met kanaalgroep Internet, voor merk en model in de periode. Alleen voor Van den Udenhout.",
        render: (k) => <SyntecCel k={k} soort="leads" />,
      },
      {
        label: "Syntec orders",
        waarde: (k) => syntecWaarde(k, "orders"),
        uitleg: "Orders in Syntec voor merk en model in de periode. Alleen voor Van den Udenhout.",
        render: (k) => <SyntecCel k={k} soort="orders" />,
      },
    ],
  },
  {
    titel: "Efficiëntie",
    rijen: [
      RIJ_CPM,
      {
        label: "Kosten per klik",
        waarde: (k) => alsGeanalyseerd(k, kostenPer(k.o.mediakosten, k.kaartBron.k?.klikken)),
        uitleg: "Mediakosten ÷ klikken op de advertenties (Google Ads, Meta Ads en LinkedIn Ads samen).",
        render: (kol) => {
          const { o, k } = kol.kaartBron;
          const { geanalyseerd } = kol;
          const waarde = kostenPer(o.mediakosten, k?.klikken);
          return (
            <Cel kaart={kaartKostenPerKlik(kol.kaartBron)}>
              {geanalyseerd && waarde !== null ? <Groot>{formatWaarde(waarde, "euro")}</Groot> : <Leeg />}
              <Meta>{geanalyseerd && waarde === null ? "Nog geen klikken" : "Mediakosten ÷ klikken"}</Meta>
            </Cel>
          );
        },
      },
      RIJ_KOSTEN_PER_BEZOEKER,
      {
        label: "Kosten per lead",
        waarde: (k) => alsGeanalyseerd(k, kostenPer(k.o.kosten, k.o.ga4Leads)),
        uitleg: "Uitgaven (mediakosten plus extra kanaalkosten) ÷ leads in Google Analytics (de soort uit het doel).",
        render: (kol) => {
          const { o } = kol.kaartBron;
          const { geanalyseerd } = kol;
          const waarde = kostenPer(o.kosten, o.ga4Leads);
          return (
            <Cel kaart={kaartKostenPerLead(kol.kaartBron)}>
              {geanalyseerd && waarde !== null ? <Groot>{formatWaarde(waarde, "euro")}</Groot> : <Leeg />}
              <Meta>
                {!geanalyseerd
                  ? "Uitgaven ÷ leads"
                  : waarde !== null
                    ? `Per lead · ${o.ga4Soort ?? "Google Analytics"}`
                    : o.ga4Leads === 0
                      ? "Nog geen leads"
                      : "Bij de volgende analyse"}
              </Meta>
            </Cel>
          );
        },
      },
    ],
  },
  {
    titel: "Doel",
    rijen: [
      {
        label: "Doel leads",
        waarde: (k) => alsGeanalyseerd(k, k.o.gehaaldPct),
        uitleg: "Hoeveel van het leaddoel uit de briefing is gehaald, en uit welke bron dat gemeten is.",
        render: ({ o, geanalyseerd, tijd, kaartBron }) => {
          const gehaald = o.gehaaldPct !== null && o.gehaaldPct >= 100;
          const achter = !gehaald && budgetTempo(o.gehaaldPct, tijd?.pct ?? null) === "te-langzaam";
          return (
            <Cel kaart={kaartDoel(kaartBron)}>
              {geanalyseerd && o.gehaaldPct !== null ? (
                <Groot toon={gehaald ? "positief" : "neutraal"}>{formatWaarde(o.gehaaldPct, "procent")}</Groot>
              ) : (
                <Leeg />
              )}
              {o.gehaaldPct !== null && <Meter pct={o.gehaaldPct} toon={gehaald ? "positief" : achter ? "waarschuwing" : "neutraal"} />}
              <span data-tip={o.syntecNietMogelijk ? "Het doel noemt Syntec, maar Syntec geldt alleen voor een analyse die uitsluitend over Van den Udenhout gaat. Daarom gemeten in Google Analytics." : BRON_UITLEG[o.bron]}>
                <Meta toon={gehaald ? "positief" : "neutraal"}>
                  {o.doelLeads === null
                    ? "Geen aantal in het doel"
                    : o.gehaaldPct === null
                      ? `Doel ${formatWaarde(o.doelLeads)} leads · nog niet gemeten`
                      : `${formatWaarde(o.leads)} van ${formatWaarde(o.doelLeads)} leads · ${o.bron === "syntec" ? "Syntec" : "GA4"}`}
                </Meta>
              </span>
            </Cel>
          );
        },
      },
      RIJ_PROGNOSE_LEADS,
    ],
  },
];

// ---------------------------------------------------------------------------
// Samenvatting en filters
// ---------------------------------------------------------------------------

function OnlineSchakelaar({
  waarde,
  onChange,
  aantallen,
}: {
  waarde: OnlineFilter | null;
  onChange: (w: OnlineFilter | null) => void;
  aantallen: { alle: number; online: number; offline: number };
}) {
  return (
    <div className="flex flex-col items-start gap-1 px-3 py-1.5">
      <span className="label-theme text-label text-ink-faint">Status</span>
      <div
        role="group"
        aria-label="Online of offline"
        data-tip="Online = de campagne loopt nu; offline = nog niet begonnen of afgelopen"
        className="flex items-center gap-0.5 rounded-control bg-surface p-0.5"
      >
        {ONLINE_FILTERS.map((f) => {
          const actief = f.id === waarde;
          const aantal = f.id === null ? aantallen.alle : aantallen[f.id];
          return (
            <button
              key={f.naam}
              type="button"
              onClick={() => onChange(f.id)}
              aria-pressed={actief}
              className={`flex items-center gap-1.5 rounded-[8px] px-2.5 py-0.5 text-sm transition-colors duration-[var(--duur-snel)] ${
                actief ? "bg-card vdu:bg-ink font-medium text-ink shadow-subtle vdu:text-card" : "text-ink-muted hover:text-ink"
              }`}
            >
              {f.id === "online" && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-open" />}
              {f.id === "offline" && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-closed" />}
              {f.naam}
              <span className="text-meta tabular-nums text-ink-faint">{aantal}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// De pagina
// ---------------------------------------------------------------------------

type Voorstellen = { open: MaVoorstel[]; genegeerd: MaVoorstel[]; laatsteZoekronde: MaZoekronde | null };

/**
 * Campagnes → Campagne analyse: de Campagne analyses uit Marketing analyse als campagnes
 * naast elkaar (kolommen) met de cijfers uit de laatste analyse als rijen, zoals het tabblad
 * Campagnes. Alleen lezen: geen briefing bewerken, geen planning, e-mailinstellingen of nieuwe
 * analyse — dat blijft in Marketing analyse. Een klik op de kop van een campagne opent de
 * volledige analyse. Dezelfde bron en dezelfde cijfers (`overzichtCijfers`) als het overzicht
 * in Marketing analyse. Bovenaan staat dezelfde balk "Voorgestelde campagne analyses" als op
 * Marketing analyse (`VoorstellenBalk`); Toevoegen opent de briefing met het voorstel ingevuld.
 */
export default function CampagneAnalyse({ ingelogd }: { ingelogd: boolean }) {
  const [regels, setRegels] = useState<MaOverzichtRegel[] | null>(null);
  const [opzetten, setOpzetten] = useState<MaOpzet[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const [bedrijfFilter, setBedrijfFilter] = useState<string[]>([]);
  const [merkFilter, setMerkFilter] = useState<string[]>([]);
  const [onlineFilter, setOnlineFilter] = useState<OnlineFilter | null>("online");
  // De plusknop rechtsonder: een nieuwe briefing, altijd een Campagne analyse (zie CampagneZijbalk).
  const [nieuwOpen, setNieuwOpen] = useState(false);
  // De balk "Voorgestelde campagne analyses", dezelfde als op Marketing analyse. Toevoegen opent de
  // plusknop-zijbalk met het voorstel ingevuld.
  const [voorstellen, setVoorstellen] = useState<Voorstellen | null>(null);
  const [voorstelBezig, setVoorstelBezig] = useState<Set<string>>(new Set());
  const [voorstel, setVoorstel] = useState<MaVoorstel | null>(null);
  // Het tandwieltje per rij: de briefing van een bestaande campagne aanpassen.
  const [bewerk, setBewerk] = useState<MaCampagne | null>(null);
  // Ontwerp 2 "Uitschuiflabel": rond in rust, schuift bij hover open tot een pil met tekst. Bij het
  // laden laat hij zijn tekst één keer even zien, zodat duidelijk is waar de knop voor is.
  const [labelPiek, setLabelPiek] = useState(false);
  useEffect(() => {
    const aan = setTimeout(() => setLabelPiek(true), 900);
    const uit = setTimeout(() => setLabelPiek(false), 3600);
    return () => {
      clearTimeout(aan);
      clearTimeout(uit);
    };
  }, []);
  const [isEigenaar, setIsEigenaar] = useState(false);
  const [bedrijven, setBedrijven] = useState<string[]>(STANDAARD_SEMANTIEK.bedrijven);
  // A10: de kolom onder de muis licht zacht op, zodat je één campagne makkelijk van boven naar
  // beneden leest.
  const [kolomHover, setKolomHover] = useState<string | null>(null);
  const vandaag = useMemo(() => vandaagNL(), []);
  // Campagnes als rijen (horizontaal, standaard sinds 30 november 2026) of als kolommen (verticaal), per browser onthouden.
  // Pas na het laden uit localStorage: de server rendert altijd horizontaal (de standaard).
  const [weergave, setWeergave] = useState<Weergave>("horizontaal");
  const [sortering, setSortering] = useState<Sortering>(null);
  // Welke kolommen in beeld staan (knop Kolommen): alleen wat afwijkt van de standaard, per browser.
  const [kolomKeuzes, setKolomKeuzes] = useState<KolomKeuzes>({});
  useEffect(() => {
    try {
      if (WEERGAVE_KEUZE_ZICHTBAAR) setWeergave(leesWeergave(window.localStorage.getItem(WEERGAVE_SLEUTEL)));
      setKolomKeuzes(leesKolomKeuzes(window.localStorage.getItem(KOLOMMEN_SLEUTEL)));
    } catch {
      // Geen opslag (privévenster): gewoon horizontaal en de standaardkolommen.
    }
  }, []);
  function kiesKolommen(k: KolomKeuzes) {
    setKolomKeuzes(k);
    try {
      window.localStorage.setItem(KOLOMMEN_SLEUTEL, JSON.stringify(k));
    } catch {
      // Niet te bewaren: de keuze geldt dan alleen tot herladen.
    }
  }
  function kiesWeergave(w: Weergave) {
    setWeergave(w);
    setKolomHover(null);
    try {
      window.localStorage.setItem(WEERGAVE_SLEUTEL, w);
    } catch {
      // Niet te bewaren: de keuze geldt dan alleen tot herladen.
    }
  }

  useEffect(() => {
    if (!ingelogd) return;
    // Via de gedeelde cache (lib/marketingAnalyse/cache.ts): Marketing analyse en Campagne timeline
    // gebruiken hetzelfde antwoord, zodat de resultatenpagina na een klik niet opnieuw hoeft te wachten.
    haal<Overzicht>(OVERZICHT_URL, { maxLeeftijd: KORT, foutTekst: "Kon de campagne-analyses niet laden." })
      .then((data) => {
        setRegels(data.campagnes ?? []);
        setOpzetten(data.opzetten ?? []);
        setIsEigenaar(Boolean(data.isEigenaar));
        setFout(null);
      })
      .catch((err) => setFout(err instanceof Error ? err.message : String(err)));
    // De voorgestelde analyses staan los: lukt dat niet, dan staat de balk er gewoon niet.
    haal<Voorstellen>(VOORSTELLEN_URL, { maxLeeftijd: KORT })
      .then((data) => setVoorstellen({ open: data.open ?? [], genegeerd: data.genegeerd ?? [], laatsteZoekronde: data.laatsteZoekronde ?? null }))
      .catch(() => {});
    // De keuzelijst Bedrijf in de briefing komt uit de semantic layer, net als op Marketing analyse.
    haal<{ semantiek?: { inhoud?: { bedrijven?: string[] } } }>(SEMANTIEK_URL, { maxLeeftijd: 5 * 60_000 })
      .then((data) => {
        const lijst = data?.semantiek?.inhoud?.bedrijven;
        if (lijst && lijst.length > 0) setBedrijven(lijst);
      })
      .catch(() => {});
  }, [ingelogd]);

  /** Een nieuwe briefing staat meteen als kolom in de tabel (nog zonder analyse). */
  function toegevoegd(c: MaCampagne) {
    setRegels((lijst) => [
      { ...c, laatsteAnalyse: null, aantalAnalyses: 0, aantalVolgers: 0 },
      ...(lijst ?? []).filter((x) => x.id !== c.id),
    ]);
  }

  /** Negeren of terugzetten: meteen in beeld, terug als het niet lukt (zoals op Marketing analyse). */
  async function zetVoorstel(v: MaVoorstel, actie: "negeren" | "terugzetten") {
    const vorige = voorstellen;
    setVoorstelBezig((s) => new Set(s).add(v.id));
    setVoorstellen((h) => {
      if (!h) return h;
      const open = h.open.filter((x) => x.id !== v.id);
      const genegeerd = h.genegeerd.filter((x) => x.id !== v.id);
      return actie === "negeren"
        ? { ...h, open, genegeerd: [{ ...v, status: "genegeerd" }, ...genegeerd] }
        : { ...h, open: [{ ...v, status: "open" }, ...open], genegeerd };
    });
    try {
      const res = await fetch(`/api/marketing-analyse/voorstellen?id=${encodeURIComponent(v.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actie }),
      });
      const data = (await res.json().catch(() => ({}))) as { fout?: string };
      if (!res.ok) throw new Error(data.fout ?? "Kon het voorstel niet aanpassen.");
      toonMelding(
        actie === "negeren"
          ? {
              titel: "Voorstel genegeerd",
              regel: v.naam,
              actie: { label: "Ongedaan maken", onClick: () => zetVoorstel({ ...v, status: "genegeerd" }, "terugzetten") },
            }
          : { titel: "Voorstel teruggezet", regel: v.naam },
      );
    } catch (err) {
      setVoorstellen(vorige);
      toonMelding({ titel: "Voorstel niet aangepast", regel: err instanceof Error ? err.message : String(err), soort: "fout" });
    } finally {
      setVoorstelBezig((s) => {
        const n = new Set(s);
        n.delete(v.id);
        return n;
      });
    }
  }

  function sluitZijbalk() {
    setNieuwOpen(false);
    setVoorstel(null);
  }

  // De plusknop staat op dezelfde plek als op de andere tabbladen (fixed rechtsonder). Hij staat in
  // dit paneel zelf, dus verdwijnt vanzelf als het tabblad verborgen is.
  const nieuw = (
    <>
      {/* 20% kleiner dan het voorbeeld: 42 px hoog, plus 18 px, tekst 11 px. */}
      <button
        type="button"
        onClick={() => setNieuwOpen(true)}
        aria-label="Nieuwe campagne-analyse"
        className="group fixed bottom-6 right-6 z-40 flex h-[42px] min-w-[42px] items-center justify-center rounded-full bg-primary px-3 text-on-primary shadow-dropdown transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-primary-dark"
      >
        <IconPlus className="h-[18px] w-[18px] transition-transform duration-[var(--duur)] ease-merk group-hover:rotate-180 group-focus-visible:rotate-180 motion-reduce:transition-none" />
        <span
          className={`inline-block overflow-hidden whitespace-nowrap text-[11px] font-semibold transition-[max-width,margin] duration-[var(--duur)] ease-merk group-hover:ml-1.5 group-hover:max-w-[180px] group-focus-visible:ml-1.5 group-focus-visible:max-w-[180px] motion-reduce:transition-none ${
            labelPiek ? "ml-1.5 max-w-[180px]" : "max-w-0"
          }`}
        >
          Nieuwe campagne-analyse
        </span>
      </button>
      {(nieuwOpen || voorstel) && (
        <CampagneZijbalk
          key={voorstel?.id ?? "nieuw"}
          campagne={null}
          voorstel={voorstel}
          opzetten={opzetten}
          bedrijven={bedrijven}
          isEigenaar={isEigenaar}
          onClose={sluitZijbalk}
          onOpgeslagen={(c) => {
            toegevoegd(c);
            const uit = voorstel?.id;
            if (uit) setVoorstellen((h) => (h ? { ...h, open: h.open.filter((x) => x.id !== uit) } : h));
          }}
          onVerwijderd={() => {}}
        />
      )}
    </>
  );

  const briefing = bewerk && (
    <CampagneZijbalk
      key={bewerk.id}
      campagne={bewerk}
      voorstel={null}
      opzetten={opzetten}
      bedrijven={bedrijven}
      isEigenaar={isEigenaar}
      onClose={() => setBewerk(null)}
      onOpgeslagen={(c) => {
        // De cijfers in de rij (doel, budget, looptijd) komen uit de briefing: meteen bijwerken, en het
        // bewaarde overzicht weggooien zodat Marketing analyse en de resultaten niet de oude briefing tonen.
        setRegels((lijst) => lijst?.map((x) => (x.id === c.id ? { ...x, ...c } : x)) ?? lijst);
        vergeet(OVERZICHT_URL);
      }}
      onVerwijderd={(id) => {
        setRegels((lijst) => lijst?.filter((x) => x.id !== id) ?? lijst);
        vergeet(OVERZICHT_URL);
        setBewerk(null);
      }}
    />
  );

  const balk = voorstellen && (
    <VoorstellenBalk
      open={voorstellen.open}
      genegeerd={voorstellen.genegeerd}
      laatsteZoekronde={voorstellen.laatsteZoekronde}
      bezig={voorstelBezig}
      onToevoegen={(v) => {
        setNieuwOpen(false);
        setVoorstel(v);
      }}
      onNegeren={(v) => zetVoorstel(v, "negeren")}
      onTerugzetten={(v) => zetVoorstel(v, "terugzetten")}
    />
  );

  const campagnes = useMemo(() => {
    const opzetPerId = new Map(opzetten.map((o) => [o.id, o]));
    return (regels ?? []).filter((c) => isCampagneAnalyse(c, opzetPerId));
  }, [regels, opzetten]);

  // Bedrijf en merk eerst; de aantallen op de statusknoppen tellen daarbinnen.
  const vanBedrijfMerk = useMemo(
    () => filterTimeline(campagnes, { bedrijven: bedrijfFilter, merken: merkFilter }),
    [campagnes, bedrijfFilter, merkFilter],
  );
  const aantallen = useMemo(() => {
    const t = telOnline(vanBedrijfMerk, vandaag);
    return { alle: vanBedrijfMerk.length, ...t };
  }, [vanBedrijfMerk, vandaag]);

  const zichtbaar = useMemo(
    () => sorteerOpStatus(filterOpOnline(vanBedrijfMerk, onlineFilter, vandaag), vandaag),
    [vanBedrijfMerk, onlineFilter, vandaag],
  );

  const kolommen: Kolom[] = useMemo(
    () =>
      zichtbaar.map((c) => {
        const k = c.laatsteAnalyse?.kerncijfers ?? null;
        const o = overzichtCijfers(c, k);
        const op = c.laatsteAnalyse?.geanalyseerdOp ?? null;
        return {
          c,
          o,
          geanalyseerd: Boolean(c.laatsteAnalyse),
          online: isLive(c, vandaag),
          tijd: tijdVoortgang(c.startdatum, c.einddatum, vandaag),
          kaartBron: {
            c,
            o,
            k,
            u: leesUitsplitsing(k),
            // De analyse heeft cijfers tot en met de dag vóór haar eigen dag, net als de rest van het dashboard.
            dataTot: op ? tijdVoortgang(c.startdatum, c.einddatum, dagErvoor(op)) : null,
            analyseDatum: analyseDatumLabel(op),
          },
        };
      }),
    [zichtbaar, vandaag],
  );

  // De resultaten van de zichtbare campagnes alvast ophalen, één voor één als de browser niets te doen
  // heeft: een klik op een campagne opent dan meteen (lib/marketingAnalyse/cache.ts).
  const vooraf = zichtbaar.map((c) => c.id).join(",");
  useEffect(() => {
    if (!vooraf) return;
    return haalAnalysesVoorafNaElkaar(vooraf.split(","));
  }, [vooraf]);

  if (!ingelogd) return <Inlogprompt tekst="Log in om de campagne-analyses te bekijken." />;

  if (fout) {
    return (
      <div className="rounded-panel border border-line bg-card px-5 py-4 text-sm text-ink-muted shadow-subtle">{fout}</div>
    );
  }

  if (regels === null) {
    return (
      <div className="flex flex-col gap-5">
        <div className="h-[86px] rounded-panel border border-line bg-card" />
        <div className="grid grid-cols-5 gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[132px] rounded-card border border-line bg-card" />
          ))}
        </div>
        <div className="rounded-panel border border-line bg-card">
          <SkeletTabel rijen={5} kolommen={4} />
        </div>
      </div>
    );
  }

  if (campagnes.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {balk}
        <RapportBlokken regels={regels} opzetten={opzetten} />
        <div className="rounded-panel border border-line bg-card px-5 py-6 shadow-subtle">
          <p className="text-sm text-ink-muted">
            Er zijn nog geen campagne-analyses. Maak er een aan met de plusknop rechtsonder.
          </p>
          {nieuw}
        </div>
      </div>
    );
  }

  // Standaard staat Status op Online (30 november 2026): alleen een afwijking daarvan telt als filter, en
  // "Wis filters" zet alles terug op die standaard.
  const filterAantal = (bedrijfFilter.length > 0 ? 1 : 0) + (merkFilter.length > 0 ? 1 : 0) + (onlineFilter !== "online" ? 1 : 0);
  const wisFilters = () => {
    setBedrijfFilter([]);
    setMerkFilter([]);
    setOnlineFilter("online");
  };
  // De filters, rechts in de samengevoegde balk (of in de gewone filterbalk als er geen voorstellen zijn).
  const filters = (
    <div className="flex flex-wrap items-center divide-x divide-line">
      <FilterSelect label="Bedrijf" options={bedrijfOpties(campagnes)} selected={bedrijfFilter} onChange={setBedrijfFilter} />
      <FilterSelect label="Merk" options={merkOpties(campagnes)} selected={merkFilter} onChange={setMerkFilter} />
      <OnlineSchakelaar waarde={onlineFilter} onChange={setOnlineFilter} aantallen={aantallen} />
      {filterAantal > 0 && (
        <div className="pl-3">
          <button
            type="button"
            onClick={wisFilters}
            className="rounded-control px-2 py-1.5 text-sm font-medium text-primary hover:bg-primary-light"
          >
            Wis filters
          </button>
        </div>
      )}
    </div>
  );
  const metVoorstellen = voorstellen && (voorstellen.open.length > 0 || voorstellen.genegeerd.length > 0);
  const licht = (k: Kolom) => (kolomHover === k.c.id ? "bg-ink/[0.022]" : "");
  const toonSyntec = kolommen.some((k) => k.o.syntec.stand === "cijfers");
  // Wat er te kiezen is: de Syntec-kolommen alleen als minstens één campagne er cijfers voor heeft.
  const beschikbaar = GROEPEN.map((g) =>
    g.titel === "Leads" && !toonSyntec ? { ...g, rijen: g.rijen.filter((r) => !r.label.startsWith("Syntec")) } : g,
  );
  // Wat er in beeld staat: de keuze uit de knop Kolommen, anders de standaard. Een groep zonder
  // zichtbare kolom verdwijnt helemaal.
  const groepen = beschikbaar
    .map((g) => ({ ...g, rijen: g.rijen.filter((r) => kolomIn(kolomKeuzes, r)) }))
    .filter((g) => g.rijen.length > 0);
  // Weergave Horizontaal: sorteren op een kolom. Staat die kolom niet (meer) in beeld, dan de
  // standaardvolgorde (live eerst).
  const sorteerRij = sortering ? groepen.flatMap((g) => g.rijen).find((r) => r.label === sortering.sleutel) : undefined;
  const rijvolgorde =
    sorteerRij?.waarde && sortering ? sorteerOpWaarde(kolommen, sorteerRij.waarde, sortering.richting) : kolommen;
  const metriekAantal = groepen.reduce((n, g) => n + g.rijen.length, 0);
  const tabelKnoppen = (
    <div className="flex items-center justify-end gap-2">
      {WEERGAVE_KEUZE_ZICHTBAAR && <WeergaveSchakelaar waarde={weergave} onChange={kiesWeergave} />}
      <KolomKiezer groepen={beschikbaar} keuzes={kolomKeuzes} onChange={kiesKolommen} />
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {/* De knop Kolommen (en, als die zichtbaar is, Verticaal / Horizontaal) staat sinds 1 december 2026
          rechtsboven in de tabel zelf; rechtsboven in het scherm staat de schakelaar Overzicht / Timeline
          (`CampagneWeergaveSwitch`, in AppShell). */}
      {/* De balk "Voorgestelde campagne analyses" en de filters zijn één balk (30 november 2026): links de
          voorstellen, uit te klappen, rechts de filters. Zonder voorstellen blijven alleen de filters over. */}
      {metVoorstellen ? (
        <VoorstellenBalk
          open={voorstellen.open}
          genegeerd={voorstellen.genegeerd}
          laatsteZoekronde={voorstellen.laatsteZoekronde}
          bezig={voorstelBezig}
          onToevoegen={(v) => {
            setNieuwOpen(false);
            setVoorstel(v);
          }}
          onNegeren={(v) => zetVoorstel(v, "negeren")}
          onTerugzetten={(v) => zetVoorstel(v, "terugzetten")}
          kopRechts={filters}
        />
      ) : (
        <FilterBar
          totalCount={campagnes.length}
          filteredCount={kolommen.length}
          activeFilterCount={filterAantal}
          onClearAll={wisFilters}
          zonderAantal
        >
          <FilterSelect label="Bedrijf" options={bedrijfOpties(campagnes)} selected={bedrijfFilter} onChange={setBedrijfFilter} />
          <FilterSelect label="Merk" options={merkOpties(campagnes)} selected={merkFilter} onChange={setMerkFilter} />
          <OnlineSchakelaar waarde={onlineFilter} onChange={setOnlineFilter} aantallen={aantallen} />
        </FilterBar>
      )}

      {/* De maatwerk rapportages (1 december 2026): vijf blokken, los van de filters. */}
      <RapportBlokken regels={regels} opzetten={opzetten} />

      <section className="kaart-accent overflow-hidden rounded-panel border border-line bg-card shadow-card vdu:rounded-card">
        {kolommen.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-semibold text-ink">Geen campagnes voor deze filters</p>
            <button
              type="button"
              onClick={wisFilters}
              className="mt-2 text-sm text-ink underline underline-offset-2 hover:text-primary"
            >
              Wis filters
            </button>
          </div>
        ) : weergave === "horizontaal" ? (
          <div className="overflow-x-auto">
            {/* Weergave Horizontaal: elke campagne een rij, de cijfers als kolommen, in dezelfde
                groepen. Dezelfde cellen (`rij.render`) als in Verticaal, dus dezelfde cijfers en
                hover-kaartjes. De campagnekolom blijft links staan bij horizontaal scrollen. */}
            <table
              onMouseLeave={() => setKolomHover(null)}
              className="w-full border-separate border-spacing-0 text-left [&_.groot]:text-[18px] [&_[data-signaal]]:hidden"
              style={{ minWidth: RIJKOP + LOOPTIJD_KOLOM + SIGNAAL_KOLOM + metriekAantal * METRIEK_MIN + ACTIES_KOLOM }}
            >
              <thead>
                <tr>
                  <th
                    scope="col"
                    rowSpan={2}
                    style={{ width: RIJKOP, minWidth: RIJKOP }}
                    className="label-theme sticky left-0 z-20 border-b border-r border-line bg-card px-5 py-4 align-bottom text-label text-ink-faint"
                  >
                    Campagne
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    style={{ width: LOOPTIJD_KOLOM, minWidth: LOOPTIJD_KOLOM }}
                    className="label-theme border-b border-l border-line border-l-line-soft px-4 py-4 align-bottom text-label text-ink-faint"
                  >
                    Looptijd
                  </th>
                  {groepen.map((groep) => (
                    <th
                      key={groep.titel}
                      scope="colgroup"
                      colSpan={groep.rijen.length}
                      className="label-theme border-l border-line-soft px-4 pb-1 pt-4 text-left align-bottom text-label font-normal text-ink-faint"
                    >
                      {groep.titel}
                    </th>
                  ))}
                  <th
                    scope="col"
                    rowSpan={2}
                    style={{ width: SIGNAAL_KOLOM, minWidth: SIGNAAL_KOLOM }}
                    className="label-theme border-b border-l border-line border-l-line-soft px-4 py-4 align-bottom text-label text-ink-faint"
                  >
                    Signaal
                  </th>
                  <th
                    rowSpan={2}
                    className="border-b border-l border-line border-l-line-soft px-3 py-3 text-right align-middle font-normal"
                    style={{ width: ACTIES_KOLOM }}
                  >
                    <span className="sr-only">Resultaten</span>
                    {tabelKnoppen}
                  </th>
                </tr>
                <tr>
                  {groepen.map((groep) =>
                    groep.rijen.map((rij, i) => {
                      const actief = sortering?.sleutel === rij.label;
                      return (
                        <th
                          key={rij.label}
                          scope="col"
                          aria-sort={actief ? (sortering?.richting === "af" ? "descending" : "ascending") : "none"}
                          className={`whitespace-nowrap border-b border-line px-4 pb-3 pt-1 text-left align-bottom text-sm font-medium ${
                            i === 0 ? "border-l border-l-line-soft" : ""
                          }`}
                        >
                          {!rij.waarde ? (
                            <span data-tip={rij.uitleg} className="text-ink-muted">
                              {rij.label}
                            </span>
                          ) : (
                          <button
                            type="button"
                            onClick={() => setSortering((s) => volgendeSortering(s, rij.label))}
                            data-tip={`${rij.uitleg} Klik om te sorteren.`}
                            className={`inline-flex items-center gap-1 rounded-control transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink ${
                              actief ? "text-ink" : "text-ink-muted"
                            }`}
                          >
                            {rij.label}
                            {actief ? (
                              sortering?.richting === "af" ? (
                                <IconArrowDown className="h-3 w-3" />
                              ) : (
                                <IconArrowUp className="h-3 w-3" />
                              )
                            ) : (
                              <IconChevronUpDown className="h-3 w-3 opacity-40" />
                            )}
                          </button>
                          )}
                        </th>
                      );
                    }),
                  )}
                </tr>
              </thead>
              <tbody>
                {rijvolgorde.map((k, r) => {
                  const laatste = r === rijvolgorde.length - 1 ? "" : "border-b border-line-soft";
                  return (
                    <tr
                      key={k.c.id}
                      onMouseEnter={() => setKolomHover(k.c.id)}
                      onClick={(e) => rijKlik(e, k.c.id)}
                      // Bij hover alvast de analyse ophalen (AppShell, lib/marketingAnalyse/cache.ts).
                      data-analyse-id={k.c.id}
                      className="cursor-pointer"
                    >
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 border-r border-line-soft bg-card px-5 py-[18px] text-left align-middle font-normal ${laatste}`}
                      >
                        <RijKop k={k} />
                      </th>
                      <td className={`border-l border-line-soft px-4 py-[18px] align-middle ${laatste} ${licht(k)}`}>
                        <LooptijdCel k={k} />
                      </td>
                      {groepen.map((groep) =>
                        groep.rijen.map((rij, i) => (
                          <td
                            key={rij.label}
                            className={`px-4 py-[18px] align-middle ${laatste} ${i === 0 ? "border-l border-line-soft" : ""} ${licht(k)}`}
                          >
                            {rij.render(k)}
                          </td>
                        )),
                      )}
                      <td className={`border-l border-line-soft px-4 py-[18px] align-middle ${laatste} ${licht(k)}`}>
                        <SignaalCel k={k} />
                      </td>
                      <td className={`border-l border-line-soft px-4 py-[18px] text-right align-middle ${laatste} ${licht(k)}`}>
                        <div className="flex items-center justify-end gap-1">
                          <ResultatenKnop k={k} />
                          <BriefingKnop k={k} onBewerk={setBewerk} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Campagnes zijn kolommen, cijfers rijen (zoals de campagnetabel): border-separate
                en geen collapse, anders schemeren gescrollde cellen door de sticky kolom heen. */}
            <table
              onMouseLeave={() => setKolomHover(null)}
              className="w-full table-fixed border-separate border-spacing-0 text-left"
              style={{ minWidth: LABELKOLOM + kolommen.length * KOLOM_MIN }}
            >
              <colgroup>
                <col style={{ width: LABELKOLOM }} />
                {kolommen.map((k) => (
                  <col key={k.c.id} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="label-theme sticky left-0 z-20 border-b border-r border-line bg-card px-5 py-5 align-top text-label text-ink-faint"
                  >
                    Campagne
                    <div className="mt-3">{tabelKnoppen}</div>
                  </th>
                  {kolommen.map((k) => (
                    <th
                      key={k.c.id}
                      scope="col"
                      onMouseEnter={() => setKolomHover(k.c.id)}
                      className={`border-b border-line p-0 align-top font-normal [border-left:1px_dashed_var(--color-line-soft)] ${licht(k)}`}
                    >
                      <KolomKop k={k} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groepen.map((groep) => (
                  <Fragment key={groep.titel}>
                    {/* A8: de sectiekop is alleen een klein label boven de rijen, geen grijze band
                        meer over de volle breedte. */}
                    <tr>
                      <th
                        scope="colgroup"
                        className="label-theme sticky left-0 z-10 border-r border-line-soft bg-card px-5 pb-1 pt-6 text-left text-label text-ink-faint"
                      >
                        {groep.titel}
                      </th>
                      {kolommen.map((k) => (
                        <td
                          key={k.c.id}
                          onMouseEnter={() => setKolomHover(k.c.id)}
                          className={`[border-left:1px_dashed_var(--color-line-soft)] ${licht(k)}`}
                        />
                      ))}
                    </tr>
                    {groep.rijen.map((rij) => (
                      <tr key={rij.label}>
                        <th
                          scope="row"
                          data-tip={rij.uitleg}
                          className="sticky left-0 z-10 border-b border-r border-line-soft bg-card px-5 py-5 text-left align-top text-sm font-medium text-ink-muted"
                        >
                          {rij.label}
                        </th>
                        {kolommen.map((k) => (
                          <td
                            key={k.c.id}
                            onMouseEnter={() => setKolomHover(k.c.id)}
                            className={`border-b border-line-soft px-5 py-5 align-top [border-left:1px_dashed_var(--color-line-soft)] ${licht(k)}`}
                          >
                            {rij.render(k)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
                <tr>
                  <th scope="row" className="sticky left-0 z-10 border-r border-line-soft bg-card px-5 py-4 text-left align-middle">
                    <span className="sr-only">Analyse</span>
                  </th>
                  {kolommen.map((k) => (
                    <td
                      key={k.c.id}
                      onMouseEnter={() => setKolomHover(k.c.id)}
                      className={`px-5 py-4 [border-left:1px_dashed_var(--color-line-soft)] ${licht(k)}`}
                    >
                      <AnalyseLinks k={k} actief={kolomHover === k.c.id} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
      {nieuw}
      {briefing}
    </div>
  );
}
