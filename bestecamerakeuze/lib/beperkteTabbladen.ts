/**
 * Welke tabbladen wie ziet.
 *
 * Twee lijsten (november 2026, op verzoek van de eigenaar):
 *
 *  - **Verborgen voor iedereen**, ook de eigenaar (`VERBORGEN_TABBLADEN`): Scores, Kennis en
 *    acties, Budget beheer, Koppeltabel, Kosten, Landingspagina en KPI's 2026 (`kpi-overzicht`,
 *    november 2026), en sinds 30 november 2026 (met het startscherm weg) Campagnes, Tijdlijn en
 *    Campagnebeheer. De code blijft staan; terugzetten is ze
 *    uit deze lijst halen.
 *  - **Overzicht alleen voor de eigenaar** (`OVERZICHT_ALLEEN_EIGENAAR`, 1 december 2026): Rapportages
 *    (view `marketing-analyse`). Alleen de eigenaar ziet het in de sidebar en opent de lijst; de
 *    resultatenpagina's in dat tabblad (`?tab=marketing-analyse&analyse=…`, ook HRM en E-mail) zijn
 *    voor iedereen, want daar linken Campagne analyse, de rapportblokken en de mails naartoe. Een
 *    gebruiker komt nooit op de lijst: zonder `analyse` opent Campagne analyse.
 *  - **Alleen voor de eigenaar** (zijn twee accounts, `BEPERKTE_TABBLADEN`): Instellingen en (7 december
 *    2026) Activiteit, wie welke pagina bekeek (`/api/activiteit` controleert het ook zelf). De Changelog
 *    (2 december 2026) ziet iedereen; alleen de eigenaar mag er regels in zetten (zie `magBeperkteTabbladenZien`). Online
 *    leads (view `leads`) stond hier tot eind november 2026 ook; sindsdien is het voor iedereen,
 *    inclusief het invullen/bewerken van de Kostenverdeling (`/api/leads/kanaalkosten`).
 *
 * Zelfde twee adressen als de beheerders in `lib/gebruikersbeheer.ts`, maar bewust een
 * eigen module: deze wordt ook in de browser geladen (Sidebar, AppShell), en
 * `gebruikersbeheer.ts` bevat het standaardwachtwoord voor nieuwe accounts, dat nooit in
 * de clientbundel mag komen.
 *
 * Verbergen in de sidebar is niet genoeg: wie `?tab=instellingen` intypt, komt er ook niet. Daarom
 * op drie plekken toegepast: de sidebar (en het profielmenu), `AppShell` (een tabblad uit de
 * URL opent niet) en `app/page.tsx` (het paneel wordt niet eens gerenderd). De API-routes van de verborgen tabbladen staan bewust nog
 * open: `/api/campagne-notities` draagt ook het logboek per campagne, `/api/profiel` het
 * theme van iedereen.
 */

export const BEPERKTE_TABBLADEN_EMAILS = ["koopman.janwillem@gmail.com", "jkoopman@udenhout.nl"] as const;

/** Tabbladen die niemand ziet. */
export const VERBORGEN_TABBLADEN = ["scores", "kennisacties", "budget-beheer", "koppeltabel", "kosten", "landingspagina", "kpi-overzicht", "campagnes", "tijdlijn", "campagnebeheer"] as const;

/** Tabbladen die alleen voor de accounts van de eigenaar bestaan. */
export const BEPERKTE_TABBLADEN = ["instellingen", "activiteit", "analyse-status"] as const;

export function magBeperkteTabbladenZien(email: string | null | undefined): boolean {
  if (!email) return false;
  return (BEPERKTE_TABBLADEN_EMAILS as readonly string[]).includes(email.toLowerCase());
}

/** Tabbladen waarvan alleen de eigenaar het overzicht ziet; een open analyse erin is voor iedereen. */
export const OVERZICHT_ALLEEN_EIGENAAR = ["marketing-analyse"] as const;

/** Mag deze gebruiker (iets in) dit tabblad zien? Bepaalt of het paneel gerenderd wordt. */
export function magTabbladZien(view: string, email: string | null | undefined): boolean {
  if ((VERBORGEN_TABBLADEN as readonly string[]).includes(view)) return false;
  return !(BEPERKTE_TABBLADEN as readonly string[]).includes(view) || magBeperkteTabbladenZien(email);
}

/** Staat dit tabblad voor deze gebruiker in de sidebar? */
export function magTabbladInMenu(view: string, email: string | null | undefined): boolean {
  if (!magTabbladZien(view, email)) return false;
  return !(OVERZICHT_ALLEEN_EIGENAAR as readonly string[]).includes(view) || magBeperkteTabbladenZien(email);
}

/**
 * Mag deze gebruiker dit tabblad openen met deze URL-parameters? Een overzicht dat alleen de eigenaar
 * ziet, opent voor een ander alleen met een analyse erin (`analyse=…`).
 */
export function magTabbladOpenen(view: string, email: string | null | undefined, zoek: string | URLSearchParams): boolean {
  if (magTabbladInMenu(view, email)) return true;
  if (!magTabbladZien(view, email)) return false;
  return Boolean(new URLSearchParams(zoek).get("analyse"));
}
