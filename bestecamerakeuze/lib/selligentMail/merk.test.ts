import assert from "node:assert/strict";
import { test } from "node:test";
import { filterRijen } from "./berekening.ts";
import type { MailRij } from "./data.ts";
import { merkVanMail, OVERIG, sorteerMerken } from "./merk.ts";

test("herkent het merk in echte mailnamen", () => {
  const gevallen: [string, string][] = [
    ["20261202_Audi-A2-Q7", "Audi"],
    ["20231123_Audi-a2etron-proefritten", "Audi"],
    ["20260512_CUPRA-Raval-TestDriveDays-19juni", "CUPRA"],
    ["20260213_SEAT", "SEAT"],
    ["20261210_Skoda-versie1", "Škoda"],
    ["20260722_PrivateGroeilease-Skoda", "Škoda"],
    ["20260116_Škoda", "Škoda"],
    ["20260130_Volkswagen", "Volkswagen"],
    ["20260119_VW-IDPolo", "Volkswagen"],
    ["20261027_VW-Roadshow-bedankt", "Volkswagen"],
    ["20260212_ID-Polo-Roadshow", "Volkswagen"],
    ["20260501_Epiq-Peaq-Previews", "Škoda"],
    ["20260807_Peaq-Preview-bedankt", "Škoda"],
    ["20260130_LKW", "Volkswagen Bedrijfswagens"],
    ["20260722_Zomerdeel-LKW", "Volkswagen Bedrijfswagens"],
    ["20260101_VWBedrijfswagens-Amarok", "Volkswagen Bedrijfswagens"],
    ["20260101_VW Bedrijfswagens", "Volkswagen Bedrijfswagens"],
    ["20260101_PorscheTaycan", "Porsche"],
    ["20261104_VELOO-november", "VELOO"],
    ["20260505_VELOO", "VELOO"],
  ];
  for (const [titel, merk] of gevallen) assert.equal(merkVanMail(titel), merk, titel);
});

test("zonder merk in de titel is het Overig", () => {
  for (const titel of [
    "20260522_Pinksteren",
    "APK-uitnodiging",
    "20260126_Apostle",
    "20260101_Golfdag",
    "20260101_VWO-ouders",
    "Mijn VDU - Voltooi registratie_PROD",
  ]) {
    assert.equal(merkVanMail(titel), OVERIG, titel);
  }
});

test("bij twee merken telt het eerste in de titel", () => {
  assert.equal(merkVanMail("20260722_PrivateGroeilease-SEATCUPRA"), "SEAT");
  assert.equal(merkVanMail("20260101_CUPRA-en-SEAT"), "CUPRA");
});

test("merken staan in filtervolgorde, Overig achteraan", () => {
  assert.deepEqual(sorteerMerken(["Overig", "CUPRA", "Audi", "Volkswagen", "Audi"]), [
    "Volkswagen",
    "Audi",
    "CUPRA",
    "Overig",
  ]);
});

test("filterRijen filtert op merk", () => {
  const rij = (mail: string): MailRij => ({
    datum: "2026-12-07",
    campagneId: "1",
    campagne: "C",
    mailId: "1",
    mail,
    registraties: 1,
    verzonden: 1,
    opens: 0,
    uniekeOpens: 0,
    klikken: 0,
    uniekeKlikken: 0,
    afmelders: null,
    tijd: null,
    tijdLaatste: null,
    duurSeconden: null,
  });
  const rijen = [rij("20260213_SEAT"), rij("20260130_LKW"), rij("20260522_Pinksteren")];
  const filter = { periode: null, mails: [], soorten: [], metTests: false };
  const mails = (merken: string[]) =>
    filterRijen(rijen, { ...filter, merken }, new Map()).map((r) => r.mail);
  assert.deepEqual(mails([]), rijen.map((r) => r.mail));
  assert.deepEqual(mails(["Volkswagen Bedrijfswagens", "Overig"]), [
    "20260130_LKW",
    "20260522_Pinksteren",
  ]);
});
