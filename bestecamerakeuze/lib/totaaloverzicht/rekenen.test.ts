import assert from "node:assert/strict";
import test from "node:test";
import { cijfersVan, eenJaarTerug, perioden, somTussen, totaalkaart, verschilPct, type Overzicht } from "@/lib/totaaloverzicht/rekenen";

test("eenJaarTerug: dezelfde dag, en 29 februari wordt 28 februari", () => {
  assert.equal(eenJaarTerug("2026-11-28"), "2025-11-28");
  assert.equal(eenJaarTerug("2028-02-29"), "2027-02-28");
});

test("perioden: YTD, vorig jaar, vier weken en de vier weken ervoor sluiten op elkaar aan", () => {
  const p = perioden("2026-11-28");
  assert.deepEqual([p.ytdVan, p.ytdTot, p.vorigVan, p.vorigTot], ["2026-01-01", "2026-11-28", "2025-01-01", "2025-11-28"]);
  assert.deepEqual([p.vierVan, p.vierTot, p.ervoorVan, p.ervoorTot], ["2026-11-01", "2026-11-28", "2026-10-04", "2026-10-31"]);
});

test("somTussen en verschilPct: null als er niets is, nooit 0", () => {
  assert.equal(somTussen(undefined, "2026-01-01", "2026-12-31"), null);
  assert.equal(somTussen({ "2026-03-01": 5, "2026-03-02": 7 }, "2026-03-01", "2026-03-01"), 5);
  assert.equal(somTussen({ "2026-03-01": 5 }, "2026-04-01", "2026-04-30"), null);
  assert.equal(verschilPct(120, 100), 20);
  assert.equal(verschilPct(50, 100), -50);
  assert.equal(verschilPct(10, 0), null);
  assert.equal(verschilPct(null, 10), null);
});

test("cijfersVan telt de vier perioden", () => {
  const reeks: Record<string, number> = { "2025-05-01": 100, "2026-05-01": 150, "2026-11-20": 10, "2026-10-20": 5 };
  const c = cijfersVan(reeks, perioden("2026-11-28"));
  assert.equal(c.ytd, 165);
  assert.equal(c.ytdVorig, 100);
  assert.equal(c.ytdVerschil, 65);
  assert.equal(c.vier, 10);
  assert.equal(c.vierErvoor, 5);
  assert.equal(c.vierVerschil, 100);
});

const leeg = { uitgaven: {}, leads: {}, impressies: {} };
function overzicht(): Overzicht {
  return {
    berekendOp: "2026-11-30T10:00:00Z",
    fouten: [],
    jaren: {
      "2025": { tot: { uitgaven: "2025-12-31", leads: "2025-12-31", impressies: "2025-12-31" }, dagen: { ...leeg, uitgaven: { udenhout: { "2025-06-01": 1000 } } } },
      "2026": {
        tot: { uitgaven: "2026-11-28", leads: "2026-11-28", impressies: null },
        dagen: { ...leeg, uitgaven: { udenhout: { "2026-06-01": 1500, "2026-11-20": 100 }, veloo: { "2026-02-01": 400 } } },
      },
    },
  };
}

test("totaalkaart: totaal en verdeling; het verschil rekent alleen over bedrijven met cijfers in beide jaren", () => {
  const k = totaalkaart(overzicht(), "uitgaven", 2026)!;
  assert.equal(k.tot, "2026-11-28");
  assert.equal(k.totaal.ytd, 2000);
  assert.equal(k.perBedrijf.find((b) => b.sleutel === "udenhout")!.ytd, 1600);
  assert.equal(k.perBedrijf.find((b) => b.sleutel === "veloo")!.ytdVerschil, null);
  // Veloo heeft vorig jaar niets: het verschil gaat over Van den Udenhout alleen (1600 tegen 1000).
  assert.equal(k.totaal.ytdVerschil, 60);
  assert.deepEqual(k.vergelijkDeel, { met: 1, van: 2 });
});

test("totaalkaart: een metric zonder cijfers geeft geen kaart", () => {
  assert.equal(totaalkaart(overzicht(), "impressies", 2026), null);
  assert.equal(totaalkaart(null, "uitgaven", 2026), null);
});
