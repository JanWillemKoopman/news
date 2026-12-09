"use client";

import { IconArrowDown, IconArrowUp } from "@/components/icons";
import type { Totaal } from "@/lib/selligentMail/berekening";
import { getal, STATISTIEKEN, toonWaarde, type Statistiek, type StatistiekId } from "./opmaak";

/**
 * De kerncijfers van de selectie, met het verschil met de even lange periode ervoor.
 *
 * Bij een ratio staat het verschil in procentpunten en niet in procenten: een CTR van 1,5%
 * naar 1,8% is "+0,3 pt", niet "+20%". Dat laatste klinkt als een doorbraak en is het zelden.
 * Bij Verzonden geeft een stijging geen oordeel (grijs); bij het Afmeldsignaal is lager
 * beter; bij de andere ratio's en de klikkers is hoger beter.
 *
 * Een klik op een tegel zet die statistiek als lijn in de weekgrafiek eronder.
 */
export default function MailKerncijfers({
  nu,
  vorige,
  gekozen,
  onKies,
  vorigeLabel,
}: {
  nu: Totaal;
  /** Null als er in de vorige periode niets is verzonden: dan valt er niets te vergelijken. */
  vorige: Totaal | null;
  gekozen: StatistiekId;
  onKies: (id: StatistiekId) => void;
  vorigeLabel: string;
}) {
  return (
    <section
      aria-label="Kerncijfers"
      className="grid grid-cols-7 gap-px overflow-hidden rounded-panel border border-line bg-line"
    >
      {STATISTIEKEN.map((s) => {
        const actief = s.id === gekozen;
        const kiesbaar = s.id !== "verzonden";
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => kiesbaar && onKies(s.id)}
            aria-pressed={kiesbaar ? actief : undefined}
            data-tip={s.uitleg}
            className={`flex flex-col gap-1 px-4 py-3 text-left transition-colors duration-[var(--duur-snel)] ease-merk ${
              actief
                ? "bg-primary-light vdu:bg-surface vdu:shadow-[inset_0_-2px_0_var(--color-ink)]"
                : kiesbaar
                  ? "bg-card hover:bg-surface"
                  : "cursor-default bg-card"
            }`}
          >
            <span className={`label-theme text-label ${actief ? "text-primary vdu:text-ink" : "text-ink-faint"}`}>
              {s.label}
            </span>
            <span className="font-sans-w7 text-title font-semibold text-ink">{toonWaarde(s, nu)}</span>
            <Verschil statistiek={s} nu={nu} vorige={vorige} vorigeLabel={vorigeLabel} />
          </button>
        );
      })}
    </section>
  );
}

function Verschil({
  statistiek,
  nu,
  vorige,
  vorigeLabel,
}: {
  statistiek: Statistiek;
  nu: Totaal;
  vorige: Totaal | null;
  vorigeLabel: string;
}) {
  const a = statistiek.waarde(nu);
  const b = vorige ? statistiek.waarde(vorige) : null;
  if (a === null || b === null) {
    return (
      <span className="flex flex-col">
        <span className="text-meta text-ink-faint">geen vergelijking</span>
        <span className="text-meta text-ink-faint">&nbsp;</span>
      </span>
    );
  }

  let tekst: string;
  let richting: number;
  if (statistiek.soort === "ratio") {
    const cijfers = statistiek.cijfers ?? 1;
    const punten = (a - b) * 100;
    richting = Math.abs(punten) < 0.5 / 10 ** cijfers ? 0 : Math.sign(punten);
    tekst =
      richting === 0
        ? "gelijk"
        : `${punten > 0 ? "+" : "−"}${Math.abs(punten).toLocaleString("nl-NL", {
            maximumFractionDigits: cijfers,
            minimumFractionDigits: cijfers,
          })} pt`;
  } else {
    const rel = b > 0 ? (a - b) / b : null;
    richting = Math.sign(a - b);
    tekst =
      rel === null
        ? a > 0
          ? "nieuw"
          : "gelijk"
        : richting === 0
          ? "gelijk"
          : `${rel > 0 ? "+" : "−"}${Math.round(Math.abs(rel) * 100).toLocaleString("nl-NL")}%`;
  }

  const oordeel =
    statistiek.id === "verzonden" ? 0 : statistiek.lagerIsBeter ? -richting : richting;
  const kleur = oordeel > 0 ? "text-positive" : oordeel < 0 ? "text-negative" : "text-ink-faint";
  const toen = statistiek.soort === "ratio" ? toonWaarde(statistiek, vorige!) : getal(b);

  return (
    <span className="flex flex-col">
      <span className={`inline-flex items-center gap-1 whitespace-nowrap text-meta ${kleur}`}>
        {richting > 0 && <IconArrowUp className="h-3 w-3 shrink-0" />}
        {richting < 0 && <IconArrowDown className="h-3 w-3 shrink-0" />}
        {tekst}
      </span>
      <span className="truncate text-meta text-ink-faint">
        {vorigeLabel}: {toen}
      </span>
    </span>
  );
}
