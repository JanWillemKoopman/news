import { NextResponse } from "next/server";
import type { Client } from "pg";
import { getGebruiker } from "@/lib/auth";
import { metDienstVerbinding } from "@/lib/marketingAnalyse/notificatie";
import { normaliseerResultaat } from "@/lib/marketingAnalyse/rekenen";
import { aiTaken, type MaTaak } from "@/lib/marketingAnalyse/taken";

export const dynamic = "force-dynamic";

/**
 * Marketing analyse — de takenlijst op de samenvatting (migratie 0065, 2 december 2026).
 *
 * GET    ?campagne=…                                   → de taken; zet eerst de AI-taken van de nieuwste versie erin
 * POST   ?campagne=… { taak?, wie?, deadline?, toelichting? } → een eigen taak erbij (onderaan; met toelichting = idee uit Meer mogelijk)
 * PATCH  ?campagne=… { id, taak?, toelichting?, wie?, deadline?, klaar?, terugzetten? } → wijzigen, afvinken (migratie 0067), of een weggehaalde taak terugzetten
 * DELETE ?campagne=…&id=…                              → weghalen (een AI-taak komt dan niet terug)
 *
 * Iedere ingelogde collega mag alles: het is een gedeelde takenlijst. Schrijft via de dienstverbinding.
 * Elk antwoord geeft de hele lijst terug (`{ taken, nieuwsteVersie }`).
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
          await client.query(`update dataloket.marketing_analyse_taken set volgorde = $3 where campagne_id = $1 and ai_sleutel = $2`, [campagne, sleutel, i]);
          continue;
        }
        await client.query(
          `insert into dataloket.marketing_analyse_taken
             (campagne_id, taak, bron, ai_sleutel, ai_versie, herkomst, toelichting, volgorde, verwijderd_op)
           values ($1, $2, 'ai', $3, $4, $5, $6, $7, $8)
           on conflict (campagne_id, ai_sleutel) where ai_sleutel is not null do nothing`,
          [campagne, t.taak.slice(0, MAX_TAAK), sleutel, versie.versie, t.herkomst, (t.toelichting || "").slice(0, MAX_TAAK * 2) || null, i, klaar.has(t.sleutel) ? new Date() : null],
        );
      }
      await client.query("commit");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      throw err;
    }
  }
  await client.query(
    `delete from dataloket.marketing_analyse_taken
      where campagne_id = $1 and bron = 'ai' and ai_versie < $2 and not aangepast`,
    [campagne, versie.versie],
  );
}

async function leesTaken(client: Client, campagne: string): Promise<{ taken: MaTaak[]; nieuwsteVersie: number | null }> {
  const rijen = (
    await client.query<Rij>(
      `select id, taak, wie, to_char(deadline, 'YYYY-MM-DD') as deadline, bron, herkomst, toelichting, ai_versie, volgorde, aangemaakt_op, klaar_op is not null as klaar
         from dataloket.marketing_analyse_taken
        where campagne_id = $1 and verwijderd_op is null
        order by aangemaakt_op, volgorde`,
      [campagne],
    )
  ).rows;
  return {
    nieuwsteVersie: await nieuwsteVersie(client, campagne),
    taken: rijen.map((r) => ({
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
    })),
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
  return metCampagne(request, async (client, campagne) => {
    await vulAan(client, campagne);
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const v = velden(body);
  if (typeof v === "string") return fout(v, 400);
  return metCampagne(request, async (client, campagne, gebruiker) => {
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
