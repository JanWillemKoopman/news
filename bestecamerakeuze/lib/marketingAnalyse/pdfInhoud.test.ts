import assert from "node:assert/strict";
import { test } from "node:test";
import { pdfBestandsnaam, pdfOnderdelen, pdfTitel, type PdfOpties, type PdfTaak } from "./pdfInhoud";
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
    startdatum: "2026-11-01",
    einddatum: "2026-11-30",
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
    weekcijfers: [
      { start: "2026-11-02", uitgaven: 2800, leads: 6, sessies: 1500 },
      { start: "2026-11-09", uitgaven: 3100, leads: 9, sessies: 1900 },
    ],
    terugblik: { goed: ["Klikprijs onder de benchmark."], beter: ["Conversie op de pagina."] },
    aanbevelingen: [
      { titel: "Formulier boven de vouw", toelichting: "Scheelt een scroll.", prioriteit: "hoog" },
      { titel: "Datum in twee advertenties bijwerken", toelichting: "Staat nog op 2025.", prioriteit: "middel" },
    ],
    ideeen: [
      { titel: "E-mail naar bestaande klanten", toelichting: "Selligent-selectie van A-rijders.", middel: "E-mail", inspanning: "laag", effect: "Tien extra proefritten." },
    ],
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
            benchmark: { groep: "32 actiecampagnes van Van den Udenhout op Meta", aantal: 32, mediaan: 1.5, p25: 1.1, p75: 1.9, hogerIsBeter: false },
            vergelijking: { label: "vorige periode", waarde: 1.44, hogerIsBeter: false },
          },
        ],
        bevindingen: ["Meta is de grootste post."],
        goed: ["De klikprijs blijft onder de benchmark."],
        beter: ["LinkedIn levert te weinig klikken voor het budget."],
        tekst: "Kosten, vertoningen en klikken komen uit Meta Ads en Google Ads via Windsor, per dag opgeteld.",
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

const tekstVan = (a: MaAnalyse, opties: PdfOpties = {}) =>
  pdfOnderdelen(a, opties)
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

test("het conclusieblok staat er met de contextregel, de naam en de zes vaste regels", () => {
  const tekst = tekstVan(ANALYSE);
  // Dezelfde regel als boven het navy blok: soort analyse · looptijd · analysedatum.
  assert.ok(tekst.includes("Tussentijdse evaluatie · 1 nov – 30 nov 2026 · Geanalyseerd op 5 dec 2026"));
  const conclusie = tekst.slice(tekst.indexOf("Conclusie"));
  assert.ok(conclusie.startsWith("Conclusie\nTussentijdse evaluatie"));
  assert.ok(conclusie.includes("Audi A2 roadshow\nDe campagne haalt het doel niet zonder bijsturen."));
  for (const regel of ["Doel: 24 van de 30 proefritten", "Benchmark: CTR boven de mediaan", "Grootste knelpunt: De pagina converteert", "Belangrijkste actie: Formulier boven de vouw", "Budget: € 11.240 van € 12.000", "Wat goed ging: Meta levert goedkope klikken"]) {
    assert.ok(conclusie.includes(regel), regel);
  }
});

test("de scorekaartjes staan er met hun waarde, uitleg en beoordeling", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("Scorekaartjes"));
  // Alle tien keuzes, niet alleen de vijf standaardkaartjes.
  for (const label of ["Uitgaven", "Leads", "Sessies", "CTR", "CPC", "Vertoningen", "CPM", "Kosten per lead", "Kosten per bezoeker", "Doel gehaald"]) {
    assert.ok(tekst.includes(label), label);
  }
  assert.ok(tekst.includes("Sessies die op de campagnepagina begonnen (GA4)."));
  assert.ok(tekst.includes("van € 12.000"));
  // De beoordeling uit de hover: besteed tegen de verstreken looptijd.
  assert.ok(tekst.includes("94% van het budget besteed na 100% van de looptijd."));
  assert.ok(tekst.includes("Goed: de uitgaven lopen gelijk met de looptijd."));
  // Een campagne die achterloopt op zijn budget krijgt het aandachtspunt uit de hover.
  const traag = tekstVan({ ...ANALYSE, kerncijfers: { ...ANALYSE.kerncijfers, kosten: 4000 } });
  assert.ok(traag.includes("33% van het budget besteed na 100% van de looptijd."));
  assert.ok(traag.includes("er is minder besteed dan bij deze stand hoort"));
});

test("verloop per week staat er met de gebeurtenissen per week", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("Verloop per week"));
  assert.ok(tekst.includes("Sessies op de campagnepagina en leads per week"));
  assert.ok(tekst.includes("Gebeurtenissen per week"));
  assert.ok(tekst.includes("Week 46 · 9–15 nov 2026: Roadshow"));
  // Een analyse zonder weekcijfers zegt dat, in plaats van een leeg blok.
  const zonder = tekstVan({ ...ANALYSE, resultaat: { ...ANALYSE.resultaat, weekcijfers: [], secties: [] } });
  assert.ok(zonder.includes("Deze analyse heeft geen weekcijfers van sessies en leads."));
});

test("meer mogelijk, de acties en de takenlijst staan er zoals de pagina ze toont", () => {
  const taken: PdfTaak[] = [
    { taak: "Formulier boven de vouw", toelichting: "Scheelt een scroll.", herkomst: "Nu direct", wie: "", autoWie: ["Jana"], deadline: "2026-12-12", klaar: false, bron: "ai" },
    { taak: "Beeld vervangen", toelichting: null, herkomst: null, wie: "Stephanie", autoWie: [], deadline: null, klaar: true, bron: "eigen" },
  ];
  const tekst = tekstVan(ANALYSE, { taken });
  assert.ok(tekst.includes("Meer mogelijk"));
  assert.ok(tekst.includes("Wat de analyse aanraadt buiten wat de campagne nu doet: andere middelen en kanalen om het doel te halen."));
  // De inspanning in woorden, zoals op het kaartje.
  assert.ok(tekst.includes("Weinig werk"));
  assert.ok(tekst.includes("Tien extra proefritten."));
  // Verbeteren en aanpassen: Nu direct en Volgende keer, net als de twee kolommen.
  assert.ok(tekst.includes("Nu direct hoog Formulier boven de vouw"));
  assert.ok(tekst.includes("Volgende keer middel Datum in twee advertenties bijwerken"));
  // Takenlijst: taak, wie (ook de automatische naam), deadline en stand.
  assert.ok(tekst.includes("2 taken, 1 voltooid, 2 met iemand erbij, 1 met een deadline"));
  assert.ok(tekst.includes("Jana (automatisch)"));
  assert.ok(tekst.includes("Stephanie"));
  assert.ok(tekst.includes("12 dec 2026"));
  assert.ok(tekst.includes("voltooid"));
  // Zonder taken komt het blok er niet in; met een fout staat de reden erin.
  assert.ok(!tekstVan(ANALYSE).includes("Takenlijst"));
  assert.ok(tekstVan(ANALYSE, { takenFout: "geen verbinding" }).includes("De takenlijst kon niet worden geladen: geen verbinding"));
});

test("elke stap heeft wat goed ging, wat beter kan en hoe het gemeten is", () => {
  const tekst = tekstVan(ANALYSE);
  assert.ok(tekst.includes("Wat ging goed, wat kan beter"));
  assert.ok(tekst.includes("De klikprijs blijft onder de benchmark."));
  assert.ok(tekst.includes("LinkedIn levert te weinig klikken voor het budget."));
  assert.ok(tekst.includes("Hoe is dit gemeten?"));
  assert.ok(tekst.includes("Kosten, vertoningen en klikken komen uit Meta Ads en Google Ads via Windsor"));
  // De adviestabel staat onder de kop die het dashboard erboven zet.
  assert.ok(tekst.includes("Budgetadvies"));
});

test("een kerncijfer draagt zijn vergelijking en zijn oordeel, zoals de hover van het kaartje", () => {
  const tekst = tekstVan(ANALYSE);
  // Het verschil met de periode ervoor, met gunstig of ongunstig erbij (lager is hier beter).
  assert.ok(tekst.includes("€ 1,44 (vorige periode, −8,3%, gunstig)"));
  // Het oordeel in één woord: dit cijfer zit in de middelste helft van de benchmark.
  assert.ok(tekst.includes("Gemiddeld"));
});
