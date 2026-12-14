import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import type { Client } from "pg";
import { berekenKostenUsd } from "@/lib/kosten";
import { getGebruiker } from "@/lib/auth";
import { metDienstVerbinding } from "@/lib/marketingAnalyse/notificatie";
import { normaliseerResultaat } from "@/lib/marketingAnalyse/rekenen";
import { aiTaken, taakSleutel, type MaTaak } from "@/lib/marketingAnalyse/taken";
import { ORDEN_MODEL, ordenMetClaude, type TeOrdenenTaak } from "@/lib/marketingAnalyse/takenOrdenen";

export const dynamic = "force-dynamic";

/**
 * Marketing analyse — de takenlijst op de samenvatting (migratie 0065, 2 december 2026).
 *
 * GET    ?campagne=…                                   → de taken; zet eerst de AI-taken van de nieuwste versie erin
 *                                                        (deadline 7 dagen later) en ordent de lijst één keer per versie
 *                                                        met Claude: dubbelingen eruit, op verwachte impact (migratie 0072)
 * POST   ?campagne=… { taak?, wie?, deadline?, toelichting? } → een eigen taak erbij (onderaan; met toelichting = idee uit Meer mogelijk)
 * PATCH  ?campagne=… { id, taak?, toelichting?, wie?, deadline?, klaar?, terugzetten? } → wijzigen, afvinken (migratie 0067), of een weggehaalde taak terugzetten
 * DELETE ?campagne=…&id=…                              → weghalen (een AI-taak komt dan niet terug)
 *
 * Iedere ingelogde collega mag alles: het is een gedeelde takenlijst. Schrijft via de dienstverbinding.
 * Elk antwoord geeft de hele lijst terug (`{ taken, verwijderd, nieuwsteVersie }`): `taken` zijn de open en afgevinkte
 * taken, `verwijderd` de weggehaalde (14 december 2026, op verzoek: het tabblad Verwijderd, nieuwste eerst).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TAAK = 600;
const MAX_WIE = 120;

interface Rij {
  id: string;
  taak: string;
  wie: string;
  deadline: string | null;
  bron: "ai" | "eigen";
  herkomst: string | null;
  toelichting: string | null;
  ai_versie: number | null;
  volgorde: number;
  aangemaakt_op: Date;
  klaar: boolean;
  klaar_op: Date | null;
  impact_rang: number | null;
  verwijderd_op: Date | null;
  dubbel: boolean;
}

function fout(tekst: string, status: number) {
  return NextResponse.json({ fout: tekst }, { status });
}

function campagneUit(request: Request): string | null {
  const c = new URL(request.url).searchParams.get("campagne") ?? "";
  return UUID.test(c) ? c : null;
}

async function nieuwsteVersie(client: Client, campagne: string): Promise<number | null> {
  const res = await client.query<{ versie: number | null }>(
    `select max(versie) as versie from dataloket.marketing_analyse_versies where campagne_id = $1`,
    [campagne],
  );
  return res.rows[0]?.versie ?? null;
}

/** De AI-taken van de nieuwste versie in de lijst zetten (één keer per versie) en onaangeroerde oudere laten vervallen. */
async function vulAan(client: Client, campagne: string): Promise<void> {
  const v = await client.query<{ id: string; versie: number; resultaat: unknown; briefing: { formulier?: string } | null }>(
    `select id, versie, resultaat, briefing from dataloket.marketing_analyse_versies
      where campagne_id = $1 order by versie desc limit 1`,
    [campagne],
  );
  const versie = v.rows[0];
  if (!versie) return;
  const al = await client.query<{ ai_sleutel: string }>(
    `select ai_sleutel from dataloket.marketing_analyse_taken where campagne_id = $1 and ai_versie = $2`,
    [campagne, versie.versie],
  );
  const bestaand = new Set(al.rows.map((r) => r.ai_sleutel));
  const resultaat = normaliseerResultaat(versie.resultaat);
  const taken = aiTaken(resultaat, { rapportage: versie.briefing?.formulier === "rapportage" });
  // Ontbreken er taken (een nieuwe versie, of de adviestabellen die er sinds 4 december 2026 bij horen), dan komen
  // die erbij; de rest blijft zoals hij is (ook weggehaalde taken komen niet terug). Daarna staat de volgorde weer goed.
  const nieuw = taken.filter((t) => !bestaand.has(`v${versie.versie}:${t.sleutel}`));
  if (nieuw.length > 0) {
    // Wat in het oude blok "Verbeteren en aanpassen" al was afgevinkt, is gedaan: dat komt er als weggehaald in.
    const klaar = new Set(
      bestaand.size > 0
        ? []
        : (
            await client.query<{ actie: string }>(`select actie from dataloket.marketing_analyse_acties_klaar where versie_id = $1`, [versie.id])
          ).rows.map((r) => r.actie),
    );
    await client.query("begin");
    try {
      for (const [i, t] of taken.entries()) {
        const sleutel = `v${versie.versie}:${t.sleutel}`;
        if (bestaand.has(sleutel)) {
          await client.query(`update dataloket.marketing_analyse_taken set volgorde = $3, impact_rang = $3 where campagne_id = $1 and ai_sleutel = $2`, [campagne, sleutel, i]);
          continue;
        }
        // Een AI-taak krijgt meteen een deadline: precies 7 dagen na het toevoegen (7 december 2026, op verzoek).
        await client.query(
          `insert into dataloket.marketing_analyse_taken
             (campagne_id, taak, bron, ai_sleutel, ai_versie, herkomst, toelichting, volgorde, impact_rang, verwijderd_op, deadline)
           values ($1, $2, 'ai', $3, $4, $5, $6, $7, $7, $8, (now() at time zone 'Europe/Amsterdam')::date + 7)
           on conflict (campagne_id, ai_sleutel) where ai_sleutel is not null do nothing`,
          [campagne, t.taak.slice(0, MAX_TAAK), sleutel, versie.versie, t.herkomst, (t.toelichting || "").slice(0, MAX_TAAK * 2) || null, i, klaar.has(t.sleutel) ? new Date() : null],
        );
      }
      // De terugvalvolgorde geldt nu voor de taken van deze versie; de rest zakt tot de ordening met Claude, die
      // hierna (opnieuw) draait omdat er iets bij kwam.
      await client.query(
        `update dataloket.marketing_analyse_taken set impact_rang = null
          where campagne_id = $1 and (ai_versie is distinct from $2)`,
        [campagne, versie.versie],
      );
      await client.query(`update dataloket.marketing_analyse_campagnes set taken_geordend_versie = null where id = $1`, [campagne]);
      await client.query("commit");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    }
  }
  // Wat iemand zelf weghaalde blijft staan, zodat het op het tabblad Verwijderd te zien en terug te zetten is
  // (14 december 2026); alleen onaangeroerde open taken en de dubbelingen die de ordening weghaalde vervallen.
  await client.query(
    `delete from dataloket.marketing_analyse_taken
      where campagne_id = $1 and bron = 'ai' and ai_versie < $2 and not aangepast
        and (verwijderd_op is null or dubbel_van is not null)`,
    [campagne, versie.versie],
  );
}

/**
 * Eén keer per versie de hele lijst laten ordenen door Claude (`takenOrdenen.ts`): dubbele AI-taken gaan weg (als
 * weggehaald, met `dubbel_van`, zodat ze niet terugkomen) en elke taak krijgt zijn plek op verwachte impact. Lukt het
 * niet (geen sleutel, een fout, een onbruikbaar antwoord), dan blijft de terugvalvolgorde staan en probeert het
 * volgende openen het opnieuw. Een kapotte ordening mag de takenlijst nooit laten omvallen.
 */
async function orden(client: Client, campagne: string, gebruiker: string): Promise<void> {
  const stand = await client.query<{ naam: string; doel: string | null; geordend: number | null; versie: number | null }>(
    `select c.naam, c.doel, c.taken_geordend_versie as geordend,
            (select max(versie) from dataloket.marketing_analyse_versies v where v.campagne_id = c.id) as versie
       from dataloket.marketing_analyse_campagnes c where c.id = $1`,
    [campagne],
  );
  const c = stand.rows[0];
  if (!c || c.versie === null || c.geordend === c.versie) return;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return;

  const rijen = (
    await client.query<{ id: string; taak: string; toelichting: string | null; herkomst: string | null; vast: boolean }>(
      `select id, taak, toelichting, herkomst, (bron = 'eigen' or aangepast or klaar_op is not null) as vast
         from dataloket.marketing_analyse_taken
        where campagne_id = $1 and verwijderd_op is null and btrim(taak) <> ''
        order by impact_rang nulls last, aangemaakt_op, volgorde`,
      [campagne],
    )
  ).rows;
  const taken: TeOrdenenTaak[] = rijen.map((r) => ({ id: r.id, taak: r.taak, toelichting: r.toelichting, herkomst: r.herkomst, vast: r.vast }));

  try {
    const { ordening, usage } = await ordenMetClaude(new Anthropic({ apiKey }), taken, { campagne: c.naam, doel: c.doel });
    if (usage) await logGebruik(client, usage, gebruiker);
    if (!ordening) return;
    await client.query("begin");
    try {
      for (const d of ordening.dubbel) {
        await client.query(
          `update dataloket.marketing_analyse_taken set verwijderd_op = now(), dubbel_van = $3, impact_rang = null
            where id = $1 and campagne_id = $2 and bron = 'ai' and not aangepast and klaar_op is null and verwijderd_op is null`,
          [d.id, campagne, d.van],
        );
      }
      for (const [i, id] of ordening.volgorde.entries()) {
        await client.query(`update dataloket.marketing_analyse_taken set impact_rang = $3 where id = $1 and campagne_id = $2`, [id, campagne, i]);
      }
      await client.query(`update dataloket.marketing_analyse_campagnes set taken_geordend_versie = $2 where id = $1`, [campagne, c.versie]);
      await client.query("commit");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    }
  } catch (err) {
    console.error("Takenlijst ordenen mislukt:", err instanceof Error ? err.message : err);
  }
}

/** De kosten van de ordening op het Kosten-tabblad (doel "takenlijst", migratie 0072). Mag nooit iets laten omvallen. */
async function logGebruik(client: Client, usage: Anthropic.Usage, gebruiker: string): Promise<void> {
  const tokens = {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    cacheSchrijfTokens: usage.cache_creation_input_tokens ?? 0,
    cacheLeesTokens: usage.cache_read_input_tokens ?? 0,
  };
  await client
    .query(
      `insert into dataloket.claude_gebruik (model, doel, gebruiker_id, input_tokens, output_tokens, cache_schrijf_tokens, cache_lees_tokens, kosten_usd)
       values ($1, 'takenlijst', $2, $3, $4, $5, $6, $7)`,
      [ORDEN_MODEL, gebruiker, tokens.inputTokens, tokens.outputTokens, tokens.cacheSchrijfTokens, tokens.cacheLeesTokens, berekenKostenUsd(ORDEN_MODEL, tokens)],
    )
    .catch(() => {});
}

async function leesTaken(
  client: Client,
  campagne: string,
): Promise<{ taken: MaTaak[]; verwijderd: MaTaak[]; nieuwsteVersie: number | null }> {
  const rijen = (
    await client.query<Rij>(
      `select id, taak, wie, to_char(deadline, 'YYYY-MM-DD') as deadline, bron, herkomst, toelichting, ai_versie, volgorde, aangemaakt_op,
              klaar_op is not null as klaar, klaar_op, impact_rang, verwijderd_op, dubbel_van is not null as dubbel
         from dataloket.marketing_analyse_taken
        where campagne_id = $1
        order by aangemaakt_op, volgorde`,
      [campagne],
    )
  ).rows;
  const naarTaak = (r: Rij): MaTaak => ({
    id: r.id,
    taak: r.taak,
    wie: r.wie,
    deadline: r.deadline,
    bron: r.bron,
    herkomst: r.herkomst,
    toelichting: r.toelichting,
    aiVersie: r.ai_versie,
    volgorde: r.volgorde,
    aangemaaktOp: r.aangemaakt_op.toISOString(),
    klaar: r.klaar,
    klaarOp: r.klaar_op ? r.klaar_op.toISOString() : null,
    impactRang: r.impact_rang,
    verwijderdOp: r.verwijderd_op ? r.verwijderd_op.toISOString() : null,
    dubbel: r.dubbel,
  });
  return {
    nieuwsteVersie: await nieuwsteVersie(client, campagne),
    taken: rijen.filter((r) => !r.verwijderd_op).map(naarTaak),
    // Een lege taak die weggehaald is, is geen taak: die staat niet op het tabblad Verwijderd.
    verwijderd: rijen
      .filter((r) => r.verwijderd_op && r.taak.trim() !== "")
      .sort((a, b) => b.verwijderd_op!.getTime() - a.verwijderd_op!.getTime())
      .map(naarTaak),
  };
}

type Velden = { taak?: string; wie?: string; deadline?: string | null; toelichting?: string; klaar?: boolean };

/** De velden uit een verzoek, gecontroleerd. `undefined` = niet meegestuurd. */
function velden(body: Record<string, unknown> | null): Velden | string {
  const uit: Velden = {};
  // Een lege toelichting is toegestaan: bij PATCH haalt die de toelichting weg, bij POST blijft hij leeg.
  if (body?.toelichting !== undefined) {
    if (typeof body.toelichting !== "string") return "toelichting moet tekst zijn.";
    uit.toelichting = body.toelichting.trim().slice(0, MAX_TAAK * 2);
  }
  if (body?.taak !== undefined) {
    if (typeof body.taak !== "string") return "taak moet tekst zijn.";
    uit.taak = body.taak.trim().slice(0, MAX_TAAK);
  }
  if (body?.wie !== undefined) {
    if (typeof body.wie !== "string") return "wie moet tekst zijn.";
    uit.wie = body.wie.trim().slice(0, MAX_WIE);
  }
  if (body?.klaar !== undefined) {
    if (typeof body.klaar !== "boolean") return "klaar moet true of false zijn.";
    uit.klaar = body.klaar;
  }
  if (body?.deadline !== undefined) {
    if (body.deadline === null || body.deadline === "") uit.deadline = null;
    else if (typeof body.deadline === "string" && DATUM.test(body.deadline) && !Number.isNaN(Date.parse(`${body.deadline}T00:00:00Z`)))
      uit.deadline = body.deadline;
    else return "deadline moet JJJJ-MM-DD zijn.";
  }
  return uit;
}

async function metCampagne(request: Request, werk: (client: Client, campagne: string, gebruiker: string) => Promise<Response | void>) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return fout("Niet ingelogd.", 401);
  const campagne = campagneUit(request);
  if (!campagne) return fout("campagne ontbreekt.", 400);
  try {
    return await metDienstVerbinding(async (client) => {
      const bestaat = await client.query(`select 1 from dataloket.marketing_analyse_campagnes where id = $1`, [campagne]);
      if (bestaat.rows.length === 0) return fout("Deze analyse bestaat niet.", 404);
      const antwoord = await werk(client, campagne, gebruiker.id);
      if (antwoord) return antwoord;
      return NextResponse.json(await leesTaken(client, campagne));
    });
  } catch (err) {
    return fout(err instanceof Error ? err.message : String(err), 500);
  }
}

export async function GET(request: Request) {
  return metCampagne(request, async (client, campagne, gebruiker) => {
    await vulAan(client, campagne);
    await orden(client, campagne, gebruiker);
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const v = velden(body);
  if (typeof v === "string") return fout(v, 400);
  return metCampagne(request, async (client, campagne, gebruiker) => {
    // Een idee uit "Meer mogelijk" dat al op de lijst staat (twee keer geklikt) komt er niet nog een keer bij.
    if (v.taak && v.toelichting) {
      const al = await client.query<{ taak: string }>(
        `select taak from dataloket.marketing_analyse_taken where campagne_id = $1 and verwijderd_op is null`,
        [campagne],
      );
      if (al.rows.some((r) => taakSleutel(r.taak) === taakSleutel(v.taak!))) return;
    }
    await client.query(
      `insert into dataloket.marketing_analyse_taken (campagne_id, taak, wie, deadline, bron, volgorde, aangemaakt_door, toelichting, herkomst)
       values ($1, $2, $3, $4, 'eigen',
               (select coalesce(max(volgorde), 0) + 1 from dataloket.marketing_analyse_taken where campagne_id = $1),
               $5, $6, $7)`,
      // Een idee uit "Meer mogelijk" houdt zijn toelichting en krijgt als herkomst "Meer mogelijk".
      [campagne, v.taak ?? "", v.wie ?? "", v.deadline ?? null, gebruiker, v.toelichting || null, v.toelichting ? "Meer mogelijk" : null],
    );
  });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  if (!id) return fout("id ontbreekt.", 400);
  const v = velden(body);
  if (typeof v === "string") return fout(v, 400);
  return metCampagne(request, async (client, campagne, gebruiker) => {
    if (body?.terugzetten === true) {
      await client.query(
        `update dataloket.marketing_analyse_taken set verwijderd_op = null, gewijzigd_door = $3, gewijzigd_op = now()
          where id = $1 and campagne_id = $2`,
        [id, campagne, gebruiker],
      );
      return;
    }
    const res = await client.query(
      `update dataloket.marketing_analyse_taken
          set taak = coalesce($3, taak),
              wie = coalesce($4, wie),
              toelichting = case when $9::boolean then nullif($10::text, '') else toelichting end,
              deadline = case when $5::boolean then $6::date else deadline end,
              klaar_op = case when $8::boolean is null then klaar_op when $8 then coalesce(klaar_op, now()) else null end,
              klaar_door = case when $8::boolean is null then klaar_door when $8 then coalesce(klaar_door, $7) else null end,
              aangepast = true,
              gewijzigd_door = $7,
              gewijzigd_op = now()
        where id = $1 and campagne_id = $2 and verwijderd_op is null`,
      [id, campagne, v.taak ?? null, v.wie ?? null, v.deadline !== undefined, v.deadline ?? null, gebruiker, v.klaar ?? null, v.toelichting !== undefined, v.toelichting ?? null],
    );
    if (res.rowCount === 0) return fout("Deze taak bestaat niet (meer).", 404);
  });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return fout("id ontbreekt.", 400);
  return metCampagne(request, async (client, campagne, gebruiker) => {
    await client.query(
      `update dataloket.marketing_analyse_taken set verwijderd_op = now(), gewijzigd_door = $3, gewijzigd_op = now()
        where id = $1 and campagne_id = $2`,
      [id, campagne, gebruiker],
    );
  });
}
