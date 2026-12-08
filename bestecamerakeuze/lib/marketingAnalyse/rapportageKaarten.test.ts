import assert from "node:assert/strict";
import test from "node:test";
import { tabbladenVoor } from "@/lib/marketingAnalyse/rekenen";
import {
  leesRapportageKeuze,
  rapportageKaarten,
  reeksUitGrafiek,
  standaardRapportageKaarten,
  verloopKorrels,
  verloopVan,
  zonderPeriode,
} from "@/lib/marketingAnalyse/rapportageKaarten";
import type { Grafiek, Sectie } from "@/lib/marketingAnalyse/types";

const M = ["2026-08", "2026-09", "2026-10"];
const g = (titel: string, type: Grafiek["type"], reeksen: Grafiek["reeksen"], x = M, eenheid: Grafiek["eenheid"] = "aantal"): Grafiek => ({ titel, type, x, reeksen, eenheid });

// De opbouw van de HRM campagne (versie 3), ingekort.
const secties = [
  {
    stap: 1,
    titel: "Maandoverzicht",
    kerncijfers: [
      { label: "Uitgaven oktober", waarde: 8370, eenheid: "euro" },
      { label: "Leads via social media oktober", waarde: 433, eenheid: "aantal" },
      { label: "Kosten per lead oktober", waarde: 16.85, eenheid: "euro" },
      { label: "Sollicitaties website oktober", waarde: 554, eenheid: "aantal" },
    ],
    grafieken: [g("Leads per maand per cluster", "staaf", [{ naam: "VDU", waarden: [100, 150, 155] }, { naam: "PGZ", waarden: [90, 140, 278] }])],
  },
  {
    stap: 2,
    titel: "Investering",
    kerncijfers: [
      { label: "Uitgaven oktober", waarde: 8370, eenheid: "euro" },
      { label: "Uitgaven sinds 1 januari", waarde: 57868, eenheid: "euro" },
    ],
    grafieken: [
      g("Uitgaven per maand", "staaf", [{ naam: "Meta Ads", waarden: [5000, 5000, 7300] }, { naam: "Google Ads", waarden: [1000, 1245, 1070] }], M, "euro"),
      g("Uitgaven per week", "staaf", [{ naam: "Meta Ads", waarden: [1, 2] }], ["2026-10-19", "2026-10-26"], "euro"),
    ],
  },
  {
    stap: 3,
    titel: "Leads via social media",
    kerncijfers: [{ label: "Leads oktober", waarde: 433, eenheid: "aantal" }],
    grafieken: [
      g("Kosten per lead per maand", "lijn", [{ naam: "Groep", waarden: [20, 18.84, 16.85] }, { naam: "PGZ", waarden: [9, 10, 8] }], M, "euro"),
    ],
  },
  { stap: 4, titel: "Sollicitaties op de website", kerncijfers: [{ label: "Sollicitaties oktober", waarde: 554, eenheid: "aantal" }], grafieken: [g("Sollicitaties per maand", "staaf", [{ naam: "udenhout.nl", waarden: [500, 502, 507] }, { naam: "pgz.nl", waarden: [40, 28, 47] }])] },
  { stap: 5, titel: "Vacaturepagina's", kerncijfers: [{ label: "Sessies oktober", waarde: 4169, eenheid: "aantal" }], grafieken: [g("Sessies op vacaturepagina's per maand", "staaf", [{ naam: "VDU", waarden: [3000, 3843, 4169] }])] },
  { stap: 6, titel: "Campagnes", kerncijfers: [{ label: "Grootste campagne", waarde: "Schade", eenheid: "tekst" }, { label: "Campagnes met uitgaven oktober", waarde: 30, eenheid: "aantal" }] },
] as Sectie[];

const tabs = tabbladenVoor({ formaat: 3, secties }, { rapportage: true, bedrijven: [] });
const kaarten = rapportageKaarten(tabs);
const per = (label: string) => kaarten.find((k) => k.label === label)!;

test("rapportageKaarten: alleen getallen, een cijfer uit een latere stap krijgt de naam van de stap", () => {
  assert.ok(!kaarten.some((k) => k.cijfer.eenheid === "tekst"));
  assert.ok(per("Vacaturepagina's: sessies oktober"));
  assert.ok(per("Leads oktober"), "noemt de stap al");
});

test("rapportageKaarten: het mini grafiekje komt uit de grafiek met dezelfde naam, per maand", () => {
  assert.deepEqual(per("Uitgaven oktober").reeks?.waarden, [6000, 6245, 8370]);
  assert.deepEqual(per("Leads via social media oktober").reeks?.waarden, [190, 290, 433]);
  assert.deepEqual(per("Kosten per lead oktober").reeks?.waarden, [20, 18.84, 16.85], "de reeks Groep, niet de som");
  assert.deepEqual(per("Sollicitaties website oktober").reeks?.waarden, [540, 530, 554]);
  assert.equal(per("Campagnes: campagnes met uitgaven oktober")?.reeks ?? null, null, "geen grafiek: geen reeks");
});

test("reeksUitGrafiek: een lijn per onderdeel zonder totaal tellen we niet op", () => {
  assert.equal(reeksUitGrafiek(g("Kosten per lead per maand", "lijn", [{ naam: "VDU", waarden: [1, 2, 3] }, { naam: "PGZ", waarden: [1, 2, 3] }])), null);
  assert.equal(reeksUitGrafiek(g("Per bedrijf", "staaf", [{ naam: "VDU", waarden: [1, 2] }], ["VDU", "PGZ"])), null, "geen datums");
});

test("standaardRapportageKaarten: het overzicht plus het hoofdcijfer van elke volgende stap, zonder dubbelen", () => {
  const ids = standaardRapportageKaarten(kaarten, tabs);
  assert.deepEqual(
    ids.map((id) => kaarten.find((k) => k.id === id)!.label),
    ["Uitgaven oktober", "Leads via social media oktober", "Kosten per lead oktober", "Sollicitaties website oktober", "Vacaturepagina's: sessies oktober"],
  );
});

test("leesRapportageKeuze: alleen cijfers van deze versie, anders de standaard", () => {
  const standaard = standaardRapportageKaarten(kaarten, tabs);
  assert.deepEqual(leesRapportageKeuze(null, kaarten, standaard), standaard);
  assert.deepEqual(leesRapportageKeuze('["sectie-5#0","bestaat-niet"]', kaarten, standaard), ["sectie-5#0"]);
  assert.deepEqual(leesRapportageKeuze("kapot", kaarten, standaard), standaard);
});

test("verloopVan: uitgaven en leads per maand, elk met zijn eigen schaal", () => {
  const v = verloopVan(kaarten, standaardRapportageKaarten(kaarten, tabs), "maand")!;
  assert.equal(v.korrel, "maand");
  assert.equal(v.a.naam, "Uitgaven");
  assert.equal(v.a.eenheid, "euro");
  assert.equal(v.b?.naam, "Leads via social media");
  assert.deepEqual(v.punten.at(-1), { x: "2026-10", a: 8370, b: 433 });
});

// Het weekrapport (8 december 2026): de kerncijfers gaan over een week, en er zijn week- én maandgrafieken.
const W = ["2026-11-23", "2026-11-30"];
const weekSecties = [
  {
    stap: 1,
    titel: "Weekoverzicht",
    kerncijfers: [
      { label: "Uitgaven week 49", waarde: 2100, eenheid: "euro" },
      { label: "Leads via social media week 49", waarde: 101, eenheid: "aantal" },
    ],
    grafieken: [
      g("Uitgaven per week", "staaf", [{ naam: "Meta Ads", waarden: [1800, 2000] }, { naam: "Google Ads", waarden: [90, 100] }], W, "euro"),
      g("Leads via social media per week", "staaf", [{ naam: "Van den Udenhout", waarden: [70, 80] }, { naam: "VELOO", waarden: [20, 21] }], W),
      g("Uitgaven per maand", "staaf", [{ naam: "Meta Ads", waarden: [7000, 7500, 8000] }], M, "euro"),
      g("Leads via social media per maand", "staaf", [{ naam: "Van den Udenhout", waarden: [300, 320, 400] }], M),
    ],
  },
] as Sectie[];
const weekTabs = tabbladenVoor({ formaat: 3, secties: weekSecties }, { rapportage: true, bedrijven: [] });
const weekKaarten = rapportageKaarten(weekTabs);

test("verloopVan: standaard per week, met een schakelaar naar maand", () => {
  const standaard = standaardRapportageKaarten(weekKaarten, weekTabs);
  assert.deepEqual(verloopKorrels(weekKaarten, standaard), ["week", "maand"]);
  const week = verloopVan(weekKaarten, standaard)!;
  assert.equal(week.korrel, "week");
  assert.equal(week.a.naam, "Uitgaven");
  assert.equal(week.b?.naam, "Leads via social media");
  assert.deepEqual(week.punten.at(-1), { x: "2026-11-30", a: 2100, b: 101 });
  const maand = verloopVan(weekKaarten, standaard, "maand")!;
  assert.deepEqual(maand.punten.at(-1), { x: "2026-10", a: 8000, b: 400 });
});

test("verloopVan: zonder weekreeks valt de standaard terug op maand", () => {
  const maandTabs = tabbladenVoor({ formaat: 3, secties: [{ ...weekSecties[0], grafieken: weekSecties[0].grafieken!.slice(2) }] as Sectie[] }, { rapportage: true, bedrijven: [] });
  const k = rapportageKaarten(maandTabs);
  const standaard = standaardRapportageKaarten(k, maandTabs);
  assert.deepEqual(verloopKorrels(k, standaard), ["maand"]);
  assert.equal(verloopVan(k, standaard)?.korrel, "maand");
});

test("zonderPeriode haalt een week aan het eind weg", () => {
  assert.equal(zonderPeriode("Uitgaven week 49"), "Uitgaven");
  assert.equal(zonderPeriode("Leads via social media vorige week"), "Leads via social media");
  assert.equal(zonderPeriode("Sollicitaties wk 49"), "Sollicitaties");
});

test("zonderPeriode haalt alleen een maand aan het eind weg", () => {
  assert.equal(zonderPeriode("Leads via social media oktober"), "Leads via social media");
  assert.equal(zonderPeriode("Uitgaven oktober 2026"), "Uitgaven");
  assert.equal(zonderPeriode("Uitgaven sinds 1 januari"), "Uitgaven sinds 1 januari");
});
