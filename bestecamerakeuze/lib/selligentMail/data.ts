/**
 * Het mailbestand van Selligent (`output/autoline/dashboard.csv`) omzetten naar rijen.
 *
 * Eén rij in het bestand is één mail op één verzenddag, met de opens en kliks die bij die
 * verzending horen. Een eenmalige mail staat er dus meestal één keer in (plus een paar
 * testverzendingen), een doorlopende mail (APK-uitnodiging, Sunsetting) elke dag opnieuw.
 *
 * Het bestand is klein (zo'n 130 kB, 1.600 rijen) en bevat geen persoonsgegevens: alleen
 * mailnamen en aantallen. Daarom gaan de rijen in hun geheel naar de browser en rekent de
 * pagina zelf; filteren voelt dan direct.
 *
 * Zelfde afspraak als bij de klantenexport: er gaat geen opschoning overheen. Een regel met
 * een afwijkend aantal velden wordt overgeslagen en geteld (net als `on_bad_lines="skip"` in
 * het notebook), zodat de pagina kan zeggen dat er iets is weggelaten.
 */

export interface MailRij {
  /** Verzenddatum, `YYYY-MM-DD`. */
  datum: string;
  campagneId: string;
  campagne: string;
  mailId: string;
  mail: string;
  /** Verzendregistraties: hoeveel ontvangers Selligent probeerde te mailen. */
  registraties: number;
  /** Sends: hoeveel er daadwerkelijk zijn verzonden (afgeleverd bij de mailserver). */
  verzonden: number;
  opens: number;
  uniekeOpens: number;
  klikken: number;
  uniekeKlikken: number;
  /**
   * Afmelders: ontvangers die zich via deze mail afmeldden. Null als het bestand (nog) geen
   * afmeldkolom heeft: dan is het onbekend, niet nul.
   */
  afmelders: number | null;
  /**
   * Tijdstip van de eerste verzending op deze dag (`HH:MM:SS`, kolom Verzendtijdstip), zoals
   * Selligent het levert; de tijdzone is (december 2026) nog niet gecontroleerd. Null als het
   * bestand de kolom niet heeft of de cel leeg of onleesbaar is.
   */
  tijd: string | null;
  /** Tijdstip van de laatste verzending op deze dag (LaatsteVerzendtijdstip). */
  tijdLaatste: string | null;
  /** Hoe lang het verzenden duurde, in seconden (VerzendduurSeconden). */
  duurSeconden: number | null;
}

export interface MailBestand {
  rijen: MailRij[];
  /** Regels die niet te lezen waren en zijn overgeslagen. */
  overgeslagen: number;
}

/** De kolomnamen zoals ze in de export staan. Volgorde doet er niet toe: we zoeken op naam. */
const KOLOMMEN = {
  campagneId: "CampagneId",
  campagne: "CampagneNaam",
  mailId: "MailId",
  mail: "MailNaam",
  datum: "Verzenddatum",
  registraties: "Verzendregistraties",
  verzonden: "Sends",
  opens: "Opens",
  uniekeOpens: "UniekeOpens",
  klikken: "Klikken",
  uniekeKlikken: "UniekeKlikken",
} as const;

/**
 * De afmeldkolom is later toegevoegd en is optioneel: oudere bestanden hebben hem niet. We
 * zoeken hem op een deel van de naam ("Afmelders", "Afmeldingen", "UniekeAfmelders",
 * "Unsubscribes"), zodat een kleine naamswijziging in de export de pagina niet breekt.
 */
const AFMELD_KOLOM = /afmeld|unsubscri|uitschrijv|opt-?out/i;

/**
 * De tijdkolommen zijn op 17 december 2026 toegevoegd en zijn optioneel: een ouder bestand
 * zonder deze kolommen leest gewoon, alleen zonder tijdstip. VerzendDatumTijd en Verzenduur
 * staan er ook in, maar zijn af te leiden uit Verzenddatum en Verzendtijdstip.
 */
const TIJD_KOLOMMEN = {
  tijd: "verzendtijdstip",
  tijdLaatste: "laatsteverzendtijdstip",
  duurSeconden: "verzendduurseconden",
} as const;

/** `9:00:02` of `09:00` → `09:00:02` / `09:00:00`. Null als het geen tijdstip is. */
export function leesTijd(waarde: string | undefined): string | null {
  const m = (waarde ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [u, min, sec = "00"] = [Number(m[1]), m[2], m[3]];
  if (u > 23 || Number(min) > 59 || Number(sec) > 59) return null;
  return `${String(u).padStart(2, "0")}:${min}:${sec}`;
}

export function afmeldKolom(kop: readonly string[]): number {
  return kop.findIndex((k) => AFMELD_KOLOM.test(k));
}

/** `7/12/2026 0:00:00` (dag/maand/jaar) → `2026-12-07`. Null als het geen datum is. */
export function leesDatum(waarde: string): string | null {
  const m = waarde.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (!m) return null;
  const [, d, mnd, j] = m;
  const dag = Number(d);
  const maand = Number(mnd);
  if (dag < 1 || dag > 31 || maand < 1 || maand > 12) return null;
  return `${j}-${String(maand).padStart(2, "0")}-${String(dag).padStart(2, "0")}`;
}

function getal(waarde: string): number | null {
  const n = Number(waarde.trim());
  return Number.isFinite(n) ? n : null;
}

export function leesMailCsv(tekst: string): MailBestand {
  const schoon = tekst.charCodeAt(0) === 0xfeff ? tekst.slice(1) : tekst;
  const regels = schoon.split(/\r?\n/).filter((r) => r.trim() !== "");
  if (regels.length === 0) return { rijen: [], overgeslagen: 0 };

  const kop = regels[0].split(";").map((k) => k.trim());
  const index = {} as Record<keyof typeof KOLOMMEN, number>;
  for (const [sleutel, naam] of Object.entries(KOLOMMEN)) {
    const i = kop.indexOf(naam);
    if (i < 0) {
      throw new Error(
        `Het mailbestand mist de kolom ${naam}. Gevonden kolommen: ${kop.join(", ")}.`,
      );
    }
    index[sleutel as keyof typeof KOLOMMEN] = i;
  }
  const afmeldIndex = afmeldKolom(kop);
  const kleineKop = kop.map((k) => k.toLowerCase());
  const tijdIndex = {
    tijd: kleineKop.indexOf(TIJD_KOLOMMEN.tijd),
    tijdLaatste: kleineKop.indexOf(TIJD_KOLOMMEN.tijdLaatste),
    duurSeconden: kleineKop.indexOf(TIJD_KOLOMMEN.duurSeconden),
  };

  const rijen: MailRij[] = [];
  let overgeslagen = 0;
  for (const regel of regels.slice(1)) {
    const v = regel.split(";");
    if (v.length !== kop.length) {
      overgeslagen++;
      continue;
    }
    const datum = leesDatum(v[index.datum]);
    const cijfers = [
      getal(v[index.registraties]),
      getal(v[index.verzonden]),
      getal(v[index.opens]),
      getal(v[index.uniekeOpens]),
      getal(v[index.klikken]),
      getal(v[index.uniekeKlikken]),
    ];
    // Een lege afmeldcel telt als nul; een cel die geen getal is maakt de regel kapot.
    const afmeldWaarde = afmeldIndex >= 0 ? v[afmeldIndex].trim() : null;
    const afmelders =
      afmeldWaarde === null ? null : afmeldWaarde === "" ? 0 : getal(afmeldWaarde);
    if (!datum || cijfers.some((c) => c === null) || (afmeldWaarde !== null && afmelders === null)) {
      overgeslagen++;
      continue;
    }
    const [registraties, verzonden, opens, uniekeOpens, klikken, uniekeKlikken] =
      cijfers as number[];
    rijen.push({
      datum,
      campagneId: v[index.campagneId].trim(),
      campagne: v[index.campagne],
      mailId: v[index.mailId].trim(),
      mail: v[index.mail],
      registraties,
      verzonden,
      opens,
      uniekeOpens,
      klikken,
      uniekeKlikken,
      afmelders,
      // Een onleesbaar tijdstip maakt de regel niet kapot: de cijfers kloppen dan nog steeds.
      tijd: tijdIndex.tijd >= 0 ? leesTijd(v[tijdIndex.tijd]) : null,
      tijdLaatste: tijdIndex.tijdLaatste >= 0 ? leesTijd(v[tijdIndex.tijdLaatste]) : null,
      duurSeconden:
        tijdIndex.duurSeconden >= 0 && v[tijdIndex.duurSeconden].trim() !== ""
          ? getal(v[tijdIndex.duurSeconden])
          : null,
    });
  }
  return { rijen, overgeslagen };
}
