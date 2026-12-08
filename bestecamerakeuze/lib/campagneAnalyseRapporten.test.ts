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
  // Weekrapport: maandag 7 december gaat over week 49 (30 nov – 6 dec); een dinsdag ook.
  assert.equal(periodeLabel("tot-en-met-week", "2026-12-07"), "Resultaten t/m week 49");
  assert.equal(periodeLabel("tot-en-met-week", "2026-12-08"), "Resultaten t/m week 49");
  assert.equal(periodeLabel("tot-en-met-week", "2026-12-06"), "Resultaten t/m week 48");
  assert.equal(periodeLabel("tot-en-met-week", "2027-01-04"), "Resultaten t/m week 53");
});

test("rapportblokken: de nieuwste analyse van de opzet, en zonder analyse geen link", () => {
  const opzetten = [
    { id: "hrm", naam: "HRM campagne" },
    { id: "hrm-vdu", naam: "HRM VDU" },
    { id: "hrm-pgz", naam: "HRM PGZ" },
    { id: "mail", naam: "E-mail VDU" },
    { id: "kw", naam: "VDU kwartaalrapportage" },
    { id: "pgz", naam: "PGZ kwartaalrapportage" },
    { id: "seo", naam: "SEO / GEO rapportage" },
  ];
  const regels = [
    { id: "h1", opzetId: "hrm", laatsteAnalyse: { geanalyseerdOp: "2026-10-27T08:00:00Z" } },
    { id: "h2", opzetId: "hrm", laatsteAnalyse: { geanalyseerdOp: "2026-11-27T08:54:25Z" } },
    { id: "v1", opzetId: "hrm-vdu", laatsteAnalyse: { geanalyseerdOp: "2026-12-07T00:05:00Z" } },
    { id: "m1", opzetId: "mail", laatsteAnalyse: { geanalyseerdOp: "2026-11-26T11:10:12Z" } },
    { id: "p1", opzetId: "pgz", laatsteAnalyse: { geanalyseerdOp: "2026-11-27T08:00:00Z" } },
    { id: "s1", opzetId: "seo", laatsteAnalyse: { geanalyseerdOp: "2026-11-30T23:30:00Z" } },
  ];
  const blokken = Object.fromEntries(rapportBlokken(regels, opzetten).map((b) => [b.sleutel, b]));
  assert.deepEqual(Object.keys(blokken), ["kpi-2027", "always-on", "hrm", "email", "seo-geo"]);
  // HRM in twee helften; de oude HRM campagne hoort er niet meer bij.
  assert.equal(blokken.hrm.href, null);
  assert.deepEqual(
    blokken.hrm.delenStand.map((d) => [d.titel, d.campagneId, d.href, d.label]),
    [
      ["HRM VDU", "v1", "/?tab=marketing-analyse&analyse=v1", "Resultaten t/m week 49"],
      ["HRM PGZ", null, null, null],
    ],
  );
  // E-mail staat op "binnenkort": geen link, ook al is er een analyse.
  assert.equal(blokken.email.campagneId, null);
  assert.equal(blokken.email.label, null);
  // KPI's 2027 linkt altijd naar het tabblad, los van de analyses.
  assert.equal(blokken["kpi-2027"].href, "/?tab=kpi-2027");
  assert.equal(blokken["kpi-2027"].campagneId, null);
  // Always-on heeft nog geen analyse: geen link.
  assert.equal(blokken["always-on"].href, null);
  // 30 nov 23:30 UTC is 1 december in Nederland: de vorige maand is dan november.
  assert.equal(blokken["seo-geo"].label, "Resultaten november 2026");
});
