import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dagGrenzen,
  duurTekst,
  klokTijd,
  subtabbladNaam,
  totaalPerPagina,
  vandaag,
  verschuifDag,
  type Bezoek,
} from "@/lib/activiteit/weergave";
import { KPI_WEBSITES } from "@/lib/kpi2027/definities";

test("een Nederlandse kalenderdag, ook rond de wissel van zomer- en wintertijd", () => {
  assert.deepEqual(dagGrenzen("2026-12-07"), { van: "2026-12-06T23:00:00.000Z", tot: "2026-12-07T23:00:00.000Z" });
  assert.deepEqual(dagGrenzen("2026-07-01"), { van: "2026-06-30T22:00:00.000Z", tot: "2026-07-01T22:00:00.000Z" });
  // Zondag 29 maart 2026 duurt 23 uur, zondag 25 oktober 25 uur.
  assert.deepEqual(dagGrenzen("2026-03-29"), { van: "2026-03-28T23:00:00.000Z", tot: "2026-03-29T22:00:00.000Z" });
  assert.deepEqual(dagGrenzen("2026-10-25"), { van: "2026-10-24T22:00:00.000Z", tot: "2026-10-25T23:00:00.000Z" });
});

test("vandaag en een dag verschuiven", () => {
  assert.equal(vandaag(new Date("2026-12-07T23:30:00Z")), "2026-12-08");
  assert.equal(verschuifDag("2026-12-31", 1), "2027-01-01");
  assert.equal(verschuifDag("2026-03-01", -1), "2026-02-28");
});

test("tijd en duur in gewone taal", () => {
  assert.equal(klokTijd("2026-12-07T13:05:00Z"), "14:05");
  assert.equal(duurTekst(40), "40 s");
  assert.equal(duurTekst(270), "4 min 30 s");
  assert.equal(duurTekst(720), "12 min");
  assert.equal(duurTekst(4320), "1 u 12 min");
  assert.equal(duurTekst(7200), "2 u");
});

test("subtabbladen krijgen hun naam", () => {
  assert.equal(subtabbladNaam("kpi-2027", { kpisite: "pgz" }), KPI_WEBSITES.find((w) => w.sleutel === "pgz")?.naam);
  assert.equal(subtabbladNaam("kpi-2027", {}), KPI_WEBSITES[0].naam);
  assert.equal(subtabbladNaam("kpi-2027-social", { kpimerk: "veloo" }), "VELOO");
  assert.equal(subtabbladNaam("marketing-analyse", {}), "Overzicht");
  assert.equal(
    subtabbladNaam("marketing-analyse", { analyse: "a1", mtab: "advertenties" }, { a1: "Audi A2" }),
    "Audi A2 · Advertenties",
  );
  assert.equal(subtabbladNaam("marketing-analyse", { analyse: "a1" }, { a1: "Audi A2" }), "Audi A2 · Samenvatting");
  assert.equal(subtabbladNaam("marketing-analyse", { analyse: "weg" }), "Verwijderde analyse · Samenvatting");
  assert.equal(subtabbladNaam("social-ads", {}), null);
});

function bezoek(pagina: string, details: Record<string, string>, actieveSeconden: number): Bezoek {
  return {
    id: crypto.randomUUID(),
    gebruikerId: "g",
    email: null,
    pagina,
    details,
    begonnenOp: "2026-12-07T09:00:00Z",
    laatstActiefOp: "2026-12-07T09:10:00Z",
    actieveSeconden,
  };
}

test("totaal per pagina en subtabblad, meeste tijd eerst", () => {
  const totalen = totaalPerPagina([
    bezoek("social-ads", {}, 60),
    bezoek("kpi-2027", { kpisite: "pgz" }, 100),
    bezoek("social-ads", {}, 90),
    bezoek("kpi-2027", { kpisite: "veloo" }, 30),
  ]);
  assert.deepEqual(
    totalen.map((t) => [t.pagina, t.seconden, t.bezoeken]),
    [
      ["social-ads", 150, 2],
      ["kpi-2027", 100, 1],
      ["kpi-2027", 30, 1],
    ],
  );
});
