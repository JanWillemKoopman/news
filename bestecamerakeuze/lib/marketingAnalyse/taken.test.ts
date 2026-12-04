import assert from "node:assert/strict";
import test from "node:test";
import { adviesTaken, aiTaken, datumInVeld, datumKortMetDag, deadlineStand, leesGetypteDatum, sorteerTaken, type MaTaak } from "@/lib/marketingAnalyse/taken";
import type { MaResultaat } from "@/lib/marketingAnalyse/types";

const r = {
  formaat: 3,
  aanbevelingen: [
    { titel: "Na een week creatives vergelijken", toelichting: "Rond 8 december.", prioriteit: "middel" },
    { titel: "Dagbudget naar € 20", toelichting: "Het tempo laat € 230 liggen.", prioriteit: "hoog" },
  ],
  secties: [
    { titel: "Pagina", tab: "campagnepagina", acties: [{ titel: "Startbonus bovenaan", toelichting: "", prioriteit: "hoog" }] },
    {
      titel: "Ads",
      tab: "advertenties",
      acties: [
        { titel: "Dagbudget naar €20", toelichting: "dubbel", prioriteit: "hoog" },
        { titel: "Lookalike uitbreiden", toelichting: "1%", prioriteit: "laag" },
      ],
    },
  ],
} as unknown as MaResultaat;

test("aiTaken: eerst Nu direct, dan Volgende keer, dan de stappen in funnelvolgorde, zonder dubbelingen", () => {
  const t = aiTaken(r, { rapportage: false });
  assert.deepEqual(
    t.map((x) => [x.sleutel, x.taak, x.herkomst]),
    [
      ["geheel-1", "Dagbudget naar € 20", "Nu direct"],
      ["geheel-0", "Na een week creatives vergelijken", "Volgende keer"],
      ["stap-1-1", "Lookalike uitbreiden", "Advertenties"],
      ["stap-0-0", "Startbonus bovenaan", "Campagnepagina"],
    ],
  );
});

test("aiTaken: zonder acties een lege lijst", () => {
  assert.deepEqual(aiTaken({ formaat: 3, secties: [], aanbevelingen: [] } as unknown as MaResultaat, { rapportage: false }), []);
});

test("leesGetypteDatum: Nederlandse notaties", () => {
  const v = "2026-12-02";
  assert.equal(leesGetypteDatum("12-12-2026", v), "2026-12-12");
  assert.equal(leesGetypteDatum("12/12/26", v), "2026-12-12");
  assert.equal(leesGetypteDatum("8-1", v), "2026-01-08");
  assert.equal(leesGetypteDatum("12 dec", v), "2026-12-12");
  assert.equal(leesGetypteDatum("vr 4 december 2026", v), "2026-12-04");
  assert.equal(leesGetypteDatum("2026-12-31", v), "2026-12-31");
  assert.equal(leesGetypteDatum("", v), "");
  assert.equal(leesGetypteDatum("31-2-2026", v), null);
  assert.equal(leesGetypteDatum("morgen", v), null);
});

test("datumInVeld, datumKortMetDag en deadlineStand", () => {
  assert.equal(datumInVeld("2026-12-04"), "04-12-2026");
  assert.equal(datumInVeld(null), "");
  assert.equal(datumKortMetDag("2026-12-04"), "vr 4 dec");
  assert.equal(deadlineStand("2026-12-01", "2026-12-02"), "verlopen");
  assert.equal(deadlineStand("2026-12-03", "2026-12-02"), "binnenkort");
  assert.equal(deadlineStand("2026-12-10", "2026-12-02"), "gewoon");
  assert.equal(deadlineStand(null, "2026-12-02"), null);
});

test("sorteerTaken: AI-taken van de nieuwste versie bovenaan, de rest op volgorde van toevoegen", () => {
  const t = (id: string, bron: "ai" | "eigen", aiVersie: number | null, volgorde: number, op: string): MaTaak => ({
    id, taak: id, wie: "", deadline: null, bron, herkomst: null, toelichting: null, aiVersie, volgorde, aangemaaktOp: op, klaar: false,
  });
  const lijst = [
    t("eigen1", "eigen", null, 0, "2026-12-01T10:00:00Z"),
    t("oud", "ai", 1, 0, "2026-11-25T10:00:00Z"),
    t("nieuw2", "ai", 2, 1, "2026-12-02T10:00:00Z"),
    t("nieuw1", "ai", 2, 0, "2026-12-02T10:00:00Z"),
  ];
  assert.deepEqual(sorteerTaken(lijst, 2).map((x) => x.id), ["nieuw1", "nieuw2", "oud", "eigen1"]);
});

test("adviesTaken: alleen regels met een handeling, kolommen op naam", () => {
  const pagina = adviesTaken({
    soort: "pagina",
    titel: "Paginabeoordeling",
    kolommen: ["Prioriteit", "Onderdeel", "Apparaat", "Wat we zien", "Verbetering", "Waarom", "Verwacht effect"],
    rijen: [
      ["hoog", "Formulier", "mobiel", "Formulier ver onderaan", "Kort formulier onder de kop", "Alle bezoekers mobiel", "Meer aanmeldingen"],
      ["laag", "Kop", "beide", "Prima", "—", "", ""],
    ],
  });
  assert.deepEqual(pagina.map((t) => [t.taak, t.prioriteit, t.rij]), [["Kort formulier onder de kop", "hoog", 0]]);
  assert.equal(pagina[0].toelichting, "Formulier, mobiel: Formulier ver onderaan. Alle bezoekers mobiel. Verwacht effect: Meer aanmeldingen.");

  const budget = adviesTaken({
    soort: "budget",
    titel: "Budgetadvies",
    kolommen: ["Platform", "Campagne", "Nu per dag", "Voorstel per dag", "Verschil", "Reden"],
    rijen: [
      ["Meta Ads", "Interesses", "€ 11", "€ 14", "+ € 3", "Bracht beide aanmeldingen"],
      ["Google Ads", "Zoeken", "€ 5", "€ 5", "€ 0", "Loopt goed"],
    ],
  });
  assert.deepEqual(budget.map((t) => t.taak), ["Dagbudget Interesses (Meta Ads) van € 11 naar € 14"]);

  const tekst = adviesTaken({
    soort: "tekst",
    titel: "Tekstadvies",
    kolommen: ["Platform", "Campagne", "Advertentie", "Onderdeel", "Huidige tekst", "Advies", "Voorstel", "Reden"],
    rijen: [
      ["Meta Ads", "Meeloop", "alle advertenties", "kop", "Ontdek!", "Toevoegen", "Loop een dag mee", "Kop noemt de dag niet"],
      ["Meta Ads", "Meeloop", "Van bank naar brug", "primaire tekst", "Weer een dag…", "Laten staan", "", "Werkt"],
    ],
  });
  assert.deepEqual(tekst.map((t) => [t.taak, t.rij]), [["Toevoegen kop bij alle advertenties: “Loop een dag mee”", 0]]);
});

test("aiTaken: aanbevelingen uit de adviestabellen na de acties van hun stap", () => {
  const res = {
    formaat: 1,
    aanbevelingen: [],
    secties: [
      {
        titel: "Advertenties",
        acties: [{ titel: "Pauzeer set B" }],
        adviezen: [{ soort: "beeld", titel: "Beeldadvies", kolommen: ["Advertentie", "Advies", "Reden"], rijen: [["Video 1", "Vervangen", "Lage CTR"], ["Video 2", "Laten staan", ""]] }],
      },
    ],
  } as unknown as MaResultaat;
  assert.deepEqual(
    aiTaken(res, { rapportage: false }).map((t) => [t.sleutel, t.taak, t.herkomst]),
    [
      ["stap-0-0", "Pauzeer set B", "Advertenties"],
      ["advies-0-0-0", "Vervangen: Video 1", "Advertenties · Beeldadvies"],
    ],
  );
});
