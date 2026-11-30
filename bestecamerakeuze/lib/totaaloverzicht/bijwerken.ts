import { Client } from "pg";
import { datumInNederland } from "@/lib/kpi2027/rekenen";
import { eisVerbindingssnaar } from "@/lib/verbindingssnaar";
import { isWindsorGeconfigureerd } from "@/lib/windsor/api";
import { EERSTE_JAAR, OVERZICHT_SLEUTEL, type MetricId } from "@/lib/totaaloverzicht/definities";
import {
  haalAdvertentieUitgaven,
  haalHandmatigeKosten,
  haalImpressies,
  haalLeads,
  type PerBedrijf,
} from "@/lib/totaaloverzicht/ophalen";
import type { JaarCijfers, Overzicht } from "@/lib/totaaloverzicht/rekenen";

/**
 * De wekelijkse bijwerking van de drie totaalkaarten op Campagne analyse (cron op zondag, zie `vercel.json`): per jaar
 * van het vorige jaar t/m dit jaar de dagcijfers per bedrijf voor uitgaven, leads en onbetaalde social impressies.
 *
 * Opslag: één JSON-tekst in `dataloket.instellingen` (sleutel `totaaloverzicht`), geen eigen tabel; het zijn een paar
 * honderd kB aan dagcijfers die alleen als geheel gelezen worden. Een afgesloten jaar dat al volledig is opgehaald wordt
 * niet opnieuw opgehaald. Een onderdeel dat faalt laat zijn vorige cijfers staan; de fout staat in de uitkomst, in
 * `sync_runs` (bron `totaaloverzicht`) en in het overzicht zelf.
 */

const DAG_MS = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const tekstVan = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * De laatste dag waarop de cijfers van een metric staan: de oudste "laatste dag" van de bedrijven die recent nog
 * cijfers kregen. Een bedrijf zonder cijfers of dat al weken stil staat (een account zonder uitgaven) trekt hem niet
 * terug. Zonder enige data: null.
 */
export function bepaalTot(perBedrijf: PerBedrijf, gisteren: string, marge = 10): string | null {
  const grens = tekstVan(ms(gisteren) - marge * DAG_MS);
  const laatsten: string[] = [];
  for (const reeks of Object.values(perBedrijf)) {
    const dagen = Object.keys(reeks).sort();
    if (dagen.length > 0) laatsten.push(dagen[dagen.length - 1]);
  }
  if (laatsten.length === 0) return null;
  const recent = laatsten.filter((d) => d >= grens);
  return (recent.length > 0 ? recent : laatsten).sort()[0];
}

export interface BijwerkUitkomst {
  ok: boolean;
  jaren: { jaar: number; status: "bijgewerkt" | "al-definitief" }[];
  fouten: string[];
  duurMs: number;
}

export async function leesOverzichtTekst(client: Client): Promise<Overzicht | null> {
  const res = await client.query(`select waarde from dataloket.instellingen where sleutel = $1`, [OVERZICHT_SLEUTEL]);
  if (!res.rows[0]) return null;
  try {
    return JSON.parse(String(res.rows[0].waarde)) as Overzicht;
  } catch {
    return null;
  }
}

async function schrijfOverzicht(client: Client, overzicht: Overzicht): Promise<void> {
  await client.query(
    `insert into dataloket.instellingen (sleutel, waarde, bijgewerkt_op) values ($1, $2, now())
     on conflict (sleutel) do update set waarde = excluded.waarde, bijgewerkt_op = excluded.bijgewerkt_op`,
    [OVERZICHT_SLEUTEL, JSON.stringify(overzicht)],
  );
}

const leegJaar = (): JaarCijfers => ({
  tot: { uitgaven: null, leads: null, impressies: null },
  dagen: { uitgaven: {}, leads: {}, impressies: {} },
});

export async function werkTotaaloverzichtBij(opties: { nu?: Date; forceer?: boolean } = {}): Promise<BijwerkUitkomst> {
  const start = Date.now();
  if (!isWindsorGeconfigureerd()) throw new Error("WINDSOR_API_KEY ontbreekt.");
  const connectionString = process.env.SYNC_DATABASE_URL;
  if (!connectionString) throw new Error("SYNC_DATABASE_URL ontbreekt.");
  eisVerbindingssnaar(connectionString, "SYNC_DATABASE_URL");

  const nu = opties.nu ?? new Date();
  const vandaag = datumInNederland(nu);
  const gisteren = tekstVan(ms(vandaag) - DAG_MS);
  const huidigJaar = Number(vandaag.slice(0, 4));

  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    const run = await client.query<{ id: string }>(`insert into dataloket.sync_runs (bron) values ('totaaloverzicht') returning id`);
    const runId = run.rows[0].id;
    const vorig = await leesOverzichtTekst(client);
    const jaren: Record<string, JaarCijfers> = { ...(vorig?.jaren ?? {}) };
    const fouten: string[] = [];
    const uitkomst: BijwerkUitkomst["jaren"] = [];

    for (let jaar = EERSTE_JAAR; jaar <= huidigJaar; jaar++) {
      if (jaar < huidigJaar && jaren[String(jaar)]?.definitief && !opties.forceer) {
        uitkomst.push({ jaar, status: "al-definitief" });
        continue;
      }
      const van = `${jaar}-01-01`;
      const tot = jaar < huidigJaar ? `${jaar}-12-31` : gisteren;
      const basis = jaren[String(jaar)] ?? leegJaar();
      const nieuw: JaarCijfers = { tot: { ...basis.tot }, dagen: { ...basis.dagen } };
      let alleGelukt = true;

      const zet = (metric: MetricId, perBedrijf: PerBedrijf) => {
        nieuw.dagen[metric] = perBedrijf;
        nieuw.tot[metric] = bepaalTot(perBedrijf, tot);
      };

      try {
        const ads = await haalAdvertentieUitgaven(van, tot);
        ads.udenhout = { ...ads.udenhout };
        for (const [d, n] of Object.entries(await haalHandmatigeKosten(client, van, tot))) ads.udenhout[d] = (ads.udenhout[d] ?? 0) + n;
        // De handmatige kosten lopen door t/m de laatste dag; de advertentiecijfers bepalen hoe ver "tot" echt is.
        const advertentieTot = bepaalTot({ ...ads, udenhout: {} }, tot);
        zet("uitgaven", ads);
        nieuw.tot.uitgaven = advertentieTot;
      } catch (err) {
        alleGelukt = false;
        fouten.push(`uitgaven ${jaar}: ${err instanceof Error ? err.message : String(err)}`);
      }
      try {
        const leads = await haalLeads(client, jaar, van, tot);
        fouten.push(...leads.fouten);
        if (leads.fouten.length > 0) alleGelukt = false;
        zet("leads", leads.perBedrijf);
      } catch (err) {
        alleGelukt = false;
        fouten.push(`leads ${jaar}: ${err instanceof Error ? err.message : String(err)}`);
      }
      try {
        const impressies = await haalImpressies(van, tot);
        fouten.push(...impressies.fouten);
        if (impressies.fouten.length > 0) alleGelukt = false;
        zet("impressies", impressies.perBedrijf);
      } catch (err) {
        alleGelukt = false;
        fouten.push(`impressies ${jaar}: ${err instanceof Error ? err.message : String(err)}`);
      }

      nieuw.definitief = jaar < huidigJaar && alleGelukt;
      jaren[String(jaar)] = nieuw;
      uitkomst.push({ jaar, status: "bijgewerkt" });
    }

    await schrijfOverzicht(client, { berekendOp: nu.toISOString(), jaren, fouten });
    await client.query(
      `update dataloket.sync_runs set geeindigd_op = now(), rijen_gelezen = $2, rijen_geplaatst = $3, gelukt = $4, fout = $5 where id = $1`,
      [runId, uitkomst.length, uitkomst.filter((u) => u.status === "bijgewerkt").length, fouten.length === 0, fouten.length === 0 ? null : fouten.join(" | ").slice(0, 2000)],
    );
    return { ok: fouten.length === 0, jaren: uitkomst, fouten, duurMs: Date.now() - start };
  } finally {
    await client.end().catch(() => {});
  }
}
