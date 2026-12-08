import type { SupabaseClient } from "@supabase/supabase-js";
import type { PdfTaak } from "@/lib/marketingAnalyse/pdfInhoud";
import { aiTaken, sorteerTaken, type MaTaak } from "@/lib/marketingAnalyse/taken";
import type { MaAnalyse } from "@/lib/marketingAnalyse/types";
import { haalTaakVerdeling } from "@/lib/taakverdeling/opslag";
import { toewijzing, type CampagneVoorVerdeling } from "@/lib/taakverdeling/regels";

/**
 * De takenlijst van een campagne voor de PDF (8 december 2026): dezelfde regels als het afsluitblok van
 * de samenvatting (`TakenLijst.tsx`), in dezelfde volgorde (`sorteerTaken`), met de naam die Taken
 * verdeling erbij zet zolang Wie leeg is. Alleen lezen, via de verbinding van de ingelogde gebruiker:
 * de PDF zet nooit iets in de lijst. Staat er nog niets in (niemand heeft de samenvatting geopend),
 * dan vallen we terug op de taken die de analyse voorstelt, net als de route dat zou doen.
 */

const SCHEMA = "dataloket";
const TABEL = "marketing_analyse_taken";
const KOLOMMEN = "id, taak, wie, deadline, bron, herkomst, toelichting, ai_versie, volgorde, aangemaakt_op, klaar_op, impact_rang";

interface Rij {
  id: string;
  taak: string;
  wie: string | null;
  deadline: string | null;
  bron: "ai" | "eigen";
  herkomst: string | null;
  toelichting: string | null;
  ai_versie: number | null;
  volgorde: number | null;
  aangemaakt_op: string;
  klaar_op: string | null;
  impact_rang: number | null;
}

export interface PdfTakenUitkomst {
  taken: PdfTaak[];
  /** De taken staan nog niet in de lijst: dit is wat de analyse voorstelt. */
  voorstel: boolean;
}

function campagneVoorVerdeling(analyse: MaAnalyse): CampagneVoorVerdeling {
  const b = analyse.briefing;
  return {
    naam: b.naam ?? "",
    merk: b.merk ?? null,
    bedrijven: b.bedrijven ?? (b.bedrijf ? [b.bedrijf] : []),
    opzetId: b.opzetId ?? null,
    omschrijving: b.omschrijving ?? null,
  };
}

export async function haalPdfTaken(supabase: SupabaseClient, analyse: MaAnalyse): Promise<PdfTakenUitkomst> {
  const [antwoord, verdeling] = await Promise.all([
    supabase
      .schema(SCHEMA)
      .from(TABEL)
      .select(KOLOMMEN)
      .eq("campagne_id", analyse.campagneId)
      .is("verwijderd_op", null)
      .order("aangemaakt_op")
      .order("volgorde"),
    haalTaakVerdeling(supabase).catch(() => null),
  ]);
  if (antwoord.error) throw new Error(antwoord.error.message);
  const campagne = campagneVoorVerdeling(analyse);
  const namen = new Map((verdeling?.personen ?? []).map((p) => [p.id, p.naam ?? "Onbekend"]));
  const auto = (t: { taak: string; toelichting: string | null; herkomst: string | null }): string[] =>
    verdeling
      ? toewijzing(verdeling.regels, campagne, t)
          .map((id) => namen.get(id))
          .filter((n): n is string => Boolean(n))
      : [];

  const rijen = (antwoord.data ?? []) as unknown as Rij[];
  if (rijen.length > 0) {
    const taken: MaTaak[] = rijen.map((r) => ({
      id: r.id,
      taak: r.taak,
      wie: r.wie ?? "",
      deadline: r.deadline,
      bron: r.bron,
      herkomst: r.herkomst,
      toelichting: r.toelichting,
      aiVersie: r.ai_versie,
      volgorde: r.volgorde ?? 0,
      aangemaaktOp: r.aangemaakt_op,
      klaar: r.klaar_op !== null,
      impactRang: r.impact_rang,
    }));
    return {
      voorstel: false,
      taken: sorteerTaken(taken).map((t) => ({
        taak: t.taak,
        toelichting: t.toelichting,
        herkomst: t.herkomst,
        wie: t.wie,
        autoWie: t.wie.trim() === "" ? auto(t) : [],
        deadline: t.deadline,
        klaar: t.klaar,
        bron: t.bron,
      })),
    };
  }

  const voorgesteld = aiTaken(analyse.resultaat, { rapportage: analyse.briefing.formulier === "rapportage" });
  return {
    voorstel: true,
    taken: voorgesteld.map((t) => ({
      taak: t.taak,
      toelichting: t.toelichting || null,
      herkomst: t.herkomst,
      wie: "",
      autoWie: auto({ taak: t.taak, toelichting: t.toelichting, herkomst: t.herkomst }),
      deadline: null,
      klaar: false,
      bron: "ai" as const,
    })),
  };
}
