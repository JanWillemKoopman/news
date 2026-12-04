import assert from "node:assert/strict";
import { test } from "node:test";
import {
  doorstroom,
  formatWaarde,
  isAfgelopen,
  leesBedrag,
  bedrijvenLabel,
  leesCampagneInvoer,
  leesPaginas,
  paginaKort,
  paginaSleutel,
  sorteerVoorstellen,
  leesDoelGetal,
  doelVraagtSyntec,
  leadBron,
  overzichtCijfers,
  leesOpzetInvoer,
  rapportageNaam,
  sorteerOpzetten,
  opzetFilterKnoppen,
  sorteerOpStatus,
  bedrijfFilterKnoppen,
  filterOpBedrijf,
  isLive,
  opzetSoort,
  filterOpOpzet,
  leesModellen,
  merkSleutel,
  merkSleutels,
  merkenVoorMail,
  STANDAARD_MERKEN,
  leesSemantiek,
  looptijdLabel,
  normaliseerResultaat,
  actiesUitTabbladen,
  syntecVanToepassing,
  syntecInBriefing,
  syntecOverzicht,
  tabbladenVoor,
  vandaagNL,
  versieLabel,
} from "@/lib/marketingAnalyse/rekenen";
import { ANALYSE_TABBLADEN, ANALYSE_TABBLADEN_V2, SEMANTIEK_BLOKKEN } from "@/lib/marketingAnalyse/types";


const CAMPAGNE = { id: "c", formulier: "campagne" as const, bedrijven: [] as string[] };
const VDU_MAAND = { id: "r", formulier: "rapportage" as const, bedrijven: ["Van den Udenhout"] };

test("bedragen in Nederlandse en Engelse notatie", () => {
  assert.equal(leesBedrag("5000"), 5000);
  assert.equal(leesBedrag("5.000"), 5000);
  assert.equal(leesBedrag("€ 5.000,50"), 5000.5);
  assert.equal(leesBedrag("2500.5"), 2500.5);
  assert.equal(leesBedrag(1200), 1200);
  assert.equal(leesBedrag(""), null);
  assert.equal(leesBedrag("veel"), null);
  assert.equal(leesBedrag("-10"), null);
});

test("modellen uit tekst of lijst, zonder dubbele", () => {
  assert.deepEqual(leesModellen("A2 e-tron, Q4\nq4 ; Q6"), ["A2 e-tron", "Q4", "Q6"]);
  assert.deepEqual(leesModellen(["A2", " ", 3, "A2"]), ["A2"]);
  assert.deepEqual(leesModellen(undefined), []);
});

test("naam en bedrijf zijn verplicht", () => {
  assert.equal(leesCampagneInvoer({ naam: " ", bedrijf: "Van den Udenhout" }, CAMPAGNE).ok, false);
  assert.equal(leesCampagneInvoer({ naam: "Audi A2" }, CAMPAGNE).ok, false);
  const u = leesCampagneInvoer({ naam: " Audi A2 ", bedrijf: "Van den Udenhout" }, CAMPAGNE);
  assert.ok(u.ok);
  if (u.ok) {
    assert.equal(u.invoer.naam, "Audi A2");
    assert.deepEqual(u.invoer.modellen, []);
    assert.equal(u.invoer.dataCorrectie, null);
  }
});

test("een volledige briefing wordt opgeschoond", () => {
  const u = leesCampagneInvoer({
    naam: "Audi A2",
    bedrijf: "Van den Udenhout",
    merk: "Audi",
    modellen: "A2 e-tron",
    startdatum: "2026-09-18",
    einddatum: "2026-12-31",
    doel: "20 proefritaanvragen",
    budget: "5.000",
    omschrijving: "Introductie.",
    dataCorrectie: "De post van 3 oktober hoort er niet bij.",
  }, CAMPAGNE);
  assert.ok(u.ok);
  if (u.ok) {
    assert.equal(u.invoer.budget, 5000);
    assert.deepEqual(u.invoer.modellen, ["A2 e-tron"]);
    assert.equal(u.invoer.dataCorrectie, "De post van 3 oktober hoort er niet bij.");
  }
});

test("einddatum vóór de start en een onleesbaar budget worden geweigerd", () => {
  const basis = { naam: "X", bedrijf: "PGZ" };
  assert.equal(leesCampagneInvoer({ ...basis, startdatum: "2026-10-01", einddatum: "2026-09-01" }, CAMPAGNE).ok, false);
  assert.equal(leesCampagneInvoer({ ...basis, budget: "vijfduizend" }, CAMPAGNE).ok, false);
  const u = leesCampagneInvoer({ ...basis, startdatum: "18-09-2026" }, CAMPAGNE);
  assert.ok(u.ok && u.invoer.startdatum === null);
});

test("vandaag in Nederland, ook rond middernacht UTC", () => {
  assert.equal(vandaagNL(new Date("2026-11-23T23:30:00Z")), "2026-11-24");
  assert.equal(vandaagNL(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
});

test("afgelopen pas na de einddatum; live tussen start en eind; live bovenaan", () => {
  assert.equal(isAfgelopen("2026-11-24", "2026-11-24"), false);
  assert.equal(isAfgelopen("2026-11-23", "2026-11-24"), true);
  assert.equal(isAfgelopen(null, "2026-11-24"), false);
  assert.equal(isLive({ startdatum: "2026-11-24", einddatum: "2026-11-24" }, "2026-11-24"), true);
  assert.equal(isLive({ startdatum: "2026-11-25", einddatum: null }, "2026-11-24"), false);
  assert.equal(isLive({ startdatum: null, einddatum: null }, "2026-11-24"), true);
  const lijst = [
    { naam: "oud", startdatum: "2026-01-01", einddatum: "2026-02-01" },
    { naam: "nieuw", startdatum: "2026-11-01", einddatum: null },
    { naam: "a2", startdatum: "2026-09-18", einddatum: "2026-12-31" },
    { naam: "zonder", startdatum: null, einddatum: null },
    { naam: "net-af", startdatum: "2026-06-01", einddatum: "2026-11-23" },
    { naam: "later", startdatum: "2027-01-10", einddatum: "2027-02-01" },
    { naam: "straks", startdatum: "2026-12-01", einddatum: null },
  ];
  const namen = (s: "live" | "niet-live" | null) => sorteerOpStatus(lijst, "2026-11-24", s).map((c) => c.naam);
  assert.deepEqual(namen("live"), ["nieuw", "a2", "zonder"]);
  assert.deepEqual(namen("niet-live"), ["straks", "later", "net-af", "oud"]);
  assert.deepEqual(namen(null), ["nieuw", "a2", "zonder", "straks", "later", "net-af", "oud"]);
});

test("semantic layer: alle blokken aanwezig, terugval voor wat ontbreekt", () => {
  const terugval = leesSemantiek({
    bedrijven: ["Van den Udenhout", "PGZ"],
    blokken: Object.fromEntries(SEMANTIEK_BLOKKEN.map((b) => [b.sleutel, `standaard ${b.sleutel}`])),
  });
  const s = leesSemantiek({ blokken: { ga4: "Eigen tekst\r\nregel 2" } }, terugval);
  assert.equal(s.blokken.ga4, "Eigen tekst\nregel 2");
  assert.equal(s.blokken.algemeen, "standaard algemeen");
  assert.deepEqual(s.bedrijven, ["Van den Udenhout", "PGZ"]);
  assert.equal(Object.keys(s.blokken).length, SEMANTIEK_BLOKKEN.length);
  // Een leeg blok mag bewust leeg blijven.
  assert.equal(leesSemantiek({ blokken: { meta_ads: "" } }, terugval).blokken.meta_ads, "");
});

test("waarden per eenheid", () => {
  assert.equal(formatWaarde(null), "—");
  assert.equal(formatWaarde(12345), "12.345");
  assert.equal(formatWaarde(3.456, "procent"), "3,5%");
  assert.equal(formatWaarde(95, "seconden"), "1:35 min");
  assert.match(formatWaarde(1960.8, "euro"), /1\.961/);
  assert.match(formatWaarde(0.15, "euro"), /0,15/);
  assert.equal(formatWaarde("n.v.t."), "n.v.t.");
});

test("doorstroom alleen tussen twee aantallen en niet boven 100%", () => {
  const d = doorstroom([
    { label: "Kosten", waarde: 1960, eenheid: "euro" },
    { label: "Vertoningen", waarde: 100_000, eenheid: "aantal" },
    { label: "Klikken", waarde: 2_000, eenheid: "aantal" },
    { label: "Sessies", waarde: null, eenheid: "aantal" },
    { label: "Lead-events", waarde: 23, eenheid: "aantal" },
    { label: "Leads Syntec", waarde: 61, eenheid: "aantal" },
  ]);
  assert.deepEqual(d, [null, null, 2, null, null, null]);
});

test("labels voor versie en looptijd", () => {
  assert.equal(versieLabel(2, "2026-11-23T10:00:00Z"), "v2 · 23 nov 2026");
  assert.equal(looptijdLabel("2026-09-18", "2026-12-31"), "18 sep – 31 dec 2026");
  assert.equal(looptijdLabel("2026-11-01", "2027-01-31"), "1 nov 2026 – 31 jan 2027");
  assert.equal(looptijdLabel(null, null), "Geen looptijd");
});

test("een onvolledig resultaat laat de weergave niet vastlopen", () => {
  const r = normaliseerResultaat({
    samenvatting: { kop: "Goed op weg", regels: ["1", "2", "3", "4", "5", "6", "7"] },
    secties: [
      { stap: 3, titel: "Leads" },
      { stap: 1, titel: "Bereik" },
    ],
  });
  assert.equal(r.samenvatting.regels.length, 6);
  assert.deepEqual(r.funnel, []);
  assert.deepEqual(r.correcties, []);
  assert.deepEqual(r.semantiekVoorstellen, []);
  assert.deepEqual(r.secties.map((s) => s.titel), ["Bereik", "Leads"]);
  assert.deepEqual(normaliseerResultaat(null).secties, []);
});

test("rapportage: vast bedrijf, periode verplicht, campagnevelden vallen weg", () => {
  assert.equal(leesCampagneInvoer({ naam: "VDU maand" }, VDU_MAAND).ok, false);
  const u = leesCampagneInvoer(
    { naam: "VDU maandrapportage november", bedrijf: "PGZ", periodeTekst: " Afgelopen 3 maanden ", merk: "Audi", budget: "5000" },
    VDU_MAAND,
  );
  assert.ok(u.ok);
  if (u.ok) {
    assert.deepEqual(u.invoer.bedrijven, ["Van den Udenhout"]);
    assert.equal(u.invoer.periodeTekst, "Afgelopen 3 maanden");
    assert.equal(u.invoer.merk, null);
    assert.equal(u.invoer.budget, null);
    assert.equal(u.invoer.opzetId, "r");
  }
  const c = leesCampagneInvoer({ naam: "A2", bedrijf: "VELOO", periodeTekst: "x" }, CAMPAGNE);
  assert.ok(c.ok && c.invoer.periodeTekst === null && c.invoer.opzetId === "c");
});

test("opzetten: naam, sortering en invoer", () => {
  assert.equal(rapportageNaam("VDU maandrapportage", " november 2026 "), "VDU maandrapportage november 2026");
  assert.equal(rapportageNaam("VDU maandrapportage", ""), "VDU maandrapportage");
  const lijst = sorteerOpzetten([
    { naam: "B", volgorde: 10, actief: false },
    { naam: "C", volgorde: 20, actief: true },
    { naam: "A", volgorde: 0, actief: true },
  ]);
  assert.deepEqual(lijst.map((o) => o.naam), ["A", "C", "B"]);
  assert.equal(leesOpzetInvoer({ naam: "X" }).ok, false);
  const o = leesOpzetInvoer({ naam: " Social rapportage ", formulier: "rapportage", bedrijven: [] });
  assert.ok(o.ok && o.invoer.bedrijven.length === 0 && o.invoer.actief);
  const m = leesOpzetInvoer({ naam: "PGZ + VELOO", formulier: "rapportage", bedrijven: ["PGZ", "VELOO", "pgz"] });
  assert.ok(m.ok && m.invoer.bedrijven.join("|") === "PGZ|VELOO");
  // Standaardplanning: alleen de vier standen, anders Uit.
  assert.ok(o.ok && o.invoer.standaardPlanning === "uit");
  const p = leesOpzetInvoer({ naam: "VDU maand", formulier: "rapportage", standaardPlanning: "maand" });
  assert.ok(p.ok && p.invoer.standaardPlanning === "maand");
  const q = leesOpzetInvoer({ naam: "VDU jaar", formulier: "rapportage", standaardPlanning: "jaar" });
  assert.ok(q.ok && q.invoer.standaardPlanning === "uit");
});

test("doel als getal uit vrije tekst", () => {
  assert.equal(leesDoelGetal("20 proefritten"), 20);
  assert.equal(leesDoelGetal("Minimaal 1.000 leads in Q4"), 1000);
  assert.equal(leesDoelGetal("Naamsbekendheid vergroten"), null);
  assert.equal(leesDoelGetal(null), null);
});

test("leadbron: standaard Google Analytics, Syntec alleen als het doel dat expliciet zegt", () => {
  const vdu = ["Van den Udenhout"];
  assert.equal(leadBron({ bedrijven: vdu, doel: "20 proefritten" }), "ga4");
  assert.equal(leadBron({ bedrijven: vdu, doel: null }), "ga4");
  assert.equal(leadBron({ bedrijven: vdu, doel: "20 proefritten uit Syntec" }), "syntec");
  assert.equal(leadBron({ bedrijven: vdu, doel: "30 offertes, gemeten in SYNTEC" }), "syntec");
  // Syntec bestaat alleen voor Van den Udenhout: dan toch GA4.
  assert.equal(leadBron({ bedrijven: ["PGZ"], doel: "10 proefritten uit Syntec" }), "ga4");
  assert.equal(leadBron({ bedrijven: ["Van den Udenhout", "PGZ"], doel: "Syntec: 10 leads" }), "ga4");
  assert.equal(doelVraagtSyntec("20 proefritten"), false);
  assert.equal(doelVraagtSyntec("20 proefritten (Syntec)"), true);
});

test("overzichtcijfers: uitgaven tegen budget, leads uit één bron tegen het doel", () => {
  const a2 = { bedrijven: ["Van den Udenhout"], budget: 3150, doel: "20 proefritten" };
  const o = overzichtCijfers(a2, {
    kosten: 3189.79, leadEvents: 30, leadsSyntec: 12, leadBron: "ga4", leadsDoel: 9, leadsDoelSoort: "proefritten",
  });
  assert.equal(o.bron, "ga4");
  // Het leadcijfer is leadsDoel (alleen proefritten), niet alle lead-events en niet Syntec.
  assert.equal(o.leads, 9);
  assert.equal(o.leadSoort, "proefritten");
  assert.equal(o.oudeTelling, false);
  assert.equal(o.doelLeads, 20);
  assert.equal(Math.round(o.besteedPct!), 101);
  assert.equal(o.gehaaldPct, 45);
  // De analyse kan het doel anders lezen dan de eerste regex: die wint.
  assert.equal(overzichtCijfers(a2, { doelLeads: 25 }).doelLeads, 25);
  assert.equal(overzichtCijfers({ ...a2, budget: null }, { kosten: 100 }).besteedPct, null);
  assert.equal(overzichtCijfers(a2, null).gehaaldPct, null);
});

test("overzichtcijfers: Syntec alleen als het doel het zegt, en nooit uit de verkeerde bron", () => {
  const syntec = { bedrijven: ["Van den Udenhout"], budget: null, doel: "20 proefritten uit Syntec" };
  const o = overzichtCijfers(syntec, { leadEvents: 30, leadBron: "syntec", leadsDoel: 14 });
  assert.equal(o.bron, "syntec");
  assert.equal(o.leads, 14);
  assert.equal(o.gehaaldPct, 70);
  // Telde de analyse uit GA4 terwijl het doel nu Syntec zegt: niets tonen tot de volgende analyse.
  assert.equal(overzichtCijfers(syntec, { leadBron: "ga4", leadsDoel: 30 }).leads, null);
  // Een oude analyse zonder leadsDoel: bij Syntec niets (die telling volgde de regel niet) …
  assert.equal(overzichtCijfers(syntec, { leadsSyntec: 12, leadEvents: 30 }).leads, null);
  // … bij GA4 de lead-events als oude telling.
  const oud = overzichtCijfers({ ...syntec, doel: "20 proefritten" }, { leadsSyntec: 12, leadEvents: 30 });
  assert.equal(oud.leads, 30);
  assert.equal(oud.oudeTelling, true);
  // Syntec gevraagd bij een ander bedrijf: GA4, met een melding.
  const pgz = overzichtCijfers({ bedrijven: ["PGZ"], budget: null, doel: "5 proefritten uit Syntec" }, { leadBron: "ga4", leadsDoel: 4 });
  assert.equal(pgz.bron, "ga4");
  assert.equal(pgz.syntecNietMogelijk, true);
  assert.equal(pgz.leads, 4);
});

test("meerdere bedrijven in de briefing en als label", () => {
  const u = leesCampagneInvoer({ naam: "Najaar", bedrijven: ["PGZ", " VELOO ", "PGZ"] }, CAMPAGNE);
  assert.ok(u.ok && u.invoer.bedrijven.join("|") === "PGZ|VELOO");
  // De oude vorm (één bedrijf als tekst) blijft werken.
  const oud = leesCampagneInvoer({ naam: "A2", bedrijf: "Van den Udenhout" }, CAMPAGNE);
  assert.ok(oud.ok && oud.invoer.bedrijven[0] === "Van den Udenhout");
  assert.equal(leesCampagneInvoer({ naam: "X", bedrijven: [] }, CAMPAGNE).ok, false);
  assert.equal(bedrijvenLabel(["PGZ"]), "PGZ");
  assert.equal(bedrijvenLabel(["PGZ", "VELOO", "Instra"]), "PGZ, VELOO en Instra");
  assert.equal(bedrijvenLabel([]), "Geen bedrijf");
});

test("overzichtcijfers: gezamenlijke CTR en bezoekers", () => {
  const c = { bedrijven: ["PGZ"], modellen: [], budget: null, doel: null };
  const o = overzichtCijfers(c, { klikken: 1500, vertoningenAds: 100000, vertoningen: 500000, sessies: 5777 });
  assert.equal(o.ctr, 1.5);
  assert.equal(o.bezoekers, 5777);
  // Zonder advertentievertoningen geen CTR: de vertoningen inclusief organisch tellen niet.
  assert.equal(overzichtCijfers(c, { klikken: 1500, vertoningen: 500000 }).ctr, null);
  assert.equal(overzichtCijfers(c, { klikken: 0, vertoningenAds: 1000 }).ctr, 0);
});

test("formaat 2: bevindingen, acties en oordeel worden opgeschoond", () => {
  const r = normaliseerResultaat({
    formaat: 2,
    secties: [
      {
        stap: 1,
        titel: "Investering",
        tab: "investering",
        oordeel: "raar",
        bevindingen: ["a", 3, "", "b", "c", "d", "e", "f"],
        acties: [{ titel: "Schuif budget", toelichting: "x", prioriteit: "urgent" }, { titel: "" }],
      },
    ],
    aanbevelingen: [{ titel: "Geheel", toelichting: "y", prioriteit: "hoog", tabs: ["email", "bestaat-niet"] }],
  });
  assert.equal(r.formaat, 2);
  const s = r.secties[0];
  assert.equal(s.oordeel, undefined);
  assert.deepEqual(s.bevindingen, ["a", "b", "c", "d", "e"]);
  assert.deepEqual(s.acties, [{ titel: "Schuif budget", toelichting: "x", prioriteit: "laag" }]);
  assert.deepEqual(r.aanbevelingen?.[0].tabs, ["email"]);
  assert.equal(normaliseerResultaat({ formaat: 7 }).formaat, 1);
});

test("tabbladen: vaste volgorde bij formaat 2, leeg met reden, losse sectie achteraan", () => {
  const resultaat = normaliseerResultaat({
    formaat: 2,
    secties: [
      { stap: 2, titel: "Kosten", tab: "investering", kerncijfers: [{ label: "Besteed", waarde: 1989, eenheid: "euro" }] },
      { stap: 1, titel: "Bereik", tab: "bereik", oordeel: "goed" },
      { stap: 4, titel: "Posts", tab: "organisch", oordeel: "geen-data" },
      { stap: 9, titel: "Iets anders" },
    ],
  });
  const tabs = tabbladenVoor(resultaat, { rapportage: false, bedrijven: ["Van den Udenhout"] });
  assert.deepEqual(
    tabs.map((t) => t.sleutel),
    [...ANALYSE_TABBLADEN_V2.map((t) => t.sleutel), "sectie-1"],
  );
  const per = Object.fromEntries(tabs.map((t) => [t.sleutel, t]));
  assert.equal(per.investering.hoofdcijfer?.waarde, 1989);
  assert.equal(per.bereik.oordeel, "goed");
  assert.equal(per.bereik.leeg, false);
  assert.equal(per.organisch.leeg, true);
  assert.equal(per.organisch.reden, null);
  assert.equal(per.email.leeg, true);
  assert.match(per.email.reden ?? "", /geen onderdeel/);
  assert.match(per.syntec.reden ?? "", /geen onderdeel/);
  assert.match(per.orders.reden ?? "", /geen onderdeel/);
  assert.equal(per.orders.groep, "Resultaat");
  assert.equal(per["sectie-1"].naam, "Iets anders");
  assert.equal(per["sectie-1"].groep, null);

  const pgz = tabbladenVoor(resultaat, { rapportage: false, bedrijven: ["PGZ"] });
  assert.match(pgz.find((t) => t.sleutel === "syntec")?.reden ?? "", /Niet van toepassing/);
  assert.match(pgz.find((t) => t.sleutel === "orders")?.reden ?? "", /Niet van toepassing. Orders uit Syntec/);
  // Van den Udenhout naast een ander bedrijf: Syntec hoort erbij (alleen het deel VDU).
  const samen = tabbladenVoor(resultaat, { rapportage: false, bedrijven: ["Van den Udenhout", "PGZ"] });
  assert.match(samen.find((t) => t.sleutel === "orders")?.reden ?? "", /geen onderdeel/);
});

test("tabbladen: formaat 1 en rapportage krijgen een tabblad per sectie", () => {
  const oud = normaliseerResultaat({ secties: [{ stap: 1, titel: "Investering" }, { stap: 2, titel: "Bereik" }] });
  assert.deepEqual(
    tabbladenVoor(oud, { rapportage: false, bedrijven: [] }).map((t) => t.naam),
    ["Investering", "Bereik"],
  );
  const rapportage = normaliseerResultaat({ formaat: 2, secties: [{ stap: 1, titel: "Verkeer", tab: "verkeer" }] });
  assert.deepEqual(
    tabbladenVoor(rapportage, { rapportage: true, bedrijven: [] }).map((t) => t.sleutel),
    ["sectie-1"],
  );
});

test("tabbladen: een rapportage neemt de groep van een sectie over", () => {
  const r = normaliseerResultaat({
    formaat: 3,
    secties: [
      { stap: 1, titel: "E-mailverkeer", groep: "E-mail" },
      { stap: 2, titel: "Per mailing", groep: " E-mail " },
      { stap: 3, titel: "Landingspagina's", groep: "Website" },
      { stap: 4, titel: "Zonder groep", groep: "  " },
    ],
  });
  assert.deepEqual(
    tabbladenVoor(r, { rapportage: true, bedrijven: [] }).map((t) => t.groep),
    ["E-mail", "E-mail", "Website", null],
  );
});

test("acties uit de tabbladen: op prioriteit, verder in tabvolgorde", () => {
  const resultaat = normaliseerResultaat({
    formaat: 2,
    secties: [
      { stap: 1, titel: "Bereik", tab: "bereik", acties: [{ titel: "A", prioriteit: "laag" }, { titel: "B", prioriteit: "hoog" }] },
      { stap: 2, titel: "Investering", tab: "investering", acties: [{ titel: "C", prioriteit: "hoog" }, { titel: "D", prioriteit: "middel" }] },
    ],
  });
  const acties = actiesUitTabbladen(tabbladenVoor(resultaat, { rapportage: false, bedrijven: [] }));
  assert.deepEqual(
    acties.map((a) => `${a.actie.titel}:${a.tabSleutel}`),
    ["B:bereik", "C:investering", "D:investering", "A:bereik"],
  );
});

test("Syntec alleen als de analyse uitsluitend over Van den Udenhout gaat", () => {
  assert.equal(syntecVanToepassing(["Van den Udenhout"]), true);
  assert.equal(syntecVanToepassing(["Van den Udenhout", "PGZ"]), false);
  assert.equal(syntecVanToepassing([]), false);
  assert.equal(syntecVanToepassing(null), false);
});

test("paginasleutel: zelfde regel als de database (0046)", () => {
  assert.equal(paginaSleutel("https://www.Udenhout.nl/acties/a2-e-tron/?utm_source=x#top"), "udenhout.nl/acties/a2-e-tron");
  assert.equal(paginaSleutel("udenhout.nl/acties/a2-e-tron"), "udenhout.nl/acties/a2-e-tron");
  assert.equal(paginaSleutel("  "), null);
});

test("campagnepagina's uit tekst: https erbij, zonder query, zonder dubbele", () => {
  assert.deepEqual(
    leesPaginas("www.udenhout.nl/acties/a2-e-tron/?utm_source=meta\nhttps://udenhout.nl/acties/a2-e-tron\nhttps://www.pgz.nl/lease#x, geen-url"),
    ["https://www.udenhout.nl/acties/a2-e-tron", "https://www.pgz.nl/lease"],
  );
  assert.deepEqual(leesPaginas(["ftp://udenhout.nl/x", "https://Udenhout.NL/Acties"]), ["https://udenhout.nl/Acties"]);
  assert.deepEqual(leesPaginas(undefined), []);
  assert.equal(paginaKort("https://www.udenhout.nl/acties/a2-e-tron/"), "udenhout.nl/acties/a2-e-tron");
});

test("briefing: campagnepagina's bij een campagne, leeg bij een rapportage", () => {
  const c = leesCampagneInvoer({ naam: "A2", bedrijf: "Van den Udenhout", campagnePaginas: "udenhout.nl/acties/a2-e-tron" }, CAMPAGNE);
  assert.ok(c.ok && c.invoer.campagnePaginas[0] === "https://udenhout.nl/acties/a2-e-tron");
  const r = leesCampagneInvoer({ naam: "VDU", periodeTekst: "november", campagnePaginas: "udenhout.nl/x" }, VDU_MAAND);
  assert.ok(r.ok && r.invoer.campagnePaginas.length === 0);
});

test("merkSleutel: zonder hoofdletters en accenten", () => {
  assert.equal(merkSleutel("Škoda"), "skoda");
  assert.equal(merkSleutel(" SEAT "), "seat");
  assert.equal(merkSleutel("Volkswagen  Bedrijfswagens"), "volkswagen bedrijfswagens");
  assert.equal(merkSleutel("Mercedes-Benz"), "mercedes benz");
  assert.equal(merkSleutel(""), null);
  assert.equal(merkSleutel(null), null);
});

test("merkSleutels: een merkveld met meer merken telt voor elk merk", () => {
  assert.deepEqual(merkSleutels("Volkswagen, Audi"), ["volkswagen", "audi"]);
  assert.deepEqual(merkSleutels("Audi en Škoda"), ["audi", "skoda"]);
  assert.deepEqual(merkSleutels("SEAT / CUPRA"), ["seat", "cupra"]);
  assert.deepEqual(merkSleutels("Audi, audi"), ["audi"]);
  assert.deepEqual(merkSleutels("Volkswagen Bedrijfswagens"), ["volkswagen bedrijfswagens"]);
  assert.deepEqual(merkSleutels(null), []);
});

test("merkenVoorMail: standaardmerken eerst, daarna de rest alfabetisch en zonder dubbele", () => {
  const lijst = merkenVoorMail(["Skoda", "Kia"], ["Audi", "Volkswagen, Ford", null]);
  assert.deepEqual(lijst.slice(0, STANDAARD_MERKEN.length), [...STANDAARD_MERKEN]);
  assert.deepEqual(lijst.slice(STANDAARD_MERKEN.length), ["Ford", "Kia"]);
});

test("voorstellen op Live sinds, nieuw naar oud, zonder datum achteraan", () => {
  const lijst = [
    { naam: "B", startdatum: "2026-10-07" },
    { naam: "C", startdatum: null },
    { naam: "A", startdatum: "2026-11-11" },
    { naam: "D", startdatum: "2026-10-07" },
  ];
  assert.deepEqual(sorteerVoorstellen(lijst).map((v) => v.naam), ["A", "B", "D", "C"]);
});

test("opzetSoort: Campagne analyse of Maatwerk rapportage", () => {
  const maatwerk = { sleutel: "maatwerk rapportage", naam: "Maatwerk rapportage" };
  assert.deepEqual(opzetSoort("Campagne analyse"), { sleutel: "campagne analyse", naam: "Campagne analyse" });
  assert.deepEqual(opzetSoort("VDU maandrapportage"), maatwerk);
  assert.deepEqual(opzetSoort("PGZ kwartaalrapportage"), maatwerk);
  assert.deepEqual(opzetSoort("E-mail VDU"), maatwerk);
  assert.deepEqual(opzetSoort("HRM campagne"), maatwerk);
});

test("opzetFilterKnoppen: gegroepeerd per soort, telt alleen lopend, uitgezet alleen met analyses", () => {
  const opzetten = [
    { id: "vm", naam: "VDU maandrapportage", volgorde: 20, actief: true },
    { id: "c", naam: "Campagne analyse", volgorde: 0, actief: true },
    { id: "pm", naam: "PGZ maandrapportage", volgorde: 40, actief: true },
    { id: "vk", naam: "VDU kwartaalrapportage", volgorde: 10, actief: true },
    { id: "oud", naam: "Oude opzet", volgorde: 5, actief: false },
    { id: "weg", naam: "Uitgezet zonder analyses", volgorde: 6, actief: false },
    { id: "ev", naam: "E-mail VDU", volgorde: 50, actief: true },
  ];
  const analyses = [
    { opzetId: "c", lopend: true },
    { opzetId: "c", lopend: false },
    { opzetId: "oud", lopend: false },
    { opzetId: "vm", lopend: true },
    { opzetId: "pm", lopend: true },
  ];
  assert.deepEqual(opzetFilterKnoppen(opzetten, analyses), [
    {
      id: "maatwerk rapportage",
      naam: "Maatwerk rapportage",
      aantal: 2,
      opzetIds: ["vk", "vm", "pm", "ev", "oud", "weg"],
      startOpzetId: null,
    },
    { id: "campagne analyse", naam: "Campagne analyse", aantal: 1, opzetIds: ["c"], startOpzetId: "c" },
  ]);
});

test("filterOpOpzet: null is alles, anders alleen de opzetten van de soort", () => {
  const analyses = [
    { id: 1, opzetId: "a" },
    { id: 2, opzetId: "b" },
    { id: 3, opzetId: "c" },
  ];
  assert.deepEqual(filterOpOpzet(analyses, null).map((x) => x.id), [1, 2, 3]);
  assert.deepEqual(filterOpOpzet(analyses, ["a", "c"]).map((x) => x.id), [1, 3]);
  assert.deepEqual(filterOpOpzet(analyses, []), []);
});

test("voortgangVanAnalyse: dag 68 van 105 bij de A2, doel en budget tegen de looptijd", async () => {
  const { voortgangVanAnalyse } = await import("./rekenen");
  const v = voortgangVanAnalyse({
    briefing: { bedrijven: ["Van den Udenhout"], budget: 3150, doel: "20 proefritten", startdatum: "2026-09-18", einddatum: "2026-12-31" },
    periodeTot: "2026-11-24",
    kerncijfers: { kosten: 2016.82, leadsDoel: 20, leadBron: "ga4", doelLeads: 20, leadsDoelSoort: "proefritten" },
  });
  assert.equal(v.dag, 68);
  assert.equal(v.dagen, 105);
  assert.ok(Math.abs((v.tijdPct ?? 0) - 64.76) < 0.01);
  assert.equal(v.leads, 20);
  assert.equal(v.gehaaldPct, 100);
  assert.equal(v.leadSoort, "proefritten");
  assert.equal(v.tempo, "op-schema");
});

test("voortgangVanAnalyse: zonder looptijd of na de einddatum", async () => {
  const { voortgangVanAnalyse } = await import("./rekenen");
  const zonder = voortgangVanAnalyse({ briefing: { budget: null, doel: null }, periodeTot: null, kerncijfers: null });
  assert.equal(zonder.tijdPct, null);
  assert.equal(zonder.tempo, null);
  const erna = voortgangVanAnalyse({
    briefing: { startdatum: "2026-01-01", einddatum: "2026-01-10", budget: 100 },
    periodeTot: "2026-02-01",
    kerncijfers: { kosten: 50 },
  });
  assert.equal(erna.dag, 10);
  assert.equal(erna.tijdPct, 100);
  assert.equal(erna.tempo, "te-langzaam");
});

test("budgetTempo: binnen 10 procentpunt op schema", async () => {
  const { budgetTempo } = await import("./rekenen");
  assert.equal(budgetTempo(64, 65), "op-schema");
  assert.equal(budgetTempo(80, 65), "te-snel");
  assert.equal(budgetTempo(40, 65), "te-langzaam");
  assert.equal(budgetTempo(null, 65), null);
});

test("leesBenchmark: alleen bruikbare verdelingen", async () => {
  const { leesBenchmark } = await import("./rekenen");
  const goed = { groep: "18 posts van dezelfde accounts", aantal: 18, mediaan: 900, p25: 600, p75: 1400, min: 200, max: 3300 };
  assert.deepEqual(leesBenchmark(goed), { ...goed, hogerIsBeter: true });
  assert.equal(leesBenchmark({ ...goed, aantal: 4 })?.aantal, 4, "sinds december 2026: ook onder de 5, met het aantal");
  assert.equal(leesBenchmark({ ...goed, aantal: 0 }), null, "zonder items geen benchmark");
  assert.equal(leesBenchmark({ ...goed, zonderOordeel: true, periode: "dec 2025 – nov 2026" })?.periode, "dec 2025 – nov 2026");
  assert.equal(leesBenchmark({ ...goed, p25: 1000 }), null, "kwartielen lopen niet op");
  assert.equal(leesBenchmark({ ...goed, groep: "" }), null, "zonder groep");
  assert.equal(leesBenchmark("x"), null);
  const zonderMin = leesBenchmark({ ...goed, min: 700, hogerIsBeter: false });
  assert.equal(zonderMin?.min, undefined, "min boven het eerste kwart vervalt");
  assert.equal(zonderMin?.hogerIsBeter, false);
});

test("benchmarkOordeel: kwartielen, en omgekeerd bij kosten", async () => {
  const { benchmarkOordeel } = await import("./rekenen");
  const b = { groep: "g", aantal: 10, mediaan: 2, p25: 1.5, p75: 3 };
  assert.equal(benchmarkOordeel(3.5, b), "beter");
  assert.equal(benchmarkOordeel(2.2, b), "gemiddeld");
  assert.equal(benchmarkOordeel(1, b), "slechter");
  assert.equal(benchmarkOordeel(3.5, { ...b, hogerIsBeter: false }), "slechter");
  assert.equal(benchmarkOordeel(1, { ...b, hogerIsBeter: false }), "beter");
  assert.equal(benchmarkOordeel("n.v.t.", b), null);
  assert.equal(benchmarkOordeel(3.5, { ...b, aantal: 4 }), null, "onder de 5 items geen oordeel");
  assert.equal(benchmarkOordeel(3.5, { ...b, zonderOordeel: true }), null, "frequentie: geen oordeel");
});

test("benchmarkSchaal: rechts is altijd beter", async () => {
  const { benchmarkSchaal } = await import("./rekenen");
  const b = { groep: "g", aantal: 10, mediaan: 50, p25: 25, p75: 75, min: 0, max: 100 };
  assert.deepEqual(benchmarkSchaal(90, b), { bandVan: 25, bandTot: 75, mediaan: 50, waarde: 90 });
  const kosten = benchmarkSchaal(90, { ...b, hogerIsBeter: false });
  assert.equal(kosten.waarde, 10);
  assert.equal(kosten.bandVan, 25);
  // Een cijfer buiten de groep rekt de schaal op in plaats van van de balk te vallen.
  assert.equal(benchmarkSchaal(200, b).waarde, 100);
});

test("normaliseerResultaat: een onbruikbare benchmark valt weg, de rest blijft", async () => {
  const { normaliseerResultaat } = await import("./rekenen");
  const r = normaliseerResultaat({
    formaat: 2,
    secties: [{ stap: 1, titel: "Organisch", kerncijfers: [
      { label: "Vertoningen per post", waarde: 1100, eenheid: "aantal", benchmark: { groep: "posts", aantal: 3, mediaan: 1, p25: 2, p75: 0 } },
      { label: "Engagement", waarde: 2.1, eenheid: "procent", benchmark: { groep: "posts", aantal: 20, mediaan: 1.4, p25: 0.9, p75: 2 } },
    ] }],
  });
  const k = r.secties[0].kerncijfers ?? [];
  assert.equal(k[0].benchmark, undefined, "kwartielen lopen niet op");
  assert.equal(k[0].waarde, 1100);
  assert.equal(k[1].benchmark?.aantal, 20);
});

test("tabbladen formaat 3: de funnel van opzet A, oude sleutels worden losse stappen", () => {
  const resultaat = normaliseerResultaat({
    formaat: 3,
    secties: [
      { stap: 1, titel: "Advertenties", tab: "advertenties", kerncijfers: [{ label: "Besteed", waarde: 2017, eenheid: "euro" }] },
      { stap: 4, titel: "Campagnepagina", tab: "campagnepagina", oordeel: "aandacht" },
      { stap: 6, titel: "Vervolg", tab: "vervolg" },
      { stap: 9, titel: "Oud tabblad", tab: "verkeer" },
    ],
  });
  assert.equal(resultaat.formaat, 3);
  const tabs = tabbladenVoor(resultaat, { rapportage: false, bedrijven: ["PGZ"] });
  assert.deepEqual(tabs.map((t) => t.sleutel), [...ANALYSE_TABBLADEN.map((t) => t.sleutel), "sectie-1"]);
  const per = Object.fromEntries(tabs.map((t) => [t.sleutel, t]));
  assert.equal(per.advertenties.hoofdcijfer?.waarde, 2017);
  assert.equal(per.campagnepagina.groep, "Website");
  assert.equal(per.conversies.leeg, true);
  assert.match(per.syntec.reden ?? "", /bij Conversies/);
  assert.equal(per["sectie-1"].naam, "Oud tabblad");
  // Een overkoepelende actie mag naar de nieuwe stappen verwijzen.
  const metActie = normaliseerResultaat({ formaat: 3, aanbevelingen: [{ titel: "a", prioriteit: "hoog", tabs: ["vervolg", "onzin"] }] });
  assert.deepEqual(metActie.aanbevelingen?.[0].tabs, ["vervolg"]);
});

test("bedrijfFilterKnoppen en filterOpBedrijf: lijst eerst, extra uit analyses, meer bedrijven telt bij elk", () => {
  const analyses = [
    { bedrijven: ["Van den Udenhout"] },
    { bedrijven: ["PGZ", "VELOO"] },
    { bedrijven: ["pgz "] },
    { bedrijven: ["Instra"] },
  ];
  assert.deepEqual(bedrijfFilterKnoppen(["Van den Udenhout", "PGZ", "Bentley Maastricht"], analyses), [
    { naam: "Van den Udenhout", aantal: 1 },
    { naam: "PGZ", aantal: 2 },
    { naam: "Bentley Maastricht", aantal: 0 },
    { naam: "VELOO", aantal: 1 },
    { naam: "Instra", aantal: 1 },
  ]);
  assert.equal(filterOpBedrijf(analyses, "PGZ").length, 2);
  assert.equal(filterOpBedrijf(analyses, null).length, 4);
});

test("vergelijkingVerschil: procenten, procentpunten en het oordeel", async () => {
  const { vergelijkingVerschil } = await import("./rekenen");
  // Leads: stijging is gunstig.
  assert.deepEqual(vergelijkingVerschil(560, { label: "september", waarde: 500, hogerIsBeter: true }, "aantal"), {
    tekst: "+12%",
    richting: "hoger",
    oordeel: "gunstig",
  });
  // Kosten per lead: een daling is gunstig.
  assert.deepEqual(vergelijkingVerschil(9.2, { label: "september", waarde: 10, hogerIsBeter: false }, "euro"), {
    tekst: "\u22128%",
    richting: "lager",
    oordeel: "gunstig",
  });
  // Uitgaven: geen oordeel.
  assert.equal(vergelijkingVerschil(6500, { label: "september", waarde: 5000 }, "euro")?.oordeel, "neutraal");
  assert.equal(vergelijkingVerschil(6500, { label: "september", waarde: 5000 }, "euro")?.tekst, "+30%");
  // Een percentage: verschil in procentpunten.
  assert.equal(vergelijkingVerschil(12.5, { label: "september", waarde: 11, hogerIsBeter: true }, "procent")?.tekst, "+1,5 procentpunt");
  // Onder een half procent: gelijk.
  assert.equal(vergelijkingVerschil(1001, { label: "september", waarde: 1000, hogerIsBeter: true }, "aantal")?.tekst, "gelijk");
  // Niet uit te rekenen.
  assert.equal(vergelijkingVerschil(10, { label: "september", waarde: 0 }, "aantal"), null);
  assert.equal(vergelijkingVerschil(null, { label: "september", waarde: 10 }, "aantal"), null);
  assert.equal(vergelijkingVerschil("niet gemeten", { label: "september", waarde: 10 }, "tekst"), null);
  assert.equal(vergelijkingVerschil(10, undefined, "aantal"), null);
});

test("overzicht: Syntec-regels alleen bij Van den Udenhout met merk en model", () => {
  const k = { leadsInternet: 34, leadsInternetSoort: "proefritten", ordersSyntec: 6, ordersSoort: "alle orders" };
  const a2 = { bedrijven: ["Van den Udenhout"], merk: "Audi", modellen: ["A2"] };
  assert.deepEqual(syntecOverzicht(a2, k), {
    stand: "cijfers", leads: 34, leadsSoort: "proefritten", orders: 6, ordersSoort: "alle orders", alleenVdu: false,
  });
  // Nog niet geteld (oude analyse): de regels staan er, zonder getal.
  const oud = syntecOverzicht(a2, {});
  assert.ok(oud.stand === "cijfers" && oud.leads === null && oud.orders === null);
  // Meer bedrijven: wel Syntec, met "alleen VDU".
  const samen = syntecOverzicht({ ...a2, bedrijven: ["Van den Udenhout", "PGZ"] }, k);
  assert.ok(samen.stand === "cijfers" && samen.alleenVdu);
  // Merk of model ontbreekt: naar de briefing.
  assert.deepEqual(syntecOverzicht({ ...a2, modellen: [] }, k), { stand: "briefing", mist: "model" });
  assert.deepEqual(syntecOverzicht({ ...a2, merk: " " }, k), { stand: "briefing", mist: "merk" });
  assert.deepEqual(syntecOverzicht({ bedrijven: ["Van den Udenhout"] }, k), { stand: "briefing", mist: "merk en model" });
  // Ander bedrijf: geen Syntec, ook niet als er (per ongeluk) cijfers staan.
  assert.deepEqual(syntecOverzicht({ bedrijven: ["PGZ"], merk: "Porsche", modellen: ["911"] }, k), { stand: "nvt" });
  assert.equal(syntecInBriefing(["PGZ", "Van den Udenhout"]), true);
  assert.equal(syntecInBriefing(["PGZ"]), false);
  assert.equal(syntecInBriefing(null), false);
});

test("overzicht: GA4 staat altijd in de leadkolom, ook als het doel Syntec zegt", () => {
  const c = { bedrijven: ["Van den Udenhout"], budget: null, doel: "20 proefritten", merk: "Audi", modellen: ["A2"] };
  // Nieuwe analyse: leadsGa4.
  assert.equal(overzichtCijfers(c, { leadBron: "ga4", leadsDoel: 9, leadsGa4: 9 }).ga4Leads, 9);
  // Analyse van vóór 27 november: het leadcijfer uit GA4.
  const oud = overzichtCijfers(c, { leadBron: "ga4", leadsDoel: 9, leadsDoelSoort: "proefritten" });
  assert.equal(oud.ga4Leads, 9);
  assert.equal(oud.ga4Soort, "proefritten");
  // Doel uit Syntec: het doel meet Syntec, de leadkolom toont toch GA4 (als de analyse hem gaf).
  const syntec = { ...c, doel: "20 proefritten uit Syntec" };
  const s = overzichtCijfers(syntec, { leadBron: "syntec", leadsDoel: 14, leadsGa4: 11 });
  assert.equal(s.leads, 14);
  assert.equal(s.ga4Leads, 11);
  assert.equal(overzichtCijfers(syntec, { leadBron: "syntec", leadsDoel: 14 }).ga4Leads, null);
});
