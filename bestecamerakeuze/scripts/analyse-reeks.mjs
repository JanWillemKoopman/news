#!/usr/bin/env node
/**
 * Houdt de automatische analysereeks bij (migratie 0076, skill marketing-analyse, "Analysereeks"), via de
 * Supabase REST-API. Zo heeft een geplande sessie geen Supabase-connector nodig: de netwerkproxy zet de sleutel
 * als header `apikey` op elk verzoek naar de Supabase-host, net als bij bewaar-analyse.mjs.
 *
 * Gebruik:
 *   node bestecamerakeuze/scripts/analyse-reeks.mjs open zondag 12:00     (of 17:30, 23:00)
 *   node bestecamerakeuze/scripts/analyse-reeks.mjs open hrm hrm
 *   node bestecamerakeuze/scripts/analyse-reeks.mjs start <reeks-id>
 *   node bestecamerakeuze/scripts/analyse-reeks.mjs mislukt <reeks-id> "<korte reden>"
 *   node bestecamerakeuze/scripts/analyse-reeks.mjs afsluiten <run-id> "<terugmelding>"
 *
 * `open` geeft JSON terug: { run_id, reeks_datum, soort, moment, open: [{ id, campagne_id, naam, opzet, reden,
 * periode_van, periode_tot, pogingen }] }. Klaar zet niemand met de hand: dat doet de database zodra
 * bewaar-analyse.mjs een versie van die campagne bewaart.
 */
import { spawnSync } from "node:child_process";

if ((process.env.HTTPS_PROXY || process.env.https_proxy) && process.env.NODE_USE_ENV_PROXY !== "1") {
  const r = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(r.status ?? 1);
}

const PROJECT = "pzpoptfljgrskebnuggt";
const [opdracht, a, b] = process.argv.slice(2);

const OPDRACHTEN = {
  open: () => (a && b ? ["marketing_analyse_reeks_open", { p_soort: a, p_moment: b }] : null),
  start: () => (a ? ["marketing_analyse_reeks_start", { p_id: a }] : null),
  mislukt: () => (a ? ["marketing_analyse_reeks_mislukt", { p_id: a, p_fout: (b ?? "onbekende fout").slice(0, 1000) }] : null),
  afsluiten: () => (a ? ["marketing_analyse_reeks_afsluiten", { p_run_id: a, p_terugmelding: (b ?? "").slice(0, 4000) }] : null),
};

const aanroep = OPDRACHTEN[opdracht]?.();
if (!aanroep) {
  console.error(
    "Gebruik: analyse-reeks.mjs open <zondag|hrm> <12:00|17:30|23:00|hrm> | start <id> | mislukt <id> <reden> | afsluiten <run-id> <terugmelding>",
  );
  process.exit(2);
}
const [functie, body] = aanroep;

const sleutel = process.env.SUPABASE_SECRET_KEY || "sb_secret_dummy";
const res = await fetch(`https://${PROJECT}.supabase.co/rest/v1/rpc/${functie}`, {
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
  console.error(`${opdracht} mislukt (${res.status}): ${tekst.slice(0, 500)}`);
  process.exit(1);
}
console.log(tekst || "ok");
