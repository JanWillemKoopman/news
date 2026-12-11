"use client";

import { useCallback, useEffect, useState } from "react";
import { SkeletTabel } from "@/components/Skelet";
import type { Kleur, StatusAntwoord, StatusCel, StatusRegel, StatusRun } from "@/lib/marketingAnalyse/analyseStatus";

/**
 * De pagina Status (11 december 2026, op verzoek; view `analyse-status`, alleen de eigenaar): of de automatische
 * analyses gedraaid hebben. Per analyse een balletje per gepland moment: grijs = gepland of bezig, groen = gelukt,
 * rood = niet gelukt. Met de muis op een balletje staat de uitleg (poging, versie, foutmelding).
 * Data: `/api/marketing-analyse/status`; kleuren: `lib/marketingAnalyse/analyseStatus.ts`.
 */

const KLEUR_KLASSE: Record<Kleur, string> = {
  grijs: "bg-ink-faint/35",
  groen: "bg-positive",
  rood: "bg-negative",
};
const KLEUR_NAAM: Record<Kleur, string> = { grijs: "Gepland", groen: "Gelukt", rood: "Niet gelukt" };

const dagKort = (d: string) =>
  new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const tijdKort = (iso: string) =>
  new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" }).format(new Date(iso));

function Bolletje({ cel }: { cel: StatusCel | undefined }) {
  if (!cel || !cel.kleur) return <span className="text-ink-faint" aria-label="Niet van toepassing">–</span>;
  return (
    <span
      role="img"
      aria-label={`${KLEUR_NAAM[cel.kleur]}: ${cel.uitleg}`}
      data-tip={cel.uitleg}
      className={`inline-block h-3.5 w-3.5 rounded-full ${KLEUR_KLASSE[cel.kleur]}`}
    />
  );
}

function Legenda() {
  return (
    <div className="flex items-center gap-5 text-meta text-ink-muted">
      {(Object.keys(KLEUR_NAAM) as Kleur[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-2">
          <span className={`inline-block h-3 w-3 rounded-full ${KLEUR_KLASSE[k]}`} />
          {KLEUR_NAAM[k]}
        </span>
      ))}
    </div>
  );
}

function RunsRegel({ runs }: { runs: StatusRun[] | undefined }) {
  if (!runs?.length) return <span className="text-ink-faint">–</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {runs.map((r, i) => (
        <span key={i} className="whitespace-nowrap" data-tip={`Gestart ${tijdKort(r.gestartOp)}, toen ${r.openBijStart} open.`}>
          {r.moment}: {r.klaarOp ? `klaar ${tijdKort(r.klaarOp)}` : "niet afgesloten"}
        </span>
      ))}
    </span>
  );
}

function Blok({
  titel,
  uitleg,
  dagen,
  regels,
  runs,
  vandaag,
  leeg,
  kolomKop = "Analyse",
  opzetAlsUitleg = false,
}: {
  titel: string;
  uitleg: string;
  dagen: string[];
  regels: StatusRegel[];
  runs?: Record<string, StatusRun[]>;
  vandaag: string;
  leeg: string;
  kolomKop?: string;
  /** De tweede regeltekst (opzet) staat als tooltip op de naam in plaats van ernaast (blok Data elke nacht). */
  opzetAlsUitleg?: boolean;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold text-ink">{titel}</h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-muted">{uitleg}</p>
      </div>
      <div className="overflow-x-auto rounded-panel border border-line bg-card">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-surface text-left text-label text-ink-muted">
              <th className="border-b border-line px-4 py-3 font-medium">{kolomKop}</th>
              {dagen.map((d) => (
                <th key={d} className={`w-28 border-b border-line px-3 py-3 text-center font-medium ${d === vandaag ? "text-ink" : ""}`}>
                  {dagKort(d)}
                  {d > vandaag && <span className="block text-meta font-normal text-ink-faint">volgende</span>}
                  {d === vandaag && <span className="block text-meta font-normal text-ink-faint">vandaag</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {regels.length === 0 && (
              <tr>
                <td colSpan={dagen.length + 1} className="px-4 py-6 text-ink-faint">
                  {leeg}
                </td>
              </tr>
            )}
            {regels.map((r) => (
              <tr key={r.id}>
                <td className={`border-b border-line-soft px-4 py-2.5 text-ink ${r.samenvatting ? "bg-surface font-semibold" : ""}`}>
                  {opzetAlsUitleg ? (
                    <span data-tip={r.opzet ?? undefined}>{r.naam}</span>
                  ) : (
                    <>
                      {r.naam}
                      {r.opzet && r.opzet !== "Campagne analyse" && <span className="ml-2 text-meta text-ink-faint">{r.opzet}</span>}
                    </>
                  )}
                </td>
                {dagen.map((d) => (
                  <td key={d} className={`border-b border-line-soft px-3 py-2.5 text-center ${r.samenvatting ? "bg-surface" : ""}`}>
                    <Bolletje cel={r.cellen[d]} />
                  </td>
                ))}
              </tr>
            ))}
            {runs && (
              <tr className="text-meta text-ink-muted">
                <td className="px-4 py-2.5 align-top">Runs</td>
                {dagen.map((d) => (
                  <td key={d} className="px-3 py-2.5 text-center align-top">
                    <RunsRegel runs={runs[d]} />
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function AnalyseStatus() {
  const [data, setData] = useState<StatusAntwoord | null>(null);
  const [fout, setFout] = useState<string | null>(null);

  const laad = useCallback(async () => {
    try {
      const res = await fetch("/api/marketing-analyse/status", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.fout ?? "Kon de status niet ophalen.");
      setData(json as StatusAntwoord);
      setFout(null);
    } catch (err) {
      setFout(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    laad();
  }, [laad]);

  if (fout) return <p className="rounded-card border border-orange bg-card px-3 py-2 text-sm text-orange-dark">{fout}</p>;
  if (!data) return <SkeletTabel rijen={6} kolommen={6} />;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center justify-between gap-4">
        <Legenda />
        <button
          type="button"
          onClick={laad}
          className="rounded-button border border-line px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-ink-muted hover:text-ink"
        >
          Vernieuwen
        </button>
      </div>

      {data.fouten.length > 0 && (
        <p className="rounded-card border border-orange bg-card px-3 py-2 text-sm text-orange-dark">
          Niet alles kon worden gelezen: {data.fouten.join(" · ")}
        </p>
      )}

      <Blok
        titel="Data elke nacht"
        uitleg="Elke nacht haalt het dashboard nieuwe data op: Syntec uit de sheet en advertenties, social en websites uit Windsor. Groen = gelukt en er kwam data binnen. Rood = mislukt, niets binnengehaald, of om 09:00 nog niet gedraaid. De bovenste regel is rood zodra één bron rood is."
        dagen={data.data.dagen}
        regels={data.data.regels}
        vandaag={data.vandaag}
        leeg="Geen ophaalacties gevonden."
        kolomKop="Bron"
        opzetAlsUitleg
      />
      <Blok
        titel="Analyses op zondag"
        uitleg="Zondag om 12:00, 17:30 en 23:00 kijkt een geplande taak welke analyses nog moeten en maakt ze, elk één keer. Is het limiet op, dan gaat de volgende run verder. Wat na de laatste run niet af is, wordt rood."
        dagen={data.zondag.dagen}
        regels={data.zondag.regels}
        runs={data.zondag.runs}
        vandaag={data.vandaag}
        leeg="Nog geen analysereeks gedraaid en voor de volgende zondag staat niets gepland."
      />
      <Blok
        titel="HRM-weekrapporten op maandag"
        uitleg="Maandag om 06:00 maakt een geplande taak HRM VDU en HRM PGZ, t/m de zondag ervoor."
        dagen={data.hrm.dagen}
        regels={data.hrm.regels}
        runs={data.hrm.runs}
        vandaag={data.vandaag}
        leeg="Nog geen HRM-run."
      />
      <Blok
        titel="Cijfers elke nacht"
        uitleg="Elke nacht worden de cijfers van de live campagne-analyses aangevuld met de dagen na de analyse (advertenties en GA4), zonder nieuwe analyse. Tekst en conclusie blijven van zondag."
        dagen={data.cijfers.dagen}
        regels={data.cijfers.regels}
        vandaag={data.vandaag}
        leeg="Nog geen nachtelijke cijferupdate."
      />
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Nieuwe campagnes zoeken</h2>
          <p className="mt-1 max-w-3xl text-sm text-ink-muted">
            Woensdag- en vrijdagochtend zoekt een geplande taak naar nieuwe live campagnes voor de balk Voorgestelde campagne analyses.
          </p>
        </div>
        <div className="overflow-x-auto rounded-panel border border-line bg-card">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-surface text-left text-label text-ink-muted">
                <th className="border-b border-line px-4 py-3 font-medium">Taak</th>
                {data.voorstellen.dagen.map((d) => (
                  <th key={d} className="w-28 border-b border-line px-3 py-3 text-center font-medium">
                    {dagKort(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-4 py-2.5 text-ink">Campagnevoorstellen</td>
                {data.voorstellen.dagen.map((d) => (
                  <td key={d} className="px-3 py-2.5 text-center">
                    <Bolletje cel={data.voorstellen.cellen[d]} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-meta text-ink-faint">Stand van {dagKort(data.vandaag)} {data.tijd}.</p>
    </div>
  );
}
