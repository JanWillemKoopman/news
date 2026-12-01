/**
 * Eén gedeelde cache voor de GET-routes van Marketing analyse in de browser (1 december 2026).
 *
 * Campagne analyse, Campagne timeline en Marketing analyse haalden elk zelf
 * `/api/marketing-analyse` op, en de resultatenpagina haalde de analyse pas op nadat het
 * overzicht binnen was. Nu:
 *
 * - dezelfde aanvraag die al onderweg is, wordt gedeeld (geen dubbele aanroepen);
 * - wat al binnen is, staat meteen in beeld (`bewaard`), terwijl de panelen op de achtergrond
 *   verversen (`haal`, met een maximale leeftijd);
 * - de laatste analyse van een campagne wordt vooraf opgehaald (bij hover over een link en,
 *   rustig na elkaar, voor de campagnes op Campagne analyse), zodat de resultatenpagina bij de
 *   klik al klaarstaat.
 *
 * Alleen geslaagde antwoorden worden bewaard. Alles leeft in het geheugen van het tabblad; een
 * herlaadactie begint leeg.
 */

import type { MaAnalyse, MaOpzet, MaOverzichtRegel, MaVersie } from "@/lib/marketingAnalyse/types";

export const OVERZICHT_URL = "/api/marketing-analyse";
export const VOORSTELLEN_URL = "/api/marketing-analyse/voorstellen";
export const SEMANTIEK_URL = "/api/marketing-analyse/semantiek";
export const versiesUrl = (campagneId: string) => `/api/marketing-analyse/analyse?campagne=${encodeURIComponent(campagneId)}`;
export const analyseUrl = (id: string) => `/api/marketing-analyse/analyse?id=${encodeURIComponent(id)}`;

export type Overzicht = { campagnes?: MaOverzichtRegel[]; opzetten?: MaOpzet[]; isEigenaar?: boolean };
export type VersiesAntwoord = { versies?: MaVersie[] };
export type AnalyseAntwoord = { analyse?: MaAnalyse };

/** Hoe lang een antwoord vers genoeg is om niet opnieuw te vragen (ms). */
export const KORT = 30_000;
/** Een analyse verandert niet meer nadat Claude Code hem heeft weggeschreven. */
export const LANG = 10 * 60_000;

const klaar = new Map<string, { data: unknown; tijd: number }>();
const lopend = new Map<string, Promise<unknown>>();

/** Wat er al binnen is voor deze URL (ook als het niet meer vers is), of undefined. */
export function bewaard<T>(url: string): T | undefined {
  return klaar.get(url)?.data as T | undefined;
}

/**
 * Het antwoord van een GET-route. Is er een antwoord jonger dan `maxLeeftijd`, dan dat; loopt
 * dezelfde aanvraag al, dan die; anders een nieuwe. Gooit een Error met de `fout` van de route.
 */
export function haal<T>(url: string, { maxLeeftijd = 0, foutTekst = "Kon de gegevens niet laden." } = {}): Promise<T> {
  const vers = klaar.get(url);
  if (vers && Date.now() - vers.tijd < maxLeeftijd) return Promise.resolve(vers.data as T);
  const bezig = lopend.get(url);
  if (bezig) return bezig as Promise<T>;
  const p = fetch(url)
    .then(async (res) => {
      const data = (await res.json().catch(() => ({}))) as { fout?: string };
      if (!res.ok) throw new Error(data.fout ?? foutTekst);
      klaar.set(url, { data, tijd: Date.now() });
      return data as T;
    })
    .finally(() => lopend.delete(url));
  lopend.set(url, p);
  return p;
}

/** Een antwoord weggooien (na verwijderen), zodat het niet meer uit de cache verschijnt. */
export function vergeet(url: string): void {
  klaar.delete(url);
}

/** De laatste analyse van een campagne volgens het bewaarde overzicht. */
function laatsteAnalyseId(campagneId: string): string | null {
  const regel = bewaard<Overzicht>(OVERZICHT_URL)?.campagnes?.find((c) => c.id === campagneId);
  return regel?.laatsteAnalyse?.id ?? null;
}

/** De laatste analyse van een campagne alvast ophalen (stil: een fout komt bij het openen wel). */
export function haalAnalyseVooraf(campagneId: string): void {
  const id = laatsteAnalyseId(campagneId);
  if (!id || klaar.has(analyseUrl(id)) || lopend.has(analyseUrl(id))) return;
  haal(analyseUrl(id), { maxLeeftijd: LANG }).catch(() => {});
}

/**
 * De laatste analyses van een rij campagnes rustig na elkaar ophalen, als de browser niets
 * anders te doen heeft. Geeft een functie terug die het stopt.
 */
export function haalAnalysesVoorafNaElkaar(campagneIds: string[]): () => void {
  let gestopt = false;
  const rij = [...campagneIds];
  const wacht = (fn: () => void) => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 2000 });
    else window.setTimeout(fn, 200);
  };
  const volgende = () => {
    if (gestopt) return;
    const campagneId = rij.shift();
    if (!campagneId) return;
    const id = laatsteAnalyseId(campagneId);
    if (!id || klaar.has(analyseUrl(id))) return volgende();
    haal(analyseUrl(id), { maxLeeftijd: LANG })
      .catch(() => {})
      .finally(() => wacht(volgende));
  };
  // Eerst het overzicht zelf laten tekenen.
  const start = window.setTimeout(() => wacht(volgende), 600);
  return () => {
    gestopt = true;
    window.clearTimeout(start);
  };
}
