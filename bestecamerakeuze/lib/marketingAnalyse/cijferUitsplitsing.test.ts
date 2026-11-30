import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { uitsplitsingenVan, verloopVan, zelfdeNaam } from "@/lib/marketingAnalyse/cijferUitsplitsing";
import type { DataSet, Kerncijfer } from "@/lib/marketingAnalyse/types";

const sessies: Kerncijfer = { label: "Sessies", waarde: 149, eenheid: "aantal", toelichting: "sessies die op de dealerstempelpagina begonnen" };
const ds: DataSet = {
  dimensies: [
    { id: "kanaal", label: "Kanaal" },
    { id: "week", label: "Week" },
  ],
  metrics: [{ id: "s", label: "Sessies op campagnepagina", eenheid: "aantal" }],
  rijen: [
    { d: { kanaal: "Meta Ads", week: "1" }, m: { s: 60 } },
    { d: { kanaal: "Meta Ads", week: "2" }, m: { s: 40 } },
    { d: { kanaal: "Direct", week: "1" }, m: { s: 30 } },
    { d: { kanaal: "E-mail", week: "2" }, m: { s: 19 } },
  ],
};

describe("zelfdeNaam", () => {
  it("herkent een metric met dezelfde kern", () => {
    assert.equal(zelfdeNaam("Sessies", "Sessies op campagnepagina"), true);
    assert.equal(zelfdeNaam("Betrokken sessies", "Sessies"), false);
  });
});

describe("uitsplitsingenVan", () => {
  it("splitst sessies per kanaal uit de dataset, niet per week", () => {
    const u = uitsplitsingenVan(sessies, { datasets: [ds], grafieken: [] });
    assert.equal(u.length, 1);
    assert.equal(u[0].titel, "Sessies op campagnepagina per kanaal");
    assert.deepEqual(u[0].rijen.map((r) => [r.label, r.waarde]), [["Meta Ads", 100], ["Direct", 30], ["E-mail", 19]]);
    assert.equal(Math.round(u[0].rijen[0].aandeel ?? 0), 67);
  });
  it("geeft niets als er geen passende data is", () => {
    assert.deepEqual(uitsplitsingenVan({ ...sessies, label: "Pagina's per sessie" }, { datasets: [ds], grafieken: [] }), []);
  });
  it("neemt de uitsplitsing van de analyse zelf eerst", () => {
    const u = uitsplitsingenVan({ ...sessies, uitsplitsing: [{ titel: "Per kanaal", rijen: [{ label: "A", waarde: 3 }, { label: "B", waarde: 1 }] }] }, null);
    assert.deepEqual(u[0].rijen[0], { label: "A", waarde: 3, aandeel: 75 });
  });
  it("verdeelt over de reeksen van een grafiek met dezelfde naam", () => {
    const g = { titel: "Sessies per week", type: "staaf" as const, x: ["1", "2"], eenheid: "aantal" as const, reeksen: [{ naam: "Meta", waarden: [5, 5] }, { naam: "Direct", waarden: [2, 1] }] };
    const u = uitsplitsingenVan(sessies, { datasets: [], grafieken: [g] });
    assert.deepEqual(u[0].rijen.map((r) => r.waarde), [10, 3]);
  });
});

describe("verloopVan", () => {
  it("pakt de reeks met dezelfde naam", () => {
    const g = { titel: "Verloop", type: "lijn" as const, x: ["1", "2", "3"], eenheid: "aantal" as const, reeksen: [{ naam: "Sessies", waarden: [1, 2, 3] }] };
    assert.equal(verloopVan(sessies, { datasets: [], grafieken: [g] })?.punten.length, 3);
  });
});
