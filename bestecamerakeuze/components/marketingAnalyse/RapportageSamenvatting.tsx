"use client";

import { useMemo, useState } from "react";
import { MetInfo, StapBronProvider } from "@/components/marketingAnalyse/CijferInfo";
import { ConclusieBlok, GoedBeter, KAART, KaartjesKiezer, Kop, Scorekaartje, TweeReeksenGrafiek, useKaartjesKeuze } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import TakenLijst from "@/components/marketingAnalyse/TakenLijst";
import { bedrijvenLabel, datumKort, formatWaarde, looptijdLabel, vergelijkingVerschil, type AnalyseTab } from "@/lib/marketingAnalyse/rekenen";
import {
  RAPPORTAGE_KAARTJES,
  leesRapportageKeuze,
  rapportageKaarten,
  rapportageKaartjesSleutel,
  standaardRapportageKaarten,
  verloopKorrels,
  verloopVan,
  xLabel,
  xLabelLang,
  type Korrel,
  type RapportageKaart,
} from "@/lib/marketingAnalyse/rapportageKaarten";
import type { StapBron } from "@/lib/marketingAnalyse/cijferUitsplitsing";
import { MAANDEN, periodeUitsplitsingen, type Bronnen } from "@/lib/marketingAnalyse/periodeUitsplitsing";
import { datasetsVan } from "@/lib/marketingAnalyse/stapTabel";
import type { PuntDeel } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import { terugblikVan } from "@/lib/marketingAnalyse/terugblik";
import { LABEL_NAAM, type MaAnalyse, type MaOverzichtRegel, type MaResultaat } from "@/lib/marketingAnalyse/types";

/**
 * De samenvatting van een rapportage (HRM VDU, HRM PGZ, E-mail VDU) in precies de opmaak van de samenvatting van een
 * Campagne analyse (1 december 2026, op verzoek): het navy conclusieblok met de naam als titel, vijf scorekaartjes met
 * een mini maandgrafiekje (filterknop "Kaartjes"), een staafgrafiek met twee reeksen per maand, "Wat ging goed, wat kan
 * beter" en "Verbeteren en aanpassen". Een rapportage heeft geen doel, budget of campagnepagina: de kaartjes komen uit de
 * kerncijfers van de stappen (`lib/marketingAnalyse/rapportageKaarten.ts`), naast het cijfer het verschil met de vorige
 * periode, en bij hover dezelfde verdieping als op de stap zelf.
 */

const VERSCHIL_KLEUR = { gunstig: "text-positive", ongunstig: "text-negative", neutraal: "text-ink-muted" } as const;

const MAAND_KORT: Record<string, string> = {
  januari: "jan", februari: "feb", maart: "mrt", april: "apr", mei: "mei", juni: "jun",
  juli: "jul", augustus: "aug", september: "sep", oktober: "okt", november: "nov", december: "dec",
};
/** "september" → "sep", zodat het verschil naast het cijfer past; andere labels blijven staan. */
const kortePeriode = (label: string) => MAAND_KORT[label.trim().toLowerCase()] ?? label;

/** Het verschil met de vorige periode naast het cijfer ("+34% vs september"), gekleurd op gunstig en ongunstig. */
function Verschil({ k }: { k: RapportageKaart }) {
  const v = k.cijfer.vergelijking;
  const verschil = vergelijkingVerschil(k.cijfer.waarde, v, k.cijfer.eenheid);
  if (!v || !verschil) return null;
  return (
    <span className={verschil.oordeel === "neutraal" ? "" : `font-semibold ${VERSCHIL_KLEUR[verschil.oordeel]}`}>
      {verschil.tekst === "gelijk" ? "gelijk aan" : `${verschil.tekst} vs`} {kortePeriode(v.label)}
    </span>
  );
}

type StapData = { sleutel: string; datasets: ReturnType<typeof datasetsVan>; grafieken: NonNullable<Bronnen["overig"]>["grafieken"] };

/** De data en grafieken van elke stap, één keer uitgerekend voor alle kaartjes en de grafiek. */
function dataPerStap(tabs: readonly AnalyseTab[]): StapData[] {
  return tabs.map((t) => ({ sleutel: t.sleutel, datasets: datasetsVan(t.secties), grafieken: t.secties.flatMap((s) => s.grafieken ?? []) }));
}

/**
 * Elk kaartje leest voor de hover de data van zijn eigen stap, en daarnaast die van de andere stappen: het overzicht
 * noemt "Uitgaven oktober", maar de verdeling per bedrijf en per functiegroep staat bij Investering (1 december 2026).
 */
function KaartMetHover({
  k,
  tweeRegels,
  stappen,
  maand,
  korrel,
}: {
  k: RapportageKaart;
  tweeRegels: boolean;
  stappen: StapData[];
  maand: number | null;
  korrel: Korrel;
}) {
  const bron = useMemo<StapBron>(() => {
    const eigen = stappen.find((s) => s.sleutel === k.tab.sleutel);
    const rest = stappen.filter((s) => s.sleutel !== k.tab.sleutel);
    return {
      datasets: eigen?.datasets ?? [],
      grafieken: eigen?.grafieken ?? [],
      overig: { datasets: rest.flatMap((s) => s.datasets), grafieken: rest.flatMap((s) => s.grafieken) },
      maand,
    };
  }, [k.tab.sleutel, stappen, maand]);
  return (
    <StapBronProvider value={bron}>
      <MetInfo cijfer={k.cijfer} className="h-full">
        <Scorekaartje
          label={k.label}
          waarde={formatWaarde(k.cijfer.waarde, k.cijfer.eenheid)}
          naast={<Verschil k={k} />}
          reeks={(k.perKorrel?.[korrel] ?? k.reeks)?.waarden ?? []}
          leegTip="Geen maand- of weekgrafiek van dit cijfer in deze analyse"
          tweeRegels={tweeRegels}
        />
      </MetInfo>
    </StapBronProvider>
  );
}

export default function RapportageSamenvatting({
  analyse,
  resultaat: r,
  campagne,
  tabs,
}: {
  analyse: MaAnalyse;
  resultaat: MaResultaat;
  campagne: MaOverzichtRegel;
  tabs: AnalyseTab[];
}) {
  const kaarten = useMemo(() => rapportageKaarten(tabs), [tabs]);
  const standaard = useMemo(() => standaardRapportageKaarten(kaarten, tabs), [kaarten, tabs]);
  const [keuze, kiesKaartjes] = useKaartjesKeuze(rapportageKaartjesSleutel(campagne.id), (t) => leesRapportageKeuze(t, kaarten, standaard), standaard);
  const zichtbaar = keuze.map((id) => kaarten.find((k) => k.id === id)).filter((k): k is RapportageKaart => !!k);
  // Loopt één label over twee regels, dan krijgen ze allemaal die ruimte: zo staan de cijfers op één lijn.
  const langeLabels = zichtbaar.some((k) => k.label.length > 26);

  // Week / Maand (8 december 2026, op verzoek): standaard per week, met weeknummers op de as.
  const korrels = useMemo(() => verloopKorrels(kaarten, standaard), [kaarten, standaard]);
  const [gekozen, kiesKorrel] = useState<Korrel>("week");
  const korrel: Korrel = korrels.includes(gekozen) ? gekozen : (korrels[0] ?? "week");
  const verloop = useMemo(() => verloopVan(kaarten, standaard, korrel), [kaarten, standaard, korrel]);
  const stappen = useMemo(() => dataPerStap(tabs), [tabs]);
  // De laatste maand van de analyse: de periode van een cijfer of kolom zonder maand in de naam.
  const maand = analyse.periodeTot ? Number(analyse.periodeTot.slice(5, 7)) - 1 : null;
  const alles = useMemo<Bronnen["overig"]>(
    () => ({ datasets: stappen.flatMap((s) => s.datasets), grafieken: stappen.flatMap((s) => s.grafieken) }),
    [stappen],
  );
  /** De verdeling van één staaf in de tooltip: dezelfde uitsplitsing als in de hover van een kaartje, voor die maand. */
  const delenVan = (naam: string, x: string, waarde: number | null, eenheid: "euro" | "aantal"): PuntDeel[] => {
    if (waarde === null || verloop?.korrel !== "maand") return [];
    const m = Number(x.slice(5, 7)) - 1;
    return periodeUitsplitsingen({ label: `${naam} ${MAANDEN[m]}`, waarde, eenheid }, { datasets: [], grafieken: [], overig: alles, maand: m }, 2).map((sp) => {
      const rijen = [...sp.rijen].sort((p, q) => q.waarde - p.waarde);
      const som = rijen.reduce((t, r) => t + r.waarde, 0);
      return {
        titel: `per ${sp.dimensie}`,
        rijen: rijen.slice(0, 5).map((r) => ({ ...r, aandeel: sp.optelbaar && som > 0 ? (r.waarde / som) * 100 : null })),
      };
    });
  };
  const terugblik = useMemo(() => terugblikVan(r), [r]);

  const bedrijven = campagne.bedrijven.length > 3 ? `${campagne.bedrijven.length} bedrijven` : bedrijvenLabel(campagne.bedrijven);
  const periode = analyse.periodeVan ? looptijdLabel(analyse.periodeVan, analyse.periodeTot) : (analyse.briefing.periodeTekst ?? campagne.periodeTekst ?? null);
  const meta = [analyse.label ? LABEL_NAAM[analyse.label] : "Rapportage", bedrijven, periode, `Geanalyseerd op ${datumKort(analyse.geanalyseerdOp)}`]
    .filter(Boolean)
    .join(" · ");

  const per = verloop?.korrel === "week" ? "week" : "maand";

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Conclusie: de naam van de rapportage en wat de analyse concludeert, navy over de volle breedte. */}
      <ConclusieBlok meta={meta} titel={campagne.naam} samenvatting={r.samenvatting} />

      {/* 2. Vijf scorekaartjes met een mini grafiekje, en rechts de filterknop. */}
      {kaarten.length > 0 && (
        <section aria-label="Scorekaartjes" className="flex items-stretch gap-3">
          <div className="grid min-w-0 flex-1 grid-cols-5 gap-3">
            {zichtbaar.map((k) => (
              <KaartMetHover key={k.id} k={k} tweeRegels={langeLabels} stappen={stappen} maand={maand} korrel={korrel} />
            ))}
          </div>
          <KaartjesKiezer
            opties={kaarten.map((k) => ({ id: k.id, label: k.label, tip: k.cijfer.toelichting }))}
            keuze={keuze}
            max={RAPPORTAGE_KAARTJES}
            onChange={kiesKaartjes}
            onStandaard={() => kiesKaartjes(standaard)}
          />
        </section>
      )}

      {/* 3. Verloop per week of per maand (schakelaar, standaard week): twee reeksen, elk met een eigen schaal. */}
      <section>
        <div className="flex items-end justify-between gap-6">
        <Kop
          titel={`Verloop per ${per}`}
          uitleg={
            verloop
              ? `${verloop.a.naam}${verloop.b ? ` en ${verloop.b.naam.charAt(0).toLowerCase()}${verloop.b.naam.slice(1)}` : ""} per ${per}${per === "week" ? " (weeknummer; de week loopt van maandag tot zondag)" : ""}.${verloop.b ? " Elke reeks heeft zijn eigen schaal." : ""}`
              : undefined
          }
        />
        {korrels.length > 1 && (
          <div className="flex shrink-0 rounded-control border border-line p-0.5" role="group" aria-label="Verloop per week of per maand">
            {korrels.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => kiesKorrel(k)}
                aria-pressed={korrel === k}
                className={`rounded-control px-2.5 py-1 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
                  korrel === k ? "bg-primary text-on-primary vdu:bg-ink vdu:text-card" : "text-ink-muted hover:bg-surface vdu:hover:text-ink"
                }`}
              >
                {k === "week" ? "Week" : "Maand"}
              </button>
            ))}
          </div>
        )}
        </div>
        <div className={`${KAART} mt-4 px-6 pb-4 pt-6`}>
          {!verloop ? (
            <p className="py-10 text-center text-sm text-ink-muted">Deze analyse heeft geen maand- of weekcijfers voor een verloop.</p>
          ) : (
            <TweeReeksenGrafiek
              data={verloop.punten.map((p) => ({
                label: xLabel(p.x, verloop.korrel),
                a: p.a,
                b: p.b,
                detailA: delenVan(verloop.a.naam, p.x, p.a, verloop.a.eenheid),
                detailB: verloop.b ? delenVan(verloop.b.naam, p.x, p.b, verloop.b.eenheid) : [],
              }))}
              a={verloop.a.naam}
              b={verloop.b?.naam ?? null}
              eenheidA={verloop.a.eenheid}
              eenheidB={verloop.b?.eenheid}
              tooltipLabel={(l) => {
                const p = verloop.punten.find((x) => xLabel(x.x, verloop.korrel) === l);
                return p ? xLabelLang(p.x, verloop.korrel) : l;
              }}
            />
          )}
        </div>
      </section>

      {/* 4. Wat ging goed, wat kan beter: uit het oordeel en de kop van elke stap. */}
      {(terugblik.goed.length > 0 || terugblik.beter.length > 0) && (
        <section>
          <Kop titel="Wat ging goed, wat kan beter" />
          <GoedBeter goed={terugblik.goed} beter={terugblik.beter} />
        </section>
      )}

      {/* 5. Afsluitblok: de takenlijst (2 december 2026, op verzoek): taak, wie en deadline, bovenaan wat de analyse
          voorstelt uit de samenvatting en alle stappen. Vervangt "Verbeteren en aanpassen" met vinkjes. */}
      <TakenLijst campagneId={analyse.campagneId} campagne={campagne} />
    </div>
  );
}
