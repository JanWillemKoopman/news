import assert from "node:assert/strict";
import { test } from "node:test";
import { cijferKleur, dagenRond, dataKleur, dataUitleg, isoDag, reeksKleur, reeksUitleg, samenvattingKleur, voorstelKleur } from "./analyseStatus";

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

test("dataKleur: per bron per nacht", () => {
  const nu = new Date("2026-12-11T09:00:00Z");
  const ok = { gestartOp: "2026-12-11T02:50:00Z", geeindigdOp: "2026-12-11T02:51:00Z", gelukt: true, rijen: 1200, fout: null };
  const fout = { gestartOp: "2026-12-11T05:28:00Z", geeindigdOp: null, gelukt: false, rijen: null, fout: "time-out" };
  assert.equal(dataKleur([ok], "2026-12-11", "2026-12-11", "10:00", nu), "groen");
  // Eén mislukte en één gelukte run: de data is er, dus groen (de uitleg noemt de mislukte).
  assert.equal(dataKleur([fout, ok], "2026-12-11", "2026-12-11", "10:00", nu), "groen");
  assert.match(dataUitleg([fout, ok], "groen", nu), /1 van 2 runs mislukt/);
  assert.equal(dataKleur([fout], "2026-12-11", "2026-12-11", "10:00", nu), "rood");
  // Gelukt maar niets binnengehaald telt als niet goed aangevuld.
  assert.equal(dataKleur([{ ...ok, rijen: 0 }], "2026-12-11", "2026-12-11", "10:00", nu), "rood");
  // Nog geen run: vóór 09:00 en voor morgen grijs, daarna rood.
  assert.equal(dataKleur([], "2026-12-11", "2026-12-11", "08:59", nu), "grijs");
  assert.equal(dataKleur([], "2026-12-11", "2026-12-11", "09:00", nu), "rood");
  assert.equal(dataKleur([], "2026-12-12", "2026-12-11", "10:00", nu), "grijs");
  // Bezig: grijs, tenzij al twee uur zonder einde.
  const bezig = { gestartOp: "2026-12-11T08:00:00Z", geeindigdOp: null, gelukt: null, rijen: null, fout: null };
  assert.equal(dataKleur([bezig], "2026-12-11", "2026-12-11", "10:00", nu), "grijs");
  assert.equal(dataKleur([{ ...bezig, gestartOp: "2026-12-11T06:00:00Z" }], "2026-12-11", "2026-12-11", "10:00", nu), "rood");
  // Een bron die toen nog niet bestond, krijgt geen bolletje.
  assert.equal(dataKleur([], "2026-12-10", "2026-12-11", "10:00", nu, "2026-12-12"), null);
});

test("samenvattingKleur: rood zodra één bron rood is", () => {
  assert.equal(samenvattingKleur(["groen", "groen", null]), "groen");
  assert.equal(samenvattingKleur(["groen", "grijs"]), "grijs");
  assert.equal(samenvattingKleur(["groen", "rood", "grijs"]), "rood");
  assert.equal(samenvattingKleur([null, null]), null);
});
