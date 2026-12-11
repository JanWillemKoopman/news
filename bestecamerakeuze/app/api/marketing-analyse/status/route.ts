import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { magBeperkteTabbladenZien } from "@/lib/beperkteTabbladen";
import { createClient } from "@/lib/supabase/server";
import { datumInNederland } from "@/lib/kpi2027/rekenen";
import { metVerbinding } from "@/lib/kanalen/bron";
import {
  cijferKleur,
  cijferUitleg,
  DATA_BRONNEN,
  dataKleur,
  dataUitleg,
  samenvattingKleur,
  dagenRond,
  plusDagen,
  reeksKleur,
  reeksUitleg,
  tijdInNederland,
  voorstelKleur,
  type CijferCel,
  type Kleur,
  type ReeksCel,
  type StatusAntwoord,
  type StatusCel,
  type StatusRegel,
  type StatusRun,
  type SyncRun,
} from "@/lib/marketingAnalyse/analyseStatus";

export const dynamic = "force-dynamic";

/**
 * De pagina Status (11 december 2026, op verzoek; alleen de eigenaar): per analyse en gepland moment grijs, groen of
 * rood. Leest de afvinklijst en de runs (`marketing_analyse_reeks`, `_reeks_runs`), de nachtelijke cijferupdate
 * (`marketing_analyse_cijferupdate_log`) en de zoekrondes van de campagnevoorstellen. Kleuren in
 * `lib/marketingAnalyse/analyseStatus.ts`.
 */

type Rij = Record<string, unknown>;

export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Log eerst in." }, { status: 401 });
  if (!magBeperkteTabbladenZien(gebruiker.email)) {
    return NextResponse.json({ fout: "Alleen voor de beheerder." }, { status: 403 });
  }

  const nu = new Date();
  const vandaag = datumInNederland(nu);
  const tijd = tijdInNederland(nu);
  const zondagen = dagenRond(vandaag, [7], 4);
  const maandagen = dagenRond(vandaag, [1], 4);
  const nachten = Array.from({ length: 8 }, (_, i) => plusDagen(vandaag, i - 6));
  const voorstelDagen = dagenRond(vandaag, [3, 5], 4);
  const volgendeZondag = zondagen[zondagen.length - 1];
  const fouten: string[] = [];

  const supabase = await createClient();
  const db = supabase.schema("dataloket");
  const vanaf = [zondagen[0], maandagen[0], nachten[0]].sort()[0];
  const [reeks, runs, log, rondes, campagnes, verwacht, syncs] = await Promise.all([
    db.from("marketing_analyse_reeks").select("reeks_datum, soort, campagne_id, naam, opzet, status, pogingen, fout, versie").gte("reeks_datum", vanaf),
    db.from("marketing_analyse_reeks_runs").select("reeks_datum, soort, moment, gestart_op, klaar_op, open_bij_start").gte("reeks_datum", vanaf).order("gestart_op"),
    db.from("marketing_analyse_cijferupdate_log").select("datum, campagne_id, status, tot, melding").gte("datum", nachten[0]),
    db.from("marketing_analyse_zoekrondes").select("gezocht_op").gte("gezocht_op", `${voorstelDagen[0]}T00:00:00Z`),
    db.from("marketing_analyse_campagnes").select("id, naam, opzet:opzet_id(naam)"),
    // Wat er de volgende zondag aan de beurt is (grijs), volgens dezelfde planning als de reeks.
    supabase.schema("dataloket").rpc("marketing_analyse_ronde", { p_datum: volgendeZondag }),
    // sync_runs is niet leesbaar voor ingelogde gebruikers (geen grant), dus via de leesverbinding, net als de
    // versheid op Kanalen en KPI's Syntec. Deze route is alleen voor de eigenaar.
    metVerbinding(async (client) => {
      const res = await client.query(
        `select bron, gestart_op, geeindigd_op, gelukt, rijen_geplaatst, fout
           from dataloket.sync_runs
          where bron = any($1) and gestart_op >= $2
          order by gestart_op`,
        [DATA_BRONNEN.map((b) => b.bron), `${plusDagen(nachten[0], -1)}T22:00:00Z`],
      );
      return { data: res.rows as Rij[], error: null as { message: string } | null };
    }).catch((e: unknown) => ({ data: null as Rij[] | null, error: { message: e instanceof Error ? e.message : String(e) } })),
  ]);
  for (const [naam, r] of Object.entries({ reeks, runs, log, rondes, campagnes, verwacht, syncs })) {
    if (r.error) fouten.push(`${naam}: ${r.error.message}`);
  }

  const campagneNaam = new Map<string, { naam: string; opzet: string | null }>();
  for (const c of (campagnes.data ?? []) as Rij[]) {
    const opzet = c.opzet as { naam?: string } | { naam?: string }[] | null;
    const opzetNaam = Array.isArray(opzet) ? (opzet[0]?.naam ?? null) : (opzet?.naam ?? null);
    campagneNaam.set(c.id as string, { naam: c.naam as string, opzet: opzetNaam });
  }

  // --- De analysereeks (zondag) en HRM (maandag) -------------------------------------------------------------
  function reeksDeel(soort: "zondag" | "hrm", dagen: string[], verwachtOpLaatste: Set<string>) {
    const regels = new Map<string, StatusRegel>();
    const cellen = new Map<string, ReeksCel>();
    for (const r of (reeks.data ?? []) as Rij[]) {
      if (r.soort !== soort) continue;
      const id = r.campagne_id as string;
      if (!regels.has(id)) regels.set(id, { id, naam: r.naam as string, opzet: (r.opzet as string) ?? null, cellen: {} });
      cellen.set(`${id}|${r.reeks_datum}`, {
        status: r.status as ReeksCel["status"],
        pogingen: Number(r.pogingen) || 0,
        fout: (r.fout as string) ?? null,
        versie: (r.versie as number) ?? null,
      });
    }
    for (const id of verwachtOpLaatste) {
      const c = campagneNaam.get(id);
      if (c && !regels.has(id)) regels.set(id, { id, naam: c.naam, opzet: c.opzet, cellen: {} });
    }
    for (const regel of regels.values()) {
      for (const d of dagen) {
        const cel = cellen.get(`${regel.id}|${d}`) ?? null;
        const laatste = d === dagen[dagen.length - 1];
        const verwachtHier = laatste ? verwachtOpLaatste.has(regel.id) : false;
        let kleur = reeksKleur(cel, d, soort, vandaag, tijd);
        if (!cel && laatste && !verwachtHier) kleur = null;
        regel.cellen[d] = { kleur, uitleg: reeksUitleg(cel, kleur, verwachtHier) };
      }
    }
    const runsPerDag: Record<string, StatusRun[]> = {};
    for (const r of (runs.data ?? []) as Rij[]) {
      if (r.soort !== soort) continue;
      (runsPerDag[r.reeks_datum as string] ??= []).push({
        moment: r.moment as string,
        gestartOp: r.gestart_op as string,
        klaarOp: (r.klaar_op as string) ?? null,
        openBijStart: Number(r.open_bij_start) || 0,
      });
    }
    return { dagen, runs: runsPerDag, regels: [...regels.values()].sort((a, b) => a.naam.localeCompare(b.naam, "nl")) };
  }

  const verwachtZondag = new Set<string>();
  const verwachtHrm = new Set<string>();
  for (const r of (verwacht.data ?? []) as Rij[]) {
    const opzet = r.opzet as string;
    if (opzet === "HRM VDU" || opzet === "HRM PGZ") {
      if (r.planning !== "uit") verwachtHrm.add(r.campagne_id as string);
    } else if (r.aan_de_beurt) {
      verwachtZondag.add(r.campagne_id as string);
    }
  }

  // --- De nachtelijke cijferupdate ---------------------------------------------------------------------------
  const cijferRegels = new Map<string, StatusRegel>();
  const cijferCellen = new Map<string, CijferCel>();
  for (const r of (log.data ?? []) as Rij[]) {
    const id = r.campagne_id as string;
    const c = campagneNaam.get(id);
    if (!cijferRegels.has(id)) cijferRegels.set(id, { id, naam: c?.naam ?? "Onbekende campagne", opzet: c?.opzet ?? null, cellen: {} });
    cijferCellen.set(`${id}|${r.datum}`, { status: r.status as CijferCel["status"], tot: (r.tot as string) ?? null, melding: (r.melding as string) ?? null });
  }
  for (const regel of cijferRegels.values()) {
    for (const d of nachten) {
      const cel = cijferCellen.get(`${regel.id}|${d}`) ?? null;
      const kleur = cijferKleur(cel, d, vandaag, tijd);
      regel.cellen[d] = { kleur, uitleg: cijferUitleg(cel, kleur) };
    }
  }

  // --- Data elke nacht (sync_runs) ----------------------------------------------------------------------------
  const runsPerBronDag = new Map<string, SyncRun[]>();
  for (const r of syncs.data ?? []) {
    const gestart = new Date(r.gestart_op as string | Date).toISOString();
    const dag = datumInNederland(new Date(gestart));
    const sleutel = `${r.bron}|${dag}`;
    if (!runsPerBronDag.has(sleutel)) runsPerBronDag.set(sleutel, []);
    runsPerBronDag.get(sleutel)!.push({
      gestartOp: gestart,
      geeindigdOp: r.geeindigd_op ? new Date(r.geeindigd_op as string | Date).toISOString() : null,
      gelukt: (r.gelukt as boolean | null) ?? null,
      rijen: r.rijen_geplaatst === null || r.rijen_geplaatst === undefined ? null : Number(r.rijen_geplaatst),
      fout: (r.fout as string) ?? null,
    });
  }
  const dataRegels: StatusRegel[] = DATA_BRONNEN.map((b) => ({ id: b.bron, naam: b.naam, opzet: b.uitleg, cellen: {} }));
  const alles: StatusRegel = { id: "alles", naam: "Alle data", opzet: null, cellen: {}, samenvatting: true };
  for (const d of nachten) {
    const kleuren: (Kleur | null)[] = [];
    const rood: string[] = [];
    DATA_BRONNEN.forEach((b, i) => {
      const lijst = runsPerBronDag.get(`${b.bron}|${d}`) ?? [];
      const kleur = dataKleur(lijst, d, vandaag, tijd, nu, b.vanaf);
      kleuren.push(kleur);
      if (kleur === "rood") rood.push(b.naam);
      dataRegels[i].cellen[d] = { kleur, uitleg: dataUitleg(lijst, kleur, nu) };
    });
    const kleur = samenvattingKleur(kleuren);
    alles.cellen[d] = {
      kleur,
      uitleg: kleur === "groen" ? "Alle data is goed aangevuld." : kleur === "rood" ? `Niet gelukt: ${rood.join(", ")}.` : "Nog niet alles binnen (gepland of bezig).",
    };
  }

  // --- Campagnevoorstellen -----------------------------------------------------------------------------------
  const gezocht = new Set(((rondes.data ?? []) as Rij[]).map((r) => datumInNederland(new Date(r.gezocht_op as string))));
  const voorstelCellen: Record<string, StatusCel> = {};
  for (const d of voorstelDagen) {
    const kleur = voorstelKleur(gezocht.has(d), d, vandaag, tijd);
    voorstelCellen[d] = {
      kleur,
      uitleg: kleur === "groen" ? "Gezocht naar nieuwe campagnes." : kleur === "grijs" ? "Gepland." : "Geen zoekronde opgeslagen.",
    };
  }

  const antwoord: StatusAntwoord = {
    vandaag,
    tijd,
    zondag: reeksDeel("zondag", zondagen, verwachtZondag),
    hrm: reeksDeel("hrm", maandagen, verwachtHrm),
    cijfers: { dagen: nachten, regels: [...cijferRegels.values()].sort((a, b) => a.naam.localeCompare(b.naam, "nl")) },
    data: { dagen: nachten, regels: [alles, ...dataRegels] },
    voorstellen: { dagen: voorstelDagen, cellen: voorstelCellen },
    fouten,
  };
  return NextResponse.json(antwoord, { headers: { "Cache-Control": "no-store" } });
}
