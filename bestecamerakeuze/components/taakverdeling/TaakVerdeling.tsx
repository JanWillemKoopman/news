"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { IconCheck, IconChevronDown, IconMinus, IconPlus } from "@/components/icons";
import { KAART, Kop } from "@/components/marketingAnalyse/samenvattingOnderdelen";
import { useTaakVerdeling, zetTaakVerdeling } from "@/components/taakverdeling/useTaakVerdeling";
import type { Persoon, TaakVerdelingData } from "@/lib/taakverdeling/opslag";
import {
  ADVERTENTIE_STAPPEN,
  ALLE,
  ONDERWERPEN,
  STAPPEN,
  wieKrijgtTaak,
  type OnderwerpSleutel,
  type StapSleutel,
  type TaakRegel,
} from "@/lib/taakverdeling/regels";

/**
 * Taken verdeling (7 december 2026, op verzoek van de eigenaar): per persoon de automerken en de stappen in de funnel
 * die hij of zij oppakt. De takenlijst onderaan de samenvatting van een analyse vult hiermee Wie automatisch in.
 * Elke rij is een regel; iemand kan meer regels hebben (14 december 2026). Iedereen ziet en past de verdeling aan.
 * Daaronder een controletabel per automerk: wie krijgt wat.
 */

const ONDERWERP_NAAM = Object.fromEntries(ONDERWERPEN.map((o) => [o.sleutel, o.naam])) as Record<OnderwerpSleutel, string>;
const STAP_NAAM = Object.fromEntries(STAPPEN.map((s) => [s.sleutel, s.naam])) as Record<StapSleutel, string>;
const APARTE_STAPPEN: readonly StapSleutel[] = [...ADVERTENTIE_STAPPEN, "organisch", "email", "grafisch"];
const OVERIGE_STAPPEN = STAPPEN.map((s) => s.sleutel).filter((s) => !APARTE_STAPPEN.includes(s));

async function stuur(methode: "POST" | "PATCH" | "DELETE", body?: object, query = ""): Promise<TaakVerdelingData> {
  const res = await fetch(`/api/taakverdeling${query}`, {
    method: methode,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as TaakVerdelingData & { fout?: string };
  if (!res.ok) throw new Error(data.fout ?? "Opslaan is niet gelukt.");
  return data;
}

function Chip({ children, sterk = false }: { children: React.ReactNode; sterk?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-control px-2 py-0.5 text-meta font-medium ${
        sterk ? "bg-primary/10 text-primary" : "bg-surface text-ink"
      }`}
    >
      {children}
    </span>
  );
}

/** Een lijst vinkjes in een uitklapper, voor de merken of de stappen van één persoon. Elke klik slaat meteen op. */
function Keuze<K extends string>({
  opties,
  gekozen,
  onWissel,
  magBewerken,
  leeg,
  label,
}: {
  opties: readonly { sleutel: K; naam: string; groep?: string }[];
  gekozen: readonly K[];
  onWissel: (k: K) => void;
  magBewerken: boolean;
  leeg: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const klik = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const toets = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", klik);
    window.addEventListener("keydown", toets);
    return () => {
      document.removeEventListener("mousedown", klik);
      window.removeEventListener("keydown", toets);
    };
  }, [open]);

  const chips = opties.filter((o) => gekozen.includes(o.sleutel));
  const inhoud = (
    <div className="flex min-h-7 flex-wrap items-center gap-1.5">
      {chips.length === 0 ? (
        <span className="text-sm text-ink-faint">{leeg}</span>
      ) : (
        chips.map((o) => (
          <Chip key={o.sleutel} sterk={o.sleutel === ALLE}>
            {o.naam}
          </Chip>
        ))
      )}
    </div>
  );
  if (!magBewerken) return inhoud;

  let vorigeGroep: string | undefined;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1 text-left transition-colors duration-[var(--duur-snel)] ease-merk hover:border-line"
      >
        {inhoud}
        <IconChevronDown className="h-4 w-4 shrink-0 text-ink-faint" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded-card border border-line bg-card p-1.5 shadow-dropdown">
          {opties.map((o) => {
            const aan = gekozen.includes(o.sleutel);
            const kop = o.groep && o.groep !== vorigeGroep ? o.groep : null;
            vorigeGroep = o.groep;
            return (
              <div key={o.sleutel}>
                {kop && <p className="label-theme px-2 pb-1 pt-2 text-label text-ink-faint">{kop}</p>}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={aan}
                  onClick={() => onWissel(o.sleutel)}
                  className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-left text-sm text-ink transition-colors hover:bg-surface"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                      aan ? "border-ink bg-ink text-card" : "border-ink-faint text-transparent"
                    }`}
                  >
                    <IconCheck className="h-3 w-3" />
                  </span>
                  {o.naam}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PersoonCel({ p }: { p: Persoon | undefined }) {
  return (
    <span className="flex items-center gap-2.5">
      <Avatar naam={p?.naam ?? null} avatarUrl={p?.avatarUrl ?? null} size={32} />
      <span className="text-sm font-semibold text-ink">{p?.naam ?? "Onbekend"}</span>
    </span>
  );
}

/** Een rijtje fotootjes met de voornamen ernaast, voor de controletabel. */
function Personen({ ids, personen }: { ids: string[]; personen: Map<string, Persoon> }) {
  if (ids.length === 0) return <span className="text-sm text-ink-faint">Niemand</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {ids.map((id) => {
        const p = personen.get(id);
        return (
          <span key={id} className="flex items-center gap-1.5">
            <Avatar naam={p?.naam ?? null} avatarUrl={p?.avatarUrl ?? null} size={22} />
            <span className="text-sm text-ink">{p?.naam ?? "Onbekend"}</span>
          </span>
        );
      })}
    </span>
  );
}

/** Per automerk wie wat krijgt, zodat je ziet of de verdeling klopt en niets tussen wal en schip valt. */
function Controle({ regels, personen }: { regels: TaakRegel[]; personen: Map<string, Persoon> }) {
  const rijen: { naam: string; onderwerpen: OnderwerpSleutel[] }[] = [
    ...ONDERWERPEN.filter((o) => o.sleutel !== ALLE).map((o) => ({ naam: o.naam, onderwerpen: [o.sleutel] as OnderwerpSleutel[] })),
    { naam: "Geen merk", onderwerpen: [] },
  ];
  const kolommen: { naam: string; stappen: StapSleutel[] }[] = [
    { naam: "Google Ads", stappen: ["ads-google"] },
    { naam: "Meta", stappen: ["ads-meta"] },
    { naam: "LinkedIn", stappen: ["ads-linkedin"] },
    { naam: "Social en e-mail", stappen: ["organisch", "email"] },
    { naam: "Grafisch", stappen: ["grafisch"] },
    { naam: "Rest van de funnel", stappen: OVERIGE_STAPPEN },
  ];
  return (
    <section className="mt-10">
      <Kop
        titel="Wie krijgt wat"
        uitleg="Zo vult de takenlijst Wie in. Passen er meerdere personen, dan wint de smalste regel: wie minder merken en stappen heeft, gaat voor. Daarom krijgt Jana de Meta-advertenties van Porsche en Bentley en Stephanie de rest, en Martijn het grafische werk van HRM en Esther de rest."
      />
      <div className={`${KAART} mt-4 overflow-hidden`}>
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead>
            <tr>
              <th scope="col" className="label-theme px-5 py-3 text-label font-normal text-ink-faint">
                Automerk
              </th>
              {kolommen.map((k) => (
                <th key={k.naam} scope="col" className="label-theme px-3 py-3 text-label font-normal text-ink-faint">
                  {k.naam}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rijen.map((r) => {
              const cellen = kolommen.map((k) => wieKrijgtTaak(regels, r.onderwerpen, k.stappen));
              return (
                <tr key={r.naam} className="[&>td]:border-t [&>td]:border-line-soft">
                  <td className="px-5 py-3 text-sm font-medium text-ink">{r.naam}</td>
                  {cellen.map((ids, i) => (
                    <td key={kolommen[i].naam} className="px-3 py-3">
                      <Personen ids={ids} personen={personen} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function TaakVerdeling({ magBewerken }: { magBewerken: boolean }) {
  const { data, fout: laadFout } = useTaakVerdeling();
  const [fout, setFout] = useState<string | null>(null);
  const [nieuw, setNieuw] = useState("");

  const personen = useMemo(() => new Map((data?.personen ?? []).map((p) => [p.id, p])), [data]);
  // Iemand kan meer regels hebben (bijvoorbeeld grafisch alleen bij HRM), dus iedereen blijft te kiezen.
  const beschikbaar = data?.personen ?? [];

  async function voer(actie: () => Promise<TaakVerdelingData>) {
    setFout(null);
    try {
      zetTaakVerdeling(await actie());
    } catch (e) {
      setFout(e instanceof Error ? e.message : String(e));
    }
  }

  function wissel<K extends string>(lijst: readonly K[], k: K): K[] {
    return lijst.includes(k) ? lijst.filter((x) => x !== k) : [...lijst, k];
  }

  function wijzig(r: TaakRegel, velden: Partial<Pick<TaakRegel, "onderwerpen" | "stappen">>) {
    const volgend = { ...r, ...velden };
    // Meteen in beeld; de server geeft daarna de hele verdeling terug.
    if (data) zetTaakVerdeling({ ...data, regels: data.regels.map((x) => (x.id === r.id ? volgend : x)) });
    voer(() => stuur("PATCH", { id: r.id, onderwerpen: volgend.onderwerpen, stappen: volgend.stappen }));
  }

  return (
    <div className="max-w-6xl">
      <Kop
        titel="Per persoon"
        uitleg={
          magBewerken
            ? "Koppel aan elke persoon de automerken en de stappen in de funnel die hij of zij oppakt. Geldt iets maar voor een deel van de merken, voeg dezelfde persoon dan nog een keer toe. Wijzigingen gelden meteen voor alle takenlijsten; een naam die iemand zelf bij een taak invult, blijft staan."
            : "Wie welke automerken en stappen in de funnel oppakt. Alleen de beheerder past dit aan."
        }
      />
      {(fout || laadFout) && <p className="mt-2 text-meta text-negative">{fout ?? laadFout}</p>}

      <div className={`${KAART} mt-4`}>
        <table className="w-full border-separate border-spacing-0 text-left">
          <thead>
            <tr>
              <th scope="col" className="label-theme w-[200px] px-5 py-3 text-label font-normal text-ink-faint">
                Persoon
              </th>
              <th scope="col" className="label-theme px-3 py-3 text-label font-normal text-ink-faint">
                Automerken
              </th>
              <th scope="col" className="label-theme px-3 py-3 text-label font-normal text-ink-faint">
                Stappen in de funnel
              </th>
              {magBewerken && (
                <th scope="col" className="w-12 py-3 pr-4">
                  <span className="sr-only">Weghalen</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {data === null ? (
              <tr>
                <td colSpan={4} className="border-t border-line-soft px-5 py-6 text-sm text-ink-muted">
                  {laadFout ? "De verdeling kon niet worden geladen." : "Verdeling laden…"}
                </td>
              </tr>
            ) : data.regels.length === 0 ? (
              <tr>
                <td colSpan={4} className="border-t border-line-soft px-5 py-6 text-sm text-ink-muted">
                  Nog niemand gekoppeld.
                </td>
              </tr>
            ) : (
              data.regels.map((r) => {
                const p = personen.get(r.profielId);
                return (
                  <tr key={r.id} className="group align-top [&>td]:border-t [&>td]:border-line-soft">
                    <td className="px-5 py-3">
                      <PersoonCel p={p} />
                    </td>
                    <td className="px-1 py-3">
                      <Keuze
                        opties={ONDERWERPEN}
                        gekozen={r.onderwerpen}
                        onWissel={(k) => wijzig(r, { onderwerpen: wissel(r.onderwerpen, k) })}
                        magBewerken={magBewerken}
                        leeg="Geen automerk"
                        label={`Automerken van ${p?.naam ?? "deze persoon"}`}
                      />
                    </td>
                    <td className="px-1 py-3">
                      <Keuze
                        opties={STAPPEN}
                        gekozen={r.stappen}
                        onWissel={(k) => wijzig(r, { stappen: wissel(r.stappen, k) })}
                        magBewerken={magBewerken}
                        leeg="Geen stap"
                        label={`Stappen van ${p?.naam ?? "deze persoon"}`}
                      />
                    </td>
                    {magBewerken && (
                      <td className="py-3 pr-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`${p?.naam ?? "Deze persoon"} uit de verdeling halen?`)) voer(() => stuur("DELETE", undefined, `?id=${r.id}`));
                          }}
                          aria-label={`${p?.naam ?? "Persoon"} weghalen`}
                          data-tip="Uit de verdeling halen"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-ink-faint opacity-40 transition-all duration-[var(--duur-snel)] ease-merk hover:border-negative hover:bg-negative/10 hover:text-negative focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          <IconMinus className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {magBewerken && data && beschikbaar.length > 0 && (
          <form
            className="flex items-center gap-3 border-t border-line-soft px-5 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!nieuw) return;
              voer(() => stuur("POST", { profielId: nieuw }));
              setNieuw("");
            }}
          >
            <select
              value={nieuw}
              onChange={(e) => setNieuw(e.target.value)}
              aria-label="Persoon kiezen"
              className="rounded-control border border-line bg-card px-2 py-1.5 text-sm text-ink"
            >
              <option value="">Kies een persoon…</option>
              {beschikbaar.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.naam ?? p.id}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!nieuw}
              className="inline-flex items-center gap-2 rounded-button px-2 py-1 text-sm font-medium text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-surface hover:text-ink disabled:opacity-50"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-on-primary">
                <IconPlus className="h-3.5 w-3.5" />
              </span>
              Persoon toevoegen
            </button>
          </form>
        )}
      </div>

      {data && <Controle regels={data.regels} personen={personen} />}

      <p className="mt-6 max-w-[90ch] text-meta text-ink-muted">
        Hoe een taak aan een stap komt: uit het tabblad van de analyse waar hij vandaan komt ({STAP_NAAM["campagnepagina"]},{" "}
        {STAP_NAAM["conversies"]}, enzovoort). Bij advertenties bepaalt de tekst het kanaal; staat er geen kanaal in, dan hoort de taak
        bij alle drie. Taken uit Nu direct, Volgende keer en Meer mogelijk gaan op trefwoorden; zonder herkenbaar onderwerp vallen
        ze onder {STAP_NAAM["algemeen"]}. Gaat een taak over beelden, banners of opmaak, dan komt {STAP_NAAM["grafisch"]} erbij.
        HRM-campagnes (werving, vacatures, meeloopdagen) tellen als {ONDERWERP_NAAM["hrm"]}, ongeacht het merk. Service, APK,
        werkplaats of banden in de naam is {ONDERWERP_NAAM["aftersales"]} (behalve bij Porsche en Bentley). Twee of meer merken
        van Van den Udenhout, of Alle merken, is {ONDERWERP_NAAM["multimerk"]}.
      </p>
    </div>
  );
}
