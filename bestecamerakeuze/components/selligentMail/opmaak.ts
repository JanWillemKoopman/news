/** Kleine opmaakhulpjes voor Tools → Selligent mail. */

import type { Totaal } from "@/lib/selligentMail/berekening";

export function getal(n: number): string {
  return n.toLocaleString("nl-NL");
}

/** 0,1234 → "12,3%". Null → "–". */
export function procent(n: number | null, cijfers = 1): string {
  if (n === null || !Number.isFinite(n)) return "–";
  return `${(n * 100).toLocaleString("nl-NL", {
    minimumFractionDigits: cijfers,
    maximumFractionDigits: cijfers,
  })}%`;
}

const KORT = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" });
const LANG = new Intl.DateTimeFormat("nl-NL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function kortDatum(iso: string): string {
  return KORT.format(new Date(`${iso}T00:00:00Z`));
}

export function langDatum(iso: string): string {
  return LANG.format(new Date(`${iso}T00:00:00Z`));
}

/** De statistieken die als tegel, als lijn in de weekgrafiek en als kolom in de tabel staan. */
export type StatistiekId =
  | "verzonden"
  | "afleverRatio"
  | "openRatio"
  | "ctr"
  | "ctor"
  | "uniekeKlikken";

export interface Statistiek {
  id: StatistiekId;
  label: string;
  kort: string;
  uitleg: string;
  soort: "aantal" | "ratio";
  waarde: (t: Totaal) => number | null;
}

export const STATISTIEKEN: Statistiek[] = [
  {
    id: "verzonden",
    label: "Verzonden",
    kort: "Verzonden",
    uitleg: "Mails die Selligent daadwerkelijk heeft verzonden (Sends).",
    soort: "aantal",
    waarde: (t) => t.verzonden,
  },
  {
    id: "afleverRatio",
    label: "Afleverratio",
    kort: "Afgeleverd",
    uitleg:
      "Verzonden gedeeld door verzendregistraties. Wat ontbreekt kwam niet aan: bounce, geblokkeerd of afgemeld.",
    soort: "ratio",
    waarde: (t) => t.afleverRatio,
  },
  {
    id: "openRatio",
    label: "Open rate",
    kort: "Open rate",
    uitleg:
      "Unieke opens gedeeld door verzonden. Let op: Apple Mail opent mails automatisch, dus dit cijfer ligt hoger dan het echte lezen.",
    soort: "ratio",
    waarde: (t) => t.openRatio,
  },
  {
    id: "ctr",
    label: "CTR",
    kort: "CTR",
    uitleg: "Click-through rate: unieke klikken gedeeld door verzonden. Het betrouwbaarste cijfer voor resultaat.",
    soort: "ratio",
    waarde: (t) => t.ctr,
  },
  {
    id: "ctor",
    label: "CTOR",
    kort: "CTOR",
    uitleg:
      "Click-to-open rate: unieke klikken gedeeld door unieke opens. Zegt hoe goed de inhoud werkt bij wie de mail opende.",
    soort: "ratio",
    waarde: (t) => t.ctor,
  },
  {
    id: "uniekeKlikken",
    label: "Unieke klikken",
    kort: "Klikkers",
    uitleg: "Het aantal ontvangers dat minstens één keer klikte.",
    soort: "aantal",
    waarde: (t) => t.uniekeKlikken,
  },
];

export function toonWaarde(s: Statistiek, t: Totaal): string {
  const w = s.waarde(t);
  return s.soort === "ratio" ? procent(w) : w === null ? "–" : getal(w);
}
