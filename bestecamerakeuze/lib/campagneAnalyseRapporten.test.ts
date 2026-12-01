import assert from "node:assert/strict";
import { test } from "node:test";
import { periodeLabel, rapportBlokken } from "./campagneAnalyseRapporten.ts";

test("periodelabel: de laatste volle periode vóór de analyse", () => {
  assert.equal(periodeLabel("kwartaal", "2026-12-01"), "Resultaten Q3-2026");
  assert.equal(periodeLabel("kwartaal", "2026-10-02"), "Resultaten Q3-2026");
  assert.equal(periodeLabel("kwartaal", "2026-09-30"), "Resultaten Q2-2026");
  assert.equal(periodeLabel("kwartaal", "2027-01-05"), "Resultaten Q4-2026");
  assert.equal(periodeLabel("maand", "2026-11-26"), "Resultaten oktober 2026");
  assert.equal(periodeLabel("maand", "2027-01-03"), "Resultaten december 2026");
  assert.equal(periodeLabel("tot-en-met-maand", "2026-11-27"), "Resultaten t/m oktober 2026");
});

test("rapportblokken: de nieuwste analyse van de opzet, en zonder analyse geen link", () => {
  const opzetten = [
    { id: "hrm", naam: "HRM campagne" },
    { id: "mail", naam: "E-mail VDU" },
    { id: "kw", naam: "VDU kwartaalrapportage" },
    { id: "pgz", naam: "PGZ kwartaalrapportage" },
    { id: "seo", naam: "SEO / GEO rapportage" },
  ];
  const regels = [
    { id: "h1", opzetId: "hrm", laatsteAnalyse: { geanalyseerdOp: "2026-10-27T08:00:00Z" } },
    { id: "h2", opzetId: "hrm", laatsteAnalyse: { geanalyseerdOp: "2026-11-27T08:54:25Z" } },
    { id: "m1", opzetId: "mail", laatsteAnalyse: { geanalyseerdOp: "2026-11-26T11:10:12Z" } },
    { id: "p1", opzetId: "pgz", laatsteAnalyse: { geanalyseerdOp: "2026-11-27T08:00:00Z" } },
    { id: "s1", opzetId: "seo", laatsteAnalyse: { geanalyseerdOp: "2026-11-30T23:30:00Z" } },
  ];
  const blokken = Object.fromEntries(rapportBlokken(regels, opzetten).map((b) => [b.sleutel, b]));
  assert.deepEqual(Object.keys(blokken), ["kwartaal", "maand", "hrm", "email", "seo-geo"]);
  assert.equal(blokken.hrm.campagneId, "h2");
  assert.equal(blokken.hrm.label, "Resultaten t/m oktober 2026");
  // E-mail staat op "binnenkort": geen link, ook al is er een analyse.
  assert.equal(blokken.email.campagneId, null);
  assert.equal(blokken.email.label, null);
  // De PGZ-kwartaalrapportage hoort niet bij het blok Kwartaal analyse.
  assert.equal(blokken.kwartaal.campagneId, null);
  assert.equal(blokken.maand.campagneId, null);
  // 30 nov 23:30 UTC is 1 december in Nederland: de vorige maand is dan november.
  assert.equal(blokken["seo-geo"].label, "Resultaten november 2026");
});
