import assert from "node:assert/strict";
import { test } from "node:test";
import { isTijdelijkeVerbindingsfout } from "@/lib/pgVerbinden";

test("de auth_query-time-out van Supavisor telt als tijdelijk", () => {
  assert.equal(isTijdelijkeVerbindingsfout(new Error("EAUTHQUERY auth_query secret check timed out.")), true);
  assert.equal(isTijdelijkeVerbindingsfout({ code: "EAUTHQUERY", message: "secret check timed out" }), true);
  assert.equal(isTijdelijkeVerbindingsfout(new Error("Connection terminated unexpectedly")), true);
});

test("een echte fout wordt niet herhaald", () => {
  assert.equal(isTijdelijkeVerbindingsfout(new Error('password authentication failed for user "x"')), false);
  assert.equal(isTijdelijkeVerbindingsfout(new Error("permission denied for view v_kpi_2027_standen")), false);
  assert.equal(isTijdelijkeVerbindingsfout(null), false);
});
