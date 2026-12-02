import assert from "node:assert/strict";
import test from "node:test";
import { isWeekReeks, maandLang, maandNaam, periodeCel, weekKort, weekLang, weekNummer } from "@/lib/marketingAnalyse/periodeLabels";

test("weeknummers volgens ISO", () => {
  assert.equal(weekNummer("2026-11-23"), 48);
  assert.equal(weekNummer("2026-12-28"), 53);
  assert.equal(weekNummer("2027-01-04"), 1);
  assert.equal(weekKort("2026-11-23"), "wk 48");
  assert.equal(weekLang("2026-11-23"), "Week 48 · 23–29 nov 2026");
  assert.equal(weekLang("2026-11-30"), "Week 49 · 30 nov – 6 dec 2026");
  // Een reeks die niet op maandag begint: de week loopt toch van maandag tot zondag.
  assert.equal(weekLang("2026-12-02"), "Week 49 · 30 nov – 6 dec 2026");
});

test("isWeekReeks: alleen datums die 7 dagen na elkaar liggen", () => {
  assert.equal(isWeekReeks(["2026-11-16", "2026-11-23", "2026-11-30"]), true);
  assert.equal(isWeekReeks(["2026-11-23"]), true);
  assert.equal(isWeekReeks(["2026-11-25"]), false);
  assert.equal(isWeekReeks(["2026-11-23", "2026-11-24"]), false);
  assert.equal(isWeekReeks(["2026-10", "2026-11"]), false);
  assert.equal(isWeekReeks([]), false);
});

test("maanden bij naam", () => {
  assert.equal(maandNaam("2026-11"), "november");
  assert.equal(maandNaam("2026-03", true), "mrt");
  assert.equal(maandLang("2026-11"), "november 2026");
});

test("periodeCel: weekkolom en maanden", () => {
  assert.equal(periodeCel("Week", "2026-11-23", "2026-12-02"), "wk 48");
  assert.equal(periodeCel("Datum", "2026-11-23", "2026-12-02"), null);
  assert.equal(periodeCel("Maand", "2026-10", "2026-12-02"), "oktober");
  assert.equal(periodeCel("Maand", "2025-10", "2026-12-02"), "oktober 2025");
  assert.equal(periodeCel("Campagne", "A2 | Leads", "2026-12-02"), null);
});
