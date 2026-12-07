import assert from "node:assert/strict";
import test from "node:test";
import { bouwInvoer, leesOrdening, type TeOrdenenTaak } from "@/lib/marketingAnalyse/takenOrdenen";

const taken: TeOrdenenTaak[] = [
  { id: "a", taak: "Instagram-stories uitsluiten als plaatsing", toelichting: "€ 2,86 zonder klik", herkomst: "Advertenties", vast: true },
  { id: "b", taak: "Advantage+-plaatsingen laten staan, maar stories uitsluiten", toelichting: null, herkomst: "Advertenties · Doelgroepadvies", vast: false },
  { id: "c", taak: "Formulier korter en bovenaan", toelichting: null, herkomst: "Nu direct", vast: false },
  { id: "d", taak: "Leads binnen een dag nabellen", toelichting: null, herkomst: "Volgende keer", vast: false },
  { id: "e", taak: "Meta-formulierleads dagelijks downloaden en nabellen", toelichting: null, herkomst: "Conversies", vast: false },
];
const { tekst, idVan } = bouwInvoer(taken);

test("bouwInvoer: korte ids en vast-vlag", () => {
  const lijst = JSON.parse(tekst) as { id: string; vast: boolean; toelichting?: string }[];
  assert.deepEqual(lijst.map((r) => r.id), ["t1", "t2", "t3", "t4", "t5"]);
  assert.equal(lijst[0].vast, true);
  assert.equal(lijst[1].toelichting, undefined);
  assert.equal(idVan.get("t3"), "c");
});

test("leesOrdening: volgorde op impact, dubbelingen eruit", () => {
  const o = leesOrdening(
    { taken: [
      { id: "t3", dubbel_van: null },
      { id: "t5", dubbel_van: null },
      { id: "t1", dubbel_van: null },
      { id: "t4", dubbel_van: "t5" },
      { id: "t2", dubbel_van: "t1" },
    ] },
    taken,
    idVan,
  );
  assert.deepEqual(o, { volgorde: ["c", "e", "a"], dubbel: [{ id: "d", van: "e" }, { id: "b", van: "a" }] });
});

test("leesOrdening: een vaste taak gaat nooit weg; de AI-taak waarvan hij dubbel heet gaat weg", () => {
  const o = leesOrdening(
    { taken: [
      { id: "t2", dubbel_van: null },
      { id: "t1", dubbel_van: "t2" },
      { id: "t3", dubbel_van: null },
      { id: "t4", dubbel_van: null },
      { id: "t5", dubbel_van: null },
    ] },
    taken,
    idVan,
  );
  assert.deepEqual(o?.volgorde, ["a", "c", "d", "e"]);
  assert.deepEqual(o?.dubbel, [{ id: "b", van: "a" }]);
});

test("leesOrdening: een ontbrekende, dubbele of onbekende id geeft null (terugvalvolgorde)", () => {
  const rij = (id: string) => ({ id, dubbel_van: null });
  assert.equal(leesOrdening({ taken: ["t1", "t2", "t3", "t4"].map(rij) }, taken, idVan), null);
  assert.equal(leesOrdening({ taken: ["t1", "t2", "t3", "t4", "t4"].map(rij) }, taken, idVan), null);
  assert.equal(leesOrdening({ taken: ["t1", "t2", "t3", "t4", "t9"].map(rij) }, taken, idVan), null);
  assert.equal(leesOrdening("onzin", taken, idVan), null);
});

test("leesOrdening: een keten van dubbelingen haalt niet beide weg", () => {
  const o = leesOrdening(
    { taken: [
      { id: "t3", dubbel_van: null },
      { id: "t4", dubbel_van: "t5" },
      { id: "t5", dubbel_van: "t3" },
      { id: "t1", dubbel_van: null },
      { id: "t2", dubbel_van: null },
    ] },
    taken,
    idVan,
  );
  // e is dubbel van c en gaat weg; d verwees naar e, dus d blijft staan.
  assert.deepEqual(o?.dubbel, [{ id: "e", van: "c" }]);
  assert.deepEqual(o?.volgorde, ["c", "d", "a", "b"]);
});
