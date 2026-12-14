import assert from "node:assert/strict";
import { test } from "node:test";
import {
  HRM_OPZET_ID,
  HRM_PGZ_OPZET_ID,
  breedte,
  campagneOnderwerpen,
  leesLijsten,
  taakStappen,
  toewijzing,
  type StapSleutel,
  type TaakRegel,
} from "@/lib/taakverdeling/regels";

const REST: StapSleutel[] = ["campagnepagina", "conversies", "vervolg", "syntec", "orders", "algemeen"];
const SOCIAL: StapSleutel[] = ["organisch", "email"];

/** De verdeling zoals de eigenaar hem doorgaf (14 december 2026, migratie 0077). */
const REGELS: TaakRegel[] = [
  { id: "1", profielId: "stephanie", onderwerpen: ["alle"], stappen: ["ads-google", "ads-meta", "ads-linkedin"] },
  { id: "2", profielId: "jana", onderwerpen: ["porsche", "bentley"], stappen: ["ads-meta"] },
  { id: "3", profielId: "martijn", onderwerpen: ["audi", "hrm", "aftersales"], stappen: [...SOCIAL, ...REST] },
  { id: "4", profielId: "martijn", onderwerpen: ["hrm"], stappen: ["grafisch"] },
  { id: "5", profielId: "philine", onderwerpen: ["volkswagen", "volkswagen bedrijfswagens", "skoda", "seat", "cupra", "multimerk"], stappen: SOCIAL },
  { id: "6", profielId: "philine", onderwerpen: ["volkswagen bedrijfswagens", "skoda"], stappen: REST },
  { id: "7", profielId: "esther", onderwerpen: ["volkswagen", "seat", "cupra", "multimerk"], stappen: REST },
  {
    id: "8",
    profielId: "esther",
    onderwerpen: ["volkswagen", "volkswagen bedrijfswagens", "audi", "skoda", "seat", "cupra", "multimerk", "aftersales"],
    stappen: ["grafisch"],
  },
  { id: "9", profielId: "floor", onderwerpen: ["porsche", "bentley"], stappen: [...SOCIAL, "grafisch", ...REST] },
];

const campagne = (merk: string | null, bedrijven = ["Van den Udenhout"], naam = "Actie") => ({ naam, merk, bedrijven });

test("onderwerp van een campagne: merk, dan bedrijf, HRM gaat voor", () => {
  assert.deepEqual(campagneOnderwerpen(campagne("Škoda")), ["skoda"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Volkswagen Bedrijfswagens")), ["volkswagen bedrijfswagens"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Volkswagen, Audi")), ["multimerk"]);
  assert.deepEqual(campagneOnderwerpen(campagne("LKW")), ["volkswagen bedrijfswagens"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Porsche Centrum Brabant"])), ["porsche"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Bentley Maastricht"])), ["bentley"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Alle merken")), ["multimerk"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Alle")), ["multimerk"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Van den Udenhout"], "Economy Service incl. APK")), ["aftersales"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Audi", ["Van den Udenhout"], "Winterbanden actie")), ["aftersales"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Aftersales")), ["aftersales"]);
  // Porsche houdt zijn merk, ook bij een werkplaatscampagne.
  assert.deepEqual(campagneOnderwerpen(campagne("Porsche", ["Porsche Centrum Brabant"], "Werkplaatscampagne Dealerstempel")), ["porsche"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null)), []);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Van den Udenhout"], "Meeloopdagen december")), ["hrm"]);
  assert.deepEqual(campagneOnderwerpen({ ...campagne(null), naam: "HRM campagne", opzetId: HRM_OPZET_ID }), ["hrm"]);
  // HRM PGZ: de opzet beslist, ook al staat Porsche in de bedrijven.
  assert.deepEqual(campagneOnderwerpen({ naam: "Rapport PGZ", merk: null, bedrijven: ["Porsche Centrum Brabant"], opzetId: HRM_PGZ_OPZET_ID }), ["hrm"]);
});

test("stap van een taak: tabblad uit de herkomst, anders trefwoorden, anders Algemeen", () => {
  assert.deepEqual(taakStappen({ taak: "Zet meer budget op de zoekcampagne", herkomst: "Advertenties" }), ["ads-google"]);
  assert.deepEqual(taakStappen({ taak: "Andere doelgroep", herkomst: "Advertenties · Doelgroepadvies" }), ["ads-google", "ads-meta", "ads-linkedin"]);
  // Beelden: de advertentiekanalen plus Grafisch.
  assert.deepEqual(taakStappen({ taak: "Nieuwe beelden", herkomst: "Advertenties · Beeldadvies" }), ["ads-google", "ads-meta", "ads-linkedin", "grafisch"]);
  assert.deepEqual(taakStappen({ taak: "Maak een nieuwe banner voor de showroom", herkomst: "Volgende keer" }), ["grafisch"]);
  assert.deepEqual(taakStappen({ taak: "Stuur een eDM via Apostle", herkomst: "Nu direct" }), ["email"]);
  assert.deepEqual(taakStappen({ taak: "Test een Instagram-reel", herkomst: "Advertenties" }), ["ads-meta"]);
  assert.deepEqual(taakStappen({ taak: "Knop hoger", herkomst: "Campagnepagina" }), ["campagnepagina"]);
  assert.deepEqual(taakStappen({ taak: "Opvolging leads", herkomst: "Leads in Syntec" }), ["syntec"]);
  assert.deepEqual(taakStappen({ taak: "Verhoog het budget op LinkedIn", herkomst: "Nu direct" }), ["ads-linkedin"]);
  assert.deepEqual(taakStappen({ taak: "Verstuur een nieuwsbrief naar bestaande klanten", herkomst: "Meer mogelijk" }), ["email"]);
  assert.deepEqual(taakStappen({ taak: "Bespreek de uitkomst met de vestiging", herkomst: "Volgende keer" }), ["algemeen"]);
  assert.deepEqual(taakStappen({ taak: "Iets", herkomst: null }), ["algemeen"]);
});

test("advertenties: Stephanie, behalve Meta bij Porsche en Bentley (Jana)", () => {
  const ads = (kanaal: string) => ({ taak: `Pas de ${kanaal} advertentie aan`, herkomst: "Advertenties" });
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), ads("Meta")), ["stephanie"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), ads("Meta")), ["jana"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Bentley"), ads("Meta")), ["jana"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Bentley"), ads("LinkedIn")), ["stephanie"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), ads("Google")), ["stephanie"]);
  // Zonder kanaal in de tekst: alle drie, dus Google en LinkedIn bij Stephanie en Meta bij Jana.
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), { taak: "Andere doelgroep", herkomst: "Advertenties" }), ["stephanie", "jana"]);
  // Geen merk: alleen de regel met Alle.
  assert.deepEqual(toewijzing(REGELS, campagne(null), ads("Meta")), ["stephanie"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Vacatures monteur"), { taak: "Meta", herkomst: "Advertenties" }), ["stephanie"]);
});

test("de rest per merk: Audi, HRM en Aftersales Martijn, Škoda en LKW Philine, VW, SEAT, CUPRA en Multimerk Esther", () => {
  const pagina = { taak: "Zet de knop hoger", herkomst: "Campagnepagina" };
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), pagina), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Meeloopdagen december"), pagina), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Economy Service incl. APK"), pagina), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Škoda"), pagina), ["philine"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen Bedrijfswagens"), pagina), ["philine"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("SEAT"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("CUPRA"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Alle merken"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen, Audi"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), pagina), ["floor"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Bentley Maastricht"]), pagina), ["floor"]);
  // Geen merk en geen advertentie: niemand.
  assert.deepEqual(toewijzing(REGELS, campagne(null), pagina), []);
});

test("social, eDM, e-mail en Apostle: Martijn bij Audi, HRM en Aftersales, Philine bij de rest", () => {
  const post = { taak: "Plaats meer posts", herkomst: "Organische social" };
  const mail = { taak: "Stuur een eDM via Apostle", herkomst: "Nu direct" };
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), post), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Vacatures monteur"), mail), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Winterbanden actie"), post), ["martijn"]);
  for (const merk of ["Volkswagen", "Volkswagen Bedrijfswagens", "Škoda", "SEAT", "CUPRA", "Alle merken"]) {
    assert.deepEqual(toewijzing(REGELS, campagne(merk), post), ["philine"], merk);
    assert.deepEqual(toewijzing(REGELS, campagne(merk), mail), ["philine"], merk);
  }
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), post), ["floor"]);
});

test("grafisch: Esther, behalve bij HRM (Martijn) en Porsche/Bentley (Floor)", () => {
  const banner = { taak: "Maak een nieuwe banner", herkomst: "Volgende keer" };
  for (const merk of ["Volkswagen", "Audi", "Škoda", "SEAT", "CUPRA", "Volkswagen Bedrijfswagens", "Alle merken", "Aftersales"]) {
    assert.deepEqual(toewijzing(REGELS, campagne(merk), banner), ["esther"], merk);
  }
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Meeloopdagen december"), banner), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), banner), ["floor"]);
  // Nieuwe beelden voor advertenties: Stephanie zet ze, Esther maakt ze.
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), { taak: "Nieuwe beelden", herkomst: "Advertenties · Beeldadvies" }), ["stephanie", "esther"]);
});

test("breedte en het lezen van lijsten", () => {
  assert.equal(breedte(REGELS[0]), 11 * 3);
  assert.equal(breedte(REGELS[1]), 2);
  assert.deepEqual(leesLijsten(["bentley", "onzin", "porsche"], ["ads-meta", 3, "ads-google"]), {
    onderwerpen: ["porsche", "bentley"],
    stappen: ["ads-google", "ads-meta"],
  });
  assert.deepEqual(leesLijsten(null, "x"), { onderwerpen: [], stappen: [] });
});
