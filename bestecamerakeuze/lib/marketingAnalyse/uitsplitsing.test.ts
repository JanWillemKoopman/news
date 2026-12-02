import assert from "node:assert/strict";
import { test } from "node:test";
import { aandeel, frequentieUit, samenvatten, kostenPer, leesUitsplitsing, mediakostenVan, prognoseBijHuidigTempo, vergelijkNaam } from "./uitsplitsing.ts";
import type { MaKerncijfers } from "./types.ts";

/** De cijfers van Audi A2 (versie 5), met de uitsplitsing zoals de analyse hem hoort mee te geven. */
function audi(extra: Partial<MaKerncijfers> = {}): MaKerncijfers {
  return {
    kosten: 2016.82,
    vertoningenAds: 531896,
    klikken: 12926,
    sessies: 4306,
    leadEvents: 27,
    leadsGa4: 20,
    leadsInternet: 14,
    ordersSyntec: 26,
    uitsplitsing: {
      platforms: [
        { naam: "Meta Ads", kosten: 1014.87, vertoningen: 191674, klikken: 6134 },
        { naam: "Google Ads", kosten: 1001.95, vertoningen: 340222, klikken: 6792 },
      ],
      sessies: [
        { naam: "Meta Ads", aantal: 3053 },
        { naam: "Direct en e-mail", aantal: 407 },
        { naam: "Overig", aantal: 846 },
      ],
      leadsGa4: [
        { naam: "Proefrit", detail: "generate_lead_proefrit", aantal: 20, telt: true },
        { naam: "Offerte", detail: "generate_lead_offerte", aantal: 3, telt: false },
        { naam: "Overig", aantal: 4, telt: false },
      ],
      leadsKanaal: [
        { naam: "Direct en e-mail", aantal: 8 },
        { naam: "Meta Ads", aantal: 3 },
        { naam: "Organisch zoeken", aantal: 3 },
        { naam: "Google Ads", aantal: 2 },
        { naam: "Overig", aantal: 4 },
      ],
      leadsInternet: [
        { naam: "Offerte", aantal: 6 },
        { naam: "Private lease", aantal: 6 },
        { naam: "Proefrit", aantal: 1 },
        { naam: "Inruil", aantal: 1 },
      ],
      orders: [
        { naam: "Koop Particulier (BM)", aantal: 10 },
        { naam: "Private Groeilease", aantal: 8 },
        { naam: "Dealer Lease", aantal: 2 },
        { naam: "Demo", aantal: 2 },
        { naam: "Koop Zakelijk (BM)", aantal: 2 },
        { naam: "Lease", aantal: 2 },
      ],
    },
    ...extra,
  };
}

test("een uitsplitsing die optelt tot het cijfer wordt getoond, grootste eerst", () => {
  const u = leesUitsplitsing(audi());
  assert.deepEqual(u.kosten?.map((p) => p.naam), ["Meta Ads", "Google Ads"]);
  assert.equal(u.ctr?.length, 2);
  // CTR per platform: klikken ÷ vertoningen.
  assert.equal(Math.round((u.ctr?.find((p) => p.naam === "Meta Ads")?.ctr ?? 0) * 10) / 10, 3.2);
  assert.equal(Math.round((u.ctr?.find((p) => p.naam === "Google Ads")?.ctr ?? 0) * 10) / 10, 2);
  assert.deepEqual(u.sessies?.map((r) => r.aantal), [3053, 846, 407]);
  assert.equal(u.leadsGa4?.length, 3);
  assert.deepEqual(u.leadsInternet?.map((r) => r.naam), ["Offerte", "Private lease", "Proefrit", "Inruil"]);
  assert.equal(u.orders?.[0].naam, "Koop Particulier (BM)");
});

test("leads per kanaal tellen op tot leadsGa4, anders valt het blok weg", () => {
  const u = leesUitsplitsing(audi());
  assert.equal(u.leadsKanaal?.[0].naam, "Direct en e-mail");
  assert.equal(leesUitsplitsing(audi({ leadsGa4: 19 })).leadsKanaal, null);
  assert.equal(leesUitsplitsing(audi({ leadsGa4: null })).leadsKanaal, null);
  assert.equal(vergelijkNaam("  Meta   Ads "), "meta ads");
});

test("kosten mogen een euro afwijken (afronding), klikken en vertoningen niet", () => {
  const ok = leesUitsplitsing(audi({ kosten: 2017.5 }));
  assert.ok(ok.kosten);
  const teVeel = leesUitsplitsing(audi({ kosten: 2020 }));
  assert.equal(teVeel.kosten, null);
  const anderKlik = leesUitsplitsing(audi({ klikken: 12927 }));
  assert.equal(anderKlik.ctr, null);
  // Het ene blok valt weg, het andere blijft.
  assert.ok(anderKlik.kosten);
});

test("een blok dat niet optelt of waarvan het cijfer onbekend is, wordt niet getoond", () => {
  assert.equal(leesUitsplitsing(audi({ sessies: 4000 })).sessies, null);
  assert.equal(leesUitsplitsing(audi({ sessies: null })).sessies, null);
  assert.equal(leesUitsplitsing(audi({ leadsInternet: 15 })).leadsInternet, null);
  assert.equal(leesUitsplitsing(audi({ ordersSyntec: undefined })).orders, null);
  // De andere blokken staan er nog.
  assert.ok(leesUitsplitsing(audi({ ordersSyntec: undefined })).sessies);
});

test("lead-events: de regels die meetellen moeten optellen tot leadsGa4", () => {
  assert.equal(leesUitsplitsing(audi({ leadsGa4: 19 })).leadsGa4, null);
  // Tellen alle regels niet op tot leadEvents, dan blijven alleen de regels die meetellen staan.
  const u = leesUitsplitsing(audi({ leadEvents: 40 }));
  assert.deepEqual(u.leadsGa4?.map((e) => e.naam), ["Proefrit"]);
  // Zonder cijfer voor alle events blijven alle regels staan.
  assert.equal(leesUitsplitsing(audi({ leadEvents: null })).leadsGa4?.length, 3);
});

test("rommel van het model geeft geen uitsplitsing en geen fout", () => {
  assert.deepEqual(leesUitsplitsing(undefined).orders, null);
  assert.equal(leesUitsplitsing({}).kosten, null);
  assert.equal(leesUitsplitsing(audi({ uitsplitsing: "kapot" as never })).sessies, null);
  const rommel = audi({
    uitsplitsing: {
      sessies: [{ naam: "", aantal: 4306 }],
      orders: [{ naam: "Koop", aantal: -26 }],
      leadsInternet: [{ naam: "Offerte", aantal: "14" as never }],
      platforms: [],
    },
  });
  const u = leesUitsplitsing(rommel);
  assert.equal(u.sessies, null);
  assert.equal(u.orders, null);
  assert.equal(u.leadsInternet, null);
  assert.equal(u.kosten, null);
});

test("aandeel, kostenPer en prognoseBijHuidigTempo", () => {
  assert.equal(aandeel(50, 200), 25);
  assert.equal(aandeel(1, 0), null);
  assert.equal(aandeel(null, 10), null);
  assert.equal(Math.round((kostenPer(2016.82, 20) ?? 0) * 100) / 100, 100.84);
  assert.equal(kostenPer(100, 0), null);
  assert.equal(kostenPer(null, 5), null);
  // Een rechte lijn: 20 leads na 71 van 105 dagen → ruim 29 aan het einde.
  assert.equal(Math.round(prognoseBijHuidigTempo(20, 71, 105) ?? 0), 30);
  // Te kort bezig om iets te zeggen.
  assert.equal(prognoseBijHuidigTempo(5, 2, 30), null);
  assert.equal(prognoseBijHuidigTempo(5, null, 30), null);
});

test("bereik: alleen kloppende regels, anders valt het blok weg", () => {
  const met = (bereik: unknown) => leesUitsplitsing(audi({ uitsplitsing: { ...audi().uitsplitsing, bereik } as never })).bereik;
  const goed = [
    { naam: "Meta Ads", vertoningen: 191674, bereik: 80000 },
    { naam: "Google Ads", vertoningen: 150000, bereik: 43987, toelichting: "zonder Search en Performance Max" },
  ];
  assert.equal(met(goed)?.length, 2);
  assert.equal(met(goed)?.[1].toelichting, "zonder Search en Performance Max");
  // Meer mensen dan vertoningen, nul bereik, of meer vertoningen dan het platform heeft: weg.
  assert.equal(met([{ naam: "Meta Ads", vertoningen: 100, bereik: 200 }]), null);
  assert.equal(met([{ naam: "Meta Ads", vertoningen: 100, bereik: 0 }]), null);
  assert.equal(met([{ naam: "Meta Ads", vertoningen: 191675, bereik: 80000 }]), null);
  assert.equal(met([goed[0], goed[0]]), null);
  assert.equal(met(undefined), null);
});

test("frequentieUit: gewogen over de platforms, met per platform en de dekking", () => {
  const f = frequentieUit(
    [
      { naam: "Meta Ads", vertoningen: 69480, bereik: 32385 },
      { naam: "Google Ads", vertoningen: 158064, bereik: 43987, toelichting: "alleen Demand Gen" },
    ],
    300000,
  );
  assert.ok(f);
  assert.equal(Math.round(f.gemiddeld * 1000) / 1000, Math.round((227544 / 76372) * 1000) / 1000);
  assert.deepEqual(f.perPlatform.map((p) => p.naam), ["Google Ads", "Meta Ads"]);
  assert.equal(Math.round(f.perPlatform[1].frequentie * 100) / 100, 2.15);
  assert.equal(Math.round(f.dekking ?? 0), 76);
  assert.equal(frequentieUit(null, 10), null);
  assert.equal(frequentieUit([], 10), null);
  assert.equal(frequentieUit([{ naam: "Meta Ads", vertoningen: 10, bereik: 5 }], null)?.dekking, null);
});

test("samenvatten: meer dan twaalf regels worden elf plus Overig, de som blijft gelijk", () => {
  const regels = Array.from({ length: 18 }, (_, i) => ({ naam: `Groep ${i + 1}`, aantal: 100 - i }));
  const kort = samenvatten(regels);
  assert.equal(kort.length, 12);
  assert.equal(kort[11].naam, "Overig");
  assert.equal(kort[11].detail, "7 kleinere groepen samen");
  assert.equal(kort.reduce((a, r) => a + r.aantal, 0), regels.reduce((a, r) => a + r.aantal, 0));
  // Een bestaande Overig-regel gaat erin op, ook als hij groot is.
  const metOverig = [...regels, { naam: "Overig (kleine bronnen)", aantal: 500 }];
  const k2 = samenvatten(metOverig);
  assert.equal(k2.length, 12);
  assert.equal(k2.filter((r) => r.naam.startsWith("Overig")).length, 1);
  assert.equal(k2.reduce((a, r) => a + r.aantal, 0), metOverig.reduce((a, r) => a + r.aantal, 0));
  // Twaalf of minder: alleen gesorteerd.
  assert.deepEqual(samenvatten([{ naam: "a", aantal: 1 }, { naam: "b", aantal: 2 }]).map((r) => r.naam), ["b", "a"]);
});

test("orders met achttien klantgroepen: het blok blijft staan, samengevat", () => {
  const orders = Array.from({ length: 18 }, (_, i) => ({ naam: `Klantgroep ${i + 1}`, aantal: 10 }));
  const u = leesUitsplitsing(audi({ ordersSyntec: 180, uitsplitsing: { ...audi().uitsplitsing, orders } }));
  assert.equal(u.orders?.length, 12);
  assert.equal(u.orders?.reduce((a, r) => a + r.aantal, 0), 180);
});

test("extra kanaalkosten: kosten = media + kanaalkosten, platforms tegen de mediakosten", () => {
  const met = (extra: Partial<MaKerncijfers>) => {
    const a = audi();
    return { ...a, ...extra, uitsplitsing: { ...a.uitsplitsing, ...(extra.uitsplitsing ?? {}) } };
  };
  const k = met({
    kosten: 2016.82 + 150.5,
    mediakosten: 2016.82,
    kanaalkosten: 150.5,
    uitsplitsing: { kanaalkosten: [{ naam: "Gaspedaal", detail: "gaspedaal.nl / referral", kosten: 120.5, sessies: 40 }, { naam: "Bing", kosten: 30, sessies: 12 }] },
  });
  assert.equal(mediakostenVan(k), 2016.82);
  const u = leesUitsplitsing(k);
  assert.deepEqual(u.kosten?.map((p) => p.naam), ["Meta Ads", "Google Ads", "Gaspedaal", "Bing"]);
  assert.deepEqual(u.kanaalkosten?.map((r) => r.kosten), [120.5, 30]);
  // De CTR blijft over de advertentieplatforms alleen.
  assert.deepEqual(u.ctr?.map((p) => p.naam), ["Google Ads", "Meta Ads"]);

  // Kanaalkosten die niet optellen: één regel "Extra kanaalkosten", zodat het geheel toch optelt.
  const fout = leesUitsplitsing(met({ kosten: 2166.82, mediakosten: 2016.82, kanaalkosten: 150, uitsplitsing: { kanaalkosten: [{ naam: "Gaspedaal", kosten: 99 }] } }));
  assert.equal(fout.kanaalkosten, null);
  assert.deepEqual(fout.kosten?.at(-1), { naam: "Extra kanaalkosten", kosten: 150, vertoningen: null, klikken: null });

  // Media + kanaalkosten ≠ kosten: geen uitsplitsing van de kosten.
  assert.equal(leesUitsplitsing(met({ kosten: 3000, mediakosten: 2016.82, kanaalkosten: 150 })).kosten, null);
});

test("mediakostenVan: oudere analyse zonder mediakosten", () => {
  assert.equal(mediakostenVan({ kosten: 500 }), 500);
  assert.equal(mediakostenVan({ kosten: 500, kanaalkosten: 80 }), 420);
  assert.equal(mediakostenVan({ kosten: null }), null);
  assert.equal(mediakostenVan(null), null);
});
