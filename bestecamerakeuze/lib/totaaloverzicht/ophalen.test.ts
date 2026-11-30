import assert from "node:assert/strict";
import test from "node:test";
import { handmatigeKostenUitRijen, schoonId, uitgavenUitRijen } from "@/lib/totaaloverzicht/ophalen";
import { BEDRIJVEN } from "@/lib/totaaloverzicht/definities";

test("schoonId vergelijkt account-id's zonder streepjes", () => {
  assert.equal(schoonId("210-769-6929"), "2107696929");
  assert.equal(schoonId(2107696929), "2107696929");
});

test("uitgavenUitRijen: per account naar het juiste bedrijf, onbekende accounts vallen weg", () => {
  const leeg = Object.fromEntries(BEDRIJVEN.map((b) => [b.sleutel, {}]));
  const uit = uitgavenUitRijen(
    [
      { date: "2026-03-01", account_id: "210-769-6929", spend: 100 },
      { date: "2026-03-01", account_id: "2107696929", spend: 50 },
      { date: "20260302", account_id: "741-059-0945", spend: 25 },
      { date: "2026-03-01", account_id: "999", spend: 999 },
      { date: "2025-12-31", account_id: "210-769-6929", spend: 7 },
    ],
    "google_ads",
    "2026-01-01",
    "2026-12-31",
    leeg,
  );
  assert.deepEqual(uit.udenhout, { "2026-03-01": 150, "2026-03-02": 25 });
  assert.deepEqual(uit.veloo, {});
});

test("handmatigeKostenUitRijen verdeelt een maandbedrag gelijk over de dagen en kapt af op tot", () => {
  const uit = handmatigeKostenUitRijen([{ maand: "2026-11-01", bedrag: 3000 }], "2026-01-01", "2026-11-10");
  assert.equal(Object.keys(uit).length, 10);
  assert.equal(uit["2026-11-01"], 100);
  const som = Object.values(uit).reduce((t, n) => t + n, 0);
  assert.equal(Math.round(som), 1000);
  assert.deepEqual(handmatigeKostenUitRijen([{ maand: "2026-11-01", bedrag: 0 }], "2026-01-01", "2026-12-31"), {});
});
