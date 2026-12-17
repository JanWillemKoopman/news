"use client";

import { useMemo, useState } from "react";
import { IconArrowDown, IconArrowUp, IconDownload, IconSearch } from "@/components/icons";
import type { MailRegel, Totaal } from "@/lib/selligentMail/berekening";
import { duur, getal, kortDatum, kortTijd, langDatum, procent } from "./opmaak";

type Kolom =
  | "mail"
  | "eerste"
  | "verzonden"
  | "afleverRatio"
  | "openRatio"
  | "ctr"
  | "ctor"
  | "uniekeKlikken"
  | "afmeldSignaal";

const KOLOMMEN: { id: Kolom; label: string; tip: string; ratio?: boolean }[] = [
  {
    id: "eerste",
    label: "Verzonden op",
    tip: "Eerste verzenddag in de selectie, met het tijdstip waarop het verzenden begon (zoals Selligent het levert; de tijdzone is nog niet gecontroleerd)",
  },
  { id: "verzonden", label: "Verzonden", tip: "Sends" },
  { id: "afleverRatio", label: "Afgeleverd", tip: "Verzonden ÷ verzendregistraties", ratio: true },
  { id: "openRatio", label: "Open rate", tip: "Unieke opens ÷ verzonden", ratio: true },
  { id: "ctr", label: "CTR", tip: "Unieke klikken ÷ verzonden", ratio: true },
  { id: "ctor", label: "CTOR", tip: "Unieke klikken ÷ unieke opens", ratio: true },
  { id: "uniekeKlikken", label: "Klikkers", tip: "Unieke klikken" },
  { id: "afmeldSignaal", label: "Afmeldsignaal", tip: "Afmelders ÷ verzonden (lager is beter)", ratio: true },
];

/** Onder dit aantal verzonden mails kleuren we een ratio niet: te weinig om iets te zeggen. */
const MINIMUM_VOOR_OORDEEL = 500;

/**
 * Elke mail in de selectie op één regel, sorteerbaar op elke kolom.
 *
 * Een ratio krijgt groen of rood als hij een kwart boven of onder het gemiddelde van de
 * selectie ligt (de regel "Gemiddelde selectie" bovenaan; bij het Afmeldsignaal andersom: boven
 * het gemiddelde is rood), en alleen bij mails met minstens
 * `MINIMUM_VOOR_OORDEEL` verzonden: een testmail naar twee collega's met 50% CTR is geen
 * topper. Een klik op de mailnaam filtert de hele pagina op die mail.
 */
export default function MailTabel({
  regels,
  totaal,
  gekozen,
  onKiesMail,
}: {
  regels: MailRegel[];
  totaal: Totaal;
  gekozen: string[];
  onKiesMail: (mail: string) => void;
}) {
  const [sorteer, setSorteer] = useState<{ kolom: Kolom; op: boolean }>({
    kolom: "eerste",
    op: false,
  });
  const [zoek, setZoek] = useState("");

  const zichtbaar = useMemo(() => {
    const term = zoek.trim().toLowerCase();
    const lijst = term
      ? regels.filter(
          (r) =>
            r.mail.toLowerCase().includes(term) ||
            r.campagnes.some((c) => c.toLowerCase().includes(term)),
        )
      : regels;
    const waarde = (r: MailRegel): string | number =>
      sorteer.kolom === "mail"
        ? r.mail.toLowerCase()
        : sorteer.kolom === "eerste"
          ? `${r.eerste} ${r.eersteTijd ?? ""}`
          : (r[sorteer.kolom] ?? -1);
    return [...lijst].sort((a, b) => {
      const x = waarde(a);
      const y = waarde(b);
      const v = x < y ? -1 : x > y ? 1 : 0;
      return sorteer.op ? v : -v;
    });
  }, [regels, zoek, sorteer]);

  function kies(kolom: Kolom) {
    setSorteer((s) => (s.kolom === kolom ? { kolom, op: !s.op } : { kolom, op: kolom === "mail" }));
  }

  function downloaden() {
    const kop = ["Mail", "Campagne", "Soort", "Eerste verzenddag", "Eerste verzendtijdstip", "Laatste verzendtijdstip eerste dag", "Verzendduur eerste dag (s)", "Laatste verzenddag", "Verzendregistraties", "Verzonden", "Unieke opens", "Opens", "Unieke klikken", "Klikken", "Afmelders", "Afleverratio", "Open rate", "CTR", "CTOR", "Afmeldsignaal"];
    const r2 = (n: number | null) => (n === null ? "" : (n * 100).toFixed(2).replace(".", ","));
    const regelsCsv = zichtbaar.map((r) =>
      [r.mail, r.campagnes.join(" | "), r.soort, r.eerste, r.eersteTijd ?? "", r.eersteTijdLaatste ?? "", r.eersteDuur ?? "", r.laatste, r.registraties, r.verzonden, r.uniekeOpens, r.opens, r.uniekeKlikken, r.klikken, r.afmelders ?? "", r2(r.afleverRatio), r2(r.openRatio), r2(r.ctr), r2(r.ctor), r2(r.afmeldSignaal)]
        .map((w) => `"${String(w).replace(/"/g, '""')}"`)
        .join(";"),
    );
    const blob = new Blob(["﻿" + [kop.join(";"), ...regelsCsv].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "selligent-mail.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="kaart-omlijst rounded-panel border border-line bg-card shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="label-theme text-label text-ink-faint">Resultaten per mail</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Klik op een mail om de hele pagina op die mail te zetten. Groen en rood: een kwart
            boven of onder het gemiddelde, bij minstens {getal(MINIMUM_VOOR_OORDEEL)} verzonden.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 rounded-control border border-line px-2.5 py-1.5 text-sm focus-within:border-ink-faint">
            <IconSearch className="h-4 w-4 text-ink-faint" />
            <input
              value={zoek}
              onChange={(e) => setZoek(e.target.value)}
              placeholder="Zoek mail of campagne"
              aria-label="Zoek mail of campagne"
              className="w-52 bg-transparent text-ink placeholder:text-ink-faint focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={downloaden}
            data-tip="Download deze tabel als CSV (opent in Excel)"
            className="flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] hover:border-ink-faint hover:text-ink"
          >
            <IconDownload className="h-4 w-4" />
            CSV
          </button>
        </div>
      </div>

      <div className="mt-4 max-h-[640px] overflow-auto">
        <table className="w-full border-collapse text-cell">
          <thead className="sticky top-0 z-10 bg-card">
            <tr className="border-b border-line">
              <Kop kolom="mail" label="Mail" sorteer={sorteer} onKies={kies} links />
              {KOLOMMEN.map((k) => (
                <Kop key={k.id} kolom={k.id} label={k.label} tip={k.tip} sorteer={sorteer} onKies={kies} />
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-line bg-surface-tint">
              <td className="px-5 py-2 font-medium text-ink">
                Gemiddelde selectie
                <span className="ml-2 text-meta font-normal text-ink-faint">
                  {getal(regels.length)} {regels.length === 1 ? "mail" : "mails"}
                </span>
              </td>
              <td className="px-3 py-2 text-right text-ink-faint">–</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{getal(totaal.verzonden)}</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{procent(totaal.afleverRatio)}</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{procent(totaal.openRatio)}</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{procent(totaal.ctr, 2)}</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{procent(totaal.ctor)}</td>
              <td className="px-3 py-2 text-right font-medium text-ink">{getal(totaal.uniekeKlikken)}</td>
              <td className="px-5 py-2 text-right font-medium text-ink">{procent(totaal.afmeldSignaal, 2)}</td>
            </tr>
            {zichtbaar.map((r) => {
              const actief = gekozen.includes(r.mail);
              return (
                <tr key={r.mail} className={`border-b border-line-soft ${actief ? "bg-surface" : "hover:bg-surface"}`}>
                  <td className="max-w-[380px] px-5 py-2">
                    <button
                      type="button"
                      onClick={() => onKiesMail(r.mail)}
                      data-tip={actief ? "Filter op deze mail weghalen" : "Filter de pagina op deze mail"}
                      className="block max-w-full truncate text-left font-medium text-ink hover:underline"
                    >
                      {r.mail}
                    </button>
                    <span className="flex gap-2 truncate text-meta text-ink-faint">
                      {r.soort !== "eenmalig" && <SoortLabel soort={r.soort} />}
                      {r.campagnes.length > 0 && r.campagnes.join(", ") !== r.mail && (
                        <span className="truncate">{r.campagnes.join(", ")}</span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-ink-muted">
                    {r.dagen > 1 ? (
                      <span
                        data-tip={`${r.dagen} verzenddagen, ${langDatum(r.eerste)} t/m ${langDatum(r.laatste)}${
                          r.eersteTijd ? `\nEerste verzending: ${verzendMoment(r)}` : ""
                        }`}
                      >
                        {kortDatum(r.eerste)} – {kortDatum(r.laatste)}
                      </span>
                    ) : r.eersteTijd ? (
                      <span data-tip={verzendMoment(r)}>
                        {langDatum(r.eerste)}, {kortTijd(r.eersteTijd)}
                      </span>
                    ) : (
                      langDatum(r.eerste)
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-ink">{getal(r.verzonden)}</td>
                  <RatioCel waarde={r.afleverRatio} gemiddeld={totaal.afleverRatio} volume={r.verzonden} />
                  <RatioCel waarde={r.openRatio} gemiddeld={totaal.openRatio} volume={r.verzonden} />
                  <RatioCel waarde={r.ctr} gemiddeld={totaal.ctr} volume={r.verzonden} cijfers={2} />
                  <RatioCel waarde={r.ctor} gemiddeld={totaal.ctor} volume={r.verzonden} />
                  <td className="px-3 py-2 text-right text-ink">{getal(r.uniekeKlikken)}</td>
                  <RatioCel
                    waarde={r.afmeldSignaal}
                    gemiddeld={totaal.afmeldSignaal}
                    volume={r.verzonden}
                    cijfers={2}
                    lagerIsBeter
                    tip={r.afmelders !== null ? `${getal(r.afmelders)} afmelders` : undefined}
                    laatste
                  />
                </tr>
              );
            })}
            {zichtbaar.length === 0 && (
              <tr>
                <td colSpan={9} className="px-5 py-6 text-center text-sm text-ink-muted">
                  Geen mails gevonden.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SoortLabel({ soort }: { soort: MailRegel["soort"] }) {
  return (
    <span className="shrink-0 rounded-control border border-line px-1.5 text-meta text-ink-muted">
      {soort === "doorlopend" ? "Doorlopend" : "Test"}
    </span>
  );
}

function Kop({
  kolom,
  label,
  tip,
  sorteer,
  onKies,
  links = false,
}: {
  kolom: Kolom;
  label: string;
  tip?: string;
  sorteer: { kolom: Kolom; op: boolean };
  onKies: (k: Kolom) => void;
  links?: boolean;
}) {
  const actief = sorteer.kolom === kolom;
  return (
    <th
      className={`whitespace-nowrap py-2 font-normal ${links ? "px-5 text-left" : kolom === "afmeldSignaal" ? "px-5 text-right" : "px-3 text-right"}`}
      aria-sort={actief ? (sorteer.op ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        onClick={() => onKies(kolom)}
        data-tip={tip}
        className={`label-theme inline-flex items-center gap-1 text-label ${actief ? "text-ink" : "text-ink-faint hover:text-ink"}`}
      >
        {label}
        {actief && (sorteer.op ? <IconArrowUp className="h-3 w-3" /> : <IconArrowDown className="h-3 w-3" />)}
      </button>
    </th>
  );
}

function RatioCel({
  waarde,
  gemiddeld,
  volume,
  cijfers = 1,
  lagerIsBeter = false,
  tip,
  laatste = false,
}: {
  waarde: number | null;
  gemiddeld: number | null;
  volume: number;
  cijfers?: number;
  /** Boven het gemiddelde is dan rood (afmeldingen). */
  lagerIsBeter?: boolean;
  tip?: string;
  /** De laatste kolom krijgt de ruimere rechtermarge. */
  laatste?: boolean;
}) {
  let kleur = "text-ink";
  if (waarde !== null && gemiddeld && volume >= MINIMUM_VOOR_OORDEEL) {
    const hoog = waarde >= gemiddeld * 1.25;
    const laag = waarde <= gemiddeld * 0.75;
    if (hoog) kleur = lagerIsBeter ? "text-negative" : "text-positive";
    else if (laag) kleur = lagerIsBeter ? "text-positive" : "text-negative";
  }
  return (
    <td className={`${laatste ? "px-5" : "px-3"} py-2 text-right ${kleur}`} data-tip={tip}>
      {procent(waarde, cijfers)}
    </td>
  );
}

/** "17 december 2026, verzonden van 09:00 tot 09:03 (3 min 46 s)". */
function verzendMoment(r: MailRegel): string {
  if (!r.eersteTijd) return langDatum(r.eerste);
  const eind =
    r.eersteTijdLaatste && kortTijd(r.eersteTijdLaatste) !== kortTijd(r.eersteTijd)
      ? ` tot ${kortTijd(r.eersteTijdLaatste)}`
      : "";
  const lengte = r.eersteDuur !== null && r.eersteDuur > 0 ? ` (${duur(r.eersteDuur)})` : "";
  return `${langDatum(r.eerste)}, verzonden ${eind ? "van" : "om"} ${kortTijd(r.eersteTijd)}${eind}${lengte}`;
}
