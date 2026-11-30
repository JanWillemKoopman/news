"use client";

import { useEffect, useRef, useState } from "react";
import GebruikersMenu from "@/components/GebruikersMenu";
import NavigationItem from "@/components/NavigationItem";
import { magTabbladZien } from "@/lib/beperkteTabbladen";
import {
  IconBrain,
  IconChevronDown,
  IconTrophy,
} from "@/components/icons";
import {
  NAV_GROEPEN,
  zichtbarePaginas,
  type NavGroep,
  type NavGroepId,
} from "@/components/navigatie";

export type DashboardView =
  | "scores"
  | "kennisacties"
  | "campagnes"
  | "tijdlijn"
  | "campagnebeheer"
  | "campagne-analyse"
  | "marketing-analyse"
  | "campagne-timeline"
  | "kpi-overzicht"
  | "kpi-2027"
  | "kpi-2027-syntec"
  | "kpi-2027-social"
  | "kpi-2027-crm"
  | "social-ads"
  | "google-ads"
  | "organisch"
  | "account-ontwikkeling"
  | "website"
  | "leads"
  | "leads-syntec"
  | "selligent"
  | "koppeltabel"
  | "budget-beheer"
  | "landingspagina"
  | "prikbord"
  | "chat"
  | "kennis"
  | "kosten"
  | "instellingen";

/**
 * De pagina waarop het dashboard opent (zonder `?tab=`) en waar een klik op de titel bovenaan
 * de sidebar naartoe gaat. Er is geen startscherm meer (30 november 2026, op verzoek).
 */
export const STARTPAGINA: DashboardView = "campagne-analyse";

type Props = {
  actief: DashboardView;
  onNavigate: (view: DashboardView) => void;
  gebruikerEmail: string | null;
  profielNaam: string | null;
  profielAvatarUrl: string | null;
};

/** Alleen "AI analyses" staat standaard uitgeklapt; KPI's 2027, Kanalen en Tools zijn ingeklapt. */
const STANDAARD_OPEN: NavGroepId[] = ["ai-analyses"];

/** Zo lang moet de muis op de rail blijven voor de sidebar uitklapt (G5). */
const OPEN_VERTRAGING_MS = 150;

/** Toon alleen het lokale deel van het werkadres als naam; het domein staat al in "Marketing" eronder. */
function naamVoor(email: string | null): string {
  if (!email) return "Gast";
  return email.split("@")[0] || email;
}

/** De donkere navigatieschil links: branding, hoofdnavigatie en gebruikersprofiel. */
export default function Sidebar({
  actief,
  onNavigate,
  gebruikerEmail,
  profielNaam,
  profielAvatarUrl,
}: Props) {
  const weergavenaam = profielNaam || naamVoor(gebruikerEmail);

  // G5: uitklappen met een korte vertraging. Eerst klapte hij open zodra de muis de rail
  // raakte, ook als je alleen langs bewoog op weg naar de pagina; nu pas als de muis er
  // even blijft. Dichtklappen gaat meteen. Met het toetsenbord (Tab) klapt hij direct open.
  // De kinderen reageren op `data-uit` via `group-data-[uit=true]:` (voorheen group-hover).
  const [uit, setUit] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wachtOpUit = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => wachtOpUit, []);

  // Wie welk tabblad ziet staat in `lib/beperkteTabbladen.ts`: Scores, Kennis en acties,
  // Budget beheer, Koppeltabel en Kosten niemand; Leads, Landingspagina en Instellingen
  // alleen de eigenaar.
  const zie = (view: DashboardView) => magTabbladZien(view, gebruikerEmail);

  // Welke groepen zijn uitgeklapt? Standaard alleen AI analyses. Kom je via
  // een link (`?tab=…`) op een pagina uit een ingeklapte groep, dan klapt die groep open,
  // zodat de actieve pagina altijd in de sidebar te zien is.
  const [open, setOpen] = useState<Set<NavGroepId>>(() => new Set(STANDAARD_OPEN));
  useEffect(() => {
    const groep = NAV_GROEPEN.find((g) => g.paginas.some((pg) => pg.view === actief));
    if (groep) setOpen((eerder) => (eerder.has(groep.id) ? eerder : new Set(eerder).add(groep.id)));
  }, [actief]);
  const wissel = (id: NavGroepId) =>
    setOpen((eerder) => {
      const nieuw = new Set(eerder);
      if (nieuw.has(id)) nieuw.delete(id);
      else nieuw.add(id);
      return nieuw;
    });

  return (
    // Staat standaard ingeklapt op een smalle icoon-rail (72px); bij hover (na een korte
    // vertraging, zie `uit`) klapt hij uit tot 240px. De rail zelf reserveert de ruimte in AppShell (sticky, w-[72px]) en dit
    // element is daarbinnen absoluut gepositioneerd, zodat uitklappen over de content
    // heen valt in plaats van hem opzij te duwen — geen layoutshift op hover.
    <aside
      data-uit={uit}
      onMouseEnter={() => {
        wachtOpUit();
        timer.current = setTimeout(() => setUit(true), OPEN_VERTRAGING_MS);
      }}
      onMouseLeave={() => {
        wachtOpUit();
        setUit(false);
      }}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible")) setUit(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setUit(false);
      }}
      className="sidebar-schil group absolute inset-y-0 left-0 flex w-[72px] flex-col justify-between overflow-x-hidden overflow-y-auto border-r border-sidebar-line sidebar-vlak px-4 py-5 transition-[width,box-shadow] duration-[var(--duur)] ease-merk data-[uit=true]:z-40 data-[uit=true]:w-[240px] data-[uit=true]:shadow-dropdown"
    >
      <div>
        {/* Geen beeldmerk meer (op verzoek): alleen de titel "Marketing dashboard",
            horizontaal gecentreerd, die met de sidebar mee uitklapt. Een klik erop brengt
            je naar de startpagina (`STARTPAGINA`, Campagne analyse). De vaste hoogte houdt de navigatie eronder op dezelfde
            plek, ook ingeklapt. */}
        <button
          type="button"
          onClick={() => onNavigate(STARTPAGINA)}
          aria-label="Naar Campagne analyse"
                    className="flex h-9 w-full items-center justify-center text-center"
        >
          {/* Ingeklapt staat er alleen de letter "M" als logo (op verzoek); bij uitklappen
              maakt hij plaats voor de volledige titel. */}
          <span
            aria-hidden="true"
            className="font-sans-w7 text-title font-bold leading-none text-sidebar-ink group-data-[uit=true]:hidden"
          >
            M
          </span>
          <span className="max-w-0 overflow-hidden whitespace-nowrap font-sans-w7 text-cell font-bold tracking-[0.04em] text-sidebar-ink opacity-0 transition-all duration-[var(--duur)] group-data-[uit=true]:max-w-[200px] group-data-[uit=true]:opacity-100">
            Marketing dashboard
          </span>
        </button>
        {/* Witte streep onder de titel, 80% transparant (op verzoek). sidebar-ink is het
            "wit" van de navigatieschil, zodat de streep ook in elk theme klopt. */}
        <div aria-hidden="true" className="mt-3 h-px w-full bg-sidebar-ink/20" />

        <nav aria-label="Hoofdnavigatie" className="mt-6 flex flex-col gap-0.5">
          {/* Staan bewust bóven de groep "Campagnes" en zonder eigen groepskopje: dit is
              wat het team zelf vastlegt en het eerste waar je 's ochtends naar kijkt —
              de cijfers eronder vertellen wat er gebeurde, dit waarom. Scores staat
              vooraan omdat de weekstand de aanleiding is om iets vast te leggen; wat er
              vastligt lees je op het tabblad erna. */}
          {zie("scores") && (
            <NavigationItem
              icon={<IconTrophy />}
              label="Scores"
              active={actief === "scores"}
              onClick={() => onNavigate("scores")}
            />
          )}
          {zie("kennisacties") && (
            <NavigationItem
              icon={<IconBrain />}
              label="Kennis en acties"
              active={actief === "kennisacties"}
              onClick={() => onNavigate("kennisacties")}
            />
          )}

          {/* De groepen zelf (KPI's 2027, Kanalen, Tools) staan in `components/navigatie.tsx`,
              Een groep zonder zichtbare pagina krijgt ook geen
              kopje. */}
          <div className="mt-3">
            {NAV_GROEPEN.map((groep) => (
              <InklapGroep
                key={groep.id}
                groep={groep}
                gebruikerEmail={gebruikerEmail}
                actief={actief}
                open={open.has(groep.id)}
                onWissel={() => wissel(groep.id)}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </nav>
      </div>

      {/* Kosten en Instellingen staan niet meer als losse navigatie-items hier — ze
          zitten nu als snelkoppelingen in het uitklapmenu van GebruikersMenu, zodat er
          geen dubbele ingang naar dezelfde pagina's is. */}
      <div className="border-t border-sidebar-line pt-3">
        <GebruikersMenu
          naam={weergavenaam}
          email={gebruikerEmail}
          avatarUrl={profielAvatarUrl}
          toontKoppeltabel={zie("koppeltabel")}
          toontKosten={zie("kosten")}
          toontInstellingen={zie("instellingen")}
          onKoppeltabel={() => onNavigate("koppeltabel")}
          onKosten={() => onNavigate("kosten")}
          onInstellingen={() => onNavigate("instellingen")}
        />
      </div>
    </aside>
  );
}

/**
 * Een navigatiegroep die je in- en uitklapt met het kopje. Het pijltje
 * rechts van het kopje wijst naar rechts (dicht) of omlaag (open). In de smalle rail staat
 * er in plaats van het kopje een kort streepje, en alleen de iconen van open groepen.
 */
function InklapGroep({
  groep,
  gebruikerEmail,
  actief,
  open,
  onWissel,
  onNavigate,
}: {
  groep: NavGroep;
  gebruikerEmail: string | null;
  actief: DashboardView;
  open: boolean;
  onWissel: () => void;
  onNavigate: (view: DashboardView) => void;
}) {
  const paginas = zichtbarePaginas(groep, gebruikerEmail);
  if (paginas.length === 0) return null;
  const lijstId = `nav-groep-${groep.id}`;
  return (
    <div className="flex flex-col">
      {/* G6: in de smalle rail het icoon van de groep in plaats van een los streepje, klein
          en gedempt (het is een kopje, geen link): KPI's, Kanalen, Tools. */}
      <div
        aria-hidden="true"
        className="mt-2 flex h-8 items-center justify-center text-sidebar-ink-muted opacity-70 group-data-[uit=true]:hidden [&>svg]:h-4 [&>svg]:w-4"
      >
        {groep.icon}
      </div>
      <button
        type="button"
        onClick={onWissel}
        aria-expanded={open}
        aria-controls={lijstId}
        className="nav-item mt-1 hidden w-full items-center justify-between px-3 py-2 text-sidebar-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-sidebar-hover hover:text-sidebar-ink group-data-[uit=true]:flex"
      >
        <span className="label-theme whitespace-nowrap text-label">{groep.naam}</span>
        <IconChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-[var(--duur)] ease-merk ${
            open ? "" : "-rotate-90"
          }`}
        />
      </button>
      <div
        id={lijstId}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-[var(--duur)] ease-merk ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
          {paginas.map((pg) => (
            <NavigationItem
              key={pg.view}
              icon={pg.icon}
              label={pg.label}
              active={actief === pg.view}
              onClick={() => onNavigate(pg.view)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
