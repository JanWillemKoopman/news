"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Briefing, BriefingZijbalk } from "@/components/marketingAnalyse/Briefing";
import { BenchmarkAnalyseProvider } from "@/components/marketingAnalyse/CijferInfo";
import { analyseContext } from "@/lib/benchmarks/koppeling";
import CampagneStap from "@/components/marketingAnalyse/CampagneStap";
import CampagneSamenvatting from "@/components/marketingAnalyse/CampagneSamenvatting";
import RapportageSamenvatting from "@/components/marketingAnalyse/RapportageSamenvatting";
import StapNavigatie, { SAMENVATTING, VERANTWOORDING } from "@/components/marketingAnalyse/StapNavigatie";
import { type Buur } from "@/components/marketingAnalyse/StapPagina";
import MaandrapportWeergave from "@/components/marketingAnalyse/MaandrapportWeergave";
import Verantwoording, { DataCorrectie } from "@/components/marketingAnalyse/Verantwoording";
import VolgersZijbalk from "@/components/marketingAnalyse/VolgersZijbalk";
import { LabelBadge } from "@/components/marketingAnalyse/onderdelen";
import { getBrandLogo } from "@/components/brandLogos";
import { IconArrowLeft, IconChevronDown, IconMail, IconMeer, IconPencil } from "@/components/icons";
import { bedrijvenLabel, formatWaarde, looptijdLabel, tabbladenVoor, vandaagNL, versieLabel } from "@/lib/marketingAnalyse/rekenen";
import { aantalAanpassingen } from "@/lib/marketingAnalyse/dataverantwoording";
import { dagNL, volgendeWeergave } from "@/lib/marketingAnalyse/planning";
import { type MaAnalyse, type MaCampagne, type MaOpzet, type MaOverzichtRegel, type MaVersie } from "@/lib/marketingAnalyse/types";
import { toonMelding } from "@/lib/meldingen";
import { luisterNaarNavigatie, terugOf, vervangZoek } from "@/lib/interneNavigatie";
import { analyseUrl, bewaard, haal, LANG, vergeet, versiesUrl, type AnalyseAntwoord, type VersiesAntwoord } from "@/lib/marketingAnalyse/cache";
import { AnalyseSkelet } from "@/components/marketingAnalyse/AnalyseSkelet";
import { datasetsVan } from "@/lib/marketingAnalyse/stapTabel";

export { DoelRegel, LabelBadge } from "@/components/marketingAnalyse/onderdelen";

type Props = {
  campagne: MaOverzichtRegel;
  /** De analyse opzet van deze campagne (null zolang de opzetten laden). */
  opzet: MaOpzet | null;
  isEigenaar: boolean;
  onBewerk: () => void;
  onCampagneBijgewerkt: (c: MaCampagne) => void;
  /** Beheeracties van de pagina (Beheer, E-mailinstellingen), rechts in de kruimelrij. */
  acties?: ReactNode;
};

/** De open stap staat in de URL, zodat een link naar één stap te delen is. */
const TAB_PARAM = "mtab";

function tabUitUrl(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(TAB_PARAM);
}

function zetTabInUrl(sleutel: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (sleutel) params.set(TAB_PARAM, sleutel);
  else params.delete(TAB_PARAM);
  vervangZoek(params.toString());
}

/**
 * De analysepagina van één campagne (opzet A, 25 november 2026): links de funnel als vaste
 * navigatie, rechts de open stap. De pagina opent op de samenvatting met de conclusie, de
 * voortgang en wat nu te doen; elke stap heeft dezelfde opbouw (`StapPagina`).
 */
export default function AnalyseWeergave({ campagne, opzet, isEigenaar, onBewerk, onCampagneBijgewerkt, acties }: Props) {
  // Wat al vooraf is opgehaald (hover op Campagne analyse, of rustig na het laden daarvan) staat meteen in
  // beeld; zie lib/marketingAnalyse/cache.ts.
  const [versies, setVersies] = useState<MaVersie[] | null>(() => bewaard<VersiesAntwoord>(versiesUrl(campagne.id))?.versies ?? null);
  const [gekozen, setGekozen] = useState<string | null>(campagne.laatsteAnalyse?.id ?? null);
  const [analyse, setAnalyse] = useState<MaAnalyse | null>(() =>
    campagne.laatsteAnalyse ? (bewaard<AnalyseAntwoord>(analyseUrl(campagne.laatsteAnalyse.id))?.analyse ?? null) : null,
  );
  const [laadt, setLaadt] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [bevestigWeg, setBevestigWeg] = useState(false);
  const [actieveTab, setActieveTab] = useState<string | null>(() => tabUitUrl());
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [volgersOpen, setVolgersOpen] = useState(false);
  const [aantalVolgers, setAantalVolgers] = useState(campagne.aantalVolgers);
  const Logo = campagne.merk ? getBrandLogo(campagne.merk) : null;

  useEffect(() => {
    let actief = true;
    haal<VersiesAntwoord>(versiesUrl(campagne.id), { foutTekst: "Kon de versies niet laden." })
      .then((data) => {
        if (!actief) return;
        setVersies(data.versies ?? []);
        setGekozen((huidig) => (huidig && data.versies?.some((v) => v.id === huidig) ? huidig : (data.versies?.[0]?.id ?? null)));
      })
      .catch((err) => actief && setFout(err instanceof Error ? err.message : String(err)));
    return () => {
      actief = false;
    };
  }, [campagne.id]);

  useEffect(() => {
    if (!gekozen) {
      setAnalyse(null);
      return;
    }
    let actief = true;
    setFout(null);
    setBevestigWeg(false);
    // Al binnen: meteen tonen, zonder "laden" (een analyse verandert niet meer na het wegschrijven).
    const klaar = bewaard<AnalyseAntwoord>(analyseUrl(gekozen))?.analyse;
    if (klaar) setAnalyse(klaar);
    else setLaadt(true);
    haal<AnalyseAntwoord>(analyseUrl(gekozen), { maxLeeftijd: LANG, foutTekst: "Kon de analyse niet laden." })
      .then((data) => {
        if (!data.analyse) throw new Error("Kon de analyse niet laden.");
        if (actief) setAnalyse(data.analyse);
      })
      .catch((err) => actief && setFout(err instanceof Error ? err.message : String(err)))
      .finally(() => actief && setLaadt(false));
    return () => {
      actief = false;
    };
  }, [gekozen]);

  // Welke versie er open staat, voor de knop PDF rechtsboven (8 december 2026, op verzoek): die staat in
  // AppShell, naast Taken verdeling, en weet zelf niet welke analyse je bekijkt.
  useEffect(() => {
    const id = analyse?.id ?? null;
    window.dispatchEvent(new CustomEvent("ma-analyse", { detail: id }));
    return () => {
      window.dispatchEvent(new CustomEvent("ma-analyse", { detail: null }));
    };
  }, [analyse?.id]);

  // Een link naar een andere stap van dezelfde analyse (bv. Dataverantwoording vanuit Campagne analyse),
  // of terug/vooruit: de open stap volgt de URL.
  useEffect(() => luisterNaarNavigatie(() => setActieveTab(tabUitUrl())), []);

  async function verwijderVersie() {
    if (!analyse) return;
    if (!bevestigWeg) return setBevestigWeg(true);
    const res = await fetch(`/api/marketing-analyse/analyse?id=${encodeURIComponent(analyse.id)}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { fout?: string };
    if (!res.ok) return setFout(data.fout ?? "Kon de versie niet verwijderen.");
    vergeet(analyseUrl(analyse.id));
    vergeet(versiesUrl(campagne.id));
    toonMelding({ titel: `Versie ${analyse.versie} verwijderd`, regel: campagne.naam });
    const rest = (versies ?? []).filter((v) => v.id !== analyse.id);
    setVersies(rest);
    setGekozen(rest[0]?.id ?? null);
  }

  const r = analyse?.resultaat;
  const tabs = useMemo(
    () =>
      r && analyse
        ? tabbladenVoor(r, {
            rapportage: analyse.briefing.formulier === "rapportage",
            bedrijven: analyse.briefing.bedrijven ?? (analyse.briefing.bedrijf ? [analyse.briefing.bedrijf] : []),
          })
        : [],
    [r, analyse],
  );
  // Een stap die in deze versie niet bestaat (andere versie, oude link): de samenvatting.
  const tabIndex = tabs.findIndex((t) => t.sleutel === actieveTab);
  const tab = tabIndex >= 0 ? tabs[tabIndex] : null;
  const actief = actieveTab === VERANTWOORDING ? VERANTWOORDING : tab ? tab.sleutel : SAMENVATTING;

  function kiesTab(sleutel: string) {
    setActieveTab(sleutel);
    zetTabInUrl(sleutel === SAMENVATTING ? null : sleutel);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Bij een rapportage leest de hover van een kaartje ook de data van de andere stappen (uitsplitsing per bedrijf enz.).
  const stapData = useMemo(
    () => tabs.map((t) => ({ sleutel: t.sleutel, datasets: datasetsVan(t.secties), grafieken: t.secties.flatMap((s) => s.grafieken ?? []) })),
    [tabs],
  );
  const overigVoor = (sleutel: string) => {
    const rest = stapData.filter((s) => s.sleutel !== sleutel);
    return { datasets: rest.flatMap((s) => s.datasets), grafieken: rest.flatMap((s) => s.grafieken) };
  };

  const vorige: Buur = tabIndex > 0 ? tabs[tabIndex - 1] : { sleutel: SAMENVATTING, naam: "Samenvatting" };
  const volgende: Buur = tabIndex >= 0 && tabIndex < tabs.length - 1 ? tabs[tabIndex + 1] : { sleutel: VERANTWOORDING, naam: "Dataverantwoording" };
  const b = analyse?.briefing;
  const rapportage = (b?.formulier ?? opzet?.formulier) === "rapportage";
  // Bedrijf en soort voor de benchmarks uit de tabel (4 december 2026); alleen bij één bedrijf.
  const benchmarkAnalyse = useMemo(
    () => analyseContext(campagne.bedrijven, campagne.naam, analyse?.resultaat?.soort ?? null, opzet?.naam),
    [campagne.bedrijven, campagne.naam, analyse?.resultaat?.soort, opzet?.naam],
  );
  // Wanneer een − of + in de Dataverantwoording ingaat: de eerstvolgende ronde van de planning.
  const volgendeAnalyse = volgendeWeergave(
    {
      planning: campagne.planning,
      formulier: opzet?.formulier ?? "campagne",
      startdatum: campagne.startdatum,
      einddatum: campagne.einddatum,
      laatsteAnalyse: campagne.laatsteAnalyse ? dagNL(campagne.laatsteAnalyse.geanalyseerdOp) : null,
    },
    vandaagNL(),
  ).datum;
  // Eén regel feiten onder de titel: wat voor campagne, voor wie, wanneer, doel en budget.
  // Doel en budget krijgen een gedempt etiket zodat de waarde zelf opvalt.
  type Feit = { etiket?: string; tekst: string; tip?: string };
  const feiten: Feit[] = ([
    campagne.merk ? { tekst: campagne.merk } : null,
    // H16: zeven bedrijven op een rij is een halve regel; vanaf vier staat er "7 bedrijven" met de
    // namen in de tooltip.
    campagne.bedrijven.length > 3
      ? { tekst: `${campagne.bedrijven.length} bedrijven`, tip: bedrijvenLabel(campagne.bedrijven) }
      : bedrijvenLabel(campagne.bedrijven)
        ? { tekst: bedrijvenLabel(campagne.bedrijven) }
        : null,
    (rapportage ? campagne.periodeTekst : looptijdLabel(campagne.startdatum, campagne.einddatum))
      ? { tekst: (rapportage ? campagne.periodeTekst : looptijdLabel(campagne.startdatum, campagne.einddatum)) as string }
      : null,
    !rapportage && campagne.doel ? { etiket: "Doel", tekst: campagne.doel } : null,
    !rapportage && campagne.budget != null ? { etiket: "Budget", tekst: formatWaarde(campagne.budget, "euro") } : null,
  ] as (Feit | null)[]).filter((x): x is Feit => x !== null);

  // Bij een Campagne analyse staat de titel sinds 30 november 2026 in het conclusieblok en is de kop met kruimelpad,
  // versiekeuze, Briefing, Volgers, bewerken en de acties (E-mailinstellingen) weg (op verzoek). Sinds 1 december 2026
  // geldt dat ook voor rapportages (HRM campagne, E-mail VDU), op verzoek; alleen het Maandrapport (formaat 4) houdt
  // zijn kop. De techniek ervan staat er nog. Zonder analyse blijft hij staan, want dan is de briefing de enige ingang.
  const verbergKop = rapportage ? !!r && r.formaat !== 4 : versies === null || versies.length > 0;

  return (
    <div className="flex flex-col gap-5">
      {!verbergKop && (
      <header className="flex flex-col gap-4 border-b border-line-soft pb-5">
        {/* Rij 1: waar je bent (links) en de beheeracties van de pagina (rechts). */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Kruimelpad" className="flex items-center gap-2 text-sm">
            {/* Naar Campagne analyse (de startpagina), nooit naar de lijst Rapportages (1 december 2026, op
                verzoek): die is alleen voor de eigenaar. Zelfde weg als de pijl "terug" hieronder. */}
            <button
              type="button"
              onClick={() => terugOf("/")}
              className="text-ink-muted transition-colors hover:text-ink"
            >
              AI analyses
            </button>
            <span aria-hidden="true" className="text-ink-faint">
              /
            </span>
            <span className="truncate text-ink">{campagne.naam}</span>
          </nav>
          {acties}
        </div>

        {/* Rij 2: de titel (links) en alles wat bij deze analyse hoort (rechts). */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 items-center gap-3">
            {Logo && <Logo role="img" aria-label={campagne.merk ?? undefined} className="h-7 w-7 shrink-0 text-ink-muted" />}
            <h1 className="titel-theme min-w-0 truncate text-ink">{campagne.naam}</h1>
            {analyse && <LabelBadge label={analyse.label} />}
            {/* H16: de soort analyse alleen als hij iets toevoegt (niet "HRM campagne · HRM campagne"). */}
            {opzet && !opzet.standaard && opzet.naam.trim().toLowerCase() !== campagne.naam.trim().toLowerCase() && (
              <span className="text-sm text-ink-muted">{opzet.naam}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {versies && versies.length > 0 && (
              <label className="flex items-center gap-2 text-sm text-ink-muted">
                <span className="sr-only sm:not-sr-only">Versie</span>
                {/* H20: de versiekeuze in de stijl van de andere knoppen, met ons eigen pijltje. */}
                <span className="relative">
                <select
                  value={gekozen ?? ""}
                  onChange={(e) => setGekozen(e.target.value)}
                  className="max-w-[22rem] cursor-pointer appearance-none rounded-button border border-line bg-card py-1.5 pl-3.5 pr-9 text-sm font-medium text-ink transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink-faint focus:border-primary focus:outline-none"
                >
                  {versies.map((v, i) => (
                    <option key={v.id} value={v.id}>
                      {/* C15: het label staat al naast de titel; hier alleen versie, datum en "nieuwste". */}
                      {versieLabel(v.versie, v.geanalyseerdOp)}
                      {i === 0 ? " · nieuwste" : ""}
                    </option>
                  ))}
                </select>
                <IconChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                </span>
              </label>
            )}
            <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />
            {analyse && (
              <button
                type="button"
                onClick={() => setBriefingOpen(true)}
                className="rounded-button border border-line bg-card px-3.5 py-1.5 text-sm font-medium text-ink vdu:text-ink-muted transition-colors hover:bg-surface vdu:hover:border-ink-faint vdu:hover:text-ink"
              >
                Briefing
              </button>
            )}
            <button
              type="button"
              onClick={() => setVolgersOpen(true)}
              className="flex items-center gap-1.5 rounded-button border border-line bg-card px-3.5 py-1.5 text-sm font-medium text-ink vdu:text-ink-muted transition-colors hover:bg-surface vdu:hover:border-ink-faint vdu:hover:text-ink"
            >
              <IconMail className="h-4 w-4 text-ink-muted" />
              Volgers
              <span className="tabular-nums text-ink-muted">{aantalVolgers}</span>
            </button>
            <button
              type="button"
              onClick={onBewerk}
              data-tip="Briefing bewerken"
              aria-label="Briefing bewerken"
              className="flex h-8 w-8 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <IconPencil className="h-4 w-4" />
            </button>
            {/* H15: verwijderen staat niet meer in rood onder elke stap, maar in dit menu. */}
            {isEigenaar && analyse && (
              <MeerMenu
                bevestig={bevestigWeg}
                versie={analyse.versie}
                onVerwijder={verwijderVersie}
                onSluit={() => setBevestigWeg(false)}
              />
            )}
          </div>
        </div>

        {/* Rij 3: de feiten van de campagne, rustig op één regel. */}
        {feiten.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
            {feiten.map((f, i) => (
              <span key={`${f.etiket ?? ""}${f.tekst}`} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden="true" className="text-ink-faint">·</span>}
                {f.etiket && <span className="text-ink-faint">{f.etiket}</span>}
                <span
                  className={`${f.etiket ? "text-ink" : ""} ${f.tip ? "cursor-help underline decoration-dotted decoration-ink-faint underline-offset-4" : ""}`}
                  data-tip={f.tip}
                >
                  {f.tekst}
                </span>
              </span>
            ))}
          </p>
        )}
      </header>
      )}

      {fout && <p className="text-sm text-negative">{fout}</p>}

      {versies && versies.length === 0 && (
        <>
          <Briefing b={campagne} titel="Briefing" opzet={opzet?.naam} rapportage={opzet?.formulier === "rapportage"} />
          <section className="rounded-panel border border-dashed border-line bg-card px-6 py-8 text-center">
            <p className="font-semibold text-ink">Nog geen analyse</p>
            {opzet && !opzet.heeftPrompt ? (
              <p className="mx-auto mt-1 max-w-xl text-sm text-ink-muted">
                Er is nog geen prompt voor <span className="font-medium text-ink">{opzet.naam}</span>. Zolang die leeg is, weigert Claude
                de analyse. {isEigenaar ? "Schrijf hem via de knop Analyse prompts rechtsboven." : "De eigenaar schrijft hem via Analyse prompts."}
              </p>
            ) : (
              <p className="mx-auto mt-1 max-w-xl text-sm text-ink-muted">
                Zeg in Claude Code: “maak een marketing analyse van {campagne.naam}”, of zet de planning in het overzicht op Wekelijks,
                Maandelijks of Per kwartaal en zeg op vrijdag “voer de analyseronde uit”. Claude haalt de briefing, de prompt van {opzet?.naam ?? "de opzet"} en de semantic layer op en zet het
                resultaat hier neer.
              </p>
            )}
          </section>
          <DataCorrectie campagne={campagne} bijVersie={campagne.dataCorrectie} onOpgeslagen={onCampagneBijgewerkt} />
        </>
      )}

      {analyse && r && r.formaat === 4 && (
        <div className={`flex flex-col gap-4 transition-opacity ${laadt ? "opacity-60" : ""}`}>
          {r.maandrapport ? (
            <MaandrapportWeergave key={analyse.id} rapport={r.maandrapport} bronnen={r.bronnen ?? []} datakwaliteit={r.datakwaliteit ?? []} />
          ) : (
            <p className="rounded-panel border border-dashed border-line bg-card px-6 py-8 text-center text-sm text-ink-muted">
              Deze versie bevat geen maandrapport.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-meta text-ink-faint">
              Geanalyseerd op{" "}
              {new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeStyle: "short" }).format(new Date(analyse.geanalyseerdOp))}
              {` · prompt ${analyse.promptVersie ? `v${analyse.promptVersie}` : "standaard"}`}
              {` · semantic layer ${analyse.semantiekVersie ? `v${analyse.semantiekVersie}` : "standaard"}`}
            </p>

          </div>
        </div>
      )}

      {analyse && r && r.formaat !== 4 && (
        <div className={`flex flex-col gap-3 transition-opacity ${laadt ? "opacity-60" : ""}`}>
        {/* Bij een Campagne analyse is de kop weg: de pijl met "terug" staat op de hoogte van de hamburgerknop
            (fixed left-4 top-4, h-12) en brengt je terug naar het overzicht Campagne analyse. */}
        {verbergKop && (
          <div className="-ml-6 -mt-2 flex h-12 items-center">
            <button
              type="button"
              // Altijd naar AI analyses (de startpagina), ook bij een rapportage: nooit naar de lijst Rapportages
              // (1 december 2026, op verzoek). Zonder herladen: terug in de geschiedenis als je van AI analyses
              // kwam (dan staat de pagina weer waar je was), anders naar AI analyses.
              onClick={() => terugOf("/")}
              aria-label="Terug naar AI analyses"
              className="flex h-10 items-center gap-2 rounded-full px-3 text-base font-semibold text-brand transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-surface"
            >
              <IconArrowLeft className="h-6 w-6" />
              terug
            </button>
          </div>
        )}
        <div className="grid grid-cols-[272px_minmax(0,1fr)] items-start gap-6">
          {/* De wrapper is sticky (niet de nav zelf): een sticky element in een kolom die even hoog is als hijzelf
              heeft geen ruimte om mee te scrollen. */}
          <div className="sticky top-6 flex max-h-[calc(100vh-3rem)] flex-col overflow-y-auto">
            <StapNavigatie
              tabs={tabs}
              actief={actief}
              onKies={kiesTab}
              aanpassingen={aantalAanpassingen(campagne.dataCorrectie, analyse.briefing.dataCorrectie)}
            />
          </div>
          <BenchmarkAnalyseProvider value={benchmarkAnalyse}>
          <div className="flex min-w-0 flex-col gap-5">
            {actief === SAMENVATTING &&
              (rapportage ? (
                <RapportageSamenvatting key={analyse.id} analyse={analyse} resultaat={r} campagne={campagne} tabs={tabs} />
              ) : (
                <CampagneSamenvatting key={analyse.id} analyse={analyse} resultaat={r} campagne={campagne} />
              ))}
            {/* Sinds 1 december 2026 hebben ook de stappen van een rapportage de opmaak van een Campagne analyse. */}
            {tab && (
              <CampagneStap
                overig={rapportage ? overigVoor(tab.sleutel) : undefined}
                maand={rapportage && analyse.periodeTot ? Number(analyse.periodeTot.slice(5, 7)) - 1 : null}
                key={`${analyse.id}-${tab.sleutel}`}
                tab={tab}
                nr={tabIndex + 1}
                aantal={tabs.length}
                gebeurtenissen={r.gebeurtenissen ?? []}
                vorige={vorige}
                volgende={volgende}
                onKies={kiesTab}
              />
            )}
            {actief === VERANTWOORDING && (
              <Verantwoording
                resultaat={r}
                campagne={campagne}
                dataCorrectieBijVersie={analyse.briefing.dataCorrectie}
                isEigenaar={isEigenaar}
                onCampagneBijgewerkt={onCampagneBijgewerkt}
                versieId={analyse.id}
                volgendeAnalyse={volgendeAnalyse}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-meta text-ink-faint">
                Geanalyseerd op{" "}
                {new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeStyle: "short" }).format(new Date(analyse.geanalyseerdOp))}
                {analyse.briefing.periodeTekst
                  ? ` · periode “${analyse.briefing.periodeTekst}”${analyse.periodeVan ? ` → ${looptijdLabel(analyse.periodeVan, analyse.periodeTot)}` : ""}`
                  : analyse.periodeVan && ` · periode ${looptijdLabel(analyse.periodeVan, analyse.periodeTot)}`}
                {` · prompt ${analyse.promptVersie ? `v${analyse.promptVersie}` : "standaard"}`}
                {` · semantic layer ${analyse.semantiekVersie ? `v${analyse.semantiekVersie}` : "standaard"}`}
              </p>

            </div>
          </div>
          </BenchmarkAnalyseProvider>
        </div>
        </div>
      )}

      {!analyse && laadt && <AnalyseSkelet />}

      {briefingOpen && analyse && (
        <BriefingZijbalk
          analyse={analyse}
          onSluit={() => setBriefingOpen(false)}
          onBewerk={() => {
            setBriefingOpen(false);
            onBewerk();
          }}
        />
      )}
      {volgersOpen && (
        <VolgersZijbalk campagneId={campagne.id} naam={campagne.naam} onAantal={setAantalVolgers} onClose={() => setVolgersOpen(false)} />
      )}
    </div>
  );
}

/**
 * H15: het menu achter de drie puntjes rechts in de kop, met de acties die je zelden nodig hebt.
 * Nu alleen Versie verwijderen, met een tweede klik als bevestiging.
 */
function MeerMenu({
  bevestig,
  versie,
  onVerwijder,
  onSluit,
}: {
  bevestig: boolean;
  versie: number;
  onVerwijder: () => void;
  onSluit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const buiten = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
        onSluit();
      }
    };
    const toets = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        onSluit();
      }
    };
    document.addEventListener("mousedown", buiten);
    document.addEventListener("keydown", toets);
    return () => {
      document.removeEventListener("mousedown", buiten);
      document.removeEventListener("keydown", toets);
    };
  }, [open, onSluit]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Meer acties"
        data-tip="Meer"
        className="flex h-8 w-8 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-surface hover:text-ink"
      >
        <IconMeer className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" className="tip-in absolute right-0 top-full z-30 mt-1.5 w-60 rounded-card border border-line bg-card p-1.5 shadow-dropdown">
          <button
            type="button"
            role="menuitem"
            onClick={onVerwijder}
            className={`w-full rounded-control px-2.5 py-2 text-left text-sm transition-colors hover:bg-negative/10 ${
              bevestig ? "font-semibold text-negative" : "text-negative"
            }`}
          >
            {bevestig ? `Versie ${versie} echt verwijderen?` : `Versie ${versie} verwijderen`}
          </button>
        </div>
      )}
    </div>
  );
}
