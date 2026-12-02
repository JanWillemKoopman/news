#!/usr/bin/env node
/**
 * Bewaart een Marketing analyse rechtstreeks uit een JSON-bestand, via de Supabase REST-API
 * (rpc `dataloket.marketing_analyse_bewaar`). Zo hoeft het resultaat niet als SQL in het gesprek
 * te worden uitgetypt (skill marketing-analyse, Stap 5).
 *
 * Gebruik:
 *   node bestecamerakeuze/scripts/bewaar-analyse.mjs <bewaar.json>
 *
 * <bewaar.json> bevat precies de parameters van de functie:
 *   { "p_campagne_id": "…", "p_resultaat": { … }, "p_kerncijfers": { … }, "p_samenvatting": "…",
 *     "p_periode_van": "JJJJ-MM-DD", "p_periode_tot": "JJJJ-MM-DD",
 *     "p_prompt_id": "…" | null, "p_semantiek_id": "…" | null, "p_model": "…" }
 *
 * De sleutel staat niet in dit script: de netwerkproxy van de cloudomgeving zet hem als header
 * `apikey` op elk verzoek naar de Supabase-host. Lokaal kan SUPABASE_SECRET_KEY worden gezet.
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

// Node's eigen fetch negeert HTTPS_PROXY, tenzij NODE_USE_ENV_PROXY=1 (Node ≥ 22.21). Zonder de proxy
// gaat het verzoek buiten de omgeving om en komt de sleutel er niet bij (401). Draai dan opnieuw met de vlag.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}

const PROJECT = "pzpoptfljgrskebnuggt";
const URL = `https://${PROJECT}.supabase.co/rest/v1/rpc/marketing_analyse_bewaar`;
const VERPLICHT = ["p_campagne_id", "p_resultaat", "p_kerncijfers", "p_samenvatting", "p_periode_van", "p_periode_tot", "p_model"];

const bestand = process.argv[2];
if (!bestand) {
  console.error("Gebruik: node bestecamerakeuze/scripts/bewaar-analyse.mjs <bewaar.json>");
  process.exit(2);
}

let body;
try {
  body = JSON.parse(readFileSync(bestand, "utf8"));
} catch (e) {
  console.error(`Kan ${bestand} niet lezen als JSON: ${e.message}`);
  process.exit(2);
}
const ontbreekt = VERPLICHT.filter((k) => body[k] === undefined || body[k] === "");
if (ontbreekt.length) {
  console.error(`Ontbrekende parameters: ${ontbreekt.join(", ")}`);
  process.exit(2);
}
if (body.p_resultaat?.formaat === undefined) {
  console.error("p_resultaat heeft geen veld `formaat`.");
  process.exit(2);
}
body.p_prompt_id ??= null;
body.p_semantiek_id ??= null;

// Een sleutel in de omgeving (lokaal) gaat mee; in de cloud vult de proxy hem in. Een dummywaarde
// houdt de header aanwezig, zodat de proxy hem kan vervangen.
const sleutel = process.env.SUPABASE_SECRET_KEY || "sb_secret_dummy";
const res = await fetch(URL, {
  method: "POST",
  headers: {
    apikey: sleutel,
    "Content-Type": "application/json",
    "Content-Profile": "dataloket",
    Accept: "application/json",
  },
  body: JSON.stringify(body),
});
const tekst = await res.text();
if (!res.ok) {
  console.error(`Opslaan mislukt (${res.status}): ${tekst.slice(0, 500)}`);
  process.exit(1);
}
// Alleen de korte uitkomst tonen (analyse_id, versie, label), niet het resultaat.
console.log(tekst.slice(0, 500));
