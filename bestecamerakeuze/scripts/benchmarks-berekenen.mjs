#!/usr/bin/env node
/**
 * Rekent de benchmarks van één bron uit Windsor-antwoorden en schrijft ze (met --schrijf) naar
 * `dataloket.marketing_analyse_benchmarks` via de rpc `marketing_analyse_benchmarks_vervang` (migratie 0068).
 * Onderdeel van de skill `benchmark-cijfers-ophalen` (plan benchmark-cijfers-plan.md §4).
 *
 * Gebruik (vanuit de repository):
 *   node bestecamerakeuze/scripts/benchmarks-berekenen.mjs <bron> <bestand> [<bestand> …] [--schrijf]
 *        [--van JJJJ-MM-DD --tot JJJJ-MM-DD] [--uitvoer regels.json]
 *
 *   <bron>     meta_ads | google_ads | linkedin_ads | facebook | instagram | linkedin_organisch | ga4
 *   <bestand>  JSON met de Windsor-regels: een array, of een object met `data` (zoals get_data het geeft).
 *              Bij ga4 twee bestanden: de landingspagina's en de lead-events (landing_page × event_name).
 *   --van/--tot   standaard de 12 volle maanden vóór de huidige maand (vaste periode per run, besluit 4 december 2026).
 *   --schrijf     zonder deze vlag rekent het script alleen en toont het overzicht (proefrun).
 *   --paginas     (ga4) toont per website de pagina's die als campagnepagina meetellen, met soort en sessies, om
 *                 de eigenaar bij de eerste run te laten bevestigen (plan §8, keuze 7).
 *
 * Er wordt niets anders bewaard dan de verdeling per groep: geen campagne, post of pagina.
 * De Supabase-sleutel staat niet in dit script: de netwerkproxy zet hem op elk verzoek naar de host.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HIER, "..");

// Eén keer opnieuw starten met: TypeScript (lib/benchmarks), het @/-alias (test-resolver) en, in de cloud,
// de proxy voor fetch (anders komt de sleutel er niet bij).
if (process.env.BENCHMARK_GESTART !== "1") {
  const r = spawnSync(
    process.execPath,
    ["--import", pathToFileURL(resolve(HIER, "test-resolver.mjs")).href, "--experimental-strip-types", ...process.argv.slice(1)],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        BENCHMARK_GESTART: "1",
        NODE_NO_WARNINGS: "1",
        ...(process.env.HTTPS_PROXY || process.env.https_proxy ? { NODE_USE_ENV_PROXY: "1" } : {}),
      },
    },
  );
  process.exit(r.status ?? 1);
}

const { BRONNEN, SOORT_NAAM } = await import(pathToFileURL(resolve(ROOT, "lib/benchmarks/indeling.ts")).href);
const { naarItems } = await import(pathToFileURL(resolve(ROOT, "lib/benchmarks/items.ts")).href);
const { berekenBenchmarks, itemOverzicht, OORDEEL_MIN_AANTAL } = await import(pathToFileURL(resolve(ROOT, "lib/benchmarks/rekenen.ts")).href);

function stop(melding, code = 2) {
  console.error(melding);
  process.exit(code);
}

const args = process.argv.slice(2);
const vlag = (naam) => {
  const i = args.indexOf(naam);
  if (i < 0) return undefined;
  const w = args[i + 1];
  args.splice(i, 2);
  return w;
};
const schakel = (naam) => {
  const i = args.indexOf(naam);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};
const schrijf = schakel("--schrijf");
const toonPaginas = schakel("--paginas");
const vanArg = vlag("--van");
const totArg = vlag("--tot");
const uitvoer = vlag("--uitvoer");
const [bron, ...bestanden] = args;

if (!bron || !BRONNEN.includes(bron) || bestanden.length === 0) {
  stop(`Gebruik: node bestecamerakeuze/scripts/benchmarks-berekenen.mjs <${BRONNEN.join("|")}> <bestand> [...] [--schrijf] [--van JJJJ-MM-DD --tot JJJJ-MM-DD]`);
}

/** De 12 volle maanden vóór de huidige maand (Nederlandse kalender). */
function standaardPeriode() {
  const vandaag = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  const [j, m] = vandaag.split("-").map(Number);
  const totDatum = new Date(Date.UTC(j, m - 1, 0));
  const vanDatum = new Date(Date.UTC(j - 1, m - 1, 1));
  return { van: vanDatum.toISOString().slice(0, 10), tot: totDatum.toISOString().slice(0, 10) };
}
const periode = vanArg && totArg ? { van: vanArg, tot: totArg } : standaardPeriode();
if (!/^\d{4}-\d{2}-\d{2}$/.test(periode.van) || !/^\d{4}-\d{2}-\d{2}$/.test(periode.tot) || periode.van > periode.tot) {
  stop(`Ongeldige periode ${periode.van} – ${periode.tot}`);
}

const rijen = [];
for (const b of bestanden) {
  let inhoud;
  try {
    inhoud = JSON.parse(readFileSync(b, "utf8"));
  } catch (e) {
    stop(`Kan ${b} niet lezen als JSON: ${e.message}`);
  }
  const lijst = Array.isArray(inhoud) ? inhoud : Array.isArray(inhoud?.data) ? inhoud.data : Array.isArray(inhoud?.result) ? inhoud.result : null;
  if (!lijst) stop(`${b}: verwacht een array of een object met "data".`);
  rijen.push(...lijst);
}
if (rijen.length === 0) stop("Geen regels in de bestanden: een leeg antwoord schrijft niets weg.");

const { items, overgeslagen } = naarItems(bron, rijen);
const regels = berekenBenchmarks(bron, items, periode);
const overzicht = itemOverzicht(items, periode);

console.log(`Bron ${bron}, periode ${periode.van} t/m ${periode.tot}`);
console.log(`Windsor-regels: ${rijen.length}; items: ${overzicht.totaal}; meegeteld (boven de drempel): ${overzicht.meegeteld}`);
if (overgeslagen.aantal) console.log(`Overgeslagen (geen bekend bedrijf of geen campagnepagina): ${overgeslagen.aantal}, bijv. ${overgeslagen.voorbeelden.join("; ")}`);
console.log("");
console.log("Meegeteld per bedrijf en soort:");
for (const [k, n] of Object.entries(overzicht.perBedrijfSoort).sort()) {
  const [bedrijf, soort] = k.split(" · ");
  console.log(`  ${bedrijf.padEnd(32)} ${(SOORT_NAAM[soort] ?? soort).padEnd(12)} ${String(n).padStart(4)}${n < OORDEEL_MIN_AANTAL ? "  (onder de 5: cijfers zonder oordeel)" : ""}`);
}
console.log("");
const groepen = new Set(regels.map((r) => `${r.bedrijf}|${r.soort}|${r.subtype}`));
console.log(`Benchmarkregels: ${regels.length} in ${groepen.size} groepen`);
const voorbeeld = regels.filter((r) => r.subtype === "").slice(0, 6);
for (const r of voorbeeld) {
  console.log(`  ${r.groep_tekst} · ${r.label}: mediaan ${r.mediaan} (p25 ${r.p25}, p75 ${r.p75})`);
}

if (toonPaginas) {
  const telt = items.filter((it) => (it.v.sessies ?? 0) > 0).sort((a, b) => (b.v.sessies ?? 0) - (a.v.sessies ?? 0));
  const perBedrijf = new Map();
  for (const it of telt) perBedrijf.set(it.bedrijf, [...(perBedrijf.get(it.bedrijf) ?? []), it]);
  console.log("\nCampagnepagina's per website (sessies; * = onder de drempel, telt niet mee):");
  for (const [bedrijf, lijst] of perBedrijf) {
    console.log(`  ${bedrijf} (${lijst.length} pagina's)`);
    for (const it of lijst.slice(0, 60)) {
      const onder = (it.v.sessies ?? 0) < 200 ? "*" : " ";
      console.log(`    ${onder} ${String(it.v.sessies ?? 0).padStart(7)}  ${(SOORT_NAAM[it.soort] ?? it.soort).padEnd(11)} ${it.naam}`);
    }
    if (lijst.length > 60) console.log(`      … en nog ${lijst.length - 60}`);
  }
}

if (uitvoer) {
  writeFileSync(uitvoer, JSON.stringify(regels, null, 1));
  console.log(`\nRegels geschreven naar ${uitvoer}`);
}

if (!schrijf) {
  console.log("\nProefrun: niets weggeschreven. Draai opnieuw met --schrijf om de benchmarks van deze bron te vervangen.");
  process.exit(0);
}
if (regels.length === 0) stop("Geen enkele benchmarkregel: niets weggeschreven (de bestaande regels blijven staan).", 1);

const samenvatting = {
  windsor_regels: rijen.length,
  items: overzicht.totaal,
  meegeteld: overzicht.meegeteld,
  overgeslagen: overgeslagen.aantal,
  per_bedrijf_soort: overzicht.perBedrijfSoort,
};
const sleutel = process.env.SUPABASE_SECRET_KEY || "sb_secret_dummy";
const res = await fetch("https://pzpoptfljgrskebnuggt.supabase.co/rest/v1/rpc/marketing_analyse_benchmarks_vervang", {
  method: "POST",
  headers: { apikey: sleutel, "Content-Type": "application/json", "Content-Profile": "dataloket", Accept: "application/json" },
  body: JSON.stringify({ p_bron: bron, p_regels: regels, p_run: { periode_van: periode.van, periode_tot: periode.tot, samenvatting } }),
});
const tekst = await res.text();
if (!res.ok) stop(`Wegschrijven mislukt (${res.status}): ${tekst.slice(0, 500)}`, 1);
console.log(`\nWeggeschreven: ${tekst} regels voor ${bron} (de vorige regels van deze bron zijn vervangen).`);
