import type { SemantiekSleutel } from "@/lib/marketingAnalyse/types";

/**
 * Wie welk deel van de semantic layer ziet en bewerkt (15 december 2026, op verzoek van de eigenaar).
 *
 * - De eigenaar (zijn twee accounts) ziet en bewerkt alles.
 * - Floor en Jana zien en bewerken alleen de blokken Porsche en Bentley.
 * - Ieder ander ziet geen enkel blok; de API geeft hun alleen de bedrijvenlijst (keuzelijst in de briefing)
 *   en het blok Verdieping (de knoppen ChatGPT en Claude op een resultatenpagina hebben dat nodig).
 *
 * Los van `gebruikersbeheer.ts` omdat dit ook in de browser laadt (de knop op AI analyses).
 */
export const SEMANTIEK_EIGENAAR_EMAILS = ["koopman.janwillem@gmail.com", "jkoopman@udenhout.nl"] as const;
export const BEDRIJFSBLOKKEN_EMAILS = [...SEMANTIEK_EIGENAAR_EMAILS, "fcoppens@udenhout.nl", "jvdput@udenhout.nl"] as const;
export const BEDRIJFSBLOKKEN = ["porsche", "bentley"] as const satisfies readonly SemantiekSleutel[];

function normaal(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isSemantiekEigenaar(email: string | null | undefined): boolean {
  return (SEMANTIEK_EIGENAAR_EMAILS as readonly string[]).includes(normaal(email));
}

/** Mag deze gebruiker de knop Semantic layer op AI analyses zien en de blokken Porsche en Bentley bewerken? */
export function magBedrijfsblokkenBewerken(email: string | null | undefined): boolean {
  return (BEDRIJFSBLOKKEN_EMAILS as readonly string[]).includes(normaal(email));
}

/** De blokken die deze gebruiker in de zijbalk ziet (en mag bewerken), in de volgorde van SEMANTIEK_BLOKKEN. */
export function zichtbareBlokken(email: string | null | undefined, alle: readonly SemantiekSleutel[]): SemantiekSleutel[] {
  if (isSemantiekEigenaar(email)) return [...alle];
  if (magBedrijfsblokkenBewerken(email)) return alle.filter((s) => (BEDRIJFSBLOKKEN as readonly string[]).includes(s));
  return [];
}

/** Blokken die de API altijd meestuurt, ook naar wie ze niet in de zijbalk ziet: Verdieping voor de knoppen ChatGPT en Claude. */
export const ALTIJD_MEE: readonly SemantiekSleutel[] = ["verdieping"];
