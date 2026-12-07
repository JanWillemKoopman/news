import assert from "node:assert/strict";
import { test } from "node:test";
import { magBeperkteTabbladenZien, magTabbladInMenu, magTabbladOpenen, magTabbladZien } from "@/lib/beperkteTabbladen";
import { VERGRENDELDE_EMAILS } from "@/lib/gebruikersbeheer";

const EIGENAAR = ["koopman.janwillem@gmail.com", "JKoopman@Udenhout.nl"];
const ANDEREN = ["collega@udenhout.nl", null, undefined, ""];

test("Instellingen en Activiteit alleen voor de eigenaar", () => {
  for (const view of ["instellingen", "activiteit"]) {
    for (const email of EIGENAAR) assert.equal(magTabbladZien(view, email), true, `${view} ${email}`);
    for (const email of ANDEREN) assert.equal(magTabbladZien(view, email), false, `${view} ${email}`);
  }
});

test("Scores, Kennis en acties, Budget beheer, Koppeltabel, Kosten, Landingspagina, KPI's 2026, Campagnes, Tijdlijn en Campagnebeheer voor niemand", () => {
  for (const view of ["scores", "kennisacties", "budget-beheer", "koppeltabel", "kosten", "landingspagina", "kpi-overzicht", "campagnes", "tijdlijn", "campagnebeheer"]) {
    for (const email of [...EIGENAAR, ...ANDEREN]) assert.equal(magTabbladZien(view, email), false, `${view} ${email}`);
  }
});

test("de rest voor iedereen", () => {
  for (const view of ["campagne-analyse", "marketing-analyse", "campagne-timeline", "kpi-2027", "kpi-2027-syntec", "kpi-2027-social", "kpi-2027-crm", "website", "selligent", "selligent-mail", "leads-syntec", "leads", "changelog"]) {
    for (const email of [...EIGENAAR, ...ANDEREN]) assert.equal(magTabbladZien(view, email), true, `${view} ${email}`);
  }
});

test("dezelfde accounts als de beheerders", () => {
  for (const email of VERGRENDELDE_EMAILS) assert.equal(magBeperkteTabbladenZien(email), true, email);
});

test("Rapportages: alleen de eigenaar in het menu en op de lijst, een analyse erin voor iedereen", () => {
  for (const email of EIGENAAR) {
    assert.equal(magTabbladInMenu("marketing-analyse", email), true, String(email));
    assert.equal(magTabbladOpenen("marketing-analyse", email, "?tab=marketing-analyse"), true, String(email));
  }
  for (const email of ANDEREN) {
    assert.equal(magTabbladInMenu("marketing-analyse", email), false, String(email));
    assert.equal(magTabbladOpenen("marketing-analyse", email, "?tab=marketing-analyse"), false, String(email));
    assert.equal(magTabbladOpenen("marketing-analyse", email, "?tab=marketing-analyse&analyse=abc"), true, String(email));
    // Het paneel moet er zijn, anders opent geen enkele resultatenpagina.
    assert.equal(magTabbladZien("marketing-analyse", email), true, String(email));
  }
  // Andere tabbladen: menu en openen volgen gewoon magTabbladZien.
  assert.equal(magTabbladInMenu("campagne-timeline", "collega@udenhout.nl"), true);
  assert.equal(magTabbladOpenen("instellingen", "collega@udenhout.nl", "?analyse=x"), false);
  assert.equal(magTabbladOpenen("scores", EIGENAAR[0], ""), false);
});
