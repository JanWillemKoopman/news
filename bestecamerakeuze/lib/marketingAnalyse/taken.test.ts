import assert from "node:assert/strict";
import test from "node:test";
import { aiTaken, datumInVeld, datumKortMetDag, deadlineStand, leesGetypteDatum, sorteerTaken, type MaTaak } from "@/lib/marketingAnalyse/taken";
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
