import assert from "node:assert/strict";
import { test } from "node:test";
import {
  filterRijen,
  maandagVan,
  perMail,
  perTijdvak,
  perWeekdag,
  soortenVan,
  telOp,
  vorigePeriode,
  weeknummer,
  type MailFilter,
} from "./berekening.ts";
import { leesDatum, leesMailCsv, leesTijd, type MailRij } from "./data.ts";

const KOP =
  "CampagneId;CampagneNaam;MailId;MailNaam;Verzenddatum;Verzendregistraties;Sends;Opens;UniekeOpens;Klikken;UniekeKlikken";

function rij(deel: Partial<MailRij>): MailRij {
  return {
    datum: "2026-12-07",
    campagneId: "1",
    campagne: "C",
    mailId: "1",
    mail: "M",
    registraties: 0,
    verzonden: 0,
    opens: 0,
    uniekeOpens: 0,
    klikken: 0,
    uniekeKlikken: 0,
    afmelders: null,
    tijd: null,
    tijdLaatste: null,
    duurSeconden: null,
    ...deel,
  };
}

const ALLES: MailFilter = { periode: null, mails: [], soorten: [], metTests: false };

test("leest de datum als dag/maand/jaar", () => {
  assert.equal(leesDatum("7/12/2026 0:00:00"), "2026-12-07");
  assert.equal(leesDatum("22/05/2026 0:00:00"), "2026-05-22");
  assert.equal(leesDatum("geen datum"), null);
});

test("leest het bestand met BOM en CRLF, en telt kapotte regels", () => {
  const tekst =
    "﻿" +
    [
      KOP,
      "3134;20260522_Pinksteren;3728;20260522_Pinksteren;22/05/2026 0:00:00;57710;57113;37260;25035;2622;932",
      "kapot;regel",
      "0;;3729;20260522_Pinksteren;21/05/2026 0:00:00;8;8;0;0;0;0",
    ].join("\r\n");
  const { rijen, overgeslagen } = leesMailCsv(tekst);
  assert.equal(rijen.length, 2);
  assert.equal(overgeslagen, 1);
  assert.equal(rijen[0].verzonden, 57113);
  assert.equal(rijen[0].datum, "2026-05-22");
  assert.equal(rijen[1].campagneId, "0");
});

test("klaagt als een kolom ontbreekt", () => {
  assert.throws(() => leesMailCsv("CampagneId;MailNaam\n1;x"), /mist de kolom/);
});

test("ratio's zijn som gedeeld door som, niet het gemiddelde per mail", () => {
  const t = telOp([
    rij({ registraties: 100, verzonden: 100, uniekeOpens: 50, uniekeKlikken: 10, klikken: 20 }),
    rij({ registraties: 2, verzonden: 2, uniekeOpens: 2, uniekeKlikken: 2, klikken: 2 }),
  ]);
  assert.equal(t.verzonden, 102);
  assert.equal(t.openRatio, 52 / 102);
  assert.equal(t.ctr, 12 / 102);
  assert.equal(t.ctor, 12 / 52);
  assert.equal(t.klikkenPerKlikker, 22 / 12);
  assert.equal(telOp([]).ctr, null);
});

test("leest de afmeldkolom als hij er is, en laat hem onbekend als hij ontbreekt", () => {
  const metKolom = leesMailCsv(
    [
      KOP + ";Afmelders",
      "1;C;1;M;7/12/2026 0:00:00;100;100;50;40;10;8;3",
      "1;C;2;N;7/12/2026 0:00:00;10;10;5;4;1;1;",
      "1;C;3;O;7/12/2026 0:00:00;10;10;5;4;1;1;veel",
    ].join("\n"),
  );
  assert.equal(metKolom.rijen.length, 2);
  assert.equal(metKolom.overgeslagen, 1);
  assert.equal(metKolom.rijen[0].afmelders, 3);
  assert.equal(metKolom.rijen[1].afmelders, 0);
  assert.equal(telOp(metKolom.rijen).afmeldSignaal, 3 / 110);

  const zonder = leesMailCsv([KOP, "1;C;1;M;7/12/2026 0:00:00;100;100;50;40;10;8"].join("\n"));
  assert.equal(zonder.rijen[0].afmelders, null);
  assert.equal(telOp(zonder.rijen).afmelders, null);
  assert.equal(telOp(zonder.rijen).afmeldSignaal, null);
});

test("weken beginnen op maandag en tellen volgens ISO", () => {
  assert.equal(maandagVan("2026-12-07"), "2026-12-07"); // maandag
  assert.equal(maandagVan("2026-12-13"), "2026-12-07"); // zondag
  assert.deepEqual(weeknummer("2026-12-07"), { jaar: 2026, week: 50 });
  assert.deepEqual(weeknummer("2026-01-01"), { jaar: 2026, week: 1 });
  assert.deepEqual(weeknummer("2027-01-01"), { jaar: 2026, week: 53 });
});

test("de vorige periode is even lang en sluit aan", () => {
  assert.deepEqual(vorigePeriode({ van: "2026-12-01", tot: "2026-12-07" }), {
    van: "2026-11-24",
    tot: "2026-11-30",
  });
});

test("testverzendingen en doorlopende mails worden herkend", () => {
  const rijen = [
    rij({ mail: "Nieuwsbrief", datum: "2026-05-22" }),
    rij({ mail: "Nieuwsbrief", datum: "2026-05-21", campagneId: "0" }),
    rij({ mail: "Nieuwsbrief", datum: "2026-02-01", campagneId: "0" }),
    rij({ mail: "APK", datum: "2026-01-02" }),
    rij({ mail: "APK", datum: "2026-12-01" }),
    rij({ mail: "Test Philine", campagneId: "0" }),
  ];
  const soorten = soortenVan(rijen);
  assert.equal(soorten.get("Nieuwsbrief"), "eenmalig");
  assert.equal(soorten.get("APK"), "doorlopend");
  assert.equal(soorten.get("Test Philine"), "test");

  // Standaard vallen de proefverzendingen weg, ook die met de naam van een echte mail.
  assert.equal(filterRijen(rijen, ALLES, soorten).length, 3);
  assert.equal(filterRijen(rijen, { ...ALLES, metTests: true }, soorten).length, 6);
  assert.equal(filterRijen(rijen, { ...ALLES, soorten: ["doorlopend"] }, soorten).length, 2);
  assert.equal(
    filterRijen(rijen, { ...ALLES, periode: { van: "2026-05-01", tot: "2026-05-31" } }, soorten)
      .length,
    1,
  );
  assert.equal(filterRijen(rijen, { ...ALLES, mails: ["APK"] }, soorten).length, 2);
  assert.equal(filterRijen(rijen, { ...ALLES, campagnes: ["C"] }, soorten).length, 3);
  assert.equal(filterRijen(rijen, { ...ALLES, campagnes: ["Anders"] }, soorten).length, 0);
});

test("per week vult lege weken op met nul", () => {
  const punten = perTijdvak(
    [rij({ datum: "2026-11-02", verzonden: 10 }), rij({ datum: "2026-11-18", verzonden: 5 })],
    null,
    "week",
  );
  assert.deepEqual(
    punten.map((p) => [p.start, p.eind, p.verzonden]),
    [
      ["2026-11-02", "2026-11-08", 10],
      ["2026-11-09", "2026-11-15", 0],
      ["2026-11-16", "2026-11-22", 5],
    ],
  );
});

test("per maand en per dag, met halve vakken aan de randen", () => {
  const rijen = [
    rij({ datum: "2026-11-30", verzonden: 3 }),
    rij({ datum: "2026-12-01", verzonden: 4 }),
    rij({ datum: "2026-12-07", verzonden: 5 }),
  ];
  const maanden = perTijdvak(rijen, { van: "2026-11-15", tot: "2026-12-31" }, "maand");
  assert.deepEqual(
    maanden.map((p) => [p.start, p.eind, p.verzonden, p.volledig]),
    [
      ["2026-11-01", "2026-11-30", 3, false],
      ["2026-12-01", "2026-12-31", 9, true],
    ],
  );
  const dagen = perTijdvak(rijen, { van: "2026-11-30", tot: "2026-12-02" }, "dag");
  assert.deepEqual(
    dagen.map((p) => [p.start, p.verzonden]),
    [
      ["2026-11-30", 3],
      ["2026-12-01", 4],
      ["2026-12-02", 0],
    ],
  );
  // De jaargrens: december loopt door naar januari.
  const jaar = perTijdvak([], { van: "2026-12-20", tot: "2027-01-05" }, "maand");
  assert.deepEqual(jaar.map((p) => p.start), ["2026-12-01", "2027-01-01"]);
});

test("per mail en per weekdag tellen op tot hetzelfde totaal", () => {
  const rijen = [
    rij({ mail: "A", datum: "2026-12-07", verzonden: 10, uniekeKlikken: 1 }),
    rij({ mail: "A", datum: "2026-12-08", verzonden: 5 }),
    rij({ mail: "B", datum: "2026-12-11", verzonden: 7, campagne: "Actie" }),
  ];
  const soorten = soortenVan(rijen);
  const mails = perMail(rijen, soorten);
  assert.equal(mails.length, 2);
  const a = mails.find((m) => m.mail === "A")!;
  assert.equal(a.verzonden, 15);
  assert.equal(a.dagen, 2);
  assert.equal(a.eerste, "2026-12-07");
  const dagen = perWeekdag(rijen);
  assert.equal(dagen[0].verzonden, 10); // maandag
  assert.equal(dagen[4].verzonden, 7); // vrijdag
  assert.equal(
    dagen.reduce((s, d) => s + d.verzonden, 0),
    mails.reduce((s, m) => s + m.verzonden, 0),
  );
});

test("leest het verzendtijdstip", () => {
  assert.equal(leesTijd("09:00:02"), "09:00:02");
  assert.equal(leesTijd("9:03"), "09:03:00");
  assert.equal(leesTijd(""), null);
  assert.equal(leesTijd("25:00:00"), null);
  assert.equal(leesTijd("2026-12-17 09:00:02"), null);
});

test("leest de tijdkolommen als ze er zijn, en het oude bestand zonder", () => {
  const kop = `${KOP};Afmelders;Verzendtijdstip;LaatsteVerzendtijdstip;VerzendDatumTijd;Verzenduur;VerzendduurSeconden`;
  const { rijen, overgeslagen } = leesMailCsv(
    [
      kop,
      "1;C;1;M;17/12/2026 0:00:00;100;100;50;40;10;8;1;09:00:02;09:03:48;2026-12-17 09:00:02;9;226",
      // Een lege of onleesbare tijd maakt de regel niet kapot.
      "1;C;2;N;17/12/2026 0:00:00;10;10;5;4;1;1;0;;;;;",
      "1;C;3;O;17/12/2026 0:00:00;10;10;5;4;1;1;0;later;;;;",
    ].join("\n"),
  );
  assert.equal(overgeslagen, 0);
  assert.deepEqual(
    rijen.map((r) => [r.tijd, r.tijdLaatste, r.duurSeconden]),
    [
      ["09:00:02", "09:03:48", 226],
      [null, null, null],
      [null, null, null],
    ],
  );
  const oud = leesMailCsv([KOP, "1;C;1;M;7/12/2026 0:00:00;100;100;50;40;10;8"].join("\n"));
  assert.equal(oud.rijen[0].tijd, null);
});

test("perMail geeft het verzendmoment van de eerste verzenddag", () => {
  const regels = perMail(
    [
      rij({ mail: "A", datum: "2026-12-17", tijd: "09:00:02", tijdLaatste: "09:03:48", duurSeconden: 226 }),
      // Zelfde mail, zelfde dag, andere mailversie: vroegste begin en laatste eind tellen.
      rij({ mail: "A", datum: "2026-12-17", mailId: "2", tijd: "08:59:30", tijdLaatste: "09:01:00" }),
      rij({ mail: "A", datum: "2026-12-18", tijd: "07:00:00", tijdLaatste: "07:01:00" }),
      rij({ mail: "B", datum: "2026-12-17" }),
    ],
    new Map(),
  );
  const a = regels.find((r) => r.mail === "A")!;
  assert.deepEqual([a.eersteTijd, a.eersteTijdLaatste, a.eersteDuur], ["08:59:30", "09:03:48", 258]);
  const b = regels.find((r) => r.mail === "B")!;
  assert.deepEqual([b.eersteTijd, b.eersteTijdLaatste, b.eersteDuur], [null, null, null]);
});
