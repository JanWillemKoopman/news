import assert from "node:assert/strict";
import { test } from "node:test";
import {
  filterOpOnline,
  isCampagneAnalyse,
  kolomZichtbaar,
  leadEventsVerdeling,
  leesKolomKeuzes,
  leesWeergave,
  samenvatting,
  sorteerOpWaarde,
  telOnline,
  tijdVoortgang,
  vertoningenVerdeling,
  volgendeSortering,
  zetKolom,
} from "./campagneAnalyseOverzicht.ts";
import { STANDAARD_OPZET_ID } from "./marketingAnalyse/types.ts";

const VANDAAG = "2026-11-27";

function c(extra: Record<string, unknown> = {}) {
  return {
    opzetId: STANDAARD_OPZET_ID,
    bedrijven: ["Van den Udenhout"],
    budget: null as number | null,
    doel: null as string | null,
    merk: null as string | null,
    modellen: [] as string[],
    startdatum: null as string | null,
    einddatum: null as string | null,
    laatsteAnalyse: null as { kerncijfers: Record<string, number | null> } | null,
    ...extra,
  };
}

test("isCampagneAnalyse: alleen opzetten met het formulier campagne; zonder bekende opzet telt de standaard", () => {
  const opzetten = new Map([
    ["a", { formulier: "campagne" }],
    ["b", { formulier: "rapportage" }],
  ]);
  assert.equal(isCampagneAnalyse({ opzetId: "a" }, opzetten), true);
  assert.equal(isCampagneAnalyse({ opzetId: "b" }, opzetten), false);
  assert.equal(isCampagneAnalyse({ opzetId: STANDAARD_OPZET_ID }, new Map()), true);
  assert.equal(isCampagneAnalyse({ opzetId: "onbekend" }, new Map()), false);
});

test("filterOpOnline: online = vandaag binnen de looptijd, offline = de rest", () => {
  const lopend = c({ startdatum: "2026-10-01", einddatum: "2026-12-31" });
  const afgelopen = c({ startdatum: "2026-01-01", einddatum: "2026-02-01" });
  const komend = c({ startdatum: "2026-12-07", einddatum: "2027-01-31" });
  const alle = [lopend, afgelopen, komend];
  assert.deepEqual(filterOpOnline(alle, null, VANDAAG), alle);
  assert.deepEqual(filterOpOnline(alle, "online", VANDAAG), [lopend]);
  assert.deepEqual(filterOpOnline(alle, "offline", VANDAAG), [afgelopen, komend]);
  assert.deepEqual(telOnline(alle, VANDAAG), { online: 1, offline: 2 });
});

test("tijdVoortgang: dag x van y en het verstreken deel", () => {
  const v = tijdVoortgang("2026-11-01", "2026-11-30", "2026-11-15");
  assert.ok(v);
  assert.equal(v.dagen, 30);
  assert.equal(v.dag, 15);
  assert.equal(Math.round(v.pct), 50);
  // Nog niet begonnen, en zonder datums.
  assert.equal(tijdVoortgang("2026-12-01", "2026-12-31", VANDAAG)?.dag, 0);
  assert.equal(tijdVoortgang(null, "2026-12-31", VANDAAG), null);
});

test("samenvatting telt kosten, budget, bezoekers en leads op over de campagnes met een analyse", () => {
  const a = c({
    budget: 2100,
    startdatum: "2026-09-28",
    einddatum: "2026-12-07",
    laatsteAnalyse: { kerncijfers: { kosten: 1783, sessies: 2366, leadsGa4: 1 } },
  });
  const b = c({
    budget: 3150,
    startdatum: "2026-09-18",
    einddatum: "2026-12-31",
    laatsteAnalyse: { kerncijfers: { kosten: 2017, sessies: 4306, leadsGa4: 20 } },
  });
  // Nog niet geanalyseerd: telt mee als campagne, niet in de sommen (ook zijn budget niet).
  const nog = c({ budget: 1000, startdatum: "2026-11-11", einddatum: "2026-12-31" });
  const s = samenvatting([a, b, nog], VANDAAG);
  assert.equal(s.aantal, 3);
  assert.equal(s.online, 3);
  assert.equal(s.kosten, 3800);
  assert.equal(s.budget, 5250);
  assert.equal(Math.round(s.besteedPct ?? 0), 72);
  assert.equal(s.bezoekers, 6672);
  assert.equal(s.leads, 21);
});

test("samenvatting zonder enige analyse geeft null in plaats van nul", () => {
  const s = samenvatting([c({ budget: 500 })], VANDAAG);
  assert.equal(s.kosten, null);
  assert.equal(s.budget, null);
  assert.equal(s.besteedPct, null);
  assert.equal(s.bezoekers, null);
  assert.equal(s.leads, null);
});

test("leesWeergave: alleen een opgeslagen verticaal blijft verticaal, de rest is horizontaal", () => {
  assert.equal(leesWeergave("horizontaal"), "horizontaal");
  assert.equal(leesWeergave("verticaal"), "verticaal");
  assert.equal(leesWeergave(null), "horizontaal");
  assert.equal(leesWeergave("iets anders"), "horizontaal");
});

test("volgendeSortering: af, op, weer uit; een andere kolom begint bij af", () => {
  const a = volgendeSortering(null, "Uitgaven");
  assert.deepEqual(a, { sleutel: "Uitgaven", richting: "af" });
  const b = volgendeSortering(a, "Uitgaven");
  assert.deepEqual(b, { sleutel: "Uitgaven", richting: "op" });
  assert.equal(volgendeSortering(b, "Uitgaven"), null);
  assert.deepEqual(volgendeSortering(b, "CTR"), { sleutel: "CTR", richting: "af" });
});

test("sorteerOpWaarde: zonder waarde altijd onderaan, gelijke waarden houden hun volgorde", () => {
  const lijst = [
    { id: "a", w: 10 },
    { id: "b", w: null },
    { id: "c", w: 30 },
    { id: "d", w: 10 },
    { id: "e", w: Number.NaN },
  ];
  const ids = (r: "af" | "op") => sorteerOpWaarde(lijst, (x) => x.w, r).map((x) => x.id).join("");
  assert.equal(ids("af"), "cadbe");
  assert.equal(ids("op"), "adcbe");
  assert.deepEqual(lijst.map((x) => x.id).join(""), "abcde");
});

test("leesKolomKeuzes: alleen ja/nee-waarden in een object tellen", () => {
  assert.deepEqual(leesKolomKeuzes(null), {});
  assert.deepEqual(leesKolomKeuzes("geen json"), {});
  assert.deepEqual(leesKolomKeuzes("[true]"), {});
  assert.deepEqual(leesKolomKeuzes('{"cpm":true,"ctr":false,"raar":"ja"}'), { cpm: true, ctr: false });
});

test("zetKolom en kolomZichtbaar: alleen afwijkingen van de standaard blijven bewaard", () => {
  let k = zetKolom({}, "cpm", false, true);
  assert.deepEqual(k, { cpm: true });
  assert.equal(kolomZichtbaar(k, "cpm", false), true);
  k = zetKolom(k, "cpm", false, false);
  assert.deepEqual(k, {});
  k = zetKolom(k, "ctr", true, false);
  assert.equal(kolomZichtbaar(k, "ctr", true), false);
  // Zonder keuze volgt een kolom de standaard.
  assert.equal(kolomZichtbaar(k, "nieuw", true), true);
  assert.equal(kolomZichtbaar(k, "nieuw", false), false);
});

test("vertoningenVerdeling: organisch is totaal min betaald, nooit negatief", () => {
  assert.equal(vertoningenVerdeling(null, 10), null);
  assert.deepEqual(vertoningenVerdeling(1000, 800), { totaal: 1000, betaald: 800, organisch: 200 });
  assert.deepEqual(vertoningenVerdeling(1000, 1200), { totaal: 1000, betaald: null, organisch: null });
  assert.deepEqual(vertoningenVerdeling(1000, null), { totaal: 1000, betaald: null, organisch: null });
});

test("leadEventsVerdeling: wat wel en niet in Doel leads zit", () => {
  const ga4 = { bron: "ga4" as const, leads: 40, oudeTelling: false };
  assert.equal(leadEventsVerdeling(null, ga4), null);
  assert.deepEqual(leadEventsVerdeling(100, ga4), { alle: 100, voorDoel: 40, nietVoorDoel: 60, doelUitSyntec: false });
  assert.deepEqual(leadEventsVerdeling(100, { ...ga4, bron: "syntec" }), { alle: 100, voorDoel: 0, nietVoorDoel: 100, doelUitSyntec: true });
  assert.deepEqual(leadEventsVerdeling(100, { ...ga4, oudeTelling: true }), { alle: 100, voorDoel: 100, nietVoorDoel: 0, doelUitSyntec: false });
  // Meer doelleads dan events of geen leadcijfer: niet te zeggen.
  assert.deepEqual(leadEventsVerdeling(30, ga4), { alle: 30, voorDoel: null, nietVoorDoel: null, doelUitSyntec: false });
  assert.deepEqual(leadEventsVerdeling(30, { ...ga4, leads: null }), { alle: 30, voorDoel: null, nietVoorDoel: null, doelUitSyntec: false });
});
