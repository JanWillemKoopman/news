import type { DashboardView } from "@/components/Sidebar";
import { magTabbladInMenu } from "@/lib/beperkteTabbladen";
import {
  IconAdHeart,
  IconBrain,
  IconChartBar,
  IconColumns,
  IconCoin,
  IconGlobe,
  IconMail,
  IconPhoto,
  IconPosts,
  IconSearch,
  IconTable,
  IconTarget,
  IconTrendUp,
  IconUserCircle,
  IconUsers,
} from "@/components/icons";

export type NavPagina = { view: DashboardView; label: string; icon: React.ReactNode };

export type NavGroepId = "ai-analyses" | "kpis" | "kanalen" | "tools";

export type NavGroep = {
  id: NavGroepId;
  /** Het kleine uppercase kopje in de sidebar. */
  naam: string;
  /** Het icoon van de groep in de ingeklapte sidebar-rail (G6), op de plek van het kopje. */
  icon: React.ReactNode;
  paginas: NavPagina[];
};

/**
 * De navigatiegroepen van de sidebar (`Sidebar.tsx`), op één plek. Wat hier staat en wat
 * `magTabbladZien` (`lib/beperkteTabbladen.ts`) toestaat, staat in de sidebar, en niets
 * anders. Volgorde = volgorde in de sidebar.
 *
 * - **AI analyses** staat bovenaan en is als enige groep standaard uitgeklapt
 *   (`STANDAARD_OPEN` in `Sidebar.tsx`): Campagne analyse en Rapportages, als gewone links.
 *   Campagne timeline staat sinds 1 december 2026 niet meer hier: die bereik je met de
 *   schakelaar Overzicht / Timeline rechtsboven op Campagne analyse (`CampagneWeergaveSwitch`),
 *   en Campagne analyse blijft in de sidebar gemarkeerd zolang de timeline open is
 *   (`actieveNavView`). Campagnes, Tijdlijn en Campagnebeheer zijn verborgen. De overige
 *   groepen zijn standaard ingeklapt.
 * - **KPI's 2027**: de targets per GA4-website, per Syntec-bron en per social-account. KPI's 2026
 *   (`kpi-overzicht`) is er in november 2026 op verzoek uit gehaald en staat verborgen.
 * - **Kanalen** komt ná de KPI's: dat is waar je doorklikt om te zien waaróm een
 *   campagne loopt zoals hij loopt. Social en Google staan apart omdat het twee andere
 *   gesprekken zijn (bereik en beeld tegenover zoekintentie); Website staat onderaan,
 *   want dat gaat over waar de rest landt. De koppeltabel staat bewust niet hier maar in
 *   het profielmenu.
 * - **Tools**: de interne bronnen (Syntec, de Selligent-export, de mailresultaten uit Selligent
 *   (Selligent mail, 7 december 2026), de GA4-leads van
 *   udenhout.nl) en de hulpmiddelen Budget beheer en Landingspagina. Syntec leads en
 *   Selligent database stonden eerst onder Kanalen, Leads ook; in november 2026 op
 *   verzoek hierheen verplaatst — het zijn geen online kanalen.
 */
export const NAV_GROEPEN: NavGroep[] = [
  {
    id: "ai-analyses",
    naam: "AI analyses",
    icon: <IconBrain />,
    paginas: [
      { view: "campagne-analyse", label: "AI analyses", icon: <IconColumns /> },
      { view: "marketing-analyse", label: "Rapportages", icon: <IconChartBar /> },
    ],
  },
  {
    id: "kpis",
    naam: "KPI's 2027",
    icon: <IconTrendUp />,
    paginas: [
      { view: "kpi-2027", label: "KPI's Google Analytics", icon: <IconTrendUp /> },
      { view: "kpi-2027-syntec", label: "KPI's Syntec", icon: <IconTarget /> },
      { view: "kpi-2027-social", label: "KPI's social media", icon: <IconUsers /> },
      { view: "kpi-2027-crm", label: "KPI's CRM", icon: <IconMail /> },
    ],
  },
  {
    id: "kanalen",
    naam: "Kanalen",
    icon: <IconPosts />,
    paginas: [
      { view: "social-ads", label: "Social ads", icon: <IconAdHeart /> },
      { view: "google-ads", label: "Google Ads", icon: <IconSearch /> },
      { view: "organisch", label: "Social organisch", icon: <IconPhoto /> },
      { view: "account-ontwikkeling", label: "Social accounts", icon: <IconUserCircle /> },
      { view: "website", label: "Website", icon: <IconGlobe /> },
    ],
  },
  {
    id: "tools",
    naam: "Tools",
    icon: <IconTable />,
    paginas: [
      { view: "leads-syntec", label: "Syntec leads", icon: <IconUsers /> },
      { view: "selligent", label: "Selligent database", icon: <IconMail /> },
      { view: "selligent-mail", label: "Selligent mail", icon: <IconChartBar /> },
      { view: "leads", label: "Online leads", icon: <IconTarget /> },
      { view: "budget-beheer", label: "Budget beheer", icon: <IconCoin /> },
      { view: "landingspagina", label: "Landingspagina", icon: <IconGlobe /> },
    ],
  },
];

/**
 * Welk sidebaritem gemarkeerd staat. Campagne timeline staat niet in de sidebar maar is de andere
 * kant van Campagne analyse (schakelaar rechtsboven), dus dan blijft Campagne analyse gemarkeerd.
 */
export function actieveNavView(actief: DashboardView): DashboardView {
  return actief === "campagne-timeline" || actief === "taakverdeling" || actief === "analyse-status" ? "campagne-analyse" : actief;
}

/** De pagina's uit een groep die deze gebruiker mag zien — voor de sidebar. */
export function zichtbarePaginas(groep: NavGroep, email: string | null): NavPagina[] {
  return groep.paginas.filter((pg) => magTabbladInMenu(pg.view, email));
}
