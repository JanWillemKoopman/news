import assert from "node:assert/strict";
import { test } from "node:test";
import { pdfBestandsnaam, pdfOnderdelen, pdfTitel } from "./pdfInhoud";
import { ANALYSE_TABBLADEN, type MaAnalyse } from "./types";

/** Een analyse zoals de skill hem wegschrijft: twee stappen, met tabel, dataset, grafiek en advies. */
const ANALYSE: MaAnalyse = {
  id: "a1",
  campagneId: "c1",
  versie: 3,
  label: "tussentijds",
  geanalyseerdOp: "2026-12-05T09:30:00Z",
  periodeVan: "2026-11-01",
  periodeTot: "2026-11-30",
  briefing: {
    naam: "Audi A2 roadshow",
    opzet: "Campagne analyse",
    formulier: "campagne",
    bedrijven: ["Van den Udenhout"],
    merk: "Audi",
    doel: "30 proefritten",
    budget: 12000,
    omschrijving: "Actiecampagne rond de roadshow.",
    campagnePaginas: ["https://www.udenhout.nl/acties/a2-roadshow"],
    dataCorrectie: "- Weglaten: Meta Ads · campagne · Altijd-aan branding",
  },
  promptVersie: 12,
  semantiekVersie: 22,
  model: "claude-opus-5",
  kerncijfers: {
    kosten: 11240,
    mediakosten: 10740,
    kanaalkosten: 500,
    klikken: 8120,
    sessies: 6400,
    leadsGa4: 24,
    doelLeads: 30,
    uitsplitsing: {
      platforms: [{ naam: "Meta Ads", kosten: 7400, vertoningen: 540000, klikken: 5200 }],
      sessies: [{ naam: "Paid social", aantal: 3900 }],
    },
  },
  resultaat: {
    formaat: 3,
    samenvatting: {
      kop: "De campagne haalt het doel niet zonder bijsturen.",
      regels: ["Uitgaven liggen op schema.", "De pagina converteert onder de benchmark."],
      onderdelen: {
        doel: "24 van de 30 proefritten; prognose 28.",
        benchmark: "CTR boven de mediaan, kosten per lead erboven.",
        knelpunt: "De pagina converteert 0,4%.",
        actie: "Formulier boven de vouw zetten.",
        budget: "€ 11.240 van € 12.000 besteed.",
        goed: "Meta levert goedkope klikken.",
      },
    },
    funnel: [{ label: "Sessies", waarde: 6400, eenheid: "aantal" }],
    gebeurtenissen: [{ datum: "2026-11-12", label: "Roadshow", soort: "campagne", toelichting: "Twee dagen in Tilburg." }],
    weekcijfers: [{ start: "2026-11-02", uitgaven: 2800, leads: 6, sessies: 1500 }],
    terugblik: { goed: ["Klikprijs onder de benchmark."], beter: ["Conversie op de pagina."] },
    secties: [
      {
        stap: 1,
        titel: "Advertenties",
        tab: "advertenties",
        oordeel: "aandacht",
        kop: "Het bereik is er, de conversie niet.",
        kerncijfers: [
          {
            label: "Kosten per klik",
            waarde: 1.32,
            eenheid: "euro",
            toelichting: "Mediakosten ÷ klikken.",
            benchmark: { groep: "32 actiecampagnes van Van den Udenhout op Meta", aantal: 32, mediaan: 1.5, p25: 1.1, p75: 1.9 },
          },
        ],
        bevindingen: ["Meta is de grootste post."],
        tabellen: [
          {
            titel: "Per platform",
            kolommen: [{ label: "Platform" }, { label: "Kosten", eenheid: "euro" }],
            rijen: [["Meta Ads", 7400]],
            totaal: ["Totaal", 7400],
          },
        ],
        grafieken: [{ titel: "Kosten per week", type: "staaf", x: ["wk 45"], reeksen: [{ naam: "Meta Ads", waarden: [2800] }], eenheid: "euro" }],
        data: [
          {
            titel: "Advertenties",
            dimensies: [{ id: "adv", label: "Advertentie" }],
            metrics: [{ id: "kosten", label: "Kosten", eenheid: "euro" }],
            rijen: [{ d: { adv: "A2 carrousel" }, m: { kosten: 3100 } }],
          },
        ],
        adviezen: [{ soort: "budget", titel: "Budgetadvies", kolommen: ["Campagne", "Advies"], rijen: [["A2 breed", "Verlagen"]] }],
        acties: [{ titel: "Formulier hoger", toelichting: "Boven de vouw.", prioriteit: "hoog" }],
      },
    ],
    herkenning: [
      {
        bron: "Meta Ads",
        soort: "campagne",
        naam: "A2 roadshow — conversie",
        reden: "Campagnenaam bevat A2.",
        cijfers: [{ label: "uitgaven", waarde: 7400, eenheid: "euro" }],
        datum: "2026-11-01",
        tot: "2026-11-30",
        account: "Van den Udenhout",
      },
      {
        bron: "Meta Ads",
        soort: "campagne",
        naam: "Altijd-aan branding",
        reden: "Loopt het hele jaar, niet van deze actie.",
        opgenomen: false,
        zekerheid: "twijfel",
      },
    ],
    bronnen: ["Windsor · Meta Ads · Van den Udenhout"],
    bronFilters: [{ bron: "Meta Ads", accounts: ["Van den Udenhout"], filter: "campagnenaam bevat A2", periode: "1 – 30 nov 2026" }],
    correcties: [{ correctie: "Weglaten: Altijd-aan branding", verwerking: "Niet meegenomen." }],
    datakwaliteit: ["Bereik is niet per dag op te tellen."],
    semantiekVoorstellen: [{ blok: "Meta Ads", voorstel: "Altijd-aan uitsluiten", reden: "Komt elke actie terug." }],
  },
};

const tekstVan = (a: MaAnalyse) =>
  pdfOnderdelen(a)
    .map((o) =>
      o.soort === "tabel"
        ? [o.titel ?? "", o.kolommen.join(" "), ...o.rijen.map((r) => r.join(" "))].join("\n")
        : o.soort === "lijst"
          ? o.items.join("\n")
          : o.soort === "paren"
            ? o.paren.map((p) => `${p.label}: ${p.waarde}`).join("\n")
            : o.tekst,
    )
    .join("\n")
    // Een bedrag heeft een vaste spatie (€ 12.000); voor de vergelijking hieronder een gewone.
    .replace(/\u00a0/g, " ");

test("de volgorde is dataverantwoording, briefing, resultaten", () => {
  const koppen = pdfOnderdelen(ANALYSE)
    .filter((o) => o.soort === "kop1")
    .map((o) => (o as { tekst: string }).tekst);
  assert.deepEqual(koppen.slice(0, 3), ["1. Dataverantwoording", "2. Briefing", "3. Resultaten"]);
  // Daarna één kop per stap van de funnel, genummerd binnen hoofdstuk 3.
  // Daarna één kop per stap van de funnel, genummerd binnen hoofdstuk 3, ook de stappen zonder sectie.
  assert.ok(koppen[3].startsWith("3.1 "));
  assert.equal(koppen.length, 3 + ANALYSE_TABBLADEN.length);
});

test("de dataverantwoording noemt wat er in zit en wat er bewust niet in zit", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("1 onderdeel meegenomen uit 1 bron"));
  assert.ok(tekst.includes("campagnenaam bevat A2"));
  assert.ok(tekst.includes("A2 roadshow — conversie"));
  assert.ok(tekst.includes("Mogelijke touchpoints, niet meegenomen"));
  assert.ok(tekst.includes("Altijd-aan branding"));
  assert.ok(tekst.includes("zekerheid: twijfel"));
  assert.ok(tekst.includes("Bereik is niet per dag op te tellen."));
  assert.ok(tekst.includes("Altijd-aan uitsluiten"));
});

test("de briefing staat er met doel, budget en pagina", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("Doel: 30 proefritten"));
  assert.ok(tekst.includes("Budget: € 12.000"));
  assert.ok(tekst.includes("udenhout.nl/acties/a2-roadshow"));
});

test("alles van de samenvatting en van de stap staat in het document", () => {
  const tekst = tekstVan(ANALYSE);
  // Samenvatting: de zes vaste regels, de hoofdcijfers met uitsplitsing, week, gebeurtenis, terugblik.
  assert.ok(tekst.includes("De campagne haalt het doel niet zonder bijsturen."));
  assert.ok(tekst.includes("24 van de 30 proefritten"));
  assert.ok(tekst.includes("CTR boven de mediaan"));
  assert.ok(tekst.includes("Uitgaven (media + extra kanaalkosten): € 11.240") || tekst.includes("€ 11.240"));
  assert.ok(tekst.includes("Paid social"));
  assert.ok(tekst.includes("Roadshow"));
  assert.ok(tekst.includes("Klikprijs onder de benchmark."));
  // De stap: oordeel, kerncijfer met benchmark, tabel, grafiekreeks, dataset en advies.
  // Het oordeel staat één keer, bij de kop van de stap.
  assert.equal(tekst.match(/Aandacht/g)?.length, 1);
  assert.ok(tekst.includes("oordeel: Aandacht"));
  assert.ok(tekst.includes("Kosten per klik"));
  assert.ok(tekst.includes("32 actiecampagnes van Van den Udenhout op Meta"));
  assert.ok(tekst.includes("Per platform"));
  assert.ok(tekst.includes("Kosten per week (grafiek, staven)"));
  assert.ok(tekst.includes("A2 carrousel"));
  assert.ok(tekst.includes("Budgetadvies"));
  assert.ok(tekst.includes("Formulier hoger"));
});

test("een stap zonder sectie zegt waarom hij leeg is", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("Deze analyse heeft hier geen onderdeel voor."));
  // Zonder Van den Udenhout in de briefing staat er bij Syntec waarom die stap niet van toepassing is.
  const anders = tekstVan({ ...ANALYSE, briefing: { ...ANALYSE.briefing, bedrijven: ["VELOO"] } });
  assert.ok(anders.includes("Leads uit Syntec gelden alleen voor Van den Udenhout"));
});

test("titel, voettekst en bestandsnaam", () => {
  assert.deepEqual(pdfTitel(ANALYSE), {
    titel: "Audi A2 roadshow — Campagne analyse",
    voettekst: "Audi A2 roadshow · versie 3",
  });
  assert.equal(pdfBestandsnaam(ANALYSE), "marketing-analyse-audi-a2-roadshow-v3-2026-12-05.pdf");
});

test("een rapportage krijgt één stap per sectie", () => {
  const rapportage: MaAnalyse = {
    ...ANALYSE,
    briefing: { ...ANALYSE.briefing, formulier: "rapportage", opzet: "HRM campagne" },
    resultaat: { ...ANALYSE.resultaat, formaat: 3 },
  };
  const koppen = pdfOnderdelen(rapportage)
    .filter((o) => o.soort === "kop1")
    .map((o) => (o as { tekst: string }).tekst);
  assert.deepEqual(koppen, ["1. Dataverantwoording", "2. Briefing", "3. Resultaten", "3.1 Advertenties"]);
});
