import type { ReactNode } from "react";
import BenchmarkBlok, { BenchmarkRegels } from "@/components/benchmarks/BenchmarkBlok";
import type { Soort } from "@/lib/benchmarks/indeling";
import { parseMetric, platformSleutel, SCORE_METRIC } from "@/lib/benchmarks/koppeling";
import { hoverBenchmark, type BenchmarkIndex } from "@/lib/benchmarks/zoeken";
import { leadEventsVerdeling, vertoningenVerdeling, type TijdVoortgang } from "@/lib/campagneAnalyseOverzicht";
import { datumKort, formatWaarde, type OverzichtCijfers } from "@/lib/marketingAnalyse/rekenen";
import { DOEL_STATUS_NAAM, type MaKerncijfers, type MaOverzichtRegel } from "@/lib/marketingAnalyse/types";
import {
  aandeel,
  frequentieUit,
  kostenPer,
  prognoseBijHuidigTempo,
  vergelijkNaam,
  type GeldigeUitsplitsing,
} from "@/lib/marketingAnalyse/uitsplitsing";

/**
 * De inhoud van de kaartjes die opengaan als je met de muis over een cijfer in Campagne analyse
 * staat. Twee soorten:
 *
 *  - een **uitsplitsing** (per platform, kanaal, event, soort lead, klantgroep), alleen als
 *    `leesUitsplitsing` heeft nagerekend dat ze optelt tot het cijfer zelf;
 *  - een **afgeleid cijfer** uit getallen die het overzicht al heeft (kosten per klik, bezoeker en
 *    lead; prognose bij het huidige tempo).
 *
 * Een kaartje zonder inhoud bestaat niet: dan geeft de functie `null` en is er geen hover.
 */

export type KaartBron = {
  c: MaOverzichtRegel;
  o: OverzichtCijfers;
  k: MaKerncijfers | null;
  u: GeldigeUitsplitsing;
  /** De looptijd tot en met de laatste dag waarover de analyse cijfers heeft (de dag vóór de analyse). */
  dataTot: TijdVoortgang | null;
  /** De dag van de analyse, "27 nov 2026". */
  analyseDatum: string | null;
  /** Vanaf 11 december 2026: t/m welke dag de nachtelijke cijferupdate de cijfers heeft bijgewerkt ("15 dec 2026"). */
  cijfersTot?: string | null;
  /** Vanaf 4 december 2026: de benchmarktabel met bedrijf en soort van de campagne, voor "Benchmark per platform". */
  benchmarks?: KaartBenchmarks | null;
};

export type KaartBenchmarks = {
  index: BenchmarkIndex;
  bronnen: Set<string>;
  bedrijf: string | null;
  soort: Soort;
};

/** Eén platformcijfer (kolom "CTR Meta Ads") tegen de benchmark van dat platform. */
export function kaartBenchmarkPlatform(
  b: KaartBron,
  id: keyof typeof SCORE_METRIC,
  naam: string,
  waarde: number,
  eenheid: "euro" | "procent" | "aantal",
): Kaart | null {
  const t = b.benchmarks;
  const sleutel = platformSleutel(naam);
  const m = sleutel ? parseMetric(SCORE_METRIC[id][sleutel]) : null;
  if (!t || !t.bedrijf || !m) return null;
  const hb = hoverBenchmark(t.index, t.bronnen, { bedrijf: t.bedrijf, bron: m.bron, soort: t.soort, metric: m.metric });
  if (!hb.benchmark && !hb.geenTekst) return null;
  return {
    titel: `${id === "ctr" ? "CTR" : id === "cpc" ? "Kosten per klik" : id === "cpm" ? "CPM" : "Frequentie"} ${naam}`,
    inhoud: <BenchmarkBlok waarde={waarde} eenheid={eenheid} benchmark={hb.benchmark} geenTekst={hb.geenTekst} />,
  };
}

/**
 * Per platform het cijfer tegen de benchmark van dat platform (plan §7.4: één getal over Meta, Google en LinkedIn samen
 * heeft geen eerlijke vergelijking, dus per platform). Null als er niets te tonen is.
 */
function benchmarkSectie(
  b: KaartBron,
  id: keyof typeof SCORE_METRIC,
  rijen: { naam: string; waarde: number | null }[],
  eenheid: "euro" | "procent" | "aantal",
): ReactNode | null {
  const t = b.benchmarks;
  if (!t || !t.bedrijf) return null;
  const regels = rijen.flatMap((r) => {
    const sleutel = platformSleutel(r.naam);
    const m = sleutel ? parseMetric(SCORE_METRIC[id][sleutel]) : null;
    if (!m || r.waarde === null) return [];
    const hb = hoverBenchmark(t.index, t.bronnen, { bedrijf: t.bedrijf!, bron: m.bron, soort: t.soort, metric: m.metric });
    return [{ label: r.naam, waarde: r.waarde, eenheid, benchmark: hb.benchmark, geenTekst: hb.geenTekst }];
  });
  if (!regels.some((r) => r.benchmark || r.geenTekst)) return null;
  return (
    <Sectie key="benchmark" titel="Benchmark per platform">
      <BenchmarkRegels regels={regels} />
    </Sectie>
  );
}

export type Kaart = { titel: string; inhoud: ReactNode };

type Regel = {
  label: string;
  detail?: string | null;
  waarde: string;
  /** Aandeel in het geheel, 0–100: komt als dun streepje onder de regel. */
  aandeel?: number | null;
  gedempt?: boolean;
};

function Lijst({ regels }: { regels: Regel[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {regels.map((r, i) => (
        <li key={`${r.label}-${i}`} className={r.gedempt ? "opacity-70" : ""}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{r.label}</span>
            <span className="shrink-0 tabular-nums font-medium text-ink">{r.waarde}</span>
          </div>
          {r.detail && <p className="truncate text-meta text-ink-faint">{r.detail}</p>}
          {r.aandeel != null && (
            <div className="mt-1 h-0.5 w-full rounded-pill bg-progress-track">
              <div className="h-full rounded-pill bg-progress-fill/70" style={{ width: `${Math.min(100, Math.max(0, r.aandeel))}%` }} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Sectie({ titel, children }: { titel?: string; children: ReactNode }) {
  return (
    <div className="[&:not(:first-child)]:mt-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line-soft [&:not(:first-child)]:pt-3">
      {titel && <p className="mb-2 text-meta font-semibold text-ink-muted">{titel}</p>}
      {children}
    </div>
  );
}

function Voet({ b, extra }: { b: KaartBron; extra?: string | null }) {
  return (
    <p className="mt-3 text-meta leading-snug text-ink-faint">
      {extra ? `${extra} ` : ""}
      {b.cijfersTot
        ? `Cijfers t/m ${b.cijfersTot}: de analyse van ${b.analyseDatum ?? "—"}, 's nachts aangevuld met de dagen erna.`
        : b.analyseDatum
          ? `Cijfers uit de analyse van ${b.analyseDatum}.`
          : ""}
    </p>
  );
}

const euro = (n: number | null) => formatWaarde(n, "euro");
const procent = (n: number | null) => formatWaarde(n, "procent");
const aantal = (n: number | null) => formatWaarde(n);

/** "1 lead", "20 leads": het meervoud volgt het aantal. */
const leads = (n: number | null) => `${aantal(n)} ${n === 1 ? "lead" : "leads"}`;

/** Een klein getal met genoeg decimalen om niet op nul af te ronden (0,04 blijft 0,04). */
const klein = (n: number) =>
  new Intl.NumberFormat("nl-NL", { maximumFractionDigits: n < 1 ? 2 : 1 }).format(n);

/** Uitgaven: per platform, de kosten per klik, bezoeker en lead, en waar het bij dit tempo op uitkomt. */
export function kaartUitgaven(b: KaartBron): Kaart | null {
  const { o, k, u, dataTot } = b;
  if (o.kosten === null) return null;
  const secties: ReactNode[] = [];

  if (u.kosten) {
    secties.push(
      <Sectie key="platform" titel={o.kanaalkosten ? "Per platform en kanaal" : "Per platform"}>
        <Lijst
          regels={u.kosten.map((p) => ({
            label: p.naam,
            detail: p.vertoningen === null && p.klikken === null ? "extra kanaalkosten" : null,
            waarde: euro(p.kosten),
            aandeel: aandeel(p.kosten, o.kosten),
          }))}
        />
      </Sectie>,
    );
  }

  const per: Regel[] = [];
  const perKlik = kostenPer(o.mediakosten, k?.klikken);
  const perBezoeker = kostenPer(o.kosten, o.bezoekers);
  const perLead = kostenPer(o.kosten, o.ga4Leads);
  if (perKlik !== null) per.push({ label: "Per klik", detail: o.kanaalkosten ? "alleen mediakosten" : null, waarde: euro(perKlik) });
  if (perBezoeker !== null) per.push({ label: "Per bezoeker", waarde: euro(perBezoeker) });
  if (perLead !== null) per.push({ label: "Per lead (Google Analytics)", waarde: euro(perLead) });
  if (per.length > 0) {
    secties.push(
      <Sectie key="per" titel="Uitgaven per">
        <Lijst regels={per} />
      </Sectie>,
    );
  }

  const prognose = dataTot && dataTot.dag < dataTot.dagen ? prognoseBijHuidigTempo(o.kosten, dataTot.dag, dataTot.dagen) : null;
  if (prognose !== null) {
    const verschil = o.budget ? ((prognose - o.budget) / o.budget) * 100 : null;
    const regels: Regel[] = [{ label: "Einde looptijd", waarde: `± ${euro(Math.round(prognose))}` }];
    if (o.budget !== null) regels.push({ label: "Budget", waarde: euro(o.budget) });
    secties.push(
      <Sectie key="prognose" titel="Bij het huidige tempo">
        <Lijst regels={regels} />
        {verschil !== null && Math.abs(verschil) >= 1 && (
          <p className={`mt-2 text-meta ${verschil > 0 ? "text-negative" : "text-ink-faint"}`}>
            {formatWaarde(Math.abs(verschil), "procent")} {verschil > 0 ? "boven" : "onder"} het budget. Rechte lijn: kosten tot nu toe ÷ verstreken dagen × alle dagen.
          </p>
        )}
      </Sectie>,
    );
  }

  if (secties.length === 0) return null;
  return {
    titel: "Uitgaven",
    inhoud: (
      <>
        {secties}
        <Voet
          b={b}
          extra={
            o.kanaalkosten
              ? `Mediakosten ${euro(o.mediakosten)} plus extra kanaalkosten ${euro(o.kanaalkosten)} (Gaspedaal, Bing e.d., per maand verdeeld over de sessies op de campagnepagina).`
              : "Mediakosten uit Google Ads, Meta Ads en LinkedIn Ads."
          }
        />
      </>
    ),
  };
}

/** CTR: per platform klikken ÷ vertoningen, en de gezamenlijke CTR. */
export function kaartCtr(b: KaartBron): Kaart | null {
  const { u, o, k } = b;
  if (!u.ctr || o.ctr === null) return null;
  const regels: Regel[] = u.ctr.map((p) => ({
    label: p.naam,
    detail: `${aantal(p.klikken)} klikken · ${aantal(p.vertoningen)} vertoningen`,
    waarde: procent(p.ctr),
  }));
  return {
    titel: "CTR per platform",
    inhoud: (
      <>
        <Lijst regels={regels} />
        <Sectie>
          <Lijst
            regels={[
              {
                label: "Samen",
                detail: `${aantal(k?.klikken ?? null)} klikken · ${aantal(k?.vertoningenAds ?? null)} vertoningen`,
                waarde: procent(o.ctr),
              },
            ]}
          />
        </Sectie>
        {benchmarkSectie(b, "ctr", u.ctr.map((p) => ({ naam: p.naam, waarde: p.ctr })), "procent")}
        <Voet b={b} extra="Alle klikken ÷ alle vertoningen, gewogen; Meta telt linkklikken." />
      </>
    ),
  };
}

export function kaartBezoekers(b: KaartBron): Kaart | null {
  const { u, o } = b;
  if (!u.sessies) return null;
  return {
    titel: "Bezoekers per kanaal",
    inhoud: (
      <>
        <Lijst regels={u.sessies.map((r) => ({ label: r.naam, waarde: aantal(r.aantal), aandeel: aandeel(r.aantal, o.bezoekers) }))} />
        <Voet b={b} extra="Sessies die op de campagnepagina begonnen." />
      </>
    ),
  };
}

/** Leads in Google Analytics: welke events, en welke daarvan meetellen voor het doel. */
export function kaartLeadsGa4(b: KaartBron): Kaart | null {
  const { u, o } = b;
  if (!u.leadsGa4) return null;
  const telt = u.leadsGa4.filter((e) => e.telt);
  const overig = u.leadsGa4.filter((e) => !e.telt);
  const regel = (e: (typeof telt)[number], gedempt = false): Regel => ({
    label: e.naam,
    detail: e.detail,
    waarde: aantal(e.aantal),
    gedempt,
  });
  return {
    titel: "Leads in Google Analytics",
    inhoud: (
      <>
        <Sectie titel={o.ga4Soort ? `Telt mee: ${o.ga4Soort}` : "Telt mee"}>
          <Lijst regels={telt.map((e) => regel(e))} />
        </Sectie>
        {overig.length > 0 && (
          <Sectie titel="Andere lead-events op de campagnepagina">
            <Lijst regels={overig.map((e) => regel(e, true))} />
          </Sectie>
        )}
        <Voet b={b} extra="Lead-events in sessies die op de campagnepagina begonnen." />
      </>
    ),
  };
}

/**
 * Alle lead-events op de campagnepagina: welke meetellen in Doel leads en welke niet (verzoek van de
 * eigenaar: duidelijk zeggen wat er niet bij Doel leads hoort).
 */
export function kaartAlleLeadEvents(b: KaartBron): Kaart | null {
  const { u, o, k } = b;
  const v = leadEventsVerdeling(k?.leadEvents, o);
  if (!v) return null;
  const events = u.leadsGa4;
  const telt = v.doelUitSyntec ? [] : (events?.filter((e) => e.telt) ?? []);
  const overig = v.doelUitSyntec ? (events ?? []) : (events?.filter((e) => !e.telt) ?? []);
  const regel = (e: NonNullable<typeof events>[number], gedempt = false): Regel => ({
    label: e.naam,
    detail: e.detail,
    waarde: aantal(e.aantal),
    gedempt,
  });
  const samen: Regel[] = [];
  if (v.voorDoel !== null) samen.push({ label: "Telt mee in Doel leads", waarde: aantal(v.voorDoel) });
  if (v.nietVoorDoel !== null) samen.push({ label: "Telt niet mee in Doel leads", waarde: aantal(v.nietVoorDoel), gedempt: true });
  if (samen.length === 0 && telt.length === 0 && overig.length === 0) return null;
  return {
    titel: "Alle lead-events",
    inhoud: (
      <>
        {samen.length > 0 && (
          <Sectie>
            <Lijst regels={samen} />
          </Sectie>
        )}
        {telt.length > 0 && (
          <Sectie titel={o.ga4Soort ? `Telt mee in Doel leads: ${o.ga4Soort}` : "Telt mee in Doel leads"}>
            <Lijst regels={telt.map((e) => regel(e))} />
          </Sectie>
        )}
        {overig.length > 0 && (
          <Sectie titel="Telt niet mee in Doel leads">
            <Lijst regels={overig.map((e) => regel(e, true))} />
          </Sectie>
        )}
        <Voet
          b={b}
          extra={
            v.doelUitSyntec
              ? "Doel leads wordt bij deze campagne in Syntec gemeten, dus geen enkel lead-event telt daarin mee."
              : "Lead-events in sessies die op de campagnepagina begonnen. Alleen de soort uit het doel telt in Doel leads."
          }
        />
      </>
    ),
  };
}

/** Vertoningen: betaald (per platform) en organisch. */
export function kaartVertoningen(b: KaartBron): Kaart | null {
  const { u, k } = b;
  const v = vertoningenVerdeling(k?.vertoningen, k?.vertoningenAds);
  if (!v || v.betaald === null || v.organisch === null) return null;
  return {
    titel: "Vertoningen",
    inhoud: (
      <>
        <Lijst
          regels={[
            { label: "Betaald", detail: "Google Ads, Meta Ads en LinkedIn Ads", waarde: aantal(v.betaald), aandeel: aandeel(v.betaald, v.totaal) },
            { label: "Organisch", detail: "Eigen posts en kanalen", waarde: aantal(v.organisch), aandeel: aandeel(v.organisch, v.totaal) },
          ]}
        />
        {u.ctr && (
          <Sectie titel="Betaald per platform">
            <Lijst regels={u.ctr.map((p) => ({ label: p.naam, waarde: aantal(p.vertoningen), aandeel: aandeel(p.vertoningen, v.betaald) }))} />
          </Sectie>
        )}
        <Voet b={b} />
      </>
    ),
  };
}

/** Frequentie: per advertentieplatform hoe vaak iemand een advertentie zag, en waarom het gemiddelde een benadering is. */
export function kaartFrequentie(b: KaartBron): Kaart | null {
  const f = frequentieUit(b.u.bereik, b.k?.vertoningenAds);
  if (!f) return null;
  const keer = (n: number) => `${new Intl.NumberFormat("nl-NL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)}×`;
  return {
    titel: "Frequentie per platform",
    inhoud: (
      <>
        <Lijst
          regels={f.perPlatform.map((p) => ({
            label: p.naam,
            detail: `${aantal(p.vertoningen)} vertoningen · ${aantal(p.bereik)} mensen${p.toelichting ? ` · ${p.toelichting}` : ""}`,
            waarde: keer(p.frequentie),
          }))}
        />
        <Sectie>
          <Lijst regels={[{ label: "Gewogen gemiddelde", waarde: keer(f.gemiddeld) }]} />
        </Sectie>
        {benchmarkSectie(b, "frequentie", f.perPlatform.map((p) => ({ naam: p.naam, waarde: p.frequentie })), "aantal")}
        <Voet
          b={b}
          extra={`Vertoningen ÷ unieke mensen over de hele periode. Wie op twee platforms een advertentie zag, telt twee keer als persoon, dus het echte gemiddelde ligt iets hoger.${
            f.dekking !== null && f.dekking < 99.5
              ? ` Dit gaat over ${formatWaarde(f.dekking, "procent")} van de vertoningen: niet elk campagnetype levert bereik (Google Search en Performance Max niet).`
              : ""
          }`}
        />
      </>
    ),
  };
}

export function kaartSyntecLeads(b: KaartBron): Kaart | null {
  const { u, o } = b;
  if (!u.leadsInternet || o.syntec.stand !== "cijfers") return null;
  const totaal = o.syntec.leads;
  return {
    titel: "Syntec internet per soort lead",
    inhoud: (
      <>
        <Lijst regels={u.leadsInternet.map((r) => ({ label: r.naam, waarde: aantal(r.aantal), aandeel: aandeel(r.aantal, totaal) }))} />
        <Voet b={b} extra={o.syntec.leadsSoort ? `Geteld: ${o.syntec.leadsSoort}.` : null} />
      </>
    ),
  };
}

export function kaartSyntecOrders(b: KaartBron): Kaart | null {
  const { u, o } = b;
  if (!u.orders || o.syntec.stand !== "cijfers") return null;
  const totaal = o.syntec.orders;
  return {
    titel: "Syntec orders per klantgroep",
    inhoud: (
      <>
        <Lijst regels={u.orders.map((r) => ({ label: r.naam, waarde: aantal(r.aantal), aandeel: aandeel(r.aantal, totaal) }))} />
        <Voet b={b} extra={o.syntec.ordersSoort ? `Geteld: ${o.syntec.ordersSoort}.` : null} />
      </>
    ),
  };
}

/**
 * Kosten per klik: per platform (als de analyse de uitsplitsing meelevert) en altijd waaruit de prijs
 * van een klik is opgebouwd: wat 1.000 vertoningen kosten en hoe vaak er geklikt wordt.
 */
export function kaartKostenPerKlik(b: KaartBron): Kaart | null {
  const { o, k, u } = b;
  const perKlik = kostenPer(o.mediakosten, k?.klikken);
  if (perKlik === null) return null;
  const secties: ReactNode[] = [];

  // Alleen als zowel de kosten als de klikken per platform kloppen met hun totaal.
  const platforms = u.kosten && u.ctr ? u.ctr : null;
  if (platforms) {
    secties.push(
      <Sectie key="platform" titel="Per platform">
        <Lijst
          regels={platforms.map((p) => ({
            label: p.naam,
            detail: `${euro(p.kosten)} · ${aantal(p.klikken)} klikken · CTR ${procent(p.ctr)}`,
            waarde: euro(kostenPer(p.kosten, p.klikken)),
          }))}
        />
      </Sectie>,
    );
    const bm = benchmarkSectie(b, "cpc", platforms.map((p) => ({ naam: p.naam, waarde: kostenPer(p.kosten, p.klikken) })), "euro");
    if (bm) secties.push(bm);
  }

  const cpm = k?.vertoningenAds ? kostenPer(o.mediakosten, k.vertoningenAds / 1000) : null;
  if (cpm !== null && o.ctr !== null) {
    secties.push(
      <Sectie key="opbouw" titel="Waaruit een klik bestaat">
        <Lijst
          regels={[
            { label: "Per 1.000 vertoningen", waarde: euro(cpm) },
            { label: "CTR (klikken per vertoning)", waarde: procent(o.ctr) },
          ]}
        />
        <p className="mt-2 text-meta text-ink-faint">Goedkoper vertoond of vaker geklikt maakt een klik goedkoper.</p>
      </Sectie>,
    );
  }

  return {
    titel: "Kosten per klik",
    inhoud: (
      <>
        <Lijst regels={[{ label: "Samen", detail: `${euro(o.mediakosten)} · ${aantal(k?.klikken ?? null)} klikken`, waarde: euro(perKlik) }]} />
        {secties}
        <Voet b={b} extra="Alleen mediakosten. Meta telt linkklikken, Google en LinkedIn alle klikken: een vergelijking per platform is dus bij benadering." />
      </>
    ),
  };
}

/**
 * Kosten per lead: per platform (leads per kanaal tegen de kosten van het platform met dezelfde naam),
 * en waaruit de prijs van een lead is opgebouwd: wat een bezoeker kost en hoeveel bezoekers een lead worden.
 */
export function kaartKostenPerLead(b: KaartBron): Kaart | null {
  const { o, u } = b;
  const perLead = kostenPer(o.kosten, o.ga4Leads);
  if (perLead === null) return null;
  const secties: ReactNode[] = [];

  if (u.leadsKanaal) {
    secties.push(
      <Sectie key="kanaal" titel="Leads per kanaal">
        <Lijst
          regels={u.leadsKanaal.map((r) => ({ label: r.naam, waarde: aantal(r.aantal), aandeel: aandeel(r.aantal, o.ga4Leads) }))}
        />
      </Sectie>,
    );
    // Kosten per lead per platform of kanaal: alleen wat ook als kanaal voorkomt, met zijn eigen leads.
    const perPlatform: Regel[] = [];
    for (const p of u.kosten ?? []) {
      const kanaal = u.leadsKanaal.find((r) => vergelijkNaam(r.naam) === vergelijkNaam(p.naam));
      const kosten = kostenPer(p.kosten, kanaal?.aantal);
      if (kanaal && kosten !== null) {
        perPlatform.push({ label: p.naam, detail: `${euro(p.kosten)} · ${leads(kanaal.aantal)}`, waarde: euro(kosten) });
      }
    }
    if (perPlatform.length > 0) {
      secties.push(
        <Sectie key="platform" titel="Kosten per lead per platform">
          <Lijst regels={perPlatform} />
        </Sectie>,
      );
    }
  }

  const perBezoeker = kostenPer(o.kosten, o.bezoekers);
  const leadsPer100 = o.bezoekers && o.ga4Leads !== null ? (o.ga4Leads / o.bezoekers) * 100 : null;
  if (perBezoeker !== null && leadsPer100 !== null) {
    secties.push(
      <Sectie key="opbouw" titel="Waaruit een lead bestaat">
        <Lijst
          regels={[
            { label: "Kosten per bezoeker", waarde: euro(perBezoeker) },
            { label: "Leads per 100 bezoekers", waarde: klein(leadsPer100) },
          ]}
        />
        <p className="mt-2 text-meta text-ink-faint">Goedkoper bezoek of een pagina die beter converteert maakt een lead goedkoper.</p>
      </Sectie>,
    );
  }

  return {
    titel: "Kosten per lead",
    inhoud: (
      <>
        <Lijst
          regels={[
            {
              label: "Samen",
              detail: `${euro(o.kosten)} · ${o.ga4Soort ? `${aantal(o.ga4Leads)} ${o.ga4Soort}` : leads(o.ga4Leads)}`,
              waarde: euro(perLead),
            },
          ]}
        />
        {secties}
        <Voet
          b={b}
          extra={`${o.kanaalkosten ? "Mediakosten plus extra kanaalkosten" : "Mediakosten"}, gedeeld door de leads in Google Analytics (soort uit het doel).`}
        />
      </>
    ),
  };
}

/** Doel leads: hoeveel er nog nodig is en waar het bij het huidige tempo op uitkomt. */
/** Het oordeel van de analyse over het doel (status en toelichting), als de analyse er een gaf. */
function DoelOordeel({ b }: { b: KaartBron }) {
  const d = b.k?.doel;
  if (!d || !d.toelichting?.trim()) return null;
  const kleur = d.status === "voor" ? "text-positive" : d.status === "achter" ? "text-negative" : "text-ink-muted";
  return (
    <Sectie titel="Oordeel van de analyse">
      <p className={`text-sm font-medium ${kleur}`}>{DOEL_STATUS_NAAM[d.status] ?? "Niet te beoordelen"}</p>
      <p className="mt-1 text-sm leading-snug text-ink">{d.toelichting}</p>
    </Sectie>
  );
}

export function kaartDoel(b: KaartBron): Kaart | null {
  const { o, dataTot } = b;
  const metOordeel = Boolean(b.k?.doel?.toelichting?.trim());
  // Zonder aantal in het doel of zonder leadcijfer: alleen het oordeel van de analyse, als dat er is.
  if (o.doelLeads === null || o.leads === null) {
    if (!metOordeel) return null;
    return {
      titel: "Doel leads",
      inhoud: (
        <>
          <DoelOordeel b={b} />
          <Voet b={b} extra={o.doelLeads === null ? "Het doel in de briefing noemt geen aantal leads." : null} />
        </>
      ),
    };
  }
  const regels: Regel[] = [
    { label: "Gehaald", waarde: `${aantal(o.leads)} van ${aantal(o.doelLeads)}` },
    { label: "Nog nodig", waarde: o.leads >= o.doelLeads ? "Doel gehaald" : aantal(o.doelLeads - o.leads) },
  ];
  const prognose = dataTot && dataTot.dag < dataTot.dagen ? prognoseBijHuidigTempo(o.leads, dataTot.dag, dataTot.dagen) : null;
  return {
    titel: "Doel leads",
    inhoud: (
      <>
        <DoelOordeel b={b} />
        <Sectie>
          <Lijst regels={regels} />
        </Sectie>
        {prognose !== null && (
          <Sectie titel="Bij het huidige tempo">
            <Lijst regels={[{ label: "Einde looptijd", waarde: `± ${aantal(Math.round(prognose))} leads` }]} />
            <p className={`mt-2 text-meta ${prognose >= o.doelLeads ? "text-positive" : "text-negative"}`}>
              {prognose >= o.doelLeads
                ? "Het doel wordt naar verwachting gehaald."
                : `Naar verwachting ${aantal(Math.round(o.doelLeads - prognose))} onder het doel.`}{" "}
              <span className="text-ink-faint">Rechte lijn: leads tot nu toe ÷ verstreken dagen × alle dagen.</span>
            </p>
          </Sectie>
        )}
        <Voet b={b} extra={`Gemeten in ${o.bron === "syntec" ? "Syntec" : "Google Analytics"}.`} />
      </>
    ),
  };
}

/** De datum van de analyse voor onderaan een kaartje. */
// ---------------------------------------------------------------------------
// Mouse-overs voor de extra kolommen (29 november 2026, op verzoek)
// ---------------------------------------------------------------------------

/** "€ 12,34 per dag", "3,2 per dag". */
const perDag = (n: number, eenheid: "euro" | "aantal") =>
  `${eenheid === "euro" ? euro(n) : klein(n)} per dag`;

/**
 * Prognose uitgaven: de rekensom uitgeschreven, en wat er nog per dag kan om precies op budget te
 * eindigen.
 */
export function kaartPrognoseUitgaven(b: KaartBron): Kaart | null {
  const { o, dataTot: t } = b;
  if (o.kosten === null || !t) return null;
  const voorbij = t.dag >= t.dagen;
  const rest = t.dagen - t.dag;
  const tempo = t.dag > 0 ? o.kosten / t.dag : null;
  const prognose = voorbij ? o.kosten : prognoseBijHuidigTempo(o.kosten, t.dag, t.dagen);
  if (!voorbij && (prognose === null || tempo === null)) return null;
  const regels: Regel[] = [
    { label: `Uitgegeven t/m dag ${t.dag} van ${t.dagen}`, waarde: euro(o.kosten) },
  ];
  if (tempo !== null && !voorbij) regels.push({ label: "Tempo tot nu toe", waarde: perDag(tempo, "euro") });
  if (prognose !== null && !voorbij) regels.push({ label: `Bij dit tempo na ${t.dagen} dagen`, waarde: `± ${euro(Math.round(prognose))}` });
  const budgetRegels: Regel[] = [];
  if (o.budget !== null) {
    budgetRegels.push({ label: "Budget", waarde: euro(o.budget) });
    if (!voorbij && rest > 0) {
      const ruimte = (o.budget - o.kosten) / rest;
      budgetRegels.push({
        label: `Ruimte voor de laatste ${rest} ${rest === 1 ? "dag" : "dagen"}`,
        waarde: ruimte > 0 ? perDag(ruimte, "euro") : "Budget op",
      });
    }
  }
  const verschil = o.budget && prognose !== null ? prognose - o.budget : null;
  return {
    titel: "Prognose uitgaven",
    inhoud: (
      <>
        <Lijst regels={regels} />
        {budgetRegels.length > 0 && (
          <Sectie titel="Tegen het budget">
            <Lijst regels={budgetRegels} />
            {verschil !== null && Math.abs(verschil) >= 1 && (
              <p className={`mt-2 text-meta ${verschil > 0 ? "text-negative" : "text-ink-muted"}`}>
                {voorbij
                  ? verschil > 0
                    ? `${euro(Math.round(verschil))} over het budget.`
                    : `${euro(Math.round(-verschil))} onder het budget gebleven.`
                  : verschil > 0
                    ? `Bij dit tempo ± ${euro(Math.round(verschil))} over het budget.`
                    : `Bij dit tempo blijft er ± ${euro(Math.round(-verschil))} over.`}
              </p>
            )}
          </Sectie>
        )}
        <Voet
          b={b}
          extra={voorbij ? "De looptijd is voorbij: dit is het eindcijfer." : "Rechte lijn: uitgaven tot nu toe ÷ verstreken dagen × alle dagen."}
        />
      </>
    ),
  };
}

/** Prognose leads: de rekensom uitgeschreven, en hoeveel leads er per dag nodig zijn voor het doel. */
export function kaartPrognoseLeads(b: KaartBron): Kaart | null {
  const { o, dataTot: t } = b;
  if (o.leads === null || !t) return null;
  const voorbij = t.dag >= t.dagen;
  const rest = t.dagen - t.dag;
  const tempo = t.dag > 0 ? o.leads / t.dag : null;
  const prognose = voorbij ? o.leads : prognoseBijHuidigTempo(o.leads, t.dag, t.dagen);
  if (!voorbij && (prognose === null || tempo === null)) return null;
  const regels: Regel[] = [{ label: `Leads t/m dag ${t.dag} van ${t.dagen}`, waarde: aantal(o.leads) }];
  if (tempo !== null && !voorbij) regels.push({ label: "Tempo tot nu toe", waarde: perDag(tempo, "aantal") });
  if (prognose !== null && !voorbij) regels.push({ label: `Bij dit tempo na ${t.dagen} dagen`, waarde: `± ${aantal(Math.round(prognose))}` });
  const doelRegels: Regel[] = [];
  if (o.doelLeads !== null) {
    doelRegels.push({ label: "Doel", waarde: aantal(o.doelLeads) });
    if (!voorbij && rest > 0) {
      const nodig = (o.doelLeads - o.leads) / rest;
      doelRegels.push({
        label: `Nodig in de laatste ${rest} ${rest === 1 ? "dag" : "dagen"}`,
        waarde: nodig > 0 ? perDag(nodig, "aantal") : "Doel al gehaald",
      });
    }
  }
  const haalt = o.doelLeads !== null && prognose !== null ? prognose >= o.doelLeads : null;
  return {
    titel: "Prognose leads",
    inhoud: (
      <>
        <Lijst regels={regels} />
        {doelRegels.length > 0 && (
          <Sectie titel="Tegen het doel">
            <Lijst regels={doelRegels} />
            {haalt !== null && (
              <p className={`mt-2 text-meta ${haalt ? "text-positive" : "text-negative"}`}>
                {voorbij
                  ? haalt
                    ? "Doel gehaald."
                    : "Doel niet gehaald."
                  : haalt
                    ? "Bij dit tempo wordt het doel gehaald."
                    : tempo !== null && tempo > 0 && o.doelLeads !== null && rest > 0
                      ? `Bij dit tempo niet: daarvoor moet het tempo ${klein((o.doelLeads - o.leads) / rest / tempo)}× zo hoog.`
                      : "Bij dit tempo wordt het doel niet gehaald."}
              </p>
            )}
          </Sectie>
        )}
        <Voet
          b={b}
          extra={`${voorbij ? "De looptijd is voorbij: dit is het eindcijfer." : "Rechte lijn: leads tot nu toe ÷ verstreken dagen × alle dagen."} Gemeten in ${o.bron === "syntec" ? "Syntec" : "Google Analytics"}.`}
        />
      </>
    ),
  };
}

/** De platforms met kosten én vertoningen en klikken (beide blokken nagerekend), op naam. */
function platformCijfers(u: GeldigeUitsplitsing) {
  if (!u.kosten || !u.ctr) return null;
  return u.kosten.map((p) => {
    const c = u.ctr?.find((x) => vergelijkNaam(x.naam) === vergelijkNaam(p.naam));
    return {
      naam: p.naam,
      kosten: p.kosten,
      vertoningen: c?.vertoningen ?? null,
      klikken: c?.klikken ?? null,
      ctr: c?.ctr ?? null,
    };
  });
}

/** CPM: per platform de mediakosten per 1.000 vertoningen. */
export function kaartCpm(b: KaartBron): Kaart | null {
  const p = platformCijfers(b.u);
  if (!p) return null;
  const regels: Regel[] = p
    .map((x) => {
      const per = kostenPer(x.kosten, x.vertoningen);
      return per === null
        ? null
        : { label: x.naam, detail: `${euro(x.kosten)} · ${aantal(x.vertoningen)} vertoningen`, waarde: euro(per * 1000) };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  if (regels.length === 0) return null;
  return {
    titel: "CPM per platform",
    inhoud: (
      <>
        <Lijst regels={regels} />
        {benchmarkSectie(
          b,
          "cpm",
          p.map((x) => {
            const per = kostenPer(x.kosten, x.vertoningen);
            return { naam: x.naam, waarde: per === null ? null : per * 1000 };
          }),
          "euro",
        )}
        <Voet b={b} extra="Mediakosten per 1.000 vertoningen van de advertenties." />
      </>
    ),
  };
}

/**
 * Kosten per bezoeker per platform: de mediakosten van een platform ÷ de bezoekers uit het kanaal met
 * precies dezelfde naam (net als bij kosten per lead). Bezoekers uit andere kanalen kosten geen
 * mediageld en staan er apart onder.
 */
export function kaartKostenPerBezoeker(b: KaartBron): Kaart | null {
  const { u, o } = b;
  if (!u.kosten || !u.sessies) return null;
  const perPlatform: Regel[] = [];
  let betaaldeBezoekers = 0;
  for (const p of u.kosten) {
    const kanaal = u.sessies.find((s) => vergelijkNaam(s.naam) === vergelijkNaam(p.naam));
    if (!kanaal) continue;
    betaaldeBezoekers += kanaal.aantal;
    const per = kostenPer(p.kosten, kanaal.aantal);
    if (per !== null) perPlatform.push({ label: p.naam, detail: `${euro(p.kosten)} · ${aantal(kanaal.aantal)} bezoekers`, waarde: euro(per) });
  }
  if (perPlatform.length === 0) return null;
  const overig = o.bezoekers !== null ? o.bezoekers - betaaldeBezoekers : null;
  return {
    titel: "Kosten per bezoeker per platform",
    inhoud: (
      <>
        <Lijst regels={perPlatform} />
        {overig !== null && overig > 0 && (
          <Sectie>
            <Lijst regels={[{ label: "Bezoekers uit andere kanalen", detail: "Organisch, direct, e-mail …: geen kosten", waarde: aantal(overig), gedempt: true }]} />
          </Sectie>
        )}
        <Voet b={b} extra="Kosten van het platform of kanaal (mediakosten of extra kanaalkosten) ÷ bezoekers uit dat kanaal (GA4)." />
      </>
    ),
  };
}

/** Uitgaven van één platform: het profiel van dat platform naast elkaar. */
export function kaartPlatform(b: KaartBron, naam: string): Kaart | null {
  const p = platformCijfers(b.u)?.find((x) => vergelijkNaam(x.naam) === vergelijkNaam(naam));
  if (!p) return null;
  const regels: Regel[] = [];
  if (p.vertoningen !== null) regels.push({ label: "Vertoningen", waarde: aantal(p.vertoningen) });
  if (p.klikken !== null) regels.push({ label: vergelijkNaam(naam) === "meta ads" ? "Linkklikken" : "Klikken", waarde: aantal(p.klikken) });
  if (p.ctr !== null) regels.push({ label: "CTR", waarde: procent(p.ctr) });
  const cpc = kostenPer(p.kosten, p.klikken);
  if (cpc !== null) regels.push({ label: "Kosten per klik", waarde: euro(cpc) });
  const cpm = kostenPer(p.kosten, p.vertoningen);
  if (cpm !== null) regels.push({ label: "CPM", waarde: euro(cpm * 1000) });
  const bezoekers = b.u.sessies?.find((s) => vergelijkNaam(s.naam) === vergelijkNaam(naam));
  if (bezoekers) {
    regels.push({ label: "Bezoekers uit dit kanaal", waarde: aantal(bezoekers.aantal) });
    const per = kostenPer(p.kosten, bezoekers.aantal);
    if (per !== null) regels.push({ label: "Kosten per bezoeker", waarde: euro(per) });
  }
  const bereik = b.u.bereik?.find((r) => vergelijkNaam(r.naam) === vergelijkNaam(naam));
  if (bereik) regels.push({ label: "Frequentie", detail: bereik.toelichting, waarde: `${klein(bereik.vertoningen / bereik.bereik)}×` });
  if (regels.length === 0) return null;
  return {
    titel: naam,
    inhoud: (
      <>
        <Lijst regels={regels} />
        <Voet b={b} />
      </>
    ),
  };
}

/** "1 dec 2026, 14:05" in Nederlandse tijd; null als het tijdstip ontbreekt of onleesbaar is. */
export function datumTijd(op: string | null | undefined): string | null {
  if (!op) return null;
  const d = new Date(op);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Amsterdam",
  })
    .format(d)
    .replace(" om ", ", ");
}

/** De briefing in het kort, bij de campagnenaam, met wanneer hij is toegevoegd en voor het laatst geanalyseerd. */
export function kaartBriefing(c: MaOverzichtRegel): Kaart | null {
  const regels: Regel[] = [];
  if (c.budget !== null) regels.push({ label: "Budget", waarde: euro(c.budget) });
  if (c.modellen.length > 0) regels.push({ label: "Modellen", waarde: c.modellen.join(", ") });
  const doel = c.doel?.trim();
  const omschrijving = c.omschrijving?.trim();
  // Geschiedenis (2 december 2026, op verzoek): wanneer de briefing voor het eerst is opgeslagen
  // (de campagne aangemaakt, met de hand of vanuit een voorstel) en wanneer de laatste analyse liep.
  const geschiedenis: Regel[] = [];
  const toegevoegd = datumTijd(c.aangemaaktOp);
  if (toegevoegd) {
    geschiedenis.push({
      label: "Toegevoegd",
      detail: c.voorstelId ? "Via de voorgestelde campagnes" : "Handmatig aangemaakt",
      waarde: toegevoegd,
    });
  }
  const analyse = c.laatsteAnalyse ? datumTijd(c.laatsteAnalyse.geanalyseerdOp) : null;
  geschiedenis.push({
    label: "Laatste analyse",
    detail: c.laatsteAnalyse ? `Versie ${c.laatsteAnalyse.versie}` : null,
    waarde: analyse ?? "Nog niet",
    gedempt: !analyse,
  });
  const pad = (url: string) => {
    try {
      const u = new URL(url);
      return `${u.hostname.replace(/^www\./, "")}${u.pathname === "/" ? "" : u.pathname}`;
    } catch {
      return url;
    }
  };
  return {
    titel: "Briefing",
    inhoud: (
      <>
        {doel && (
          <Sectie titel="Doel">
            <p className="text-sm leading-snug text-ink">{doel}</p>
          </Sectie>
        )}
        {regels.length > 0 && (
          <Sectie>
            <Lijst regels={regels} />
          </Sectie>
        )}
        {c.campagnePaginas.length > 0 && (
          <Sectie titel={c.campagnePaginas.length === 1 ? "Campagnepagina" : "Campagnepagina's"}>
            <ul className="flex flex-col gap-1">
              {c.campagnePaginas.slice(0, 4).map((u) => (
                <li key={u} className="truncate text-meta text-ink-muted">
                  {pad(u)}
                </li>
              ))}
              {c.campagnePaginas.length > 4 && <li className="text-meta text-ink-faint">en nog {c.campagnePaginas.length - 4}</li>}
            </ul>
          </Sectie>
        )}
        {omschrijving && (
          <Sectie titel="Omschrijving">
            <p className="line-clamp-4 text-sm leading-snug text-ink-muted">{omschrijving}</p>
          </Sectie>
        )}
        <Sectie titel="Geschiedenis">
          <Lijst regels={geschiedenis} />
        </Sectie>
        <p className="mt-3 text-meta text-ink-faint">Klik om de analyse te openen.</p>
      </>
    ),
  };
}

export function analyseDatumLabel(geanalyseerdOp: string | null | undefined): string | null {
  return geanalyseerdOp ? datumKort(geanalyseerdOp) : null;
}
