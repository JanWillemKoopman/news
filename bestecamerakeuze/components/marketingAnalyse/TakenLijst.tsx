"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { IconCalendar, IconCheck, IconMinus, IconPlus } from "@/components/icons";
import { toonMelding } from "@/lib/meldingen";
import { useTaakVerdeling } from "@/components/taakverdeling/useTaakVerdeling";
import type { Persoon } from "@/lib/taakverdeling/opslag";
import { toewijzing, type CampagneVoorVerdeling } from "@/lib/taakverdeling/regels";
import { KAART, Kop } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import { vandaagNL } from "@/lib/marketingAnalyse/rekenen";
import { datumInVeld, datumKortMetDag, deadlineStand, leesGetypteDatum, sorteerTaken, taakSleutel, type MaTaak } from "@/lib/marketingAnalyse/taken";
import type { MaIdee } from "@/lib/marketingAnalyse/types";

/**
 * De takenlijst op de samenvatting (2 december 2026, op verzoek van de eigenaar), in plaats van "Verbeteren en
 * aanpassen" met vinkjes. Een tabel met per regel een taak: Taak, Wie en Deadline zijn open velden (de deadline te
 * typen of te kiezen in de kalender), + zet er een regel bij, − haalt hem weg. Bovenaan de taken die de analyse
 * voorstelt (eerst die van de samenvatting, dan die van alle stappen), daaronder wat het team zelf toevoegt.
 * De lijst hoort bij de campagne en geldt voor het hele team; zie `lib/marketingAnalyse/taken.ts` en de route
 * `/api/marketing-analyse/taken` (migratie 0065). Opslaan gebeurt bij het verlaten van een veld.
 *
 * Drie tabbladen (14 december 2026, op verzoek): To-do (open taken), Voltooid (afgevinkt) en Verwijderd (weggehaald,
 * terug te zetten). Afvinken verplaatst een taak naar Voltooid, het vinkje uitzetten zet hem terug op To-do.
 */

type Tab = "todo" | "voltooid" | "verwijderd";

type Wijziging = { taak?: string; toelichting?: string; wie?: string; deadline?: string | null; klaar?: boolean };

type Antwoord = { taken?: MaTaak[]; verwijderd?: MaTaak[]; nieuwsteVersie?: number | null; fout?: string };

function useTaken(campagneId: string) {
  const [taken, setTaken] = useState<MaTaak[] | null>(null);
  const [verwijderd, setVerwijderd] = useState<MaTaak[]>([]);
  const [nieuwste, setNieuwste] = useState<number | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const basis = `/api/marketing-analyse/taken?campagne=${encodeURIComponent(campagneId)}`;

  const verwerk = useCallback(async (res: Response): Promise<MaTaak[] | null> => {
    const data = (await res.json().catch(() => ({}))) as Antwoord;
    if (!res.ok) {
      setFout(data.fout ?? "Opslaan is niet gelukt.");
      return null;
    }
    setFout(null);
    setTaken(data.taken ?? []);
    setVerwijderd(data.verwijderd ?? []);
    setNieuwste(data.nieuwsteVersie ?? null);
    return data.taken ?? [];
  }, []);

  useEffect(() => {
    let actief = true;
    fetch(basis)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as Antwoord;
        if (!res.ok) throw new Error(data.fout ?? "Kon de takenlijst niet laden.");
        if (!actief) return;
        setTaken(data.taken ?? []);
        setVerwijderd(data.verwijderd ?? []);
        setNieuwste(data.nieuwsteVersie ?? null);
      })
      .catch((err) => actief && setFout(err instanceof Error ? err.message : String(err)));
    return () => {
      actief = false;
    };
  }, [basis]);

  const stuur = useCallback(
    (methode: "POST" | "PATCH" | "DELETE", body?: object, extra = "") =>
      fetch(basis + extra, {
        method: methode,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      })
        .then(verwerk)
        .catch(() => {
          setFout("Opslaan is niet gelukt: geen verbinding.");
          return null;
        }),
    [basis, verwerk],
  );

  return {
    taken,
    verwijderd,
    nieuwste,
    fout,
    voegToe: (velden: { taak?: string; toelichting?: string } = {}) => stuur("POST", velden),
    wijzig: (id: string, velden: Wijziging) => {
      // Meteen in beeld; de server geeft daarna de lijst terug.
      setTaken(
        (lijst) =>
          lijst?.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...velden,
                  toelichting: velden.toelichting !== undefined ? velden.toelichting || null : t.toelichting,
                  klaarOp: velden.klaar === undefined ? t.klaarOp : velden.klaar ? new Date().toISOString() : null,
                }
              : t,
          ) ?? lijst,
      );
      return stuur("PATCH", { id, ...velden });
    },
    haalWeg: (id: string) => {
      const weg = taken?.find((t) => t.id === id);
      setTaken((lijst) => lijst?.filter((t) => t.id !== id) ?? lijst);
      if (weg?.taak.trim()) setVerwijderd((lijst) => [{ ...weg, verwijderdOp: new Date().toISOString(), dubbel: false }, ...lijst]);
      return stuur("DELETE", undefined, `&id=${encodeURIComponent(id)}`);
    },
    zetTerug: (id: string) => {
      setVerwijderd((lijst) => lijst.filter((t) => t.id !== id));
      return stuur("PATCH", { id, terugzetten: true });
    },
  };
}

/**
 * Een tekstveld dat meegroeit met de tekst en opslaat bij het verlaten. `subregel` is de toelichting onder de taak
 * (2 december 2026, op verzoek net als de titel aan te passen): kleiner en gedempt, en leeg alleen zichtbaar bij hover of focus.
 */
function TaakVeld({
  waarde,
  onOpslaan,
  autoFocus = false,
  label,
  klaar,
  subregel = false,
}: {
  waarde: string;
  onOpslaan: (w: string) => void;
  autoFocus?: boolean;
  label: string;
  klaar: boolean;
  subregel?: boolean;
}) {
  const [tekst, setTekst] = useState(waarde);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setTekst(waarde), [waarde]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [tekst]);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={tekst}
      aria-label={label}
      placeholder={subregel ? "Toelichting toevoegen" : "Beschrijf de taak"}
      onChange={(e) => setTekst(e.target.value)}
      onBlur={() => tekst.trim() !== waarde && onOpslaan(tekst.trim())}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`block w-full resize-none overflow-hidden rounded-control border border-transparent bg-transparent px-2 transition-colors ${
        subregel
          ? `py-0.5 text-meta leading-snug ${klaar ? "text-ink-muted opacity-60" : "text-ink-muted"} ${tekst ? "" : "opacity-0 group-hover:opacity-100 focus:opacity-100"}`
          : `py-1.5 text-sm font-medium leading-snug ${klaar ? "text-ink-faint line-through" : "text-ink"}`
      } duration-[var(--duur-snel)] ease-merk placeholder:font-normal placeholder:text-ink-faint/80 hover:border-line focus:border-primary focus:bg-card focus:outline-none`}
    />
  );
}

/** Het vinkje voor een voltooide taak: standaard uit, aangevinkt staat de taak doorgestreept. */
function Vinkje({ klaar, onWissel, label }: { klaar: boolean; onWissel: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={klaar}
      aria-label={label}
      data-tip={klaar ? "Voltooid; klik om weer open te zetten" : "Markeer als voltooid"}
      onClick={onWissel}
      className={`mt-1.5 flex h-5 w-5 items-center justify-center rounded-[5px] border transition-colors duration-[var(--duur-snel)] ease-merk ${
        klaar ? "border-ink bg-ink text-card" : "border-ink-faint bg-card text-transparent hover:border-ink"
      }`}
    >
      <IconCheck className="h-3.5 w-3.5" />
    </button>
  );
}

/**
 * Wie: een open veld. Zolang niemand er zelf een naam invult, staan hier de personen uit Taken verdeling (fotootje en
 * naam, 7 december 2026, op verzoek), op basis van het automerk van de campagne en de stap van de taak. Een klik maakt
 * het veld open om iemand anders in te vullen; wat je typt gaat voor.
 */
function WieVeld({ waarde, auto, onOpslaan, label }: { waarde: string; auto: Persoon[]; onOpslaan: (w: string) => void; label: string }) {
  const [tekst, setTekst] = useState(waarde);
  const [bewerk, setBewerk] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => setTekst(waarde), [waarde]);
  useEffect(() => {
    if (bewerk) ref.current?.focus();
  }, [bewerk]);

  if (!tekst && !bewerk && auto.length > 0) {
    return (
      <button
        type="button"
        aria-label={`${label}: ${auto.map((p) => p.naam ?? "onbekend").join(", ")} (automatisch). Klik om iemand anders in te vullen.`}
        data-tip="Automatisch uit Taken verdeling. Klik om iemand anders in te vullen."
        onClick={() => setBewerk(true)}
        className="flex w-full flex-col items-start gap-1 rounded-control border border-transparent px-2 py-1.5 text-left transition-colors duration-[var(--duur-snel)] ease-merk hover:border-line"
      >
        {auto.map((p) => (
          <span key={p.id} className="flex items-center gap-1.5 text-sm text-ink">
            <Avatar naam={p.naam} avatarUrl={p.avatarUrl} size={20} />
            {p.naam ?? "Onbekend"}
          </span>
        ))}
      </button>
    );
  }

  return (
    <input
      ref={ref}
      type="text"
      value={tekst}
      aria-label={label}
      placeholder="Naam"
      onChange={(e) => setTekst(e.target.value)}
      onBlur={() => {
        setBewerk(false);
        if (tekst.trim() !== waarde) onOpslaan(tekst.trim());
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="w-full rounded-control border border-transparent bg-transparent px-2 py-1.5 text-sm text-ink transition-colors duration-[var(--duur-snel)] ease-merk placeholder:text-ink-faint/80 hover:border-line focus:border-primary focus:bg-card focus:outline-none"
    />
  );
}

const STAND_KLEUR = { verlopen: "text-negative", binnenkort: "text-orange-dark", gewoon: "text-ink" } as const;

/**
 * De deadline: te typen ("12-12", "12 dec", "12-12-2026") of te kiezen in de kalender achter het icoontje. Een datum
 * die niet te lezen is blijft staan met een rode rand en wordt niet opgeslagen. Verlopen is rood, vandaag of morgen oranje.
 */
function DeadlineVeld({ waarde, onOpslaan, label }: { waarde: string | null; onOpslaan: (w: string | null) => void; label: string }) {
  const vandaag = vandaagNL();
  const [tekst, setTekst] = useState(datumInVeld(waarde));
  const [ongeldig, setOngeldig] = useState(false);
  const kalender = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setTekst(datumInVeld(waarde));
    setOngeldig(false);
  }, [waarde]);

  function bevestig() {
    const gelezen = leesGetypteDatum(tekst, vandaag);
    if (gelezen === null) {
      setOngeldig(true);
      return;
    }
    setOngeldig(false);
    const nieuw = gelezen === "" ? null : gelezen;
    setTekst(datumInVeld(nieuw));
    if (nieuw !== waarde) onOpslaan(nieuw);
  }

  function openKalender() {
    const el = kalender.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  }

  const stand = deadlineStand(waarde, vandaag);
  return (
    <div className="relative">
      <div
        className={`flex items-center rounded-control border bg-transparent transition-colors duration-[var(--duur-snel)] ease-merk focus-within:border-primary focus-within:bg-card ${
          ongeldig ? "border-negative" : "border-transparent hover:border-line"
        }`}
      >
        <input
          type="text"
          inputMode="numeric"
          value={tekst}
          aria-label={label}
          aria-invalid={ongeldig || undefined}
          placeholder="dd-mm-jjjj"
          data-tip={ongeldig ? "Typ bijv. 12-12-2026, 12-12 of 12 dec" : waarde ? datumKortMetDag(waarde) : undefined}
          onChange={(e) => {
            setTekst(e.target.value);
            setOngeldig(false);
          }}
          onBlur={bevestig}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className={`min-w-0 flex-1 bg-transparent py-1.5 pl-2 text-sm tabular-nums placeholder:text-ink-faint/80 focus:outline-none ${stand ? STAND_KLEUR[stand] : "text-ink"}`}
        />
        <button
          type="button"
          onClick={openKalender}
          aria-label={`${label}: kalender openen`}
          data-tip="Kies in de kalender"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-faint transition-colors hover:bg-surface hover:text-ink"
        >
          <IconCalendar className="h-4 w-4" />
        </button>
      </div>
      {/* De kalender van de browser, onzichtbaar onder het veld zodat hij op de goede plek openklapt. */}
      <input
        ref={kalender}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={waarde ?? ""}
        onChange={(e) => {
          const nieuw = e.target.value || null;
          setTekst(datumInVeld(nieuw));
          setOngeldig(false);
          if (nieuw !== waarde) onOpslaan(nieuw);
        }}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}

function Regel({
  t,
  nr,
  focus,
  auto,
  onWijzig,
  onWeg,
}: {
  t: MaTaak;
  nr: number;
  focus: boolean;
  auto: Persoon[];
  onWijzig: (velden: Wijziging) => void;
  onWeg: () => void;
}) {
  return (
    <tr className="group align-top [&>td]:border-t [&>td]:border-line-soft">
      <td className="w-10 py-2 pl-5 pr-0">
        <Vinkje klaar={t.klaar} onWissel={() => onWijzig({ klaar: !t.klaar })} label={`Taak ${nr} voltooid`} />
      </td>
      <td className="w-8 py-3 pl-1 pr-1 text-right text-meta tabular-nums text-ink-faint">{nr}</td>
      <td className="py-2 pl-1 pr-3">
        <TaakVeld waarde={t.taak} onOpslaan={(taak) => onWijzig({ taak })} autoFocus={focus} label={`Taak ${nr}`} klaar={t.klaar} />
        <div className="mt-0.5 flex items-start">
          {t.herkomst && (
            <span
              className={`ml-2 mt-[3px] inline-flex shrink-0 items-center rounded-control bg-surface px-1.5 py-px text-[11px] font-medium text-ink-muted ${t.klaar ? "opacity-60" : ""}`}
            >
              {t.herkomst}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <TaakVeld
              waarde={t.toelichting ?? ""}
              onOpslaan={(toelichting) => onWijzig({ toelichting })}
              label={`Toelichting, taak ${nr}`}
              klaar={t.klaar}
              subregel
            />
          </div>
        </div>
      </td>
      <td className="w-[180px] py-2 pr-3">
        <WieVeld waarde={t.wie} auto={auto} onOpslaan={(wie) => onWijzig({ wie })} label={`Wie, taak ${nr}`} />
      </td>
      <td className="w-[170px] py-2 pr-2">
        <DeadlineVeld waarde={t.deadline} onOpslaan={(deadline) => onWijzig({ deadline })} label={`Deadline, taak ${nr}`} />
      </td>
      <td className="w-12 py-2 pr-4 text-right">
        <button
          type="button"
          onClick={onWeg}
          aria-label={`Taak ${nr} weghalen`}
          data-tip="Regel weghalen"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-ink-faint opacity-40 transition-all duration-[var(--duur-snel)] ease-merk hover:border-negative hover:bg-negative/10 hover:text-negative focus-visible:opacity-100 group-hover:opacity-100"
        >
          <IconMinus className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}

function GroepKop({ titel, uitleg }: { titel: string; uitleg: string }) {
  return (
    <tr>
      <td colSpan={6} className="border-t border-line-soft bg-surface-tint px-5 py-2">
        <span className="label-theme text-label text-ink-muted">{titel}</span>
        <span className="ml-2 text-meta text-ink-faint">{uitleg}</span>
      </td>
    </tr>
  );
}

function tijdstipKort(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Amsterdam" });
}

/** Een weggehaalde taak: alleen te lezen, met een knop om hem terug te zetten (op To-do, of op Voltooid als hij afgevinkt was). */
function VerwijderdRegel({ t, auto, onTerug }: { t: MaTaak; auto: Persoon[]; onTerug: () => void }) {
  const wie = t.wie || auto.map((p) => p.naam ?? "Onbekend").join(", ");
  return (
    <tr className="align-top [&>td]:border-t [&>td]:border-line-soft">
      <td className="py-3 pl-5 pr-3">
        <p className="text-sm font-medium leading-snug text-ink-muted">{t.taak}</p>
        {t.toelichting && <p className="mt-0.5 text-meta leading-snug text-ink-faint">{t.toelichting}</p>}
        {t.herkomst && (
          <span className="mt-1 inline-flex items-center rounded-control bg-surface px-1.5 py-px text-[11px] font-medium text-ink-muted">{t.herkomst}</span>
        )}
      </td>
      <td className="w-[180px] py-3 pr-3 text-sm text-ink-muted">{wie || "–"}</td>
      <td className="w-[170px] py-3 pr-3 text-sm text-ink-muted">
        {tijdstipKort(t.verwijderdOp)}
        {t.dubbel && <span className="block text-meta text-ink-faint">Dubbel, automatisch weggehaald</span>}
      </td>
      <td className="w-[130px] py-2.5 pr-4 text-right">
        <button
          type="button"
          onClick={onTerug}
          data-tip={t.klaar ? "Terug op het tabblad Voltooid" : "Terug op het tabblad To-do"}
          className="rounded-button border border-line px-3 py-1 text-meta font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink-faint hover:text-ink"
        >
          Terugzetten
        </button>
      </td>
    </tr>
  );
}

function LegeRegel({ tekst, kolommen }: { tekst: string; kolommen: number }) {
  return (
    <tr>
      <td colSpan={kolommen} className="border-t border-line-soft px-5 py-6 text-sm text-ink-muted">
        {tekst}
      </td>
    </tr>
  );
}

const TABS: { id: Tab; naam: string }[] = [
  { id: "todo", naam: "To-do" },
  { id: "voltooid", naam: "Voltooid" },
  { id: "verwijderd", naam: "Verwijderd" },
];

function TabKeuze({ tab, aantallen, onKies }: { tab: Tab; aantallen: Record<Tab, number>; onKies: (t: Tab) => void }) {
  return (
    <div role="tablist" aria-label="Taken" className="mt-4 inline-flex items-center gap-0.5 rounded-control bg-surface p-0.5">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === tab}
          onClick={() => onKies(t.id)}
          className={`rounded-[8px] px-3 py-1 text-sm font-medium transition-colors duration-[var(--duur-snel)] ease-merk ${
            t.id === tab ? "bg-card text-ink shadow-subtle vdu:bg-ink vdu:text-card" : "text-ink-muted hover:text-ink"
          }`}
        >
          {t.naam}
          <span className="ml-1.5 tabular-nums opacity-70">{aantallen[t.id]}</span>
        </button>
      ))}
    </div>
  );
}

const INSPANNING_NAAM = { laag: "Weinig werk", middel: "Gemiddeld werk", hoog: "Veel werk" } as const;

/**
 * "Meer mogelijk" (2 december 2026, op verzoek): wat de analist als marketeer aanraadt buiten wat de campagne nu doet,
 * zoals andere middelen of kanalen van de groep (`resultaat.ideeen`). Elk idee kan met één klik op de takenlijst.
 */
function MeerMogelijk({ ideeen, opLijst, onOpLijst }: { ideeen: MaIdee[]; opLijst: (i: MaIdee) => boolean; onOpLijst: (i: MaIdee) => void }) {
  return (
    <section>
      <Kop
        titel="Meer mogelijk"
        uitleg="Wat de analyse aanraadt buiten wat de campagne nu doet: andere middelen en kanalen om het doel te halen."
      />
      <ul className="mt-4 grid grid-cols-2 gap-4">
        {ideeen.map((idee, i) => {
          const staatErop = opLijst(idee);
          return (
            <li key={i} className={`${KAART} flex flex-col px-6 py-5`}>
              <div className="flex flex-wrap items-center gap-2">
                {idee.middel && (
                  <span className="inline-flex items-center rounded-control bg-primary/10 px-2 py-0.5 text-meta font-medium text-primary">{idee.middel}</span>
                )}
                {idee.inspanning && <span className="text-meta text-ink-faint">{INSPANNING_NAAM[idee.inspanning]}</span>}
              </div>
              <h3 className="mt-2 font-sans-w7 text-sm font-bold text-ink">{idee.titel}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">{idee.toelichting}</p>
              {idee.effect && (
                <p className="mt-2 text-sm leading-relaxed text-ink">
                  <span className="font-semibold">Verwacht effect: </span>
                  {idee.effect}
                </p>
              )}
              <div className="mt-auto pt-4">
                {staatErop ? (
                  <span className="text-meta text-ink-faint">Staat op de takenlijst</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpLijst(idee)}
                    className="inline-flex items-center gap-1.5 rounded-button border border-line px-3 py-1.5 text-meta font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink-faint hover:text-ink"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Op de takenlijst
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function TakenLijst({
  campagneId,
  campagne,
  ideeen = [],
}: {
  campagneId: string;
  /** Voor Taken verdeling: het automerk (of HRM) van de campagne bepaalt wie een taak automatisch krijgt. */
  campagne?: CampagneVoorVerdeling;
  ideeen?: MaIdee[];
}) {
  const { taken, verwijderd, nieuwste, fout, voegToe, wijzig, haalWeg, zetTerug } = useTaken(campagneId);
  const [tab, setTab] = useState<Tab>("todo");
  const { data: verdeling } = useTaakVerdeling();
  const personen = useMemo(() => new Map((verdeling?.personen ?? []).map((p) => [p.id, p])), [verdeling]);
  const autoWie = (t: MaTaak): Persoon[] =>
    verdeling && campagne
      ? toewijzing(verdeling.regels, campagne, t)
          .map((id) => personen.get(id))
          .filter((p): p is Persoon => Boolean(p))
      : [];
  const [focusId, setFocusId] = useState<string | null>(null);
  const [weg, setWeg] = useState<MaTaak | null>(null);
  const [bezig, setBezig] = useState(false);

  async function nieuweRegel() {
    setTab("todo");
    setBezig(true);
    const voor = new Set((taken ?? []).map((t) => t.id));
    const lijst = await voegToe();
    setBezig(false);
    const nieuw = lijst?.find((t) => !voor.has(t.id));
    if (nieuw) setFocusId(nieuw.id);
  }

  const gesorteerd = taken ? sorteerTaken(taken) : [];
  const open = gesorteerd.filter((t) => !t.klaar);
  // Voltooid: het laatst afgevinkte bovenaan.
  const voltooid = gesorteerd.filter((t) => t.klaar).sort((a, b) => (b.klaarOp ?? "").localeCompare(a.klaarOp ?? ""));
  // Op verwachte impact (7 december 2026, op verzoek): eerst alles met een impactplek, ook eigen en aangepaste taken;
  // wat er na de ordening bij kwam staat daaronder, in de volgorde waarin het erbij kwam.
  const voorgesteld = open.filter((t) => t.impactRang !== null);
  const overig = open.filter((t) => t.impactRang === null);
  const metDeadline = open.filter((t) => t.deadline).length;
  const metWie = open.filter((t) => t.wie || autoWie(t).length > 0).length;
  const aantallen: Record<Tab, number> = { todo: open.length, voltooid: voltooid.length, verwijderd: verwijderd.length };

  function wissel(t: MaTaak, klaar: boolean) {
    wijzig(t.id, { klaar });
    toonMelding({
      titel: klaar ? "Taak voltooid" : "Taak staat weer bij To-do",
      regel: t.taak || undefined,
      actie: { label: "Ongedaan maken", onClick: () => wijzig(t.id, { klaar: !klaar }) },
    });
  }
  const regel = (t: MaTaak, nr: number) => (
    <Regel
      key={t.id}
      t={t}
      nr={nr}
      focus={focusId === t.id}
      auto={autoWie(t)}
      onWijzig={(v) => (v.klaar !== undefined ? wissel(t, v.klaar) : wijzig(t.id, v))}
      onWeg={() => {
        setWeg(t);
        haalWeg(t.id);
      }}
    />
  );

  const opLijst = (idee: MaIdee) => (taken ?? []).some((t) => taakSleutel(t.taak) === taakSleutel(idee.titel));

  return (
    <>
    {ideeen.length > 0 && (
      <MeerMogelijk ideeen={ideeen} opLijst={opLijst} onOpLijst={(idee) => taken && voegToe({ taak: idee.titel, toelichting: idee.toelichting })} />
    )}
    <section>
      <Kop
        titel="Takenlijst"
        uitleg={
          taken && taken.length > 0
            ? `${open.length} open ${open.length === 1 ? "taak" : "taken"}, ${metWie} met iemand erbij, ${metDeadline} met een deadline. Op volgorde van verwachte impact, de grootste bovenaan; vink af wat klaar is, vul aan, pas aan of haal weg. Wat je hier invult, ziet het hele team.`
            : "Vul aan wat er moet gebeuren. Wat je hier invult, ziet het hele team."
        }
      />
      {fout && <p className="mt-2 text-meta text-negative">{fout}</p>}
      <TabKeuze tab={tab} aantallen={aantallen} onKies={setTab} />
      <div className={`${KAART} mt-3 overflow-hidden`}>
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead>
            {tab === "verwijderd" ? (
              <tr className="text-label text-ink-faint">
                <th scope="col" className="label-theme py-3 pl-5 pr-3 font-normal">
                  Taak
                </th>
                <th scope="col" className="label-theme w-[180px] py-3 pr-3 font-normal">
                  Wie
                </th>
                <th scope="col" className="label-theme w-[170px] py-3 pr-3 font-normal">
                  Weggehaald op
                </th>
                <th scope="col" className="w-[130px] py-3 pr-4">
                  <span className="sr-only">Terugzetten</span>
                </th>
              </tr>
            ) : (
              <tr className="text-label text-ink-faint">
                <th scope="col" className="w-10 py-3 pl-5 pr-0">
                  <span className="sr-only">Voltooid</span>
                </th>
                <th scope="col" className="w-8 py-3 pl-1 pr-1">
                  <span className="sr-only">Nummer</span>
                </th>
                <th scope="col" className="label-theme px-3 py-3 font-normal">
                  Taak
                </th>
                <th scope="col" className="label-theme w-[180px] px-2 py-3 font-normal">
                  Wie
                </th>
                <th scope="col" className="label-theme w-[170px] px-2 py-3 font-normal">
                  Deadline
                </th>
                <th scope="col" className="w-12 py-3 pr-4">
                  <span className="sr-only">Weghalen</span>
                </th>
              </tr>
            )}
          </thead>
          <tbody>
            {taken === null ? (
              <LegeRegel kolommen={6} tekst={fout ? "De takenlijst kon niet worden geladen." : "Takenlijst laden…"} />
            ) : tab === "todo" ? (
              <>
                {voorgesteld.length > 0 && overig.length > 0 && (
                  <GroepKop titel="Op verwachte impact" uitleg={nieuwste ? `geordend na analyse v${nieuwste}` : ""} />
                )}
                {voorgesteld.map((t, i) => regel(t, i + 1))}
                {voorgesteld.length > 0 && overig.length > 0 && (
                  <GroepKop titel="Later toegevoegd" uitleg="komt bij de volgende analyse op zijn plek" />
                )}
                {overig.map((t, i) => regel(t, voorgesteld.length + i + 1))}
                {open.length === 0 && (
                  <LegeRegel
                    kolommen={6}
                    tekst={voltooid.length > 0 ? "Alles is afgevinkt. Zet er een nieuwe taak bij met de plusknop." : "Nog geen taken. Zet er een bij met de plusknop."}
                  />
                )}
              </>
            ) : tab === "voltooid" ? (
              <>
                {voltooid.map((t, i) => regel(t, i + 1))}
                {voltooid.length === 0 && <LegeRegel kolommen={6} tekst="Nog niets afgevinkt. Een afgevinkte taak komt hier te staan." />}
              </>
            ) : (
              <>
                {verwijderd.map((t) => (
                  <VerwijderdRegel
                    key={t.id}
                    t={t}
                    auto={autoWie(t)}
                    onTerug={() => {
                      zetTerug(t.id);
                      if (weg?.id === t.id) setWeg(null);
                      toonMelding({ titel: "Taak teruggezet", regel: t.klaar ? "Staat weer bij Voltooid" : "Staat weer bij To-do" });
                    }}
                  />
                ))}
                {verwijderd.length === 0 && <LegeRegel kolommen={4} tekst="Geen weggehaalde taken." />}
              </>
            )}
          </tbody>
        </table>
        {(tab === "todo" || weg) && (
          <div className="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-3">
            {tab === "todo" ? (
              <button
                type="button"
                onClick={nieuweRegel}
                disabled={bezig || taken === null}
                className="inline-flex items-center gap-2 rounded-button px-2 py-1 -ml-2 text-sm font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-surface hover:text-ink disabled:opacity-60"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-on-primary">
                  <IconPlus className="h-3.5 w-3.5" />
                </span>
                Taak toevoegen
              </button>
            ) : (
              <span />
            )}
            {weg && (
              <p className="text-meta text-ink-muted" role="status">
                “{weg.taak || "Lege taak"}” weggehaald ·{" "}
                <button
                  type="button"
                  onClick={() => {
                    zetTerug(weg.id);
                    setWeg(null);
                  }}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Ongedaan maken
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
    </>
  );
}
