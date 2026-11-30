import assert from "node:assert/strict";
import test from "node:test";
import { belangrijksteAanbeveling, bepaalKernpunten, leesKernpunten } from "@/lib/marketingAnalyse/kernpunten";

const leeg = { kernpunten: null, aanbevelingen: [], gehaaldPct: null, besteedPct: null, tijdPct: null, leads: null, doelLeads: null };

test("leesKernpunten: alleen een titel telt, de rest wordt opgeschoond", () => {
  assert.equal(leesKernpunten(null), null);
  assert.equal(leesKernpunten({ plus: { titel: "  " }, min: 3 }), null);
  const k = leesKernpunten({ plus: { titel: " Goed ", toelichting: "Waarom" }, min: null });
  assert.deepEqual(k, { plus: { titel: "Goed", toelichting: "Waarom" }, min: null });
});

test("belangrijksteAanbeveling: hoogste prioriteit, bij gelijk de eerste", () => {
  const a = belangrijksteAanbeveling([
    { titel: "B", toelichting: "", prioriteit: "middel" },
    { titel: "A", toelichting: "", prioriteit: "hoog" },
    { titel: "C", toelichting: "", prioriteit: "hoog" },
  ]);
  assert.equal(a?.titel, "A");
  assert.equal(belangrijksteAanbeveling([]), null);
  assert.equal(belangrijksteAanbeveling([{ titel: " ", toelichting: "", prioriteit: "hoog" }]), null);
});

test("bepaalKernpunten: de analyse gaat voor, zonder afgeleid-vlag", () => {
  const k = bepaalKernpunten({
    ...leeg,
    kernpunten: { plus: { titel: "P", toelichting: "x" }, min: { titel: "M", toelichting: "y" } },
    aanbevelingen: [{ titel: "Iets anders", toelichting: "", prioriteit: "hoog" }],
    gehaaldPct: 120,
    tijdPct: 50,
    leads: 12,
    doelLeads: 10,
  });
  assert.equal(k.plus?.titel, "P");
  assert.equal(k.min?.titel, "M");
  assert.equal(k.plus?.afgeleid, undefined);
});

test("bepaalKernpunten: terugval voor de min is de hoogste actie, en blijft zichtbaar afgeleid", () => {
  const k = bepaalKernpunten({ ...leeg, aanbevelingen: [{ titel: "Budget naar Meta", toelichting: "t", prioriteit: "hoog" }] });
  assert.equal(k.min?.titel, "Budget naar Meta");
  assert.equal(k.min?.afgeleid, true);
  assert.equal(k.plus, null);
});

test("bepaalKernpunten: terugval voor de plus alleen als de leads of het budget op koers liggen", () => {
  const voor = bepaalKernpunten({ ...leeg, gehaaldPct: 80, tijdPct: 62, leads: 80, doelLeads: 100 });
  assert.match(voor.plus?.titel ?? "", /voor op de looptijd: 80 van 100/);
  const gehaald = bepaalKernpunten({ ...leeg, gehaaldPct: 104, tijdPct: 90, leads: 104, doelLeads: 100 });
  assert.match(gehaald.plus?.titel ?? "", /Leaddoel gehaald/);
  const achter = bepaalKernpunten({ ...leeg, gehaaldPct: 20, tijdPct: 62, leads: 20, doelLeads: 100 });
  assert.equal(achter.plus, null);
  const budget = bepaalKernpunten({ ...leeg, besteedPct: 60, tijdPct: 62 });
  assert.match(budget.plus?.titel ?? "", /Budget loopt gelijk/);
  const scheef = bepaalKernpunten({ ...leeg, besteedPct: 17, tijdPct: 39 });
  assert.equal(scheef.plus, null);
});
