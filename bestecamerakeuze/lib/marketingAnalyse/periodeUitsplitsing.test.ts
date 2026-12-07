import assert from "node:assert/strict";
import test from "node:test";
import { uitsplitsingenVan, verloopVan } from "@/lib/marketingAnalyse/cijferUitsplitsing";
import { periodeLabel, periodeUitsplitsingen, periodeVan, telwoorden, type Bronnen } from "@/lib/marketingAnalyse/periodeUitsplitsing";
import { datasetUitTabel } from "@/lib/marketingAnalyse/stapTabel";
import type { DataSet, Grafiek, Kerncijfer, Tabel } from "@/lib/marketingAnalyse/types";

// De tabellen en grafieken van de HRM campagne (versie 3, 27 november 2026), ingekort tot wat de tests nodig hebben.
const investeringPerBedrijf: Tabel = {
  titel: "Per bedrijf",
  kolommen: [{ label: "Bedrijf" }, { label: "Meta sinds 1 jan", eenheid: "euro" }, { label: "Totaal sinds 1 jan", eenheid: "euro" }, { label: "Oktober", eenheid: "euro" }, { label: "September", eenheid: "euro" }, { label: "Verschil" }],
  rijen: [
    ["Van den Udenhout", 33135.42, 38014.45, 5030.93, 4153.21, "+21%"],
    ["Instra", 1217.35, 1217.35, 163.43, 116.34, "+40%"],
    ["Caromi", 281.92, 281.92, 172.72, 95.25, "+81%"],
    ["Subtotaal Van den Udenhout", 34634.69, 39513.72, 5367.08, 4364.8, "+23%"],
    ["VELOO", 1743.62, 1743.62, 430.04, 363.51, "+18%"],
    ["Porsche Groep Zuid (PCB en PGZ samen)", 9775.84, 11210.17, 1717.78, 961.53, "+79%"],
    ["Porsche Centrum Maastricht", 3616.39, 5058.04, 855.48, 555.68, "+54%"],
    ["Bentley Maastricht", 342.6, 342.6, 0, 0, "n.v.t."],
    ["Subtotaal PGZ", 13734.83, 16610.82, 2573.26, 1517.21, "+70%"],
  ],
};
const investeringPerFunctie: Tabel = {
  titel: "Per functiegroep",
  kolommen: [{ label: "Functiegroep" }, { label: "Totaal sinds 1 jan", eenheid: "euro" }, { label: "Oktober", eenheid: "euro" }],
  rijen: [
    ["Techniek en werkplaats", 23372.78, 2973.52],
    ["Employer branding", 9043.35, 1889.13],
    ["Kantoor", 7553.06, 709.56],
    ["Service en logistiek", 6096.97, 916.65],
    ["Schade", 5705.53, 1024.04],
    ["Verkoop", 4109.82, 426.04],
    ["Instroom en opleiding", 1986.64, 431.44],
  ],
};
const leadsPerBedrijf: Tabel = {
  titel: "Per bedrijf",
  kolommen: [{ label: "Bedrijf" }, { label: "Leads sinds 1 jan", eenheid: "aantal" }, { label: "Leads oktober", eenheid: "aantal" }, { label: "Leads september", eenheid: "aantal" }, { label: "Per lead oktober", eenheid: "euro" }],
  rijen: [
    ["Van den Udenhout", 2014, 141, 148, 30.3],
    ["Instra", 41, 3, 3, 54.48],
    ["Caromi", 25, 11, 10, 15.7],
    ["Subtotaal Van den Udenhout", 2080, 155, 161, 29.73],
    ["VELOO", 113, 20, 14, 21.5],
    ["Porsche Groep Zuid (PCB en PGZ samen)", 1917, 162, 69, 9.66],
    ["Porsche Centrum Maastricht", 519, 96, 46, 7.23],
    ["Bentley Maastricht", 98, 0, 0, null],
    ["Subtotaal PGZ", 2534, 258, 115, 8.75],
  ],
};
const sollicitaties: Tabel = {
  titel: "Waar de sollicitaties vandaan komen",
  kolommen: [{ label: "Herkomst" }, { label: "Website", eenheid: "tekst" }, { label: "Oktober", eenheid: "aantal" }, { label: "September", eenheid: "aantal" }],
  rijen: [
    ["Google organisch", "udenhout.nl", 169, 149],
    ["Google Ads merkcampagne", "udenhout.nl", 146, 151],
    ["Google Ads vacaturecampagnes", "udenhout.nl", 47, 36],
    ["Overig", "udenhout.nl", 59, 60],
    ["Direct", "udenhout.nl", 26, 37],
    ["Bing", "udenhout.nl", 60, 69],
    ["Google organisch", "pgz.nl", 37, 20],
    ["Direct", "pgz.nl", 10, 8],
  ],
};
const M = ["2026-08", "2026-09", "2026-10"];
const grafieken: Grafiek[] = [
  { titel: "Uitgaven per maand", type: "staaf", eenheid: "euro", x: M, reeksen: [{ naam: "Meta Ads", waarden: [5755.13, 5465.04, 7297.58] }, { naam: "Google Ads", waarden: [774.29, 780.47, 1072.8] }] },
  { titel: "Leads per maand per cluster", type: "staaf", eenheid: "aantal", x: M, reeksen: [{ naam: "Van den Udenhout", waarden: [134, 161, 155] }, { naam: "PGZ", waarden: [165, 115, 258] }, { naam: "VELOO", waarden: [12, 14, 20] }] },
  { titel: "Kosten per lead per maand", type: "lijn", eenheid: "euro", x: M, reeksen: [{ naam: "Groep", waarden: [18.51, 18.84, 16.85] }, { naam: "Van den Udenhout", waarden: [25.84, 24.17, 29.73] }, { naam: "PGZ", waarden: [12.77, 10.52, 8.75] }] },
];
const ds = (t: Tabel) => datasetUitTabel(t) as DataSet;
const alles: Bronnen = {
  datasets: [],
  grafieken: [],
  overig: { datasets: [ds(investeringPerBedrijf), ds(investeringPerFunctie), ds(leadsPerBedrijf), ds(sollicitaties)], grafieken },
  maand: 9,
};
const c = (label: string, waarde: number, eenheid: Kerncijfer["eenheid"] = "aantal"): Kerncijfer => ({ label, waarde, eenheid });
const som = (rijen: { waarde: number }[]) => Math.round(rijen.reduce((t, r) => t + r.waarde, 0) * 100) / 100;

test("periodeVan en telwoorden: de maand, 'sinds' en wat er geteld wordt", () => {
  assert.deepEqual(periodeVan("Leads via social media oktober"), { soort: "maand", maand: 9 });
  assert.deepEqual(periodeVan("Totaal sinds 1 jan"), { soort: "sinds" });
  assert.equal(periodeVan("Sessies"), null);
  assert.deepEqual([...telwoorden("Per lead oktober")], ["lead"]);
  assert.deepEqual([...telwoorden("Sollicitaties udenhout.nl (sinds 10 juni)")], ["sollicitaties", "udenhout.nl"]);
});

test("subtotaalregels staan niet in een dataset uit een tabel", () => {
  assert.ok(!ds(investeringPerBedrijf).rijen.some((r) => /subtotaal/i.test(r.d.d0)));
  assert.equal(ds(investeringPerBedrijf).rijen.length, 7);
});

test("Uitgaven oktober: per bedrijf, per platform en per functiegroep, allemaal opgeteld tot het cijfer", () => {
  const s = periodeUitsplitsingen(c("Uitgaven oktober", 8370.38, "euro"), alles);
  assert.deepEqual(s.map((x) => x.dimensie), ["bedrijf", "platform", "functiegroep"]);
  for (const x of s) assert.equal(som(x.rijen), 8370.38);
  assert.equal(s[0].titel, "Uitgaven per bedrijf");
  assert.ok(s[0].optelbaar);
});

test("Leads via social media oktober: de kolom 'Leads oktober', niet september of per lead", () => {
  const s = periodeUitsplitsingen(c("Leads via social media oktober", 433), alles);
  assert.equal(s[0].dimensie, "bedrijf");
  assert.equal(som(s[0].rijen), 433);
  assert.equal(s[0].rijen.find((r) => r.label === "Porsche Centrum Maastricht")?.waarde, 96);
  // Per cluster uit de grafiek is dezelfde indeling als per bedrijf: één keer.
  assert.ok(!s.some((x) => x.dimensie === "cluster"));
});

test("Kosten per lead oktober: een verhouding per bedrijf, nooit opgeteld", () => {
  const s = periodeUitsplitsingen(c("Kosten per lead oktober", 16.85, "euro"), alles);
  assert.equal(s[0].dimensie, "bedrijf");
  assert.equal(s[0].optelbaar, false);
  assert.equal(s[0].rijen.find((r) => r.label === "Van den Udenhout")?.waarde, 30.3);
  assert.ok(!s[0].rijen.some((r) => r.label === "Bentley Maastricht"), "geen waarde: geen regel");
});

test("Kosten per lead per cluster komt uit de grafiek als de reeks Groep het cijfer is", () => {
  const s = periodeUitsplitsingen(c("Kosten per lead oktober", 16.85, "euro"), { datasets: [], grafieken, maand: 9 });
  assert.equal(s[0].dimensie, "cluster");
  assert.deepEqual(s[0].rijen.map((r) => r.waarde), [29.73, 8.75]);
  assert.deepEqual(periodeUitsplitsingen(c("Kosten per lead oktober", 20, "euro"), { datasets: [], grafieken, maand: 9 }), [], "Groep is geen 20");
});

test("Uitgaven sinds 1 januari: de kolom 'Totaal sinds 1 jan', niet 'Meta sinds 1 jan'", () => {
  const s = periodeUitsplitsingen(c("Uitgaven sinds 1 januari", 57868.16, "euro"), alles);
  assert.equal(s[0].dimensie, "bedrijf");
  assert.equal(som(s[0].rijen), 57868.15);
});

test("Sollicitaties oktober: per herkomst en per website, ook als de herkomst op twee websites voorkomt", () => {
  const s = periodeUitsplitsingen(c("Sollicitaties website oktober", 554), alles);
  assert.deepEqual(s.map((x) => x.dimensie), ["herkomst", "website"]);
  assert.equal(s[0].rijen.find((r) => r.label === "Google organisch")?.waarde, 206);
  assert.deepEqual(s[1].rijen, [{ label: "udenhout.nl", waarde: 507 }, { label: "pgz.nl", waarde: 47 }]);
});

test("geen uitsplitsing als de onderdelen niet optellen tot het cijfer", () => {
  assert.deepEqual(periodeUitsplitsingen(c("udenhout.nl oktober", 507), alles), []);
  assert.deepEqual(periodeUitsplitsingen(c("Leads oktober", 500), alles), []);
});

test("uitsplitsingenVan gebruikt de periode, met aandeel; het verloop komt uit de maandgrafiek", () => {
  const bron = { datasets: [], grafieken: [], overig: alles.overig, maand: 9 };
  const u = uitsplitsingenVan(c("Leads via social media oktober", 433), bron);
  assert.equal(u[0].titel, "Leads via social media per bedrijf");
  assert.equal(u[0].rijen[0].label, "Porsche Groep Zuid (PCB en PGZ samen)");
  assert.equal(Math.round(u[0].rijen[0].aandeel ?? 0), 37);
  const v = verloopVan(c("Uitgaven oktober", 8370.38, "euro"), bron);
  assert.deepEqual(v?.punten.map((p) => p.label), ["aug 2026", "sep 2026", "okt 2026"]);
  assert.equal(v?.punten.at(-1)?.waarde, 8370.38);
});

test("periodeLabel", () => {
  assert.equal(periodeLabel("2026-10"), "okt 2026");
  assert.equal(periodeLabel("2026-10-05"), "5 okt");
  assert.equal(periodeLabel("Q3"), "Q3");
});

// Werving december 2026 (versie 4): de hover toonde "Kosten per 1.000 vertoningen per ad-id" met alleen nummers.
test("een id-kolom wordt in de hover de naam van de advertentie", () => {
  const ds: DataSet = {
    titel: "Per advertentie",
    dimensies: [{ id: "set", label: "Advertentieset" }, { id: "advertentie", label: "Advertentie" }, { id: "id", label: "Ad-id" }],
    metrics: [
      { id: "kosten", label: "Kosten", eenheid: "euro" },
      { id: "vertoningen", label: "Vertoningen", eenheid: "aantal" },
      { id: "cpm", label: "Kosten per 1.000 vertoningen", eenheid: "euro", teller: "kosten", noemer: "vertoningen", factor: 1000, hogerIsBeter: false },
    ],
    rijen: [
      { d: { set: "Interesses", advertentie: "Agenda vol", id: "52618045160475" }, m: { kosten: 20, vertoningen: 1000 } },
      { d: { set: "Interesses", advertentie: "Alles afgevinkt", id: "52618043724475" }, m: { kosten: 5, vertoningen: 1000 } },
      { d: { set: "Lookalike", advertentie: "Alles afgevinkt", id: "52618063782275" }, m: { kosten: 10, vertoningen: 1000 } },
    ],
  };
  const c: Kerncijfer = { label: "Kosten per 1.000 vertoningen", waarde: 11.67, eenheid: "euro" };
  const alle = uitsplitsingenVan(c, { datasets: [ds], grafieken: [] });
  const [u] = alle;
  assert.ok(u, "er is een uitsplitsing");
  assert.match(u.titel, /per advertentie$/);
  const labels = u.rijen.map((r) => r.label);
  assert.ok(labels.includes("Agenda vol · Interesses"), labels.join(", "));
  assert.ok(labels.includes("Alles afgevinkt · Lookalike"), labels.join(", "));
  assert.ok(!labels.some((l) => /\d{6,}/.test(l)), labels.join(", "));
});
