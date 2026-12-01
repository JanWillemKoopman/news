"use client";

import { useMemo } from "react";
import { MetInfo, StapBronProvider } from "@/components/marketingAnalyse/CijferInfo";
import { ConclusieBlok, GoedBeter, KAART, KaartjesKiezer, Kop, Scorekaartje, TweeReeksenGrafiek, VerbeterBlok, useKaartjesKeuze } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import { useAfgevinkt } from "@/components/marketingAnalyse/SamenvattingPagina";
import { bedrijvenLabel, datumKort, formatWaarde, looptijdLabel, vergelijkingVerschil, type AnalyseTab } from "@/lib/marketingAnalyse/rekenen";
import {
  RAPPORTAGE_KAARTJES,
  leesRapportageKeuze,
  rapportageKaarten,
  rapportageKaartjesSleutel,
  standaardRapportageKaarten,
  verloopVan,
  xLabel,
  type RapportageKaart,
} from "@/lib/marketingAnalyse/rapportageKaarten";
import { datasetsVan } from "@/lib/marketingAnalyse/stapTabel";
import { terugblikVan, verbeterKolommen } from "@/lib/marketingAnalyse/terugblik";
import { LABEL_NAAM, type MaAnalyse, type MaOverzichtRegel, type MaResultaat } from "@/lib/marketingAnalyse/types";

/**
 * De samenvatting van een rapportage (HRM campagne, E-mail VDU) in precies de opmaak van de samenvatting van een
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

/** Elk kaartje leest de data van zijn eigen stap voor de hover (uitsplitsing en verloop), net als op de stap. */
function KaartMetHover({ k, tweeRegels }: { k: RapportageKaart; tweeRegels: boolean }) {
  const bron = useMemo(() => {
    const grafieken = k.tab.secties.flatMap((s) => s.grafieken ?? []);
    return { datasets: datasetsVan(k.tab.secties), grafieken };
  }, [k.tab]);
  return (
    <StapBronProvider value={bron}>
      <MetInfo cijfer={k.cijfer} className="h-full">
        <Scorekaartje
          label={k.label}
          waarde={formatWaarde(k.cijfer.waarde, k.cijfer.eenheid)}
          naast={<Verschil k={k} />}
          reeks={k.reeks?.waarden ?? []}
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
  const { afgevinkt, wissel, fout } = useAfgevinkt(analyse.id);
  const kaarten = useMemo(() => rapportageKaarten(tabs), [tabs]);
  const standaard = useMemo(() => standaardRapportageKaarten(kaarten, tabs), [kaarten, tabs]);
  const [keuze, kiesKaartjes] = useKaartjesKeuze(rapportageKaartjesSleutel(campagne.id), (t) => leesRapportageKeuze(t, kaarten, standaard), standaard);
  const zichtbaar = keuze.map((id) => kaarten.find((k) => k.id === id)).filter((k): k is RapportageKaart => !!k);
  // Loopt één label over twee regels, dan krijgen ze allemaal die ruimte: zo staan de cijfers op één lijn.
  const langeLabels = zichtbaar.some((k) => k.label.length > 26);

  const verloop = useMemo(() => verloopVan(kaarten, standaard), [kaarten, standaard]);
  const terugblik = useMemo(() => terugblikVan(r), [r]);
  const { nu, later } = useMemo(() => verbeterKolommen(r.aanbevelingen), [r.aanbevelingen]);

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
              <KaartMetHover key={k.id} k={k} tweeRegels={langeLabels} />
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

      {/* 3. Verloop per maand: twee reeksen, elk met een eigen schaal. */}
      <section>
        <Kop
          titel={`Verloop per ${per}`}
          uitleg={
            verloop
              ? `${verloop.a.naam}${verloop.b ? ` en ${verloop.b.naam.charAt(0).toLowerCase()}${verloop.b.naam.slice(1)}` : ""} per ${per}${per === "week" ? ", vanaf de maandag" : ""}.${verloop.b ? " Elke reeks heeft zijn eigen schaal." : ""}`
              : undefined
          }
        />
        <div className={`${KAART} mt-4 px-6 pb-4 pt-6`}>
          {!verloop ? (
            <p className="py-10 text-center text-sm text-ink-muted">Deze analyse heeft geen maand- of weekcijfers voor een verloop.</p>
          ) : (
            <TweeReeksenGrafiek
              data={verloop.punten.map((p) => ({ label: xLabel(p.x, verloop.korrel), a: p.a, b: p.b }))}
              a={verloop.a.naam}
              b={verloop.b?.naam ?? null}
              eenheidA={verloop.a.eenheid}
              eenheidB={verloop.b?.eenheid}
              tooltipLabel={(l) => (verloop.korrel === "week" ? `Week van ${l}` : l)}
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

      {/* 5. Afsluitblok: verbeteren en aanpassen, af te vinken door het team. */}
      <VerbeterBlok versieId={analyse.id} nu={nu} later={later} afgevinkt={afgevinkt} wissel={wissel} fout={fout} />
    </div>
  );
}
