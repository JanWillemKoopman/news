"use client";

import { useMemo, type ReactNode } from "react";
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
import { useBenchmarks } from "@/components/benchmarks/useBenchmarks";
import { cijferInfo, useBenchmarkAnalyse } from "@/components/marketingAnalyse/CijferInfo";
import TakenLijst from "@/components/marketingAnalyse/TakenLijst";
import { ConclusieBlok, GebeurtenisLijst, GoedBeter, KAART, KaartjesKiezer, Kop, Scorekaartje, TweeReeksenGrafiek, useKaartjesKeuze } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import { tijdVoortgang } from "@/lib/campagneAnalyseOverzicht";
import { gebeurtenissenPerWeek } from "@/lib/marketingAnalyse/gebeurtenissen";
import { weekKort, weekLang } from "@/lib/marketingAnalyse/periodeLabels";
import { budgetTempo, datumKort, formatWaarde, looptijdLabel, overzichtCijfers } from "@/lib/marketingAnalyse/rekenen";
import {
  AANTAL_KAARTJES,
  SCORES,
  SCORES_SLEUTEL,
  STANDAARD_SCORES,
  leesScoreKeuze,
  scoreDef,
  scoreReeks,
  scoreWaarde,
  weekReeksen,
  type ScoreId,
} from "@/lib/marketingAnalyse/scorekaarten";
import { terugblikVan } from "@/lib/marketingAnalyse/terugblik";
import { leesUitsplitsing } from "@/lib/marketingAnalyse/uitsplitsing";
import type { MaAnalyse, MaOverzichtRegel, MaResultaat } from "@/lib/marketingAnalyse/types";
import { LABEL_NAAM } from "@/lib/marketingAnalyse/types";

/**
 * De samenvatting van een Campagne analyse (30 november 2026, op verzoek), in de opmaak van het voorbeeldrapport
 * (Evaluatie actieshow): een navy conclusieblok over de volle breedte, vijf scorekaartjes met een mini
 * weekgrafiekje (te wisselen met de filterknop), de weekgrafiek van sessies en leads (met de gebeurtenissen als
 * genummerde stippellijn en een lijst eronder, 2 december 2026), "Wat ging goed, wat kan
 * beter" in een groen en een rood vlak, en de takenlijst (sinds 2 december 2026; daarvoor "Verbeteren en aanpassen" met vinkjes). Het blok "Belangrijkste learnings"
 * uit het voorbeeld ontbreekt bewust. De kleine oranje streep boven elke kop is uit het voorbeeld overgenomen.
 */

/** "JJJJ-MM-DD" van de dag vóór een tijdstip; een analyse telt tot en met gisteren. */
function dagErvoor(tijdstip: string): string {
  const d = new Date(`${tijdstip.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Sinds 2 december 2026 (verzoek van de eigenaar) heet een week naar zijn weeknummer: "wk 48". */
const weekLabel = (start: string) => weekKort(start);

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

/**
 * Welk kerncijfer uit de stappen bij welk kaartje hoort, voor een benchmark die de analyse zelf meegaf (alleen kerncijfers
 * mét benchmark). CTR, CPC, CPM en frequentie staan sinds 4 december 2026 per platform in de hover (uit de
 * benchmarktabel, `hoverKaarten.tsx`): één getal over Meta, Google en LinkedIn samen heeft geen eerlijke vergelijking.
 * Sessies en vertoningen krijgen geen benchmark (ze hangen af van het budget, plan §7.3).
 */
const BENCHMARK_VOOR: Partial<Record<ScoreId, RegExp>> = {
  kostenPerLead: /^kosten per lead/i,
  kostenPerBezoeker: /^kosten per (bezoeker|sessie)/i,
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
  // De keuze van de kaartjes onthoudt de browser.
  const [gekozen, kiesKaartjes] = useKaartjesKeuze(SCORES_SLEUTEL, leesScoreKeuze, [...STANDAARD_SCORES]);
  const keuze = gekozen as ScoreId[];

  const k = analyse.kerncijfers ?? null;
  const o = useMemo(() => overzichtCijfers(campagne, k), [campagne, k]);
  const weken = useMemo(() => weekReeksen(r), [r]);
  const benchmarkTabel = useBenchmarks();
  const benchmarkAnalyse = useBenchmarkAnalyse();
  const kaartBron: KaartBron = useMemo(
    () => ({
      c: campagne,
      o,
      k,
      u: leesUitsplitsing(k),
      dataTot: tijdVoortgang(campagne.startdatum, campagne.einddatum, analyse.cijferUpdate?.tot ?? dagErvoor(analyse.geanalyseerdOp)),
      analyseDatum: analyseDatumLabel(analyse.geanalyseerdOp),
      cijfersTot: analyse.cijferUpdate ? datumKort(analyse.cijferUpdate.tot) : null,
      benchmarks: benchmarkTabel && benchmarkAnalyse ? { ...benchmarkTabel, ...benchmarkAnalyse } : null,
    }),
    [campagne, o, k, analyse.geanalyseerdOp, analyse.cijferUpdate, benchmarkTabel, benchmarkAnalyse],
  );
  const terugblik = useMemo(() => terugblikVan(r), [r]);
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

  const grafiekData = weken.map((w) => ({ label: weekLabel(w.start), a: w.sessies, b: w.leads }));
  // Vanaf 2 december 2026: de gebeurtenissen van de campagne als genummerde stippellijn per week, met de lijst eronder.
  const gebeurtenisWeken = useMemo(
    () => gebeurtenissenPerWeek(weken.map((w) => w.start), r.gebeurtenissen ?? []).map((g) => ({ ...g, label: weekLabel(g.start) })),
    [weken, r.gebeurtenissen],
  );
  const heeftSessies = grafiekData.some((d) => d.a !== null);
  const heeftLeads = grafiekData.some((d) => d.b !== null);

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Conclusie: de titel van de campagne en wat de analyse concludeert, navy over de volle breedte. */}
      <ConclusieBlok meta={meta} titel={campagne.naam} samenvatting={r.samenvatting} />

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
              <Scorekaartje
                label={def.label}
                waarde={waarde === null ? <span className="text-ink-faint">—</span> : formatWaarde(waarde, def.eenheid)}
                naast={van}
                reeks={scoreReeks(id, weken)}
              />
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
        <KaartjesKiezer
          opties={SCORES.map((s) => ({ id: s.id, label: s.label, tip: s.uitleg }))}
          keuze={keuze}
          max={AANTAL_KAARTJES}
          onChange={kiesKaartjes}
          onStandaard={() => kiesKaartjes([...STANDAARD_SCORES])}
        />
      </section>

      {analyse.cijferUpdate && <CijferUpdateRegel update={analyse.cijferUpdate} />}

      {/* 3. Verloop per week: sessies op de campagnepagina en leads. */}
      <section>
        <Kop
          titel="Verloop per week"
          uitleg={
            heeftSessies || heeftLeads
              ? `Sessies op de campagnepagina en leads per week (weeknummer; de week loopt van maandag tot zondag). Elke reeks heeft zijn eigen schaal, want sessies zijn er veel meer dan leads.${
                  gebeurtenisWeken.length > 0 ? " Een genummerde stippellijn markeert een week met gebeurtenissen; ze staan onder de grafiek." : ""
                }`
              : undefined
          }
        />
        <div className={`${KAART} mt-4 px-6 pb-4 pt-6`}>
          {grafiekData.length === 0 || (!heeftSessies && !heeftLeads) ? (
            <p className="py-10 text-center text-sm text-ink-muted">Deze analyse heeft geen weekcijfers van sessies en leads. De volgende analyse levert ze mee.</p>
          ) : (
            <TweeReeksenGrafiek
              data={grafiekData}
              a={heeftSessies ? "Sessies op de campagnepagina" : null}
              b={heeftLeads ? "Leads" : null}
              tooltipLabel={(l) => {
                const w = weken.find((x) => weekLabel(x.start) === l);
                return w ? weekLang(w.start) : l;
              }}
              gebeurtenissen={gebeurtenisWeken}
            />
          )}
          {(heeftSessies || heeftLeads) && <GebeurtenisLijst weken={gebeurtenisWeken} />}
        </div>
      </section>

      {/* 4. Wat ging goed, wat kan beter: een groen en een rood vlak, zoals in het voorbeeld. */}
      {(terugblik.goed.length > 0 || terugblik.beter.length > 0) && (
        <section>
          <Kop titel="Wat ging goed, wat kan beter" />
          <GoedBeter goed={terugblik.goed} beter={terugblik.beter} />
        </section>
      )}

      {/* 5. Afsluitblok: de takenlijst (2 december 2026, op verzoek): taak, wie en deadline, bovenaan wat de analyse
          voorstelt uit de samenvatting en alle stappen. Vervangt "Verbeteren en aanpassen" met vinkjes. */}
      <TakenLijst campagneId={analyse.campagneId} campagne={campagne} ideeen={r.ideeen ?? []} />
    </div>
  );
}

/**
 * De nachtelijke cijferupdate (11 december 2026): de kaartjes en het verloop per week gaan verder dan de analyse.
 * Zeg dat, want de conclusie en de stappen zijn nog van de analyse.
 */
function CijferUpdateRegel({ update }: { update: NonNullable<MaAnalyse["cijferUpdate"]> }) {
  const welke = update.ga4 ? "uitgaven, vertoningen, klikken, sessies en GA4-leads" : "uitgaven, vertoningen en klikken";
  return (
    <p className="-mt-4 text-meta leading-snug text-ink-muted">
      Cijfers bijgewerkt t/m {datumKort(update.tot)}: de {welke} zijn &apos;s nachts aangevuld met de dagen na de analyse.
      De conclusie, de tekst en de stappen zijn van de analyse t/m {datumKort(update.basisTot)}; Syntec-leads en -orders
      ook.
    </p>
  );
}
