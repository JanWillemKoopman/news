import assert from "node:assert/strict";
import { test } from "node:test";
import {
  afbakeningUit,
  deltaPeriode,
  heeftAds,
  heeftGa4,
  leesSleutel,
  pasDeltaToe,
  propertyUit,
  weekStart,
} from "./cijferUpdate";
import type { Herkenning, MaKerncijfers } from "./types";

const herkenning: Herkenning[] = [
  { bron: "Google Ads", soort: "campagne", naam: "DG A2", reden: "", sleutel: "google-ads:campagne:24261023717" },
  { bron: "Google Ads", soort: "advertentie", naam: "ad", reden: "", sleutel: "google-ads:advertentie:830678351957" },
  { bron: "Meta Ads", soort: "campagne", naam: "A2", reden: "", sleutel: "meta-ads:campagne:52603636361475" },
  { bron: "Meta Ads", soort: "advertentie", naam: "weg", reden: "", sleutel: "meta-ads:advertentie:999", opgenomen: false },
  { bron: "Meta Ads", soort: "campagne", naam: "niet", reden: "", sleutel: "meta-ads:campagne:111", opgenomen: false },
  { bron: "Instagram", soort: "post", naam: "post", reden: "", sleutel: "instagram:post:1" },
  { bron: "Google Analytics 4", soort: "pagina", naam: "/acties/a2-e-tron", reden: "", sleutel: "ga4:pagina:/acties/a2-e-tron", account: "udenhout.nl (255949462)" },
  { bron: "Google Analytics 4", soort: "event", naam: "proefrit", reden: "", sleutel: "ga4:event:generate_lead_proefrit" },
  { bron: "Google Analytics 4", soort: "event", naam: "offerte", reden: "", sleutel: "ga4:event:generate_lead_offerte" },
];

const basis: MaKerncijfers = {
  kosten: 2322.69,
  mediakosten: 2318.67,
  kanaalkosten: 4.02,
  vertoningen: 665388,
  vertoningenAds: 631281,
  klikken: 15040,
  sessies: 5008,
  leadEvents: 24,
  leadsGa4: 20,
  leadsDoel: 20,
  leadBron: "ga4",
  leadsSyntec: 16,
  uitsplitsing: {
    platforms: [
      { naam: "Google Ads", kosten: 1121.93, vertoningen: 420187, klikken: 8219 },
      { naam: "Meta Ads", kosten: 1196.74, vertoningen: 211094, klikken: 6821 },
    ],
    leadsGa4: [
      { naam: "Proefrit", detail: "generate_lead_proefrit", aantal: 20, telt: true },
      { naam: "Offerte", detail: "generate_lead_offerte", aantal: 4, telt: false },
    ],
  },
};

test("leesSleutel en propertyUit", () => {
  assert.deepEqual(leesSleutel("ga4:pagina:/a:b"), { prefix: "ga4", soort: "pagina", id: "/a:b" });
  assert.equal(leesSleutel("zonder"), null);
  assert.equal(propertyUit("udenhout.nl (255949462)"), "255949462");
  assert.equal(propertyUit("Van den Udenhout"), null);
});

test("afbakening uit de Dataverantwoording", () => {
  const a = afbakeningUit(herkenning, basis);
  assert.deepEqual(a.ads.campagnes.google, ["24261023717"]);
  assert.deepEqual(a.ads.advertenties.google, ["830678351957"]);
  assert.deepEqual(a.ads.campagnes.meta, ["52603636361475"]);
  assert.deepEqual(a.ads.uitgesloten.meta, ["999"]);
  assert.deepEqual(a.paginas, { "255949462": ["/acties/a2-e-tron"] });
  // Uit de uitsplitsing: alleen proefrit telt voor het doel, offerte wel als lead-event.
  assert.deepEqual(a.leadsTelt, ["generate_lead_proefrit"]);
  assert.deepEqual(a.leadsAlle, ["generate_lead_proefrit", "generate_lead_offerte"]);
  assert.ok(heeftAds(a));
  assert.ok(heeftGa4(a));
  // Zonder uitsplitsing: de events uit de herkenning tellen allebei.
  const b = afbakeningUit(herkenning, {});
  assert.deepEqual(b.leadsTelt, ["generate_lead_proefrit", "generate_lead_offerte"]);
});

test("deltaPeriode en weekStart", () => {
  assert.deepEqual(deltaPeriode("2026-12-12", "2026-12-15", null), { van: "2026-12-13", tot: "2026-12-15" });
  assert.deepEqual(deltaPeriode("2026-12-12", "2026-12-15", "2026-12-13"), { van: "2026-12-13", tot: "2026-12-13" });
  assert.equal(deltaPeriode("2026-12-15", "2026-12-15", null), null);
  assert.equal(weekStart("2026-12-13"), "2026-12-07"); // zondag → maandag ervoor
  assert.equal(weekStart("2026-12-14"), "2026-12-14");
});

test("pasDeltaToe telt de nieuwe dagen bij de analyse op", () => {
  const a = afbakeningUit(herkenning, basis);
  const weken = [{ start: "2026-11-30", uitgaven: 174.76, mediakosten: 174.33, klikken: 1293, sessies: 471, vertoningen: 62519, leads: 0 }];
  const { kerncijfers: k, weekcijfers } = pasDeltaToe(basis, weken, a, {
    ads: [
      { bron: "google", datum: "2026-12-06", kosten: 10, vertoningen: 1000, klikken: 20 },
      { bron: "meta", datum: "2026-12-07", kosten: 5.5, vertoningen: 500, klikken: 10 },
      { bron: "linkedin", datum: "2026-12-07", kosten: 1, vertoningen: 10, klikken: 1 },
    ],
    ga4: {
      sessies: [
        { datum: "2026-12-06", sessies: 30 },
        { datum: "2026-12-07", sessies: 40 },
      ],
      events: [
        { datum: "2026-12-07", event: "generate_lead_proefrit", aantal: 2 },
        { datum: "2026-12-07", event: "generate_lead_offerte", aantal: 1 },
        { datum: "2026-12-07", event: "page_view", aantal: 99 },
      ],
    },
  });
  assert.equal(k.mediakosten, 2335.17);
  assert.equal(k.kosten, 2339.19);
  assert.equal(k.kanaalkosten, 4.02);
  assert.equal(k.vertoningenAds, 632791);
  assert.equal(k.vertoningen, 666898);
  assert.equal(k.klikken, 15071);
  assert.equal(k.sessies, 5078);
  assert.equal(k.leadEvents, 27);
  assert.equal(k.leadsGa4, 22);
  assert.equal(k.leadsDoel, 22);
  assert.equal(k.leadsSyntec, 16);
  const pl = k.uitsplitsing?.platforms ?? [];
  assert.deepEqual(pl.find((p) => p.naam === "Google Ads"), { naam: "Google Ads", kosten: 1131.93, vertoningen: 421187, klikken: 8239 });
  assert.deepEqual(pl.find((p) => p.naam === "LinkedIn Ads"), { naam: "LinkedIn Ads", kosten: 1, vertoningen: 10, klikken: 1 });
  assert.deepEqual(
    k.uitsplitsing?.leadsGa4?.map((r) => r.aantal),
    [22, 5],
  );
  // De basis is niet aangepast.
  assert.equal(basis.kosten, 2322.69);
  assert.equal(basis.uitsplitsing?.platforms?.[0].kosten, 1121.93);
  // Weken: de zondag 6 dec hoort bij de week van 30 nov, maandag 7 dec begint een nieuwe week.
  assert.deepEqual(weekcijfers, [
    { start: "2026-11-30", uitgaven: 184.76, mediakosten: 184.33, klikken: 1313, sessies: 501, vertoningen: 63519, leads: 0 },
    { start: "2026-12-07", uitgaven: 6.5, mediakosten: 6.5, vertoningen: 510, klikken: 11, sessies: 40, leads: 2 },
  ]);
});

test("pasDeltaToe zonder GA4 laat de GA4-cijfers staan, een onbekend cijfer blijft onbekend", () => {
  const a = afbakeningUit(herkenning, basis);
  const { kerncijfers: k } = pasDeltaToe({ ...basis, klikken: null }, null, a, {
    ads: [{ bron: "google", datum: "2026-12-07", kosten: 1, vertoningen: 2, klikken: 3 }],
  });
  assert.equal(k.sessies, 5008);
  assert.equal(k.leadsGa4, 20);
  assert.equal(k.klikken, null);
});
