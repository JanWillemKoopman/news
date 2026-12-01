import assert from "node:assert/strict";
import test from "node:test";
import { tabbladenVoor } from "@/lib/marketingAnalyse/rekenen";
import {
  leesRapportageKeuze,
  rapportageKaarten,
  reeksUitGrafiek,
  standaardRapportageKaarten,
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
  const v = verloopVan(kaarten, standaardRapportageKaarten(kaarten, tabs))!;
  assert.equal(v.korrel, "maand");
  assert.equal(v.a.naam, "Uitgaven");
  assert.equal(v.a.eenheid, "euro");
  assert.equal(v.b?.naam, "Leads via social media");
  assert.deepEqual(v.punten.at(-1), { x: "2026-10", a: 8370, b: 433 });
});

test("zonderPeriode haalt alleen een maand aan het eind weg", () => {
  assert.equal(zonderPeriode("Leads via social media oktober"), "Leads via social media");
  assert.equal(zonderPeriode("Uitgaven oktober 2026"), "Uitgaven");
  assert.equal(zonderPeriode("Uitgaven sinds 1 januari"), "Uitgaven sinds 1 januari");
});
