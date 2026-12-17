"use client";

import DatumVeld from "@/components/DatumVeld";
import FilterSelect from "@/components/FilterSelect";
import { IconClose, IconRefresh } from "@/components/icons";
import type { Soort } from "@/lib/selligentMail/berekening";
import { getal } from "./opmaak";

export type PeriodeId = "4w" | "3m" | "6m" | "jaar" | "alles" | "eigen";

export const PERIODES: { id: Exclude<PeriodeId, "eigen">; label: string }[] = [
  { id: "4w", label: "4 weken" },
  { id: "3m", label: "3 maanden" },
  { id: "6m", label: "6 maanden" },
  { id: "jaar", label: "Dit jaar" },
  { id: "alles", label: "Alles" },
];

const SOORTEN: { id: Soort | "alle"; label: string; tip: string }[] = [
  { id: "alle", label: "Alle mails", tip: "Eenmalige en doorlopende mails samen" },
  { id: "eenmalig", label: "Eenmalig", tip: "Nieuwsbrieven en acties: verzonden binnen een maand" },
  {
    id: "doorlopend",
    label: "Doorlopend",
    tip: "Getriggerde mails die steeds opnieuw gaan, zoals de APK-uitnodiging en Sunsetting",
  },
];

/**
 * De filterbalk van Selligent mail: periode, mail, merk, soort en testverzendingen,
 * in één kaart zoals op de Kanalen-pagina's. De chips onderaan zeggen wat er actief is.
 */
export default function MailFilterBalk({
  periode,
  van,
  tot,
  onPeriode,
  onEigen,
  minDatum,
  maxDatum,
  mails,
  gekozenMails,
  onMails,
  merken,
  gekozenMerken,
  onMerken,
  soort,
  onSoort,
  metTests,
  onTests,
  onWis,
  aantalMails,
  bijgewerkt,
  onVerversen,
  bezig,
}: {
  periode: PeriodeId;
  van: string;
  tot: string;
  onPeriode: (id: Exclude<PeriodeId, "eigen">) => void;
  onEigen: (van: string, tot: string) => void;
  minDatum: string;
  maxDatum: string;
  mails: string[];
  gekozenMails: string[];
  onMails: (m: string[]) => void;
  merken: string[];
  gekozenMerken: string[];
  onMerken: (m: string[]) => void;
  soort: Soort | "alle";
  onSoort: (s: Soort | "alle") => void;
  metTests: boolean;
  onTests: (aan: boolean) => void;
  onWis: () => void;
  aantalMails: number;
  bijgewerkt: string | null;
  onVerversen: () => void;
  bezig: boolean;
}) {
  const chips = [
    ...gekozenMerken.map((w) => ({
      soort: "Merk",
      waarde: w,
      weg: () => onMerken(gekozenMerken.filter((m) => m !== w)),
    })),
    ...gekozenMails.map((w) => ({
      soort: "EDM titel",
      waarde: w,
      weg: () => onMails(gekozenMails.filter((m) => m !== w)),
    })),
  ];
  const ietsActief = chips.length > 0 || soort !== "alle" || metTests;

  return (
    <div className="sticky top-0 z-30 -mx-1 px-1 pt-1">
      <div className="kaart-omlijst rounded-panel border border-line bg-card px-4 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[110px]">
            <p className="font-sans-w7 text-sm font-semibold text-ink">
              {getal(aantalMails)} {aantalMails === 1 ? "mail" : "mails"}
            </p>
            <p className="text-meta text-ink-faint">in deze selectie</p>
          </div>

          <span aria-hidden="true" className="h-8 w-px bg-line" />

          <div className="flex rounded-control border border-line p-0.5">
            {PERIODES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPeriode(p.id)}
                aria-pressed={p.id === periode}
                className={`whitespace-nowrap rounded-control px-2.5 py-1 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
                  p.id === periode
                    ? "bg-primary text-on-primary vdu:bg-ink vdu:text-card"
                    : "text-ink-muted hover:bg-surface vdu:hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="w-48">
              <DatumVeld
                label="Van"
                value={van}
                onChange={(w) => w && onEigen(w < minDatum ? minDatum : w, tot < w ? w : tot)}
              />
            </div>
            <span className="text-sm text-ink-faint">t/m</span>
            <div className="w-48">
              <DatumVeld
                label="Tot en met"
                value={tot}
                onChange={(w) => w && onEigen(van > w ? w : van, w > maxDatum ? maxDatum : w)}
              />
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center divide-x divide-line">
            <FilterSelect
              label="EDM titel"
              options={mails}
              selected={gekozenMails}
              onChange={onMails}
              zoekbaar
              breed
            />
            <FilterSelect
              label="Merk"
              options={merken}
              selected={gekozenMerken}
              onChange={onMerken}
              breed
              uitlijnenRechts
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-line-soft pt-3">
          <div className="flex rounded-control border border-line p-0.5">
            {SOORTEN.map((s) => (
              <button
                key={s.id}
                type="button"
                data-tip={s.tip}
                onClick={() => onSoort(s.id)}
                aria-pressed={s.id === soort}
                className={`whitespace-nowrap rounded-control px-2.5 py-1 text-sm transition-colors duration-[var(--duur-snel)] ease-merk ${
                  s.id === soort
                    ? "bg-primary text-on-primary vdu:bg-ink vdu:text-card"
                    : "text-ink-muted hover:bg-surface vdu:hover:text-ink"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onTests(!metTests)}
            aria-pressed={metTests}
            data-tip="Proefmails buiten een campagne (CampagneId 0). Ze hebben geen opens of kliks en drukken elke ratio, dus standaard uit."
            className={`rounded-control border px-2.5 py-1 text-sm transition-colors duration-[var(--duur-snel)] ${
              metTests
                ? "border-primary bg-primary-light text-primary vdu:border-ink vdu:bg-ink vdu:text-card"
                : "border-line text-ink-muted hover:border-ink-faint hover:text-ink"
            }`}
          >
            Testverzendingen meetellen
          </button>

          {chips.length > 0 && <span aria-hidden="true" className="mx-1 h-6 w-px bg-line" />}
          {chips.map((c) => (
            <button
              key={`${c.soort}:${c.waarde}`}
              type="button"
              onClick={c.weg}
              data-tip="Klik om te verwijderen"
              className="flex max-w-xs items-center gap-1.5 rounded-control border border-line bg-surface-tint py-1 pl-2.5 pr-1.5 text-sm text-ink transition-colors duration-[var(--duur-snel)] hover:border-ink-faint"
            >
              <span className="text-ink-faint">{c.soort}</span>
              <span className="truncate">{c.waarde}</span>
              <IconClose className="h-3 w-3 shrink-0 text-ink-faint" />
            </button>
          ))}
          {ietsActief && (
            <button
              type="button"
              onClick={onWis}
              className="rounded-control px-2 py-1 text-sm font-medium text-primary hover:bg-primary-light vdu:text-ink vdu:hover:bg-surface"
            >
              Wis filters
            </button>
          )}

          <div className="ml-auto flex items-center gap-3">
            {bijgewerkt && <span className="text-meta text-ink-faint">{bijgewerkt}</span>}
            <button
              type="button"
              onClick={onVerversen}
              disabled={bezig}
              data-tip="Haalt het bestand opnieuw op bij Azure"
              className="flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] hover:border-ink-faint hover:text-ink disabled:opacity-50"
            >
              <IconRefresh className={`h-4 w-4 ${bezig ? "animate-spin" : ""}`} />
              Verversen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
