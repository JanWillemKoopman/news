import assert from "node:assert/strict";
import { test } from "node:test";
import { breekAf, kolomBreedtes, opmaak, type Onderdeel } from "./opmaak";
import { winAnsiBytes } from "./metrics";
import { TEKST_BREEDTE } from "./schrijf";

test("breekAf houdt woorden heel en knipt een te lang woord", () => {
  const regels = breekAf("Dit is een gewone zin die ruim op een regel past.", TEKST_BREEDTE, "normaal", 9.5);
  assert.deepEqual(regels, ["Dit is een gewone zin die ruim op een regel past."]);
  const lang = breekAf("https://www.udenhout.nl/acties/" + "a".repeat(400), 100, "normaal", 9.5);
  assert.ok(lang.length > 3);
  assert.ok(lang.every((r) => r.length > 0));
});

test("breekAf houdt lege regels in een alinea met harde returns", () => {
  assert.deepEqual(breekAf("een\n\ntwee", TEKST_BREEDTE, "normaal", 9.5), ["een", "", "twee"]);
});

test("een brede tabel krijgt geen kolombreedtes, een smalle wel", () => {
  assert.deepEqual(kolomBreedtes(["a", "b"], [["1", "2"]], 40), [10, 10]);
  const veel = Array.from({ length: 30 }, (_, i) => `kolom ${i}`);
  assert.equal(kolomBreedtes(veel, [veel], 114), null);
});

test("een tabel die niet past wordt per rij uitgeschreven, zonder iets weg te laten", () => {
  const kolommen = Array.from({ length: 30 }, (_, i) => `kolom${i}`);
  const onderdeel: Onderdeel = { soort: "tabel", kolommen, rijen: [kolommen.map((_, i) => `waarde${i}`)] };
  const tekst = opmaak([onderdeel])
    .map((r) => r.tekst)
    .join("\n");
  for (let i = 0; i < 30; i++) assert.ok(tekst.includes(`kolom${i}: waarde${i}`), `kolom ${i} mist`);
});

test("een brede tabel wordt een maat kleiner gezet in plaats van samengeknepen", () => {
  const kolommen = ["Platform", "Campagne", "Advertentie", "Kosten", "Vertoningen", "Klikken", "CTR"];
  const rij = ["Meta Ads", "A2 roadshow — conversie", "Advertentie 1: A2 carrousel met laadtijd", "€ 400", "30.000", "300", "1,1%"];
  const regels = opmaak([{ soort: "tabel", kolommen, rijen: [rij] }]).filter((r) => r.letter === "mono");
  assert.ok(regels[0].grootte! < 7.6, "een brede tabel staat kleiner");
  // Niets afgekapt: de hele advertentienaam staat er.
  assert.ok(regels.map((r) => r.tekst).join(" ").includes("Advertentie 1: A2 carrousel met laadtijd"));
});

test("een tabel die past staat in Courier met een kop en een scheidingsregel", () => {
  const regels = opmaak([{ soort: "tabel", titel: "Per platform", kolommen: ["Platform", "Kosten"], rijen: [["Meta Ads", "€ 1.200"]] }]);
  assert.equal(regels[0].tekst, "Per platform");
  assert.equal(regels[1].letter, "mono");
  assert.ok(regels[2].tekst.startsWith("---"));
  // Een getalkolom lijnt rechts uit.
  assert.ok(regels[3].tekst.includes("€ 1.200"));
  assert.ok(regels[3].tekst.endsWith("€ 1.200"));
});

test("elke kop begint een eigen blok en een kop1 een nieuwe pagina", () => {
  const regels = opmaak([{ soort: "kop1", tekst: "1. Dataverantwoording" }]);
  assert.equal(regels[0].nieuwePagina, true);
  assert.equal(regels[0].streepOnder, true);
});

test("winAnsiBytes zet de tekens van deze analyses om zonder iets te verliezen", () => {
  assert.deepEqual(winAnsiBytes("€"), [0x80]);
  assert.deepEqual(winAnsiBytes("ë"), [0xeb]);
  assert.deepEqual(winAnsiBytes("’"), [0x92]);
  assert.deepEqual(winAnsiBytes("→"), [45, 62]);
  assert.deepEqual(winAnsiBytes("…"), [0x85]);
});
