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
  | "uniekeKlikken"
  | "afmeldSignaal";

export interface Statistiek {
  id: StatistiekId;
  label: string;
  kort: string;
  uitleg: string;
  soort: "aantal" | "ratio";
  /** Decimalen bij een ratio (standaard 1). */
  cijfers?: number;
  /** Een daling is het goede nieuws (afmeldingen). */
  lagerIsBeter?: boolean;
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
  {
    id: "afmeldSignaal",
    label: "Afmeldsignaal",
    kort: "Afmeldsignaal",
    uitleg:
      "Afmelders gedeeld door verzonden: welk deel van de ontvangers zich via deze mail afmeldde. Lager is beter; een stijging zegt dat een mail of de frequentie niet goed valt.",
    soort: "ratio",
    cijfers: 2,
    lagerIsBeter: true,
    waarde: (t) => t.afmeldSignaal,
  },
];

export function toonWaarde(s: Statistiek, t: Totaal): string {
  const w = s.waarde(t);
  return s.soort === "ratio" ? procent(w, s.cijfers ?? 1) : w === null ? "–" : getal(w);
}

/** `09:00:02` → `09:00`. */
export function kortTijd(tijd: string): string {
  return tijd.slice(0, 5);
}

/** 226 → "3 min 46 s", 40 → "40 s", 3900 → "1 uur 5 min". */
export function duur(seconden: number): string {
  const s = Math.round(seconden);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`;
  const min = Math.floor((s % 3600) / 60);
  return `${Math.floor(s / 3600)} uur${min ? ` ${min} min` : ""}`;
}
