import assert from "node:assert/strict";
import test from "node:test";
import {
  gebeurtenissenPerWeek,
  korteWeek,
  kortGebeurtenisLabel,
  leesAdviezen,
  leesGebeurtenissen,
  leesOnderdelen,
  MAX_GEBEURTENISSEN,
} from "@/lib/marketingAnalyse/gebeurtenissen";

test("leesGebeurtenissen: geldige datum en label, gesorteerd, dubbele en onbekende soort weg", () => {
  const g = leesGebeurtenissen([
    { datum: "2026-11-10", label: "Post Instagram", soort: "post", toelichting: " Reel A2 " },
    { datum: "2026-11-03", label: "Start Meta", soort: "campagne" },
    { datum: "2026-11-03", label: "start meta", soort: "campagne" },
    { datum: "3 nov", label: "Kapot" },
    { datum: "2026-11-05", label: "  " },
    { datum: "2026-11-06", label: "Iets", soort: "onzin" },
    null,
  ]);
  assert.deepEqual(g, [
    { datum: "2026-11-03", label: "Start Meta", soort: "campagne" },
    { datum: "2026-11-06", label: "Iets" },
    { datum: "2026-11-10", label: "Post Instagram", soort: "post", toelichting: "Reel A2" },
  ]);
  assert.deepEqual(leesGebeurtenissen("niets"), []);
});

test("leesGebeurtenissen: meer dan acht blijven staan, tot het maximum", () => {
  const veel = Array.from({ length: 100 }, (_, i) => ({ datum: `2026-10-${String((i % 28) + 1).padStart(2, "0")}`, label: `G${i}` }));
  assert.equal(leesGebeurtenissen(veel).length, MAX_GEBEURTENISSEN);
  assert.equal(leesGebeurtenissen(veel.slice(0, 20)).length, 20);
});

test("leesOnderdelen: alleen als alle vijf er zijn", () => {
  const vol = { doel: "Op koers", knelpunt: "Mobiel", actie: "Formulier korter", budget: "60% besteed", goed: "Meta CTR 3%" };
  assert.deepEqual(leesOnderdelen(vol), vol);
  assert.equal(leesOnderdelen({ ...vol, goed: " " }), null);
  assert.equal(leesOnderdelen(null), null);
});

test("leesOnderdelen: benchmark is optioneel en blijft staan als hij er is", () => {
  const vol = { doel: "Op koers", knelpunt: "Mobiel", actie: "Formulier korter", budget: "60% besteed", goed: "Meta CTR 3%" };
  assert.equal(leesOnderdelen(vol)?.benchmark, undefined);
  assert.equal(leesOnderdelen({ ...vol, benchmark: "Beter dan de meeste" })?.benchmark, "Beter dan de meeste");
  assert.equal(leesOnderdelen({ ...vol, benchmark: " " })?.benchmark, undefined);
});

test("leesAdviezen: cellen per kolom, lege tabel en onbekende soort", () => {
  const a = leesAdviezen([
    { soort: "pagina", titel: "Verbeterpunten", kolommen: ["Onderdeel", "Advies"], rijen: [["Knop", "Boven de vouw", "teveel"], ["Formulier"]] },
    { soort: "x", titel: "Budget", kolommen: ["Platform", "Dagbudget"], rijen: [["Meta", 35]], totaal: ["Totaal", 35] },
    { titel: "Leeg", kolommen: ["A"], rijen: [] },
  ]);
  assert.equal(a.length, 2);
  assert.deepEqual(a[0].rijen, [["Knop", "Boven de vouw"], ["Formulier", null]]);
  assert.equal(a[1].soort, "overig");
  assert.deepEqual(a[1].totaal, ["Totaal", 35]);
});

test("gebeurtenissenPerWeek: maandag t/m zondag, genummerd, buiten de grafiek weg", () => {
  const weken = ["2026-11-02", "2026-11-09", "2026-11-16"];
  const per = gebeurtenissenPerWeek(weken, [
    { datum: "2026-11-15", label: "Zondag" },
    { datum: "2026-11-09", label: "Maandag" },
    { datum: "2026-11-02", label: "Start" },
    { datum: "2026-11-23", label: "Te laat" },
    { datum: "2026-10-30", label: "Te vroeg" },
  ]);
  assert.deepEqual(
    per.map((w) => ({ start: w.start, nr: w.nr, labels: w.items.map((g) => g.label) })),
    [
      { start: "2026-11-02", nr: 1, labels: ["Start"] },
      { start: "2026-11-09", nr: 2, labels: ["Maandag", "Zondag"] },
    ],
  );
});

test("kortGebeurtenisLabel: eerste label, ingekort, met +n", () => {
  assert.equal(kortGebeurtenisLabel([]), "");
  assert.equal(kortGebeurtenisLabel(["Roadshow"]), "Roadshow");
  assert.equal(kortGebeurtenisLabel(["Roadshow", "Post"]), "Roadshow +1");
  assert.equal(kortGebeurtenisLabel(["Een heel lang label dat niet past"], 10), "Een heel …");
});

test("leesSamenvatting: regels uit de vijf vaste onderdelen als ze ontbreken", async () => {
  const { leesSamenvatting } = await import("@/lib/marketingAnalyse/rekenen");
  const onderdelen = { doel: "Op koers", knelpunt: "Mobiel", actie: "Formulier korter", budget: "60% besteed", goed: "CTR 3%" };
  const s = leesSamenvatting({ kop: "Kop", onderdelen });
  assert.equal(s.regels[0], "Doel: Op koers");
  assert.equal(s.regels.length, 5);
  assert.deepEqual(s.onderdelen, onderdelen);
  assert.deepEqual(leesSamenvatting({ kop: "K", regels: ["Eigen regel"], onderdelen }).regels, ["Eigen regel"]);
  assert.equal(leesSamenvatting(undefined).onderdelen, null);
});

test("korteWeek: campagne, budget en mailing met naam, posts en advertenties geteld", () => {
  const k = korteWeek([
    { datum: "2026-10-07", label: "Start Demand Gen", soort: "campagne" },
    { datum: "2026-10-07", label: "Post Instagram", soort: "post" },
    { datum: "2026-10-08", label: "Mailing", soort: "email" },
    { datum: "2026-10-09", label: "Post Facebook", soort: "post" },
    { datum: "2026-10-10", label: "Nieuwe advertentie", soort: "advertentie" },
    { datum: "2026-10-11", label: "Zonder soort" },
  ]);
  assert.deepEqual(k.benoemd.map((g) => g.label), ["Start Demand Gen", "Mailing", "Zonder soort"]);
  assert.deepEqual(k.geteld.map((g) => g.tekst), ["2 posts", "1 advertentie"]);
});
