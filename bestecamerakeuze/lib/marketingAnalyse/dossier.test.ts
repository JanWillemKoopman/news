import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_LINK, MAX_VRAAG, dossierLink, legeChatLink, maakDossierLink } from "@/lib/marketingAnalyse/dossier";
import { STANDAARD_SEMANTIEK } from "@/lib/marketingAnalyse/standaardSemantiek";
import type { Herkenning, MaAnalyse } from "@/lib/marketingAnalyse/types";

function advertentie(i: number): Herkenning {
  return {
    bron: "Meta Ads",
    soort: "advertentie",
    naam: `Model X – Stories – Proefrit ${i}`,
    reden: "campagnenaam bevat Model X",
    sleutel: `meta-ads:advertentie:1202000000000${String(i).padStart(5, "0")}`,
    account: "Fictief Autobedrijf",
  };
}

function analyse(aantalAdvertenties = 3): MaAnalyse {
  return {
    id: "v1",
    campagneId: "c1",
    versie: 3,
    label: "eind",
    geanalyseerdOp: "2026-11-27T08:06:00Z",
    periodeVan: "2026-09-01",
    periodeTot: "2026-10-25",
    briefing: {
      naam: "Model X najaar",
      bedrijven: ["Van den Udenhout"],
      merk: "Volkswagen",
      modellen: ["ID.3"],
      doel: "40 proefritten",
      budget: 8000,
      dataCorrectie: "Weglaten: Meta Ads · advertentie · Oud [meta-ads:advertentie:999]\nDe nieuwsbrief van oktober hoort erbij.",
    },
    promptVersie: 4,
    semantiekVersie: 14,
    model: null,
    kerncijfers: {},
    resultaat: {
      formaat: 3,
      samenvatting: { kop: "Op koers voor het doel.", regels: ["De CTR op Meta ligt onder de eigen historie."] },
      funnel: [],
      secties: [
        {
          stap: 1,
          titel: "Advertenties",
          kop: "Stories blijven achter.",
          kerncijfers: [
            {
              label: "CTR Meta",
              waarde: 0.74,
              eenheid: "procent",
              benchmark: { groep: "eigen campagnes", aantal: 12, mediaan: 0.92, p25: 0.8, p75: 1.1 },
            },
            { label: "Kosten", waarde: 8420, eenheid: "euro" },
          ],
        },
      ],
      herkenning: [
        ...Array.from({ length: aantalAdvertenties }, (_, i) => advertentie(i + 1)),
        { bron: "Meta Ads", soort: "campagne", naam: "Werving", reden: "vacaturecampagne", opgenomen: false },
      ],
      bronFilters: [{ bron: "Meta Ads", accounts: ["Fictief Autobedrijf (act_4455667788)"], filter: "campagnenaam bevat Model X", periode: "1 sep – 25 okt" }],
      datakwaliteit: ["Meta levert geen conversies."],
    },
  };
}

const invoer = (a: MaAnalyse, vraag = "Waarom is de CTR van de stories laag?") => ({
  analyse: a,
  naam: "Model X najaar",
  verdieping: STANDAARD_SEMANTIEK.blokken.verdieping,
  vraag,
});

test("het dossier bevat werkwijze, afbakening met id's, correctie, kerncijfers en de vraag", () => {
  const u = maakDossierLink("claude", invoer(analyse()));
  assert.equal(u.past, true);
  assert.equal(u.ingekort, false);
  for (const stuk of [
    "## Deel 1. Werkwijze",
    "Alleen lezen",
    "act_4455667788",
    "campagnenaam bevat Model X",
    "id 120200000000000001",
    "### Bewust niet meegenomen",
    "Weglaten: Meta Ads · advertentie · Oud [meta-ads:advertentie:999]",
    "De nieuwsbrief van oktober hoort erbij.",
    "CTR Meta",
    "mediaan",
    "Meta levert geen conversies.",
    "## Vraag\n\nWaarom is de CTR van de stories laag?",
  ]) {
    assert.ok(u.tekst.includes(stuk), `ontbreekt: ${stuk}`);
  }
  // De vraag staat helemaal onderaan.
  assert.ok(u.tekst.trimEnd().endsWith("Waarom is de CTR van de stories laag?"));
});

test("de link opent de juiste AI met het dossier in q", () => {
  const u = maakDossierLink("chatgpt", invoer(analyse()));
  assert.ok(u.link?.startsWith("https://chatgpt.com/?q="));
  assert.equal(decodeURIComponent(u.link!.slice("https://chatgpt.com/?q=".length)), u.tekst);
  assert.ok(dossierLink("claude", "x").startsWith("https://claude.ai/new?q="));
  assert.equal(legeChatLink("claude"), "https://claude.ai/new");
});

test("veel datapunten: het dossier wordt ingekort tot het in de link past", () => {
  const u = maakDossierLink("claude", invoer(analyse(200)));
  assert.equal(u.past, true);
  assert.equal(u.ingekort, true);
  assert.ok(u.link!.length <= MAX_LINK);
  assert.match(u.tekst, /… en nog \d+/);
  assert.ok(u.tekst.includes("## Vraag"));
});

test("past het niet, dan geen link maar wel het volledige dossier voor het klembord", () => {
  const u = maakDossierLink("chatgpt", invoer(analyse(5)), 500);
  assert.equal(u.past, false);
  assert.equal(u.link, null);
  assert.ok(u.tekst.includes("Model X – Stories – Proefrit 5"));
});

test("de vraag wordt afgekapt op MAX_VRAAG", () => {
  const u = maakDossierLink("claude", invoer(analyse(), "a".repeat(MAX_VRAAG + 500)));
  assert.ok(u.tekst.endsWith("a".repeat(MAX_VRAAG)));
  assert.ok(!u.tekst.endsWith("a".repeat(MAX_VRAAG + 1)));
});

test("een versie zonder Dataverantwoording zegt dat in deel 3", () => {
  const a = analyse(0);
  a.resultaat.herkenning = [];
  a.resultaat.bronFilters = undefined;
  const u = maakDossierLink("claude", invoer(a));
  assert.ok(u.tekst.includes("geen Dataverantwoording"));
});

test("met de standaard werkwijze past een gewone campagne ruim in de link", () => {
  const u = maakDossierLink("chatgpt", invoer(analyse(25)));
  assert.equal(u.ingekort, false);
  assert.ok(u.link!.length < MAX_LINK, `link ${u.link!.length}`);
});
