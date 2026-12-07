import assert from "node:assert/strict";
import { test } from "node:test";
import {
  INACTIEF_NA_MS,
  MAX_TIK_MS,
  actieveMs,
  detailsVoor,
  leesBezoekInvoer,
  zelfdeBezoek,
} from "@/lib/activiteit/bezoek";

test("alleen de subtabbladparameters van de pagina tellen, geen filters", () => {
  assert.deepEqual(detailsVoor("kpi-2027", "tab=kpi-2027&kpisite=pgz&f.merk=Audi&periode=90"), { kpisite: "pgz" });
  assert.deepEqual(detailsVoor("kpi-2027-social", "kpisite=pgz&kpimerk=veloo"), { kpimerk: "veloo" });
  assert.deepEqual(detailsVoor("marketing-analyse", "analyse=abc&mtab=advertenties&soort=x"), {
    analyse: "abc",
    mtab: "advertenties",
  });
  assert.deepEqual(detailsVoor("social-ads", "f.campagne=Golf&periode=30"), {});
  assert.deepEqual(detailsVoor("kpi-2027", "kpisite=%20"), {});
});

test("een ander subtabblad is een ander bezoek", () => {
  const a = { pagina: "kpi-2027", details: { kpisite: "pgz" } };
  assert.equal(zelfdeBezoek(a, { pagina: "kpi-2027", details: { kpisite: "pgz" } }), true);
  assert.equal(zelfdeBezoek(a, { pagina: "kpi-2027", details: { kpisite: "veloo" } }), false);
  assert.equal(zelfdeBezoek(a, { pagina: "kpi-2027-syntec", details: { kpisite: "pgz" } }), false);
});

test("actieve tijd: alleen in beeld en niet langer dan vijf minuten stil", () => {
  assert.equal(actieveMs(1000, true, 10_000), 1000);
  assert.equal(actieveMs(1000, false, 10_000), 0);
  assert.equal(actieveMs(1000, true, INACTIEF_NA_MS), 0);
  assert.equal(actieveMs(1000, true, INACTIEF_NA_MS - 1), 1000);
  // Een laptop die een uur sliep met het dashboard open telt hoogstens één tik.
  assert.equal(actieveMs(3600_000, true, 0), MAX_TIK_MS);
  assert.equal(actieveMs(-5, true, 0), 0);
});

const NU = Date.parse("2026-12-07T10:00:00Z");
const GOED = {
  id: "3F2504E0-4F89-11D3-9A0C-0305E82C3301",
  pagina: "kpi-2027",
  details: { kpisite: "pgz", "f.merk": "Audi" },
  begonnenOp: "2026-12-07T09:50:00Z",
  laatstActiefOp: "2026-12-07T09:59:00Z",
  actieveSeconden: 300.4,
};

test("invoer van de browser wordt gecontroleerd en opgeschoond", () => {
  const invoer = leesBezoekInvoer(GOED, NU);
  assert.ok(invoer);
  assert.equal(invoer.id, GOED.id.toLowerCase());
  assert.deepEqual(invoer.details, { kpisite: "pgz" });
  assert.equal(invoer.actieveSeconden, 300);
  assert.equal(invoer.begonnenOp, "2026-12-07T09:50:00.000Z");
});

test("meer actieve tijd dan er verstreek kan niet", () => {
  const invoer = leesBezoekInvoer({ ...GOED, actieveSeconden: 5000 }, NU);
  assert.equal(invoer?.actieveSeconden, 9 * 60 + 5);
});

test("ongeldige invoer wordt geweigerd", () => {
  assert.equal(leesBezoekInvoer(null, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, id: "x" }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, pagina: "Kpi 2027" }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, actieveSeconden: -1 }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, actieveSeconden: "10" }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, begonnenOp: "gisteren" }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, laatstActiefOp: "2026-12-07T09:40:00Z" }, NU), null);
  assert.equal(leesBezoekInvoer({ ...GOED, laatstActiefOp: "2026-12-07T11:00:00Z" }, NU), null);
});
