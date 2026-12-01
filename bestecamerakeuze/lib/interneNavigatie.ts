/**
 * Navigeren binnen het dashboard zonder de pagina te herladen (1 december 2026, op verzoek:
 * "van Campagne analyse naar de resultaten moet flitsend snel").
 *
 * Het hele dashboard is één pagina (`/`) met de tabbladen als `?tab=…`. Een gewone link
 * daarnaartoe liet de browser alles opnieuw ophalen: de server (inlog, de sheet, het profiel),
 * het laadskelet, alle JavaScript, eerst de startpagina en dan pas het gevraagde tabblad. Hier
 * zetten we in plaats daarvan alleen de URL om (`pushState`, dus de terugknop van de browser
 * werkt) en laten de schil (`AppShell`) en de panelen hun stand uit de nieuwe URL lezen.
 *
 * - `navigeerIntern(href)`: naar een andere stand, met een nieuwe regel in de geschiedenis.
 * - `vervangZoek(zoek)`: de URL bijwerken zonder nieuwe regel (filters, open stap). Gebruik
 *   deze in plaats van `history.replaceState(null, …)`: die wist de eigen stand van de regel
 *   (scrollpositie en of we hem zelf hebben toegevoegd).
 * - `luisterNaarNavigatie(fn)`: roept `fn` aan na `navigeerIntern` én na terug/vooruit.
 * - `terugOf(href)`: terug in de geschiedenis als de vorige regel van ons is (dan staat ook de
 *   scrollpositie weer goed), anders naar `href`.
 *
 * Next.js patcht `pushState`/`replaceState` zelf (sinds 14.1) en neemt zijn interne stand
 * mee; bij terug/vooruit herstelt hij de pagina uit zijn cache, zonder de server.
 */

export const NAVIGATIE_EVENT = "dashboard-navigatie";

/** Onze eigen velden in `history.state`, naast die van Next.js. */
type EigenStand = { intern?: boolean; scrollY?: number };

/** De stand van de huidige regel zonder de interne velden van Next.js (die zet zijn patch zelf terug). */
function eigenStand(): EigenStand & Record<string, unknown> {
  const stand = (window.history.state ?? {}) as Record<string, unknown>;
  const kopie: Record<string, unknown> = {};
  for (const [sleutel, waarde] of Object.entries(stand)) {
    if (sleutel === "__NA" || sleutel.startsWith("__PRIVATE_NEXTJS")) continue;
    kopie[sleutel] = waarde;
  }
  return kopie;
}

/** Een link naar het dashboard zelf (`/` op dezelfde host), of null. */
export function interneUrl(href: string): URL | null {
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname !== "/") return null;
    return url;
  } catch {
    return null;
  }
}

/** De zoekregel bijwerken zonder nieuwe regel in de geschiedenis, met behoud van de eigen stand. */
export function vervangZoek(zoek: string): void {
  window.history.replaceState(eigenStand(), "", `${window.location.pathname}${zoek ? `?${zoek}` : ""}`);
}

/**
 * Naar een andere stand van het dashboard, zonder herladen. Geeft false terug als `href` niet
 * naar het dashboard zelf wijst; dan doet de aanroeper een gewone navigatie.
 */
export function navigeerIntern(href: string): boolean {
  const url = interneUrl(href);
  if (!url) return false;
  // De scrollpositie van de pagina die je verlaat, zodat terug je op dezelfde plek zet.
  window.history.replaceState({ ...eigenStand(), scrollY: window.scrollY }, "");
  window.history.pushState({ intern: true, scrollY: 0 } satisfies EigenStand, "", `${url.pathname}${url.search}`);
  window.dispatchEvent(new CustomEvent(NAVIGATIE_EVENT, { detail: { terug: false } }));
  return true;
}

/** Terug als de vorige regel van het dashboard zelf is, anders naar `href`. */
export function terugOf(href: string): void {
  if ((eigenStand() as EigenStand).intern) window.history.back();
  else if (!navigeerIntern(href)) window.location.assign(href);
}

/**
 * `fn` na elke navigatie binnen het dashboard. `terug` is true bij terug/vooruit van de browser;
 * `scrollY` is dan de bewaarde positie van die regel.
 */
export function luisterNaarNavigatie(fn: (info: { terug: boolean; scrollY: number }) => void): () => void {
  const opNavigatie = () => fn({ terug: false, scrollY: 0 });
  const opPopstate = (e: PopStateEvent) => {
    const y = (e.state as EigenStand | null)?.scrollY;
    fn({ terug: true, scrollY: typeof y === "number" ? y : 0 });
  };
  window.addEventListener(NAVIGATIE_EVENT, opNavigatie);
  window.addEventListener("popstate", opPopstate);
  return () => {
    window.removeEventListener(NAVIGATIE_EVENT, opNavigatie);
    window.removeEventListener("popstate", opPopstate);
  };
}
