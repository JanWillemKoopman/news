import assert from "node:assert/strict";
import { test } from "node:test";
import { cijferKleur, dagenRond, isoDag, reeksKleur, reeksUitleg, voorstelKleur } from "./analyseStatus";

test("dagenRond: de laatste zondagen en de volgende", () => {
  assert.equal(isoDag("2026-12-13"), 7);
  assert.equal(isoDag("2026-12-14"), 1);
  assert.deepEqual(dagenRond("2026-12-11", [7], 3), ["2026-11-22", "2026-11-29", "2026-12-06", "2026-12-13"]);
  // Op een zondag zelf telt die zondag mee en is de volgende een week later.
  assert.deepEqual(dagenRond("2026-12-13", [7], 2), ["2026-12-06", "2026-12-13", "2026-12-20"]);
  assert.deepEqual(dagenRond("2026-12-11", [3, 5], 2), ["2026-12-09", "2026-12-11", "2026-12-16"]);
});

test("reeksKleur: grijs zolang er nog een run komt, rood daarna", () => {
  const bezig = { status: "bezig" as const, pogingen: 1 };
  assert.equal(reeksKleur(bezig, "2026-12-13", "zondag", "2026-12-13", "18:00"), "grijs");
  assert.equal(reeksKleur(bezig, "2026-12-13", "zondag", "2026-12-14", "07:59"), "grijs");
  assert.equal(reeksKleur(bezig, "2026-12-13", "zondag", "2026-12-14", "08:00"), "rood");
  assert.equal(reeksKleur({ status: "klaar", pogingen: 2, versie: 4 }, "2026-12-13", "zondag", "2026-12-20", "10:00"), "groen");
  assert.equal(reeksKleur({ status: "mislukt", pogingen: 3 }, "2026-12-13", "zondag", "2026-12-13", "23:30"), "rood");
  // HRM op maandag: na 12:00 is een open rapport rood.
  assert.equal(reeksKleur({ status: "gepland", pogingen: 0 }, "2026-12-14", "hrm", "2026-12-14", "11:00"), "grijs");
  assert.equal(reeksKleur({ status: "gepland", pogingen: 0 }, "2026-12-14", "hrm", "2026-12-14", "12:00"), "rood");
  // Zonder regel: toekomst grijs, verleden niets.
  assert.equal(reeksKleur(null, "2026-12-20", "zondag", "2026-12-13", "10:00"), "grijs");
  assert.equal(reeksKleur(null, "2026-12-06", "zondag", "2026-12-13", "10:00"), null);
});

test("reeksUitleg", () => {
  assert.equal(reeksUitleg({ status: "klaar", pogingen: 1, versie: 12 }, "groen", true), "Gelukt: versie 12.");
  assert.match(reeksUitleg({ status: "gepland", pogingen: 1, fout: "Limiet." }, "grijs", true), /volgende run.*Limiet/);
  assert.match(reeksUitleg({ status: "mislukt", pogingen: 3, fout: "x" }, "rood", true), /Niet gelukt na 3 pogingen/);
});

test("cijferKleur en voorstelKleur", () => {
  assert.equal(cijferKleur({ status: "klaar" }, "2026-12-11", "2026-12-11", "08:00"), "groen");
  assert.equal(cijferKleur({ status: "niet-nodig" }, "2026-12-11", "2026-12-11", "08:00"), "groen");
  assert.equal(cijferKleur({ status: "deels" }, "2026-12-11", "2026-12-11", "08:00"), "rood");
  assert.equal(cijferKleur(null, "2026-12-11", "2026-12-11", "05:00"), "grijs");
  assert.equal(cijferKleur(null, "2026-12-10", "2026-12-11", "05:00"), null);
  assert.equal(voorstelKleur(false, "2026-12-11", "2026-12-11", "09:00"), "grijs");
  assert.equal(voorstelKleur(false, "2026-12-11", "2026-12-11", "12:30"), "rood");
  assert.equal(voorstelKleur(true, "2026-12-09", "2026-12-11", "12:30"), "groen");
});
