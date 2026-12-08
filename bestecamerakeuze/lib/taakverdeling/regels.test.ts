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

const GEEN_ADS: StapSleutel[] = ["organisch", "email", "campagnepagina", "conversies", "vervolg", "syntec", "orders", "algemeen"];

/** De verdeling zoals de eigenaar hem doorgaf (7 december 2026). */
const REGELS: TaakRegel[] = [
  { id: "1", profielId: "stephanie", onderwerpen: ["alle"], stappen: ["ads-google", "ads-meta", "ads-linkedin"] },
  { id: "2", profielId: "jana", onderwerpen: ["porsche", "bentley"], stappen: ["ads-meta", "ads-linkedin"] },
  { id: "3", profielId: "esther", onderwerpen: ["volkswagen", "volkswagen bedrijfswagens"], stappen: GEEN_ADS },
  { id: "4", profielId: "martijn", onderwerpen: ["audi", "hrm"], stappen: GEEN_ADS },
  { id: "5", profielId: "philine", onderwerpen: ["skoda", "seat", "cupra"], stappen: GEEN_ADS },
  { id: "6", profielId: "floor", onderwerpen: ["porsche", "bentley"], stappen: GEEN_ADS },
];

const campagne = (merk: string | null, bedrijven = ["Van den Udenhout"], naam = "Actie") => ({ naam, merk, bedrijven });

test("onderwerp van een campagne: merk, dan bedrijf, HRM gaat voor", () => {
  assert.deepEqual(campagneOnderwerpen(campagne("Škoda")), ["skoda"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Volkswagen Bedrijfswagens")), ["volkswagen bedrijfswagens"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Volkswagen, Audi")), ["volkswagen", "audi"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Porsche Centrum Brabant"])), ["porsche"]);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Bentley Maastricht"])), ["bentley"]);
  assert.deepEqual(campagneOnderwerpen(campagne("Alle merken")), []);
  assert.deepEqual(campagneOnderwerpen(campagne(null)), []);
  assert.deepEqual(campagneOnderwerpen(campagne(null, ["Van den Udenhout"], "Meeloopdagen december")), ["hrm"]);
  assert.deepEqual(campagneOnderwerpen({ ...campagne(null), naam: "HRM campagne", opzetId: HRM_OPZET_ID }), ["hrm"]);
  // HRM PGZ: de opzet beslist, ook al staat Porsche in de bedrijven.
  assert.deepEqual(campagneOnderwerpen({ naam: "Rapport PGZ", merk: null, bedrijven: ["Porsche Centrum Brabant"], opzetId: HRM_PGZ_OPZET_ID }), ["hrm"]);
});

test("stap van een taak: tabblad uit de herkomst, anders trefwoorden, anders Algemeen", () => {
  assert.deepEqual(taakStappen({ taak: "Zet meer budget op de zoekcampagne", herkomst: "Advertenties" }), ["ads-google"]);
  assert.deepEqual(taakStappen({ taak: "Nieuwe beelden", herkomst: "Advertenties · Beeldadvies" }), ["ads-google", "ads-meta", "ads-linkedin"]);
  assert.deepEqual(taakStappen({ taak: "Test een Instagram-reel", herkomst: "Advertenties" }), ["ads-meta"]);
  assert.deepEqual(taakStappen({ taak: "Knop hoger", herkomst: "Campagnepagina" }), ["campagnepagina"]);
  assert.deepEqual(taakStappen({ taak: "Opvolging leads", herkomst: "Leads in Syntec" }), ["syntec"]);
  assert.deepEqual(taakStappen({ taak: "Verhoog het budget op LinkedIn", herkomst: "Nu direct" }), ["ads-linkedin"]);
  assert.deepEqual(taakStappen({ taak: "Verstuur een nieuwsbrief naar bestaande klanten", herkomst: "Meer mogelijk" }), ["email"]);
  assert.deepEqual(taakStappen({ taak: "Bespreek de uitkomst met de vestiging", herkomst: "Volgende keer" }), ["algemeen"]);
  assert.deepEqual(taakStappen({ taak: "Iets", herkomst: null }), ["algemeen"]);
});

test("advertenties: Stephanie, behalve social bij Porsche en Bentley (Jana)", () => {
  const ads = (kanaal: string) => ({ taak: `Pas de ${kanaal} advertentie aan`, herkomst: "Advertenties" });
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), ads("Meta")), ["stephanie"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), ads("Meta")), ["jana"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Bentley"), ads("LinkedIn")), ["jana"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), ads("Google")), ["stephanie"]);
  // Zonder kanaal in de tekst: alle drie, dus Google bij Stephanie en social bij Jana.
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), { taak: "Nieuwe beelden", herkomst: "Advertenties" }), ["stephanie", "jana"]);
  // Geen merk: alleen de regel met Alle.
  assert.deepEqual(toewijzing(REGELS, campagne(null), ads("Meta")), ["stephanie"]);
});

test("de rest per automerk, HRM bij Martijn", () => {
  const pagina = { taak: "Zet de knop hoger", herkomst: "Campagnepagina" };
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen Bedrijfswagens"), pagina), ["esther"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Audi"), pagina), ["martijn"]);
  assert.deepEqual(toewijzing(REGELS, campagne("SEAT"), pagina), ["philine"]);
  assert.deepEqual(toewijzing(REGELS, campagne("CUPRA"), pagina), ["philine"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Škoda"), pagina), ["philine"]);
  assert.deepEqual(toewijzing(REGELS, campagne("Porsche"), pagina), ["floor"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Bentley Maastricht"]), pagina), ["floor"]);
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Meeloopdagen december"), pagina), ["martijn"]);
  // HRM-advertenties blijven bij Stephanie.
  assert.deepEqual(toewijzing(REGELS, campagne(null, ["Van den Udenhout"], "Vacatures monteur"), { taak: "Meta", herkomst: "Advertenties" }), ["stephanie"]);
  // Twee merken: beide eigenaren.
  assert.deepEqual(toewijzing(REGELS, campagne("Volkswagen, Audi"), pagina), ["esther", "martijn"]);
  // Geen merk en geen advertentie: niemand.
  assert.deepEqual(toewijzing(REGELS, campagne("Alle merken"), pagina), []);
});

test("breedte en het lezen van lijsten", () => {
  assert.equal(breedte(REGELS[0]), 9 * 3);
  assert.equal(breedte(REGELS[1]), 4);
  assert.deepEqual(leesLijsten(["bentley", "onzin", "porsche"], ["ads-meta", 3, "ads-google"]), {
    onderwerpen: ["porsche", "bentley"],
    stappen: ["ads-google", "ads-meta"],
  });
  assert.deepEqual(leesLijsten(null, "x"), { onderwerpen: [], stappen: [] });
});
