"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Markdown from "@/components/chat/Markdown";
import { IconKolomKeuze } from "@/components/icons";
import AnalyseGrafiek from "@/components/marketingAnalyse/AnalyseGrafiek";
import FlexTabel from "@/components/marketingAnalyse/FlexTabel";
import { MetInfo, OordeelRegel, StapBronProvider } from "@/components/marketingAnalyse/CijferInfo";
import { VergelijkingRegel } from "@/components/marketingAnalyse/SectieBlok";
import type { Buur } from "@/components/marketingAnalyse/StapPagina";
import { formatWaarde, sorteerOpPrioriteit, type AnalyseTab } from "@/lib/marketingAnalyse/rekenen";
import type { StapBron } from "@/lib/marketingAnalyse/cijferUitsplitsing";
import { datasetsVan } from "@/lib/marketingAnalyse/stapTabel";
import { TAB_OORDEEL_NAAM, type Aanbeveling, type AdviesTabel, type Gebeurtenis, type Kerncijfer } from "@/lib/marketingAnalyse/types";

/**
 * Een stap van een Campagne analyse in de opmaak van de samenvatting (30 november 2026, op verzoek): een navy blok met de
 * titel en het oordeel, vijf kaartjes met de kerncijfers van de stap (te wisselen met de filterknop), de grafiek, één
 * flexibele tabel waarin je dimensies en metrics zelf kiest, de adviestabellen (2 december 2026: paginabeoordeling, budget-,
 * beeld- en tekstadvies), wat we zien en wat beter kan, en "Verbeteren en aanpassen".
 */

const KAART = "rounded-card border border-line bg-card";
const AANTAL = 5;

function Kop({ titel, uitleg }: { titel: string; uitleg?: ReactNode }) {
  return (
    <div>
      <span aria-hidden="true" className="mb-2 block h-[3px] w-6 rounded-pill bg-orange" />
      <h2 className="font-sans-w7 text-lg font-bold text-ink">{titel}</h2>
      {uitleg && <p className="mt-1 max-w-[80ch] text-meta text-ink-muted">{uitleg}</p>}
    </div>
  );
}

/** De koppen boven de adviestabellen (2 december 2026), in deze volgorde. */
const ADVIES_KOP: Record<AdviesTabel["soort"], string> = {
  pagina: "Beoordeling van de campagnepagina",
  doelgroep: "Doelgroepadvies",
  beeld: "Beeldadvies",
  tekst: "Tekstadvies",
  budget: "Budgetadvies",
  overig: "Advies",
};
const ADVIES_VOLGORDE: AdviesTabel["soort"][] = ["pagina", "budget", "doelgroep", "beeld", "tekst", "overig"];

/**
 * Een adviestabel: vaste kolommen met advies in woorden (paginabeoordeling, beeld-, tekst- en budgetadvies). Bewust
 * niet in de flexibele tabel: hier valt niets op te tellen of te groeperen, de marketeer leest het van links naar rechts.
 */
function AdviesBlok({ advies, kop }: { advies: AdviesTabel; kop: string }) {
  // Dezelfde titel als de kop erboven ("Budgetadvies" onder "Budgetadvies") laten we weg.
  const toonTitel = advies.titel.trim().toLowerCase() !== kop.toLowerCase();
  const cel = (w: string | number | null) => (w === null ? <span className="text-ink-faint">—</span> : typeof w === "number" ? formatWaarde(w, "aantal") : w);
  return (
    <div className={`${KAART} overflow-hidden`}>
      {(toonTitel || advies.uitleg) && (
        <div className="px-6 pb-3 pt-5">
          {toonTitel && <h3 className="font-sans-w7 text-sm font-bold text-ink">{advies.titel}</h3>}
          {advies.uitleg && <p className={`${toonTitel ? "mt-1 " : ""}max-w-[100ch] text-meta text-ink-muted`}>{advies.uitleg}</p>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {advies.kolommen.map((k, i) => (
                <th key={i} className="whitespace-nowrap border-y border-line bg-surface px-4 py-2 text-left text-meta font-semibold text-ink-muted first:pl-6 last:pr-6">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {advies.rijen.map((rij, r) => (
              <tr key={r}>
                {rij.map((w, i) => (
                  <td key={i} className={`border-b border-line-soft px-4 py-2.5 align-top leading-snug text-ink first:pl-6 last:pr-6 ${typeof w === "number" ? "text-right tabular-nums" : ""}`}>
                    {cel(w)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {advies.totaal && (
            <tfoot>
              <tr>
                {advies.totaal.map((w, i) => (
                  <td key={i} className={`px-4 py-2.5 font-semibold text-ink first:pl-6 last:pr-6 ${typeof w === "number" ? "text-right tabular-nums" : ""}`}>
                    {cel(w)}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

const sleutelVan = (c: Kerncijfer, i: number) => `${c.label}#${i}`;

function leesKaartjes(tekst: string | null, alle: string[]): string[] {
  try {
    const data: unknown = tekst ? JSON.parse(tekst) : null;
    if (Array.isArray(data)) {
      const ok = [...new Set(data.filter((x): x is string => typeof x === "string" && alle.includes(x)))].slice(0, AANTAL);
      if (ok.length > 0) return ok;
    }
  } catch {
    // Kapotte opslag: de standaard.
  }
  return alle.slice(0, AANTAL);
}

function KaartjesKiezer({ alle, labels, keuze, onChange }: { alle: string[]; labels: Record<string, string>; keuze: string[]; onChange: (k: string[]) => void }) {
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
  const vol = keuze.length >= AANTAL;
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
        <div role="group" aria-label="Cijfers in de kaartjes" className="absolute right-0 top-full z-30 mt-2 max-h-[360px] w-[280px] overflow-y-auto rounded-card border border-line bg-card p-2 shadow-dropdown">
          <p className="px-2 pb-1.5 pt-1 text-meta text-ink-muted">
            Kies er {AANTAL}: {keuze.length} van {AANTAL}
          </p>
          {alle.map((id) => {
            const aan = keuze.includes(id);
            const geblokkeerd = !aan && vol;
            return (
              <label key={id} className={`flex items-center gap-2.5 rounded-control px-2 py-1.5 text-sm ${geblokkeerd ? "cursor-not-allowed text-ink-faint" : "cursor-pointer text-ink hover:bg-surface"}`}>
                <input type="checkbox" checked={aan} disabled={geblokkeerd} onChange={() => onChange(aan ? keuze.filter((x) => x !== id) : [...keuze, id])} className="h-4 w-4 shrink-0 accent-ink" />
                <span className="min-w-0 truncate">{labels[id]}</span>
              </label>
            );
          })}
          <div className="mt-1 flex justify-end border-t border-line-soft px-2 pb-1 pt-2">
            <button type="button" onClick={() => onChange(alle.slice(0, AANTAL))} className="text-meta font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline">
              Standaard herstellen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CampagneStap({
  tab,
  nr,
  aantal,
  vorige,
  volgende,
  onKies,
  gebeurtenissen = [],
  overig,
  maand,
}: {
  tab: AnalyseTab;
  nr: number;
  aantal: number;
  vorige: Buur;
  volgende: Buur;
  onKies: (sleutel: string) => void;
  gebeurtenissen?: Gebeurtenis[];
  /** De data en grafieken van de andere stappen, voor de uitsplitsing in de hover (rapportages). */
  overig?: StapBron["overig"];
  /** De laatste maand van de analyse (0 = januari). */
  maand?: number | null;
}) {
  const kop = tab.secties.find((s) => s.kop)?.kop ?? null;
  const kerncijfers = useMemo(() => tab.secties.flatMap((s) => s.kerncijfers ?? []), [tab.secties]);
  const bevindingen = tab.secties.flatMap((s) => s.bevindingen ?? []);
  const goed = tab.secties.flatMap((s) => s.goed ?? []);
  const beter = tab.secties.flatMap((s) => s.beter ?? []);
  const acties: Aanbeveling[] = tab.secties.flatMap((s) => s.acties ?? []);
  const grafieken = tab.secties.flatMap((s) => s.grafieken ?? []);
  const datasets = useMemo(() => datasetsVan(tab.secties), [tab.secties]);
  const adviezen = useMemo(
    () => tab.secties.flatMap((s) => s.adviezen ?? []).sort((a, b) => ADVIES_VOLGORDE.indexOf(a.soort) - ADVIES_VOLGORDE.indexOf(b.soort)),
    [tab.secties],
  );
  const uitleg = tab.secties.filter((s) => s.tekst?.trim());
  const bron = useMemo<StapBron>(() => ({ datasets, grafieken, overig, maand }), [datasets, grafieken, overig, maand]);

  const kaartIds = kerncijfers.map(sleutelVan);
  const kaartLabels = Object.fromEntries(kerncijfers.map((c, i) => [sleutelVan(c, i), c.label]));
  const opslag = `analyse-stap-kaartjes:${tab.sleutel}`;
  const [keuze, setKeuze] = useState<string[]>(() => kaartIds.slice(0, AANTAL));
  useEffect(() => {
    try {
      setKeuze(leesKaartjes(window.localStorage.getItem(opslag), kaartIds));
    } catch {
      setKeuze(kaartIds.slice(0, AANTAL));
    }
    // kaartIds wisselt van identiteit bij elke render; de stap zelf bepaalt de opslag.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opslag, kerncijfers.length]);
  function kiesKaartjes(k: string[]) {
    setKeuze(k);
    try {
      window.localStorage.setItem(opslag, JSON.stringify(k));
    } catch {
      // Niet te bewaren: de keuze geldt dan tot herladen.
    }
  }

  const { nu, later } = useMemo(() => {
    const lijst = sorteerOpPrioriteit(acties, (a) => a.prioriteit);
    const hoog = lijst.filter((a) => a.prioriteit === "hoog");
    const rest = lijst.filter((a) => a.prioriteit !== "hoog");
    if (hoog.length === 0 && rest.length > 0) hoog.push(rest.shift()!);
    return { nu: hoog, later: rest };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.secties]);

  const metOordeel = goed.length > 0 || beter.length > 0;

  return (
    <StapBronProvider value={bron}>
    <div className="flex flex-col gap-8" aria-label={tab.naam}>
      {/* 1. De stap: titel, oordeel en conclusie in een navy blok over de volle breedte. */}
      <section className="rounded-panel bg-brand px-9 py-8 text-on-primary">
        <p className="text-meta text-on-primary/70">
          Stap {nr} van {aantal}
          {tab.groep ? ` · ${tab.groep}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {/* De kleur staat inline: VDU V2 zet koppen in de inhoud op navy (globals.css), en dat wint van een klasse. */}
          <h1 className="font-sans-w7 text-[34px] font-bold leading-tight" style={{ color: "var(--color-on-primary)" }}>
            {tab.naam}
          </h1>
          {tab.oordeel && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill bg-on-primary/15 px-3 py-1 text-meta font-semibold text-on-primary">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tab.oordeel === "goed" ? "bg-[#6cc592]" : tab.oordeel === "geen-data" ? "bg-on-primary/50" : "bg-orange"}`} />
              {TAB_OORDEEL_NAAM[tab.oordeel]}
            </span>
          )}
        </div>
        {kop && <p className="mt-4 max-w-[75ch] font-sans-w7 text-lg font-bold leading-snug text-on-primary">{kop}</p>}
        {!kop && tab.secties[0]?.ondertitel && <p className="mt-3 max-w-[75ch] text-sm text-on-primary/90">{tab.secties[0].ondertitel}</p>}
      </section>

      {tab.secties.length === 0 ? (
        <section className="rounded-panel border border-dashed border-line bg-card px-6 py-10 text-center">
          <p className="font-semibold text-ink">Nog geen data voor deze stap</p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-ink-muted">{tab.reden}</p>
        </section>
      ) : (
        <>
          {/* 2. Vijf kaartjes met de kerncijfers van de stap, en rechts de filterknop. */}
          {kerncijfers.length > 0 && (
            <section aria-label="Kerncijfers" className="flex items-stretch gap-3">
              <div className="grid min-w-0 flex-1 grid-cols-5 gap-3">
                {keuze.map((id) => {
                  const i = kaartIds.indexOf(id);
                  const c = kerncijfers[i];
                  if (!c) return null;
                  return (
                    <MetInfo key={id} cijfer={c} className="h-full">
                    <div className="flex h-full min-w-0 flex-col rounded-control border border-line bg-card px-4 py-3.5">
                      <p className="text-meta text-ink-muted">{c.label}</p>
                      {typeof c.waarde === "string" ? (
                        <p className="mt-1 text-sm font-semibold leading-snug text-ink">{c.waarde}</p>
                      ) : (
                        <p className="mt-1 font-sans-w7 text-[22px] font-bold leading-tight tabular-nums text-ink">{formatWaarde(c.waarde, c.eenheid)}</p>
                      )}
                      <VergelijkingRegel cijfer={c} />
                      <OordeelRegel cijfer={c} />
                    </div>
                    </MetInfo>
                  );
                })}
              </div>
              {kerncijfers.length > AANTAL && <KaartjesKiezer alle={kaartIds} labels={kaartLabels} keuze={keuze} onChange={kiesKaartjes} />}
            </section>
          )}

          {/* 3. De grafiek(en) van de stap. */}
          {grafieken.length > 0 && (
            <section>
              <Kop titel="Verloop" />
              <div className={`mt-4 grid gap-4 ${grafieken.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {grafieken.map((g, j) => (
                  <div key={j} className={`${KAART} h-full`}>
                    <AnalyseGrafiek grafiek={g} gebeurtenissen={gebeurtenissen} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Eén flexibele tabel: kies zelf de dimensies en de metrics. */}
          {datasets.length > 0 && (
            <section>
              <Kop titel="Tabel" />
              <div className="mt-4">
                <FlexTabel datasets={datasets} opslagSleutel={tab.sleutel} />
              </div>
            </section>
          )}

          {/* 4b. Advies in woorden (2 december 2026): paginabeoordeling, budget-, beeld- en tekstadvies, elk onder een eigen kop. */}
          {ADVIES_VOLGORDE.filter((soort) => adviezen.some((a) => a.soort === soort)).map((soort) => (
            <section key={soort}>
              <Kop titel={ADVIES_KOP[soort]} />
              <div className="mt-4 flex flex-col gap-4">
                {adviezen
                  .filter((a) => a.soort === soort)
                  .map((a, i) => (
                    <AdviesBlok key={i} advies={a} kop={ADVIES_KOP[soort]} />
                  ))}
              </div>
            </section>
          ))}

          {/* 5. Wat we zien, of wat goed ging en wat beter kan. */}
          {(metOordeel || bevindingen.length > 0) && (
            <section>
              <Kop titel={metOordeel ? "Wat ging goed, wat kan beter" : "Wat we zien"} />
              {metOordeel ? (
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="rounded-card bg-open-light px-6 py-5">
                    <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat ging goed</h3>
                    {goed.length > 0 ? (
                      <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink marker:text-positive">
                        {goed.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-ink-muted">Niets bijzonders om te melden.</p>
                    )}
                  </div>
                  <div className="rounded-card bg-negative/10 px-6 py-5">
                    <h3 className="font-sans-w7 text-sm font-bold text-ink">Wat kan beter</h3>
                    {beter.length > 0 ? (
                      <ul className="mt-3 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink marker:text-negative">
                        {beter.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-ink-muted">Geen verbeterpunten gevonden.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-card bg-surface-tint px-6 py-5">
                  <ul className="flex max-w-[100ch] list-disc flex-col gap-2 pl-4 text-sm leading-relaxed text-ink">
                    {bevindingen.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 6. Afsluitblok: verbeteren en aanpassen. */}
          {nu.length + later.length > 0 && (
            <section>
              <Kop titel="Verbeteren en aanpassen" />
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
                        {kolom.lijst.map((a, i) => (
                          <li key={i}>
                            <p className="text-sm font-bold text-ink">{a.titel}</p>
                            {a.toelichting && <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{a.toelichting}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {uitleg.length > 0 && (
            <details className={`${KAART} px-6 py-4`}>
              <summary className="cursor-pointer text-sm font-semibold text-ink-muted">Hoe is dit gemeten?</summary>
              <div className="mt-3 flex max-w-[90ch] flex-col gap-3 text-sm text-ink-muted">
                {uitleg.map((s, i) => (
                  <div key={i}>
                    {tab.secties.length > 1 && <p className="font-semibold text-ink">{s.titel}</p>}
                    <Markdown tekst={s.tekst ?? ""} />
                  </div>
                ))}
              </div>
            </details>
          )}
        </>
      )}

      <div className="flex flex-wrap justify-between gap-3">
        <button type="button" onClick={() => onKies(vorige.sleutel)} className="rounded-button border border-line bg-card px-4 py-2 text-sm text-ink transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-surface">
          ← {vorige.naam}
        </button>
        <button type="button" onClick={() => onKies(volgende.sleutel)} className="rounded-button bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-primary-dark">
          {volgende.naam} →
        </button>
      </div>
    </div>
    </StapBronProvider>
  );
}
