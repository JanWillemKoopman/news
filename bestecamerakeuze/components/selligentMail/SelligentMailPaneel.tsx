"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Inlogprompt from "@/components/Inlogprompt";
import { SkeletKaarten, SkeletTabel } from "@/components/Skelet";
import {
  filterRijen,
  perMail,
  perTijdvak,
  perWeekdag,
  plusDagen,
  soortenVan,
  telOp,
  vorigePeriode,
  type Korrel,
  type MailFilter,
  type Periode,
  type Soort,
} from "@/lib/selligentMail/berekening";
import type { MailRij } from "@/lib/selligentMail/data";
import MailFilterBalk, { type PeriodeId } from "./MailFilterBalk";
import MailFunnelEnDag from "./MailFunnelEnDag";
import MailKerncijfers from "./MailKerncijfers";
import MailTabel from "./MailTabel";
import MailTijdGrafiek from "./MailTijdGrafiek";
import { kortDatum, langDatum, type StatistiekId } from "./opmaak";

/**
 * Tools → Selligent mail: de resultaten van alle verzonden e-mails, voor de e-mailmarketeer.
 *
 * Bron is `output/autoline/dashboard.csv` op dezelfde Azure Blob Storage als Selligent
 * database, rechtstreeks opgehaald met dezelfde sleutel (`lib/selligentMail/bron.ts`). Eén
 * rij per mail per verzenddag. Het bestand is klein en zonder persoonsgegevens, dus de
 * route stuurt alle rijen en deze pagina rekent zelf; elke filterklik is direct.
 *
 * Volgorde op het scherm: filters, kerncijfers met het verschil met de vorige periode, de
 * weekgrafiek (volume en resultaat), funnel en verzenddag, en de tabel per mail. Van groot
 * naar klein: eerst hoe het gaat, dan wanneer, dan welke mail.
 */

interface Antwoord {
  rijen?: MailRij[];
  overgeslagen?: number;
  bestand?: { pad: string; bytes: number; gewijzigdOp: string | null };
  fout?: string;
}

function periodeVoor(id: Exclude<PeriodeId, "eigen">, min: string, max: string): Periode {
  const terug = (maanden: number) => {
    const d = new Date(`${max}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - maanden);
    return plusDagen(d.toISOString().slice(0, 10), 1);
  };
  const van =
    id === "4w"
      ? plusDagen(max, -27)
      : id === "3m"
        ? terug(3)
        : id === "6m"
          ? terug(6)
          : id === "jaar"
            ? `${max.slice(0, 4)}-01-01`
            : min;
  return { van: van < min && id !== "jaar" ? min : van, tot: max };
}

export default function SelligentMailPaneel({ ingelogd }: { ingelogd: boolean }) {
  const [rijen, setRijen] = useState<MailRij[] | null>(null);
  const [bestand, setBestand] = useState<Antwoord["bestand"] | null>(null);
  const [overgeslagen, setOvergeslagen] = useState(0);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  const [periodeId, setPeriodeId] = useState<PeriodeId>("3m");
  const [eigen, setEigen] = useState<Periode | null>(null);
  const [mails, setMails] = useState<string[]>([]);
  const [campagnes, setCampagnes] = useState<string[]>([]);
  const [soort, setSoort] = useState<Soort | "alle">("alle");
  const [metTests, setMetTests] = useState(false);
  const [lijn, setLijn] = useState<StatistiekId>("ctr");
  // De grafiek staat standaard per maand; dag en week kies je rechtsboven in de grafiek.
  const [korrel, setKorrel] = useState<Korrel>("maand");
  const boven = useRef<HTMLDivElement>(null);

  const haal = useCallback(async (vers: boolean) => {
    setBezig(true);
    try {
      const res = await fetch(`/api/selligent-mail${vers ? "?vers=1" : ""}`, { cache: "no-store" });
      const data = (await res.json()) as Antwoord;
      if (!res.ok || !data.rijen) throw new Error(data.fout ?? `Mislukt (${res.status}).`);
      setRijen(data.rijen);
      setBestand(data.bestand ?? null);
      setOvergeslagen(data.overgeslagen ?? 0);
      setFout(null);
    } catch (err) {
      setFout(err instanceof Error ? err.message : String(err));
    } finally {
      setBezig(false);
    }
  }, []);

  useEffect(() => {
    if (ingelogd) void haal(false);
  }, [ingelogd, haal]);

  const soorten = useMemo(() => soortenVan(rijen ?? []), [rijen]);

  const [minDatum, maxDatum] = useMemo(() => {
    if (!rijen?.length) return ["", ""];
    let min = rijen[0].datum;
    let max = rijen[0].datum;
    for (const r of rijen) {
      if (r.datum < min) min = r.datum;
      if (r.datum > max) max = r.datum;
    }
    return [min, max];
  }, [rijen]);

  const periode: Periode | null = useMemo(() => {
    if (!maxDatum) return null;
    if (periodeId === "eigen" && eigen) return eigen;
    return periodeVoor(periodeId === "eigen" ? "3m" : periodeId, minDatum, maxDatum);
  }, [periodeId, eigen, minDatum, maxDatum]);

  const filter: MailFilter = useMemo(
    () => ({
      periode,
      mails,
      campagnes,
      soorten: soort === "alle" ? [] : [soort],
      metTests,
    }),
    [periode, mails, campagnes, soort, metTests],
  );

  const berekend = useMemo(() => {
    if (!rijen || !periode) return null;
    const selectie = filterRijen(rijen, filter, soorten);
    const totaal = telOp(selectie);

    // Vergelijken met de even lange periode ervoor, met dezelfde filters. Bij "Alles" of
    // als er toen niets verzonden is, valt er niets te vergelijken.
    const vorige = periodeId === "alles" ? null : vorigePeriode(periode);
    const vorigeRijen = vorige ? filterRijen(rijen, filter, soorten, vorige) : [];
    const vorigeTotaal = vorigeRijen.length ? telOp(vorigeRijen) : null;

    // De keuzelijsten tonen wat er met de ándere filters nog te kiezen is.
    const opties = (zonder: Partial<MailFilter>) => filterRijen(rijen, { ...filter, ...zonder }, soorten);
    const mailOpties = [...new Set(opties({ mails: [] }).map((r) => r.mail))].sort((a, b) =>
      a.localeCompare(b, "nl"),
    );
    const campagneOpties = [
      ...new Set(opties({ campagnes: [] }).map((r) => r.campagne).filter((c) => c.trim())),
    ].sort((a, b) => a.localeCompare(b, "nl"));

    return {
      selectie,
      totaal,
      vorige,
      vorigeTotaal: vorigeTotaal && vorigeTotaal.verzonden > 0 ? vorigeTotaal : null,
      punten: perTijdvak(selectie, periode, korrel),
      dagen: perWeekdag(selectie),
      perMail: perMail(selectie, soorten),
      mailOpties: [...new Set([...mailOpties, ...mails])],
      campagneOpties: [...new Set([...campagneOpties, ...campagnes])],
    };
  }, [rijen, periode, periodeId, filter, soorten, mails, campagnes, korrel]);

  if (!ingelogd) return <Inlogprompt tekst="Selligent mail staat achter de inlog." />;

  if (!rijen) {
    return fout ? (
      <p className="rounded-panel border border-line bg-surface-tint px-5 py-4 text-sm text-negative">{fout}</p>
    ) : (
      <div className="flex flex-col gap-6">
        <SkeletKaarten />
        <SkeletTabel />
      </div>
    );
  }

  const bijgewerkt = bestand?.gewijzigdOp
    ? `Bijgewerkt ${new Date(bestand.gewijzigdOp).toLocaleString("nl-NL", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })}`
    : null;

  return (
    <div ref={boven} className="flex scroll-mt-6 flex-col gap-6">
      <MailFilterBalk
        periode={periodeId}
        van={periode?.van ?? ""}
        tot={periode?.tot ?? ""}
        onPeriode={(id) => {
          setPeriodeId(id);
          setEigen(null);
        }}
        onEigen={(van, tot) => {
          setPeriodeId("eigen");
          setEigen({ van, tot });
        }}
        minDatum={minDatum}
        maxDatum={maxDatum}
        mails={berekend?.mailOpties ?? []}
        gekozenMails={mails}
        onMails={setMails}
        campagnes={berekend?.campagneOpties ?? []}
        gekozenCampagnes={campagnes}
        onCampagnes={setCampagnes}
        soort={soort}
        onSoort={setSoort}
        metTests={metTests}
        onTests={setMetTests}
        onWis={() => {
          setMails([]);
          setCampagnes([]);
          setSoort("alle");
          setMetTests(false);
        }}
        aantalMails={berekend?.perMail.length ?? 0}
        bijgewerkt={bijgewerkt}
        onVerversen={() => void haal(true)}
        bezig={bezig}
      />

      {fout && (
        <p className="rounded-panel border border-line bg-surface-tint px-5 py-4 text-sm text-negative">{fout}</p>
      )}

      {berekend && (
        <>
          <MailKerncijfers
            nu={berekend.totaal}
            vorige={berekend.vorigeTotaal}
            gekozen={lijn}
            onKies={setLijn}
            vorigeLabel={
              berekend.vorige
                ? `${kortDatum(berekend.vorige.van)} – ${kortDatum(berekend.vorige.tot)}`
                : "vorige periode"
            }
          />
          <MailTijdGrafiek punten={berekend.punten} korrel={korrel} onKorrel={setKorrel} lijn={lijn} />
          <MailFunnelEnDag totaal={berekend.totaal} dagen={berekend.dagen} />
          <MailTabel
            regels={berekend.perMail}
            totaal={berekend.totaal}
            gekozen={mails}
            onKiesMail={(m) => {
              setMails((huidig) => (huidig.length === 1 && huidig[0] === m ? [] : [m]));
              // De tabel staat onderaan; de cijfers van die mail staan bovenaan.
              boven.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </>
      )}

      <p className="text-meta text-ink-faint">
        Bron: <code>{bestand?.pad ?? "output/autoline/dashboard.csv"}</code> op Azure, rechtstreeks
        uit de Selligent-export ({minDatum && langDatum(minDatum)} t/m {maxDatum && langDatum(maxDatum)}).
        Alle opens en klikken tellen bij de dag waarop de mail verzonden is.
        {overgeslagen > 0 && ` ${overgeslagen} onleesbare regels zijn overgeslagen.`}
      </p>
    </div>
  );
}
