import { test } from "node:test";
import assert from "node:assert/strict";
import { magBedrijfsblokkenBewerken, isSemantiekEigenaar, zichtbareBlokken } from "@/lib/marketingAnalyse/semantiekToegang";
import { SEMANTIEK_BLOKKEN } from "@/lib/marketingAnalyse/types";

const ALLE = SEMANTIEK_BLOKKEN.map((b) => b.sleutel);

test("de eigenaar ziet alle blokken", () => {
  assert.ok(isSemantiekEigenaar("JKoopman@udenhout.nl "));
  assert.deepEqual(zichtbareBlokken("jkoopman@udenhout.nl", ALLE), ALLE);
});

test("Floor en Jana zien alleen Porsche en Bentley", () => {
  for (const email of ["fcoppens@udenhout.nl", "jvdput@udenhout.nl"]) {
    assert.ok(magBedrijfsblokkenBewerken(email));
    assert.ok(!isSemantiekEigenaar(email));
    assert.deepEqual(zichtbareBlokken(email, ALLE), ["porsche", "bentley"]);
  }
});

test("ieder ander ziet geen blok en geen knop", () => {
  assert.ok(!magBedrijfsblokkenBewerken("iemand@udenhout.nl"));
  assert.ok(!magBedrijfsblokkenBewerken(null));
  assert.deepEqual(zichtbareBlokken("iemand@udenhout.nl", ALLE), []);
});
