"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/PageHeader";
import Sidebar, { STARTPAGINA, type DashboardView } from "@/components/Sidebar";
import Toast from "@/components/Toast";
import MeldingLaag from "@/components/MeldingLaag";
import TooltipLaag from "@/components/TooltipLaag";
import NieuweCampagneKnop from "@/components/NieuweCampagneKnop";
import NieuwBerichtZijbalk from "@/components/kennisacties/NieuwBerichtZijbalk";
import WeekwinnaarPopup from "@/components/scores/WeekwinnaarPopup";
import CampagneWeergaveSwitch, { isCampagneWeergave } from "@/components/campagneAnalyse/CampagneWeergaveSwitch";
import Kpi2027Switch, { isKpi2027View } from "@/components/kpi/Kpi2027Switch";
import { IconArrowLeft, IconMenu, IconPlus } from "@/components/icons";
import { ActieveWeergaveProvider } from "@/lib/kanalen/actieveWeergave";
import { wisUrlStand } from "@/lib/kanalen/urlstand";
import { useTeamData } from "@/lib/teamData";
import { magTabbladOpenen, magTabbladZien } from "@/lib/beperkteTabbladen";
import { interneUrl, luisterNaarNavigatie, navigeerIntern, terugOf, vervangZoek } from "@/lib/interneNavigatie";
import PdfKnop from "@/components/marketingAnalyse/PdfKnop";
import TaakVerdelingKnop from "@/components/taakverdeling/TaakVerdelingKnop";
import StatusKnop from "@/components/analyseStatus/StatusKnop";
import SemantiekKnop from "@/components/marketingAnalyse/SemantiekKnop";
import { magBedrijfsblokkenBewerken } from "@/lib/marketingAnalyse/semantiekToegang";
import { haalAnalyseVooraf } from "@/lib/marketingAnalyse/cache";
import BezoekMeter from "@/components/activiteit/BezoekMeter";

type Props = {
  gebruikerEmail: string | null;
  profielNaam: string | null;
  profielAvatarUrl: string | null;
  liveCount: number;
  ingelogd: boolean;
  scores: React.ReactNode;
  kennisacties: React.ReactNode;
  campagnes: React.ReactNode;
  tijdlijn: React.ReactNode;
  campagnebeheer: React.ReactNode;
  campagneAnalyse: React.ReactNode;
  marketingAnalyse: React.ReactNode;
  campagneTimeline: React.ReactNode;
  kpiOverzicht: React.ReactNode;
  kpi2027: React.ReactNode;
  kpi2027Syntec: React.ReactNode;
  kpi2027Social: React.ReactNode;
  kpi2027Crm: React.ReactNode;
  socialAds: React.ReactNode;
  googleAds: React.ReactNode;
  organisch: React.ReactNode;
  accountOntwikkeling: React.ReactNode;
  website: React.ReactNode;
  leads: React.ReactNode;
  leadsSyntec: React.ReactNode;
  selligent: React.ReactNode;
  selligentMail: React.ReactNode;
  koppeltabel: React.ReactNode;
  budgetBeheer: React.ReactNode;
  landingspagina: React.ReactNode;
  prikbord: React.ReactNode;
  chat: React.ReactNode;
  kennis: React.ReactNode;
  kosten: React.ReactNode;
  instellingen: React.ReactNode;
  changelog: React.ReactNode;
  activiteit: React.ReactNode;
  taakverdeling: React.ReactNode;
  analyseStatus: React.ReactNode;
};

/** Tabbladen uit de sidebargroep "Campagnes" — hier blijft het ronde "+"-knopje zichtbaar. */
const CAMPAGNE_GROEP_VIEWS: DashboardView[] = ["campagnes", "tijdlijn", "campagnebeheer"];

/** De "Game info"-knop legt de puntentelling uit en hoort daarom alleen thuis op de
 *  tabbladen waar die telling ook zichtbaar is: Scores (de stand zelf) en Kennis en
 *  acties (de berichten die de punten opleveren) — niet op Campagnes. */
const GAME_INFO_VIEWS: DashboardView[] = ["scores", "kennisacties"];

/** De Kanalen-pagina's: daar staat naast het oogje rechtsboven nog een lampje (zie `<main>`). */
const KANAAL_VIEWS: DashboardView[] = ["social-ads", "google-ads", "organisch", "account-ontwikkeling", "website"];

/**
 * De tabbladen met de "+" voor een bericht: de twee teamtabbladen én de kanaalpagina's.
 *
 * De kanaalpagina's stonden er eerst niet bij, en dat was precies verkeerd om: het
 * dashboard bestaat om beeld → besluit → terugblik te dragen, en het beeld waarop je iets
 * ontdekt staat hier — een campagne waarvan de kosten per lead verdubbelen zie je op
 * Social ads, niet op het scorebord. Wie daarvoor eerst naar een ander tabblad moet,
 * legt het niet vast.
 */
const TEAM_VIEWS: DashboardView[] = [
  "scores",
  "kennisacties",
  "social-ads",
  "google-ads",
  "organisch",
  "account-ontwikkeling",
  "website",
  "leads",
  "leads-syntec",
];

export const TITLES: Record<DashboardView, { title: string; subtitle: string }> = {
  scores: {
    title: "Scores",
    subtitle: "Het teamdoel, de weekstand en de totaalstand van iedereen die vastlegt.",
  },
  kennisacties: {
    title: "Kennis en acties",
    subtitle:
      "Wat het team opviel, verwacht, besloot en oppakt — over alle campagnes heen.",
  },
  campagnes: {
    title: "Campagnes",
    subtitle: "In één overzicht de prestaties van al je actieve campagnes.",
  },
  tijdlijn: {
    title: "Tijdlijn",
    subtitle: "De looptijd van alle campagnes in één jaaroverzicht.",
  },
  "marketing-analyse": {
    title: "Rapportages",
    subtitle:
      "Full-funnel analyses per campagne: van kosten en bereik tot bezoek, gedrag en leads. Gemaakt door Claude Code, met elke versie bewaard.",
  },
  "campagne-analyse": {
    title: "AI analyses",
    subtitle:
      "Alle campagne-analyses naast elkaar: uitgaven, bereik, leads en doel in één oogopslag. Klik op een campagne voor de volledige analyse.",
  },
  "campagne-timeline": {
    title: "Campagne timeline",
    subtitle: "De looptijd van alle campagne-analyses uit Marketing analyse in één jaaroverzicht.",
  },
  campagnebeheer: {
    title: "Campagnebeheer",
    subtitle: "Campagnes toevoegen en alle velden bewerken — direct in sync met de sheet.",
  },
  "kpi-overzicht": {
    title: "KPI's 2026",
    subtitle: "De belangrijkste kerncijfers in één dashboard.",
  },
  "kpi-2027": {
    title: "KPI's Google Analytics",
    subtitle: "",
  },
  "kpi-2027-syntec": {
    title: "KPI's Syntec",
    subtitle: "",
  },
  "kpi-2027-social": {
    title: "KPI's social media",
    subtitle: "",
  },
  "kpi-2027-crm": {
    title: "KPI's CRM",
    subtitle: "",
  },
  "social-ads": {
    title: "Social ads",
    subtitle: "Betaalde campagnes op Meta en LinkedIn, tot op de losse advertentie.",
  },
  "google-ads": {
    title: "Google Ads",
    subtitle: "Search, Performance Max, Demand Gen en Display naast elkaar.",
  },
  organisch: {
    title: "Organisch",
    subtitle: "De onbetaalde posts op Facebook, Instagram en LinkedIn.",
  },
  "account-ontwikkeling": {
    title: "Account",
    subtitle: "Hoe de social media-accounts zich ontwikkelen: volgers, vertoningen en interactie.",
  },
  website: {
    title: "Website",
    subtitle:
      "Wat er op de websites gebeurt: bezoek, instappunten, pagina's, events en conversies.",
  },
  leads: {
    title: "Online leads",
    subtitle:
      "Offerte- en proefritaanvragen van udenhout.nl: welk merk en model, via welk kanaal, en wat de betaalde campagnes kostten.",
  },
  "leads-syntec": {
    title: "Syntec leads",
    subtitle:
      "Alle leads die bij Van den Udenhout binnenkomen, uit Syntec: per merk, model en kanaal, uitgesplitst in online en offline.",
  },
  selligent: {
    title: "Selligent database",
    subtitle:
      "Het klantenbestand uit de Selligent-export: filter op elke kolom en zie hoeveel contacten er overblijven.",
  },
  "selligent-mail": {
    title: "Selligent mail",
    subtitle:
      "De resultaten van elke verzonden e-mail: verzonden, open rate, CTR en CTOR per week en per mail, met een filter op mail en periode.",
  },
  "budget-beheer": {
    title: "Budget beheer",
    subtitle: "Uitgaven en klikken van de maand tegen budget en doel, per account en platform.",
  },
  landingspagina: {
    title: "Landingspagina",
    subtitle: "Laat ChatGPT een campagne-landingspagina beoordelen, met een cijfer per onderdeel.",
  },
  koppeltabel: {
    title: "Koppeltabel",
    subtitle: "Welke collega beheert welke campagne — de koppeling die de platforms niet leveren.",
  },
  prikbord: {
    title: "Prikbord",
    subtitle: "De grafieken die het team uit de chat heeft vastgepind.",
  },
  chat: {
    title: "Chatbot",
    subtitle: "Praat met je data in gewone taal",
  },
  kennis: {
    title: "Kennisbank",
    subtitle: "Alles wat je moet weten om campagnes en data goed te interpreteren.",
  },
  kosten: {
    title: "Kosten",
    subtitle: "Claude API-uitgaven per dag.",
  },
  instellingen: {
    title: "Instellingen",
    subtitle: "Je naam en profielfoto, zichtbaar voor collega's.",
  },
  changelog: {
    title: "Changelog",
    subtitle: "Alle wijzigingen aan het dashboard, met datum.",
  },
  activiteit: {
    title: "Activiteit",
    subtitle: "Wie welke pagina en welk tabblad bekeek, wanneer en hoe lang.",
  },
  taakverdeling: {
    title: "Taken verdeling",
    subtitle: "Wie welke taken krijgt, per automerk en stap in de funnel.",
  },
  "analyse-status": {
    title: "Status",
    subtitle: "Of de automatische analyses, de nachtelijke cijfers en het zoeken naar campagnes gelukt zijn.",
  },
};

/**
 * De navigatieschil rond het hele dashboard: sidebar links, page header + content
 * rechts. Alle panelen blijven gemount (verborgen via CSS) zodat een half getypte
 * vraag of een gespreksgeschiedenis niet verdwijnt bij het wisselen van tab, en zodat
 * de campagnetabel niet opnieuw hoeft te laden.
 *
 * Uitsluitend voor desktop gebouwd (zie CLAUDE.md). De navigatie zit achter een hamburgerknop
 * linksboven en opent als lade over de pagina.
 */
export default function AppShell({
  gebruikerEmail,
  profielNaam,
  profielAvatarUrl,
  liveCount,
  ingelogd,
  scores,
  kennisacties,
  campagnes,
  tijdlijn,
  campagnebeheer,
  campagneAnalyse,
  marketingAnalyse,
  campagneTimeline,
  kpiOverzicht,
  kpi2027,
  kpi2027Syntec,
  kpi2027Social,
  kpi2027Crm,
  socialAds,
  googleAds,
  organisch,
  accountOntwikkeling,
  website,
  leads,
  leadsSyntec,
  selligent,
  selligentMail,
  koppeltabel,
  budgetBeheer,
  landingspagina,
  prikbord,
  chat,
  kennis,
  kosten,
  instellingen,
  changelog,
  activiteit,
  taakverdeling,
  analyseStatus,
}: Props) {
  const [actief, setActief] = useState<DashboardView>(STARTPAGINA);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const toets = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", toets);
    return () => window.removeEventListener("keydown", toets);
  }, [menuOpen]);

  /**
   * Welke tabbladen zijn ooit geopend?
   *
   * Alle panelen blijven gemount zodra ze één keer getoond zijn — dat is wat een half
   * getypte vraag en een gescrollde tabel bewaart bij het wisselen van tab. Maar een
   * paneel dat nog nooit open is geweest, hoort ook nog geen data op te halen: de zes
   * Kanalen-panelen doen elk een eigen serveraanroep, en die zes tegelijk afvuren bij
   * het laden van het dashboard zou iedereen laten betalen voor tabbladen die hij die
   * dag niet opent. Vandaar: pas monteren bij het eerste bezoek, daarna blijven staan.
   */
  const [bezocht, setBezocht] = useState<Set<DashboardView>>(
    () => new Set<DashboardView>([STARTPAGINA]),
  );

  // Een geopende marketinganalyse heeft zijn eigen kop (kruimelrij + titel); de pagina-header past dan niet.
  const [analyseOpen, setAnalyseOpen] = useState(false);
  const [analyseVersieId, setAnalyseVersieId] = useState<string | null>(null);

  /**
   * Het open tabblad staat in de URL (`?tab=social-ads`), zodat een link naar een
   * kanaalpagina daadwerkelijk daar opent. Bewust in een effect en niet in de
   * initiële state: de server rendert altijd de startpagina, en dat moet
   * overeenkomen met de eerste render in de browser.
   *
   * Sinds 1 december 2026 ook na elke navigatie binnen het dashboard (`lib/interneNavigatie.ts`):
   * een link naar `/?tab=…` herlaadt de pagina niet meer, maar zet alleen de URL om; terug en
   * vooruit van de browser lopen via dezelfde weg.
   */
  useEffect(() => {
    function uitUrl() {
      const params = new URLSearchParams(window.location.search);
      const gevraagd = params.get("tab");
      // Een tabblad dat alleen de eigenaar ziet (Instellingen, de lijst Rapportages), opent via de URL
      // ook niet voor een ander: dan blijft de startpagina staan. Een analyse in Rapportages wel.
      const view: DashboardView =
        gevraagd && gevraagd in TITLES && magTabbladOpenen(gevraagd, gebruikerEmail, params)
          ? (gevraagd as DashboardView)
          : STARTPAGINA;
      setActief(view);
      setBezocht((eerder) => (eerder.has(view) ? eerder : new Set(eerder).add(view)));
      // Meteen, in dezelfde render als het tabblad: anders staat de kop "Rapportages" er heel even
      // boven de resultatenpagina voordat het paneel laat weten dat er een analyse open is.
      if (view === "marketing-analyse") setAnalyseOpen(Boolean(params.get("analyse")));
    }
    uitUrl();
    // De scrollpositie zetten we zelf terug (de bewaarde positie per regel), nadat het tabblad
    // gewisseld is; de browser zou het doen vóór de inhoud er staat.
    try {
      window.history.scrollRestoration = "manual";
    } catch {
      // Oudere browser: dan doet hij het zelf.
    }
    return luisterNaarNavigatie(({ terug, scrollY }) => {
      uitUrl();
      setMenuOpen(false);
      // Na de render (twee frames: eerst het tabblad, dan de inhoud die erin klapt).
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: terug ? scrollY : 0 })));
    });
  }, [gebruikerEmail]);

  /**
   * Links naar het dashboard zelf (`<a href="/?tab=…">`, bv. de campagnes op Campagne analyse en
   * Campagne timeline) openen zonder herladen. Ctrl/Cmd/Shift/middelklik en `target` blijven
   * gewone links, zodat "openen in nieuw tabblad" werkt.
   *
   * Daarnaast: wijst de muis (of het toetsenbord) een link naar een analyse aan, dan halen we die
   * analyse alvast op, zodat hij bij de klik al klaarstaat.
   */
  useEffect(() => {
    function linkVan(e: Event): HTMLAnchorElement | null {
      const doel = e.target instanceof Element ? e.target : null;
      return doel?.closest<HTMLAnchorElement>("a[href]") ?? null;
    }
    function opKlik(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = linkVan(e);
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = interneUrl(a.href);
      if (!url || !url.search) return;
      e.preventDefault();
      navigeerIntern(url.href);
    }
    function opAanwijzen(e: Event) {
      const doel = e.target instanceof Element ? e.target : null;
      const id =
        doel?.closest<HTMLElement>("[data-analyse-id]")?.dataset.analyseId ??
        (() => {
          const a = linkVan(e);
          return a ? (interneUrl(a.href)?.searchParams.get("analyse") ?? null) : null;
        })();
      if (id) haalAnalyseVooraf(id);
    }
    document.addEventListener("click", opKlik);
    document.addEventListener("pointerover", opAanwijzen, { passive: true });
    document.addEventListener("focusin", opAanwijzen);
    return () => {
      document.removeEventListener("click", opKlik);
      document.removeEventListener("pointerover", opAanwijzen);
      document.removeEventListener("focusin", opAanwijzen);
    };
  }, []);

  function navigeer(view: DashboardView) {
    setActief(view);
    setBezocht((eerder) => (eerder.has(view) ? eerder : new Set(eerder).add(view)));

    const params = new URLSearchParams(window.location.search);
    if (view === STARTPAGINA) params.delete("tab");
    else params.set("tab", view);
    vervangZoek(params.toString());
    // De periode en de filters horen bij het tabblad dat je verlaat; ze meenemen naar het
    // volgende zou daar een selectie opdringen die je nooit hebt gekozen.
    wisUrlStand();
  }
  /** Naar Taken verdeling met een eigen regel in de geschiedenis, zodat "terug" weer op de vorige pagina (ook een resultatenpagina) uitkomt. */
  function openTaakVerdeling() {
    navigeerIntern("/?tab=taakverdeling");
  }
  /** Naar Status (11 december 2026, alleen de eigenaar), net als Taken verdeling met een eigen regel in de geschiedenis. */
  function openStatus() {
    navigeerIntern("/?tab=analyse-status");
  }
  const magStatusZien = magTabbladZien("analyse-status", gebruikerEmail);
  const magSemantiekZien = magBedrijfsblokkenBewerken(gebruikerEmail);
  const { title, subtitle } = TITLES[actief];
  useEffect(() => {
    const luister = (e: Event) => setAnalyseOpen(Boolean((e as CustomEvent<boolean>).detail));
    // De open versie van de analyse, voor de knop PDF (AnalyseWeergave stuurt hem mee).
    const versie = (e: Event) => setAnalyseVersieId((e as CustomEvent<string | null>).detail ?? null);
    window.addEventListener("ma-detail", luister);
    window.addEventListener("ma-analyse", versie);
    return () => {
      window.removeEventListener("ma-detail", luister);
      window.removeEventListener("ma-analyse", versie);
    };
  }, []);
  const { zijbalkOpen, openZijbalk, melding, wisMelding } = useTeamData();

  return (
    <ActieveWeergaveProvider value={actief}>
      <div className="relative flex min-h-screen pagina-vlak">
      {/* Hamburgermenu (30 november 2026, op verzoek, "veel cleaner"): de navigatie neemt
          geen vaste kolom meer in. De knop staat linksboven en opent de sidebar als lade over
          de pagina (z-50, boven de sticky tabelkoppen); een klik naast de lade, Escape of een
          keuze sluit hem weer. */}
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label="Menu openen"
        aria-expanded={menuOpen}
        aria-controls="hoofdmenu"
        data-tip="Menu"
        data-tip-plaats="rechts"
        className="fixed left-4 top-4 z-30 flex h-12 w-12 items-center justify-center text-ink transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink-muted"
      >
        <IconMenu className="h-6 w-6" />
      </button>

      {/* Rechtsboven op Campagne analyse en Campagne timeline: de schakelaar tussen die twee
          (1 december 2026, op verzoek). Eén keer hier, zodat hij bij het wisselen blijft staan.
          Absoluut en niet fixed (8 december 2026, op verzoek): de knop Taken verdeling en de
          schakelaar horen rechtsboven op de pagina te staan en scrollen dus met de pagina weg,
          in plaats van in beeld te blijven kleven. De schil eromheen is daarvoor `relative`. */}
      {isCampagneWeergave(actief) && (
        <div className="absolute right-16 top-4 z-30 flex items-center gap-2">
          {magSemantiekZien && <SemantiekKnop />}
          {magStatusZien && <StatusKnop onKlik={openStatus} />}
          <TaakVerdelingKnop onKlik={openTaakVerdeling} />
          <CampagneWeergaveSwitch actief={actief} onKies={navigeer} />
        </div>
      )}
      {/* De knop Taken verdeling ook op de resultatenpagina van een analyse (7 december 2026, op verzoek). */}
      {actief === "marketing-analyse" && analyseOpen && (
        <div className="absolute right-16 top-4 z-30 flex items-center gap-2">
          {/* De hele analyse als PDF (8 december 2026, op verzoek), alleen als er een versie open staat. */}
          {analyseVersieId && <PdfKnop analyseId={analyseVersieId} />}
          <TaakVerdelingKnop onKlik={openTaakVerdeling} />
        </div>
      )}

      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-ink/30"
        />
      )}

      <Sidebar
        actief={actief}
        open={menuOpen}
        onNavigate={(view) => {
          navigeer(view);
          setMenuOpen(false);
        }}
        gebruikerEmail={gebruikerEmail}
        profielNaam={profielNaam}
        profielAvatarUrl={profielAvatarUrl}
      />

      {/* G8: links en rechts dezelfde marge (64px), zodat de pagina recht in het venster
          staat; het vaste oogje rechtsboven valt binnen die marge. Alleen de
          Kanalen-pagina's houden pr-28: daar staat naast het oogje nog het lampje
          (`KanaalPagina.tsx`), en de status-/updateknop in de PageHeader mag daar niet
          onder verdwijnen. */}
      <main className={`min-w-0 flex-1 py-6 ${KANAAL_VIEWS.includes(actief) ? "pl-24 pr-28" : "pl-24 pr-16"}`}>
        {actief !== "chat" && !(actief === "marketing-analyse" && analyseOpen) && (
          <PageHeader
            title={title}
            subtitle={subtitle}
            meta={actief === "campagnes" ? { liveCount } : undefined}
            toonGameInfo={GAME_INFO_VIEWS.includes(actief)}
          />
        )}
        {/* KPI's 2027: vier knoppen onder de titel om tussen de pagina's te wisselen (4 december 2026). */}
        {isKpi2027View(actief) && <Kpi2027Switch actief={actief} onKies={navigeer} />}

        <div className="mt-6" role="tabpanel" hidden={actief !== "scores"}>
          {scores}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kennisacties"}>
          {kennisacties}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "campagnes"}>
          {campagnes}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "tijdlijn"}>
          {tijdlijn}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "campagnebeheer"}>
          {campagnebeheer}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "campagne-analyse"}>
          {bezocht.has("campagne-analyse") ? campagneAnalyse : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "marketing-analyse"}>
          {bezocht.has("marketing-analyse") ? marketingAnalyse : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "campagne-timeline"}>
          {bezocht.has("campagne-timeline") ? campagneTimeline : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kpi-overzicht"}>
          {bezocht.has("kpi-overzicht") ? kpiOverzicht : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kpi-2027"}>
          {bezocht.has("kpi-2027") ? kpi2027 : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kpi-2027-syntec"}>
          {bezocht.has("kpi-2027-syntec") ? kpi2027Syntec : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kpi-2027-social"}>
          {bezocht.has("kpi-2027-social") ? kpi2027Social : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kpi-2027-crm"}>
          {bezocht.has("kpi-2027-crm") ? kpi2027Crm : null}
        </div>
        {/* De zes Kanalen-panelen blijven net als de rest gemount, maar ze halen hun
            data pas op zodra ze voor het eerst getoond worden — zie useKanaalData. Een
            tabblad dat je nooit opent kost dus ook geen ophaalactie. */}
        <div className="mt-6" role="tabpanel" hidden={actief !== "social-ads"}>
          {bezocht.has("social-ads") ? socialAds : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "google-ads"}>
          {bezocht.has("google-ads") ? googleAds : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "organisch"}>
          {bezocht.has("organisch") ? organisch : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "account-ontwikkeling"}>
          {bezocht.has("account-ontwikkeling") ? accountOntwikkeling : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "website"}>
          {bezocht.has("website") ? website : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "leads"}>
          {bezocht.has("leads") ? leads : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "leads-syntec"}>
          {bezocht.has("leads-syntec") ? leadsSyntec : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "selligent"}>
          {bezocht.has("selligent") ? selligent : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "selligent-mail"}>
          {bezocht.has("selligent-mail") ? selligentMail : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "koppeltabel"}>
          {bezocht.has("koppeltabel") ? koppeltabel : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "budget-beheer"}>
          {bezocht.has("budget-beheer") ? budgetBeheer : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "landingspagina"}>
          {landingspagina}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "prikbord"}>
          {prikbord}
        </div>
        <div role="tabpanel" hidden={actief !== "chat"}>
          {chat}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kennis"}>
          {kennis}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "kosten"}>
          {kosten}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "instellingen"}>
          {instellingen}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "changelog"}>
          {bezocht.has("changelog") ? changelog : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "activiteit"}>
          {bezocht.has("activiteit") ? activiteit : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "taakverdeling"}>
          <button
            type="button"
            onClick={() => terugOf("/")}
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink"
          >
            <IconArrowLeft className="h-4 w-4" />
            Terug
          </button>
          {bezocht.has("taakverdeling") ? taakverdeling : null}
        </div>
        <div className="mt-6" role="tabpanel" hidden={actief !== "analyse-status"}>
          <button
            type="button"
            onClick={() => terugOf("/")}
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:text-ink"
          >
            <IconArrowLeft className="h-4 w-4" />
            Terug
          </button>
          {bezocht.has("analyse-status") ? analyseStatus : null}
        </div>
      </main>

      {/* Het ronde "+"-knopje rechtsonder: alleen op de tabbladen uit de sidebargroep
          "Campagnes" (Campagnes, Tijdlijn, Campagnebeheer), niet op Chatbot/Kosten/
          Instellingen — het hoort bij het beheren van campagnes, niet bij het hele dashboard. */}
      {CAMPAGNE_GROEP_VIEWS.includes(actief) && <NieuweCampagneKnop ingelogd={ingelogd} />}

      {/* Dezelfde plek, maar dan voor een bericht: op Scores, op Kennis en acties en op de
          kanaalpagina's, want een observatie leg je vast op het moment dat je hem doet. De
          zijbalk zelf hangt hier (en niet in één van de panelen) zodat alle tabbladen — en
          de nudge in het scorebord — dezelfde zijbalk openen. */}
      {TEAM_VIEWS.includes(actief) && (
        <button
          type="button"
          onClick={openZijbalk}
          aria-label="Bericht toevoegen"
          title="Bericht toevoegen"
          className="fixed bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-on-primary opacity-85 shadow-dropdown transition-opacity duration-[var(--duur-snel)] ease-merk hover:opacity-100"
        >
          <IconPlus className="h-5 w-5" />
        </button>
      )}

      {zijbalkOpen && <NieuwBerichtZijbalk />}

      {/* Beide renderen via een portal naar <body>, dus ze staan los van het actieve
          tabblad: de weekuitslag hoort maandagochtend te verschijnen waar je ook bent, en
          de puntenbevestiging hoort te blijven staan als de zijbalk dichtgaat. */}
      {/* Hoort bij Scores: staat dat tabblad verborgen (lib/beperkteTabbladen.ts), dan ook de pop-up. */}
      {magTabbladZien("scores", gebruikerEmail) && <WeekwinnaarPopup />}
      <Toast melding={melding} onWeg={wisMelding} />
      <MeldingLaag />
      <TooltipLaag />
      {/* Meet welke pagina en welk subtabblad open staat en hoe lang (overzicht: Activiteit, alleen de eigenaar). */}
      {ingelogd && <BezoekMeter pagina={actief} />}
      </div>
    </ActieveWeergaveProvider>
  );
}
