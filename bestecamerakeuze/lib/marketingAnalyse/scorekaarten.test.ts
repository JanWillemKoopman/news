import assert from "node:assert/strict";
import test from "node:test";
import { leesScoreKeuze, leesWeekcijfers, scoreReeks, scoreWaarde, weekReeksen, STANDAARD_SCORES } from "@/lib/marketingAnalyse/scorekaarten";
import { terugblikVan, verbeterKolommen } from "@/lib/marketingAnalyse/terugblik";

const bron = { kosten: 1000, leads: 20, bezoekers: 500, ctr: 2.5, gehaaldPct: 40 };

test("scoreWaarde rekent dezelfde cijfers als de tabel", () => {
  const k = { klikken: 250, vertoningenAds: 10000 };
  assert.equal(scoreWaarde("cpc", bron, k), 4);
  assert.equal(scoreWaarde("cpm", bron, k), 100);
  assert.equal(scoreWaarde("kostenPerLead", bron, k), 50);
  assert.equal(scoreWaarde("kostenPerBezoeker", bron, k), 2);
  assert.equal(scoreWaarde("cpc", bron, null), null);
  assert.equal(scoreWaarde("doelGehaald", bron, null), 40);
});

test("leesScoreKeuze: alleen bekende id's, hoogstens vijf, anders de standaard", () => {
  assert.deepEqual(leesScoreKeuze(null), [...STANDAARD_SCORES]);
  assert.deepEqual(leesScoreKeuze("kapot"), [...STANDAARD_SCORES]);
  assert.deepEqual(leesScoreKeuze('["leads","leads","onzin","cpm"]'), ["leads", "cpm"]);
  assert.equal(leesScoreKeuze('["uitgaven","leads","sessies","ctr","cpc","cpm"]').length, 5);
});

test("weekReeksen: eigen weekcijfers gaan voor, anders de weekgrafieken van de stappen", () => {
  const eigen = weekReeksen({ secties: [], weekcijfers: [{ start: "2026-10-05", uitgaven: 10, leads: 1 }, { start: "2026-09-28", uitgaven: 5 }] });
  assert.deepEqual(eigen.map((w) => w.start), ["2026-09-28", "2026-10-05"]);
  const uitGrafieken = weekReeksen({
    secties: [
      { stap: 1, titel: "", tab: "advertenties", grafieken: [{ titel: "Kosten per week", type: "staaf", eenheid: "euro", x: ["2026-09-28", "2026-10-05"], reeksen: [{ naam: "Meta", waarden: [3, 4] }, { naam: "Google", waarden: [2, null] }] }] },
      { stap: 2, titel: "", tab: "campagnepagina", grafieken: [{ titel: "Sessies per week", type: "staaf", eenheid: "aantal", x: ["2026-09-28", "2026-10-05"], reeksen: [{ naam: "Sessies", waarden: [100, 80] }] }] },
      { stap: 3, titel: "", tab: "conversies", grafieken: [{ titel: "Aanvragen per maand", type: "staaf", eenheid: "aantal", x: ["2026-09", "2026-10"], reeksen: [{ naam: "x", waarden: [1, 2] }] }] },
    ],
  } as never);
  assert.deepEqual(uitGrafieken.map((w) => [w.uitgaven, w.sessies, w.leads]), [[5, 100, null], [4, 80, null]]);
  assert.deepEqual(scoreReeks("leads", uitGrafieken), []);
  assert.deepEqual(scoreReeks("kostenPerBezoeker", uitGrafieken), [0.05, 0.05]);
});

test("leesWeekcijfers laat rommel vallen", () => {
  assert.deepEqual(leesWeekcijfers([{ start: "morgen" }, null, { start: "2026-10-05", uitgaven: "x", leads: 2 }]).map((w) => [w.start, w.uitgaven, w.leads]), [["2026-10-05", null, 2]]);
});

test("terugblikVan: eigen tekst gaat voor; anders afgeleid uit oordelen en kernpunten", () => {
  assert.deepEqual(terugblikVan({ secties: [], terugblik: { goed: ["A"], beter: ["B"] } }), { goed: ["A"], beter: ["B"] });
  const afgeleid = terugblikVan({
    secties: [
      { stap: 1, titel: "x", oordeel: "goed", kop: "Sessies stijgen" },
      { stap: 2, titel: "y", oordeel: "probleem", kop: "Weinig leads" },
      { stap: 3, titel: "z", oordeel: "geen-data", kop: "Niets" },
    ],
    kernpunten: { plus: { titel: "Plus", toelichting: "" }, min: null },
  });
  assert.deepEqual(afgeleid, { goed: ["Plus", "Sessies stijgen"], beter: ["Weinig leads"] });
});

test("verbeterKolommen: hoog is nu direct, de rest volgende keer, nooit een lege eerste kolom", () => {
  const a = (titel: string, prioriteit: "hoog" | "middel" | "laag") => ({ titel, toelichting: "", prioriteit });
  const k = verbeterKolommen([a("m", "middel"), a("h", "hoog"), a("l", "laag")]);
  assert.deepEqual(k.nu.map((x) => x.titel), ["h"]);
  assert.deepEqual(k.later.map((x) => x.titel), ["m", "l"]);
  assert.equal(k.nu[0].sleutel, "geheel-1");
  const zonder = verbeterKolommen([a("m", "middel"), a("l", "laag")]);
  assert.deepEqual(zonder.nu.map((x) => x.titel), ["m"]);
});

test("scoreWaarde: CPC en CPM op de mediakosten, kosten per lead en bezoeker op het totaal", () => {
  const k = { klikken: 250, vertoningenAds: 10000 };
  const metKanaal = { ...bron, kosten: 1200, mediakosten: 1000 };
  assert.equal(scoreWaarde("uitgaven", metKanaal, k), 1200);
  assert.equal(scoreWaarde("cpc", metKanaal, k), 4);
  assert.equal(scoreWaarde("cpm", metKanaal, k), 100);
  assert.equal(scoreWaarde("kostenPerLead", metKanaal, k), 60);
  assert.equal(scoreWaarde("kostenPerBezoeker", metKanaal, k), 2.4);
  const weken = leesWeekcijfers([
    { start: "2026-10-05", uitgaven: 120, mediakosten: 100, klikken: 50, leads: 2 },
    { start: "2026-10-12", uitgaven: 60, klikken: 30, leads: 3 },
  ]);
  assert.deepEqual(scoreReeks("cpc", weken), [2, 2]);
  assert.deepEqual(scoreReeks("kostenPerLead", weken), [60, 20]);
});
