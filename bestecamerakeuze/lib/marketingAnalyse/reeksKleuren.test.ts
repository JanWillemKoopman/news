import assert from "node:assert/strict";
import test from "node:test";
import { reeksPlekken, vastePlek } from "@/lib/marketingAnalyse/reeksKleuren";

const uniek = (plekken: unknown[]) => new Set(plekken).size === plekken.length;

test("HRM PGZ: elk bedrijf een eigen kleur, ook in elke uitsplitsing", () => {
  const bedrijven = ["Porsche Groep Zuid", "Porsche Centrum Brabant", "Porsche Centrum Maastricht", "Bentley Maastricht"];
  const plekken = reeksPlekken(bedrijven);
  assert.deepEqual(plekken, [4, 5, 3, 2]);
  // Een grafiek met een deel van de bedrijven houdt dezelfde kleur per bedrijf.
  assert.deepEqual(reeksPlekken(["Porsche Centrum Maastricht", "Bentley Maastricht"]), [3, 2]);
  // De websites volgen hun bedrijf.
  assert.deepEqual(reeksPlekken(["pgz.nl", "Porsche Centrum Brabant", "Porsche Centrum Maastricht", "Bentley Maastricht"]), [4, 5, 3, 2]);
  assert.equal(vastePlek("PGZ"), 4);
});

test("HRM VDU: elk bedrijf een eigen kleur, oranje blijft vrij", () => {
  const plekken = reeksPlekken(["Van den Udenhout", "Instra", "Caromi", "VELOO"]);
  assert.deepEqual(plekken, [0, 3, 5, 2]);
  assert.ok(!plekken.includes(1));
  assert.deepEqual(reeksPlekken(["udenhout.nl", "veloo.nl"]), [0, 2]);
});

test("twee reeksen met dezelfde vaste plek krijgen toch verschillende kleuren", () => {
  // VELOO en Bentley hebben allebei groen; in één grafiek houdt de eerste het.
  const plekken = reeksPlekken(["Van den Udenhout", "VELOO", "PGZ", "Bentley Maastricht"]);
  assert.equal(plekken[1], 2);
  assert.ok(uniek(plekken));
  assert.ok(!plekken.includes(1));
});

test("totaal is neutraal, onbekende reeksen krijgen een vrije plek", () => {
  assert.deepEqual(reeksPlekken(["Totaal", "Iets", "Anders"]), ["neutraal", 0, 2]);
  assert.deepEqual(reeksPlekken(["Meta", "Google Ads", "Onbekend"]), [0, 2, 4]);
});

test("meer reeksen dan kleuren: er wordt rondgegaan", () => {
  const plekken = reeksPlekken(["a", "b", "c", "d", "e", "f", "g"]);
  assert.deepEqual(plekken, [0, 2, 4, 5, 3, 1, 0]);
});
