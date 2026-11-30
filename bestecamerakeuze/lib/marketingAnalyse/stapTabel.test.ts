import assert from "node:assert/strict";
import test from "node:test";
import { datasetUitTabel, datasetsVan, groepeer, isOptelbaar, leesKeuze, leesDataSet, sorteer, standaardKeuze } from "@/lib/marketingAnalyse/stapTabel";
import type { DataSet } from "@/lib/marketingAnalyse/types";

const ds: DataSet = {
  dimensies: [{ id: "platform", label: "Platform" }, { id: "campagne", label: "Campagne" }],
  metrics: [
    { id: "kosten", label: "Kosten", eenheid: "euro" },
    { id: "klikken", label: "Klikken", eenheid: "aantal" },
    { id: "vert", label: "Vertoningen", eenheid: "aantal" },
    { id: "ctr", label: "CTR", eenheid: "procent", teller: "klikken", noemer: "vert", factor: 100 },
    { id: "cpc", label: "Kosten per klik", eenheid: "euro", teller: "kosten", noemer: "klikken" },
  ],
  rijen: [
    { d: { platform: "Meta", campagne: "A" }, m: { kosten: 100, klikken: 50, vert: 5000 } },
    { d: { platform: "Meta", campagne: "B" }, m: { kosten: 300, klikken: 50, vert: 15000 } },
    { d: { platform: "Google", campagne: "C" }, m: { kosten: 200, klikken: 40, vert: 2000 } },
  ],
};

test("groepeer: sommen, en een verhouding uit teller en noemer in plaats van een gemiddelde", () => {
  const k = { dimensies: ["platform"], metrics: ["kosten", "ctr", "cpc"] };
  const { rijen, totaal } = groepeer(ds, k);
  const meta = rijen.find((r) => r.dims[0] === "Meta")!;
  assert.equal(meta.waarden.kosten, 400);
  assert.equal(meta.waarden.ctr, 0.5); // 100 klikken ÷ 20.000 vertoningen
  assert.equal(meta.waarden.cpc, 4);
  assert.equal(totaal.kosten, 600);
  assert.equal(rijen.length, 2);
});

test("groepeer zonder dimensies geeft één totaalrij", () => {
  const { rijen } = groepeer(ds, { dimensies: [], metrics: ["kosten"] });
  assert.equal(rijen.length, 1);
  assert.equal(rijen[0].waarden.kosten, 600);
});

test("datasetUitTabel: tekstkolommen zijn dimensies; een verhouding wordt niet opgeteld", () => {
  const d = datasetUitTabel({ kolommen: [{ label: "Campagne" }, { label: "Kosten", eenheid: "euro" }, { label: "CTR", eenheid: "procent" }], rijen: [["A", 10, 2], ["B", 30, 4]] })!;
  assert.deepEqual(d.dimensies.map((x) => x.label), ["Campagne"]);
  const alles = groepeer(d, { dimensies: [], metrics: ["m1", "m2"] });
  assert.equal(alles.rijen[0].waarden.m1, 40);
  assert.equal(alles.rijen[0].waarden.m2, null);
  const perCampagne = groepeer(d, { dimensies: ["d0"], metrics: ["m2"] });
  assert.equal(perCampagne.rijen.find((r) => r.dims[0] === "B")!.waarden.m2, 4);
  assert.equal(datasetUitTabel({ kolommen: [{ label: "x" }], rijen: [] }), null);
});

test("isOptelbaar", () => {
  assert.equal(isOptelbaar("Leads", "aantal"), true);
  assert.equal(isOptelbaar("Kosten per lead", "euro"), false);
  assert.equal(isOptelbaar("Bouncepercentage", "procent"), false);
});

test("datasetsVan: eigen data gaat voor de tabellen; leesDataSet laat rommel vallen", () => {
  const eigen = datasetsVan([{ titel: "S", data: [ds], tabellen: [{ kolommen: [{ label: "a" }, { label: "b" }], rijen: [["x", 1]] }] }] as never);
  assert.equal(eigen.length, 1);
  const uitTabel = datasetsVan([{ titel: "S", tabellen: [{ kolommen: [{ label: "a" }, { label: "b" }], rijen: [["x", 1]] }] }] as never);
  assert.equal(uitTabel[0].titel, "S");
  assert.equal(leesDataSet({ dimensies: [], metrics: [], rijen: [] }), null);
});

test("standaardKeuze en leesKeuze", () => {
  assert.deepEqual(standaardKeuze(ds).dimensies, ["platform", "campagne"]);
  assert.deepEqual(leesKeuze('{"dimensies":["platform","bestaatniet"],"metrics":["kosten","x"]}', ds), { dimensies: ["platform"], metrics: ["kosten"] });
  assert.deepEqual(leesKeuze("kapot", ds), standaardKeuze(ds));
});

test("sorteer: lege waarden onderaan, ook aflopend", () => {
  const { rijen } = groepeer(ds, { dimensies: ["campagne"], metrics: ["kosten"] });
  rijen[0].waarden.kosten = null;
  const af = sorteer(rijen, ds.dimensies, { id: "kosten", richting: "af" });
  assert.equal(af[af.length - 1].waarden.kosten, null);
  assert.equal(af[0].waarden.kosten, 300);
});
