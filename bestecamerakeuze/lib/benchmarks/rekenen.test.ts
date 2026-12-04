import assert from "node:assert/strict";
import { test } from "node:test";
import type { Item } from "./items";
import { berekenBenchmarks, groepTekst, kwantiel, statistiek, telItemMee } from "./rekenen";

const periode = { van: "2025-12-01", tot: "2026-11-30" };

function meta(bedrijf: Item["bedrijf"], soort: Item["soort"], i: number, v: Item["v"]): Item {
  return { bron: "meta_ads", bedrijf, soort, subtype: "", sleutel: `${bedrijf}-${i}`, naam: `c${i}`, v };
}

test("kwantiel en statistiek: met de hand nagerekend (type 7)", () => {
  assert.equal(kwantiel([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(kwantiel([1, 2, 3, 4], 0.25), 1.75);
  assert.equal(kwantiel([1, 2, 3, 4], 0.75), 3.25);
  const s = statistiek([4, 1, 3, 2, 10]);
  assert.deepEqual(s, { aantal: 5, mediaan: 3, p25: 2, p75: 4, min: 1, max: 10, gemiddelde: 4 });
});

test("berekenBenchmarks: verdeling per campagne, gewogen gemiddelde over de som", () => {
  // Vijf actiecampagnes van VDU; CTR op linkklikken 1, 2, 3, 4, 5 %.
  const items = [1, 2, 3, 4, 5].map((ctr, i) =>
    meta("Van den Udenhout", "actie", i, { uitgaven: 200, vertoningen: 1000 * (i + 1), linkklikken: (ctr / 100) * 1000 * (i + 1), klikken: 0 }),
  );
  // Te klein (onder de drempel): telt niet mee.
  items.push(meta("Van den Udenhout", "actie", 9, { uitgaven: 50, vertoningen: 5000, linkklikken: 500 }));
  const regels = berekenBenchmarks("meta_ads", items, periode);
  const ctr = regels.find((r) => r.metric === "ctr_link" && r.bedrijf === "Van den Udenhout" && r.subtype === "")!;
  assert.equal(ctr.aantal, 5);
  assert.equal(ctr.mediaan, 3);
  assert.equal(ctr.p25, 2);
  assert.equal(ctr.p75, 4);
  assert.equal(ctr.gemiddelde, 3);
  // Gewogen: (10+40+90+160+250) / 15000 × 100 = 3,6667
  assert.equal(ctr.gewogen_gemiddelde, 3.6667);
  assert.equal(ctr.groep_tekst, "5 actiecampagnes van Van den Udenhout op Meta");
  assert.equal(ctr.hoger_is_beter, true);
  assert.equal(ctr.periode_van, "2025-12-01");
  // Kosten per lead: geen campagne heeft 5 leads, dus geen regel.
  assert.equal(regels.some((r) => r.metric === "kosten_per_lead"), false);
});

test("berekenBenchmarks: Porsche samen, en kleine groepen blijven bewaard", () => {
  const v = { uitgaven: 300, vertoningen: 10000, linkklikken: 100, klikken: 200 };
  const items = [
    meta("Porsche Centrum Brabant", "actie", 1, v),
    meta("Porsche Centrum Brabant", "actie", 2, v),
    meta("Porsche Centrum Maastricht", "actie", 3, v),
    meta("PGZ", "actie", 4, v),
  ];
  const regels = berekenBenchmarks("meta_ads", items, periode).filter((r) => r.metric === "ctr_link");
  const per = Object.fromEntries(regels.map((r) => [r.bedrijf, r.aantal]));
  assert.deepEqual(per, {
    "PGZ": 1,
    "Porsche Brabant en Maastricht": 3,
    "Porsche Centrum Brabant": 2,
    "Porsche Centrum Maastricht": 1,
  });
  assert.equal(
    regels.find((r) => r.bedrijf === "Porsche Brabant en Maastricht")!.groep_tekst,
    "maar 3 actiecampagnes van Porsche Centrum Brabant en Maastricht samen op Meta",
  );
  assert.equal(regels.find((r) => r.bedrijf === "PGZ")!.groep_tekst, "maar 1 actiecampagne van PGZ op Meta");
});

test("telItemMee: posts niet betaald en minstens 14 dagen oud", () => {
  const post = (extra: Partial<Item>): Item => ({
    bron: "instagram", bedrijf: "VELOO", soort: "overig", subtype: "Reel", sleutel: "p", naam: "", datum: "2026-10-01", v: { vertoningen: 10 }, ...extra,
  });
  assert.equal(telItemMee(post({}), periode), true);
  assert.equal(telItemMee(post({ betaald: true }), periode), false);
  assert.equal(telItemMee(post({ datum: "2026-11-20" }), periode), false);
  assert.equal(telItemMee(post({ datum: "2026-11-16" }), periode), true);
});

test("groepTekst: subtype bij campagnes en posts, pagina's op de website", () => {
  assert.equal(groepTekst("google_ads", "Van den Udenhout", "actie", "Demand Gen", 9), "9 Demand Gen-actiecampagnes van Van den Udenhout op Google Ads");
  assert.equal(groepTekst("instagram", "Bentley Maastricht", "werving", "Reel", 3), "maar 3 vacatureposts (reel) van Bentley Maastricht op Instagram");
  assert.equal(groepTekst("ga4", "Van den Udenhout", "actie", "", 67), "67 actiepagina's van Van den Udenhout op de website");
  assert.equal(groepTekst("facebook", "VELOO", "overig", "", 12), "12 overige posts van VELOO op Facebook");
});
