import assert from "node:assert/strict";
import { test } from "node:test";
import type { BenchmarkRegel } from "./rekenen";
import { alsKerncijferBenchmark, maakIndex, niveaus, zoekBenchmark } from "./zoeken";

function regel(bedrijf: string, subtype: string, aantal: number, extra: Partial<BenchmarkRegel> = {}): BenchmarkRegel {
  return {
    bedrijf, bron: "google_ads", soort: "actie", subtype, metric: "ctr", label: "CTR", eenheid: "procent", hoger_is_beter: true,
    aantal, eenheid_item: "campagnes", mediaan: 2, p25: 1, p75: 3, min: 0.5, max: 6, gemiddelde: 2.1, gewogen_gemiddelde: 2.2,
    groep_tekst: `${aantal} ${bedrijf} ${subtype}`, periode_van: "2025-12-01", periode_tot: "2026-11-30", ...extra,
  };
}

test("niveaus: Porsche valt terug op samen, de rest niet", () => {
  assert.deepEqual(niveaus({ bedrijf: "Porsche Centrum Brabant", bron: "google_ads", soort: "actie", subtype: "Search", metric: "ctr" }), [
    { bedrijf: "Porsche Centrum Brabant", subtype: "Search" },
    { bedrijf: "Porsche Centrum Brabant", subtype: "" },
    { bedrijf: "Porsche Brabant en Maastricht", subtype: "Search" },
    { bedrijf: "Porsche Brabant en Maastricht", subtype: "" },
  ]);
  assert.equal(niveaus({ bedrijf: "Van den Udenhout", bron: "google_ads", soort: "actie", metric: "ctr" }).length, 1);
});

test("zoekBenchmark: eerste niveau met 5, anders het meest specifieke met minstens 1", () => {
  const index = maakIndex([
    regel("Porsche Centrum Brabant", "Search", 2),
    regel("Porsche Centrum Brabant", "", 4),
    regel("Porsche Brabant en Maastricht", "Search", 6),
  ]);
  const v = { bedrijf: "Porsche Centrum Brabant", bron: "google_ads" as const, soort: "actie" as const, subtype: "Search", metric: "ctr" };
  assert.equal(zoekBenchmark(index, v)!.bedrijf, "Porsche Brabant en Maastricht");
  const klein = maakIndex([regel("Porsche Centrum Brabant", "Search", 2), regel("Porsche Centrum Brabant", "", 4)]);
  assert.equal(zoekBenchmark(klein, v)!.aantal, 2, "geen niveau met 5: het meest specifieke");
  assert.equal(zoekBenchmark(maakIndex([]), v), null);
  // Van den Udenhout nooit samengevoegd.
  const vdu = maakIndex([regel("Porsche Brabant en Maastricht", "", 20)]);
  assert.equal(zoekBenchmark(vdu, { ...v, bedrijf: "Van den Udenhout" }), null);
});

test("alsKerncijferBenchmark: velden voor de hover", () => {
  const b = alsKerncijferBenchmark(regel("PGZ", "", 3, { hoger_is_beter: null }));
  assert.equal(b.aantal, 3);
  assert.equal(b.zonderOordeel, true);
  assert.equal(b.periode, "dec 2025 – nov 2026");
  assert.equal(b.gemiddelde, 2.1);
  assert.equal(alsKerncijferBenchmark(regel("PGZ", "", 7, { hoger_is_beter: false })).hogerIsBeter, false);
});

test("hoverBenchmark: zin bij nul items, niets als de bron nooit is opgehaald", async () => {
  const { hoverBenchmark } = await import("./zoeken");
  const v = { bedrijf: "PGZ", bron: "meta_ads" as const, soort: "actie" as const, metric: "ctr_link" };
  assert.deepEqual(hoverBenchmark(maakIndex([]), new Set(), v), { benchmark: null, geenTekst: null });
  assert.equal(
    hoverBenchmark(maakIndex([]), new Set(["meta_ads"]), v).geenTekst,
    "Geen vergelijkbare actiecampagnes van PGZ op Meta in de afgelopen 12 maanden.",
  );
});
