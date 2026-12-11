import { Client } from "pg";
import { datumInNederland } from "@/lib/kpi2027/rekenen";
import { eisVerbindingssnaar } from "@/lib/verbindingssnaar";
import { getal, haalOp, isWindsorGeconfigureerd, tekst, type WindsorFilter } from "@/lib/windsor/api";
import {
  AD_BRONNEN,
  afbakeningUit,
  deltaPeriode,
  heeftAds,
  heeftGa4,
  minDatum,
  pasDeltaToe,
  plusDagen,
  type AdBron,
  type AdDagRij,
  type Afbakening,
  type Delta,
  type Ga4EventRij,
  type Ga4SessieRij,
  type Weekcijfer,
} from "./cijferUpdate";
import type { Herkenning, MaKerncijfers } from "./types";

/**
 * De nachtelijke cijferupdate (cron `/api/marketing-analyse/cijfers-bijwerken`, elke nacht na de advertentiesync): per
 * live Campagne analyse de cijfers van de laatste analyse plus de dagen erna. Rekenwerk en afbakening in
 * `cijferUpdate.ts`; dit bestand haalt op en schrijft weg.
 *
 * - **Advertenties** uit `windsor_advertenties` (de nachtelijke sync), t/m de laatste dag die daar per bron staat.
 * - **GA4** rechtstreeks bij Windsor: de tabel met landingspagina's bewaart maar 5 dagen.
 * - Een fout bij één campagne laat de andere staan. GA4 mislukt → alleen de advertenties (status `deels`).
 * - **Live** = Campagne analyse, planning niet Uit, met een analyse, gestart, en einddatum leeg of hoogstens 7 dagen
 *   geleden (zo komen de laatste dagen nog bij de cijfers tot de eindevaluatie op zondag).
 */

interface LiveRegel {
  campagne_id: string;
  naam: string;
  einddatum: string | null;
  versie_id: string;
  periode_tot: string | null;
  kerncijfers: MaKerncijfers | null;
  herkenning: Herkenning[] | null;
  weekcijfers: Weekcijfer[] | null;
}

export interface CijferUpdateUitkomst {
  ok: boolean;
  datum: string;
  campagnes: { naam: string; status: string; tot?: string | null; melding?: string }[];
  duurMs: number;
}

const tekstDatum = (x: unknown): string | null => {
  if (x instanceof Date) return datumInNederland(x);
  return typeof x === "string" ? x.slice(0, 10) : null;
};

async function leesLive(client: Client, gisteren: string): Promise<LiveRegel[]> {
  const r = await client.query(
    `select c.id as campagne_id, c.naam, c.einddatum::text as einddatum, v.id as versie_id, v.periode_tot::text as periode_tot,
            v.kerncijfers, v.resultaat->'herkenning' as herkenning, v.resultaat->'weekcijfers' as weekcijfers
       from dataloket.marketing_analyse_campagnes c
       join dataloket.marketing_analyse_opzetten o on o.id = c.opzet_id
       join lateral (select * from dataloket.marketing_analyse_versies v
                      where v.campagne_id = c.id order by v.versie desc limit 1) v on true
      where o.formulier = 'campagne'
        and c.planning <> 'uit'
        and (c.startdatum is null or c.startdatum <= $1::date)
        and (c.einddatum is null or c.einddatum >= $1::date - 7)
      order by c.naam`,
    [gisteren],
  );
  return r.rows.map((x) => ({
    ...x,
    einddatum: tekstDatum(x.einddatum),
    periode_tot: tekstDatum(x.periode_tot),
    herkenning: Array.isArray(x.herkenning) ? x.herkenning : null,
    weekcijfers: Array.isArray(x.weekcijfers) ? x.weekcijfers : null,
  }));
}

/** Tot welke dag de nachtelijke advertentiesync per bron data heeft. */
async function adsTot(client: Client): Promise<Partial<Record<AdBron, string>>> {
  const r = await client.query(
    `select bron, max(datum)::text as tot from dataloket.windsor_advertenties
      where datum >= current_date - 30 group by bron`,
  );
  const uit: Partial<Record<AdBron, string>> = {};
  for (const x of r.rows) if (AD_BRONNEN.includes(x.bron)) uit[x.bron as AdBron] = x.tot;
  return uit;
}

async function haalAdsDelta(client: Client, a: Afbakening, van: string, tot: string): Promise<AdDagRij[]> {
  const params: unknown[] = [van, tot];
  const delen: string[] = [];
  for (const b of AD_BRONNEN) {
    const camp = a.ads.campagnes[b];
    const adv = a.ads.advertenties[b];
    if (!camp.length && !adv.length) continue;
    params.push(b, camp, adv, a.ads.uitgesloten[b]);
    const i = params.length;
    delen.push(
      `(bron = $${i - 3} and (campagne_id = any($${i - 2}::text[]) or advertentie_id = any($${i - 1}::text[]))
         and not (advertentie_id = any($${i}::text[])))`,
    );
  }
  if (!delen.length) return [];
  const r = await client.query(
    `select bron, datum::text as datum, sum(uitgaven)::float8 as kosten, sum(vertoningen)::float8 as vertoningen,
            sum(case when bron = 'meta' then link_klikken else klikken end)::float8 as klikken
       from dataloket.windsor_advertenties
      where datum between $1::date and $2::date and (${delen.join(" or ")})
      group by bron, datum`,
    params,
  );
  return r.rows.map((x) => ({
    bron: x.bron as AdBron,
    datum: x.datum,
    kosten: Number(x.kosten) || 0,
    vertoningen: Number(x.vertoningen) || 0,
    klikken: Number(x.klikken) || 0,
  }));
}

function paginaFilter(paginas: string[]): WindsorFilter {
  const f: WindsorFilter = [];
  paginas.forEach((p, i) => {
    if (i > 0) f.push("or");
    f.push(["landing_page", "eq", p]);
  });
  return f;
}

const windsorDatum = (x: unknown): string | null => {
  const t = tekst(x)?.replace(/\D/g, "");
  return t && t.length >= 8 ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` : null;
};

async function haalGa4Delta(a: Afbakening, van: string, tot: string): Promise<{ sessies: Ga4SessieRij[]; events: Ga4EventRij[] }> {
  const sessies: Ga4SessieRij[] = [];
  const events: Ga4EventRij[] = [];
  for (const [property, paginas] of Object.entries(a.paginas)) {
    if (!paginas.length) continue;
    const filter = paginaFilter(paginas);
    const [s, e] = await Promise.all([
      haalOp("googleanalytics4", ["date", "landing_page", "sessions"], van, tot, filter, [property]),
      a.leadsAlle.length
        ? haalOp("googleanalytics4", ["date", "landing_page", "event_name", "event_count"], van, tot, filter, [property])
        : Promise.resolve([]),
    ]);
    for (const r of s) {
      const d = windsorDatum(r.date);
      if (d) sessies.push({ datum: d, sessies: getal(r.sessions) ?? 0 });
    }
    for (const r of e) {
      const d = windsorDatum(r.date);
      const naam = tekst(r.event_name);
      if (d && naam) events.push({ datum: d, event: naam, aantal: getal(r.event_count) ?? 0 });
    }
  }
  return { sessies, events };
}

export async function werkCijfersBij(opties: { nu?: Date } = {}): Promise<CijferUpdateUitkomst> {
  const start = Date.now();
  const connectionString = process.env.SYNC_DATABASE_URL;
  if (!connectionString) throw new Error("SYNC_DATABASE_URL ontbreekt.");
  eisVerbindingssnaar(connectionString, "SYNC_DATABASE_URL");

  const nu = opties.nu ?? new Date();
  const vandaag = datumInNederland(nu);
  const gisteren = plusDagen(vandaag, -1);
  const windsor = isWindsorGeconfigureerd();

  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const uitkomst: CijferUpdateUitkomst["campagnes"] = [];
  try {
    const run = await client.query<{ id: string }>(`insert into dataloket.sync_runs (bron) values ('ma-cijferupdate') returning id`);
    const live = await leesLive(client, gisteren);
    const adsDataTot = await adsTot(client);

    for (const c of live) {
      const log = async (status: string, tot: string | null, melding?: string) => {
        uitkomst.push({ naam: c.naam, status, tot, melding });
        await client.query(
          `insert into dataloket.marketing_analyse_cijferupdate_log (datum, campagne_id, status, tot, melding, bijgewerkt_op)
           values ($1, $2, $3, $4, $5, now())
           on conflict (datum, campagne_id) do update
             set status = excluded.status, tot = excluded.tot, melding = excluded.melding, bijgewerkt_op = now()`,
          [vandaag, c.campagne_id, status, tot, melding ? melding.slice(0, 1000) : null],
        );
      };

      try {
        if (!c.periode_tot) {
          await log("mislukt", null, "De laatste analyse heeft geen periode.");
          continue;
        }
        const afbakening = afbakeningUit(c.herkenning, c.kerncijfers);
        const metAds = heeftAds(afbakening);
        const metGa4 = heeftGa4(afbakening);
        if (!metAds && !metGa4) {
          await log("mislukt", null, "De Dataverantwoording van de analyse heeft geen campagnes of pagina's met een sleutel.");
          continue;
        }

        // Advertenties tellen t/m de laatste dag die de sync voor elke gebruikte bron heeft.
        const gebruikteBronnen = AD_BRONNEN.filter(
          (b) => afbakening.ads.campagnes[b].length > 0 || afbakening.ads.advertenties[b].length > 0,
        );
        // Een bron zonder rijen in de laatste 30 dagen (niets uitgegeven) remt niet.
        const syncTot = metAds ? minDatum(...gebruikteBronnen.map((b) => adsDataTot[b])) : null;
        const periode = deltaPeriode(c.periode_tot, minDatum(gisteren, syncTot) ?? gisteren, c.einddatum);
        if (!periode) {
          await client.query(`delete from dataloket.marketing_analyse_cijferupdates where campagne_id = $1`, [c.campagne_id]);
          await log("niet-nodig", c.periode_tot, "De analyse is al bij.");
          continue;
        }

        const delta: Delta = {};
        const meldingen: string[] = [];
        let status = "klaar";
        if (metAds) delta.ads = await haalAdsDelta(client, afbakening, periode.van, periode.tot);
        if (metGa4) {
          if (!windsor) {
            status = "deels";
            meldingen.push("GA4 niet bijgewerkt: WINDSOR_API_KEY ontbreekt.");
          } else {
            try {
              delta.ga4 = await haalGa4Delta(afbakening, periode.van, periode.tot);
            } catch (err) {
              status = "deels";
              meldingen.push(`GA4 niet bijgewerkt: ${err instanceof Error ? err.message : String(err)}`);
            }
          }
        }

        const { kerncijfers, weekcijfers } = pasDeltaToe(c.kerncijfers ?? {}, c.weekcijfers, afbakening, delta);
        const bronnen = {
          advertenties: metAds ? { tot: periode.tot } : null,
          ga4: metGa4 ? (delta.ga4 ? { tot: periode.tot } : null) : null,
        };
        await client.query(
          `insert into dataloket.marketing_analyse_cijferupdates
             (campagne_id, versie_id, basis_tot, tot, kerncijfers, weekcijfers, bronnen, bijgewerkt_op)
           values ($1, $2, $3, $4, $5, $6, $7, now())
           on conflict (campagne_id) do update set versie_id = excluded.versie_id, basis_tot = excluded.basis_tot,
             tot = excluded.tot, kerncijfers = excluded.kerncijfers, weekcijfers = excluded.weekcijfers,
             bronnen = excluded.bronnen, bijgewerkt_op = now()`,
          [
            c.campagne_id,
            c.versie_id,
            c.periode_tot,
            periode.tot,
            JSON.stringify(kerncijfers),
            weekcijfers ? JSON.stringify(weekcijfers) : null,
            JSON.stringify(bronnen),
          ],
        );
        await log(status, periode.tot, meldingen.join(" ") || undefined);
      } catch (err) {
        await log("mislukt", null, err instanceof Error ? err.message : String(err)).catch(() => {});
      }
    }

    const fouten = uitkomst.filter((u) => u.status === "mislukt" || u.status === "deels");
    await client.query(
      `update dataloket.sync_runs set geeindigd_op = now(), rijen_gelezen = $2, rijen_geplaatst = $3, gelukt = $4, fout = $5 where id = $1`,
      [
        run.rows[0].id,
        live.length,
        uitkomst.filter((u) => u.status === "klaar" || u.status === "deels").length,
        fouten.length === 0,
        fouten.length ? fouten.map((f) => `${f.naam}: ${f.melding ?? f.status}`).join(" | ").slice(0, 2000) : null,
      ],
    );
    return { ok: fouten.length === 0, datum: vandaag, campagnes: uitkomst, duurMs: Date.now() - start };
  } finally {
    await client.end().catch(() => {});
  }
}
