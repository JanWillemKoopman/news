import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ADVERTENTIE_STATISTIEKEN,
  LANDINGSPAGINA_STATISTIEKEN,
  POST_STATISTIEKEN,
  WEBSITE_STATISTIEKEN,
  type Statistiek,
} from "@/lib/windsor/velden";
import { KANAAL_METRIC, kanaalVraag, metricUitLabel, onderDrempel, parseMetric, SCORE_METRIC, soortVanAnalyse } from "./koppeling";
import { metricDef } from "./metrics";
import type { Bron } from "./indeling";

/** Veldnamen in het dashboard → veldnamen in de benchmark, per bron. */
function veld(bron: Bron, v: string): string {
  if (bron === "ga4" && v === "conversies") return "key_events";
  return v;
}

test("koppeling: elke gekoppelde Kanalen-statistiek heeft dezelfde teller, noemer en factor als zijn benchmark", () => {
  const lijsten: Record<string, Statistiek[]> = {
    meta_ads: ADVERTENTIE_STATISTIEKEN,
    linkedin_ads: ADVERTENTIE_STATISTIEKEN,
    google_ads: ADVERTENTIE_STATISTIEKEN,
    facebook: POST_STATISTIEKEN,
    instagram: POST_STATISTIEKEN,
    linkedin_organisch: POST_STATISTIEKEN,
    ga4: [...WEBSITE_STATISTIEKEN, ...LANDINGSPAGINA_STATISTIEKEN],
  };
  for (const [bron, kaart] of Object.entries(KANAAL_METRIC) as [Bron, Record<string, string>][]) {
    for (const [statistiek, metric] of Object.entries(kaart)) {
      const s = lijsten[bron].find((x) => x.id === statistiek);
      const m = metricDef(bron, metric);
      assert.ok(s, `${bron}: statistiek ${statistiek} bestaat`);
      assert.ok(m, `${bron}: metric ${metric} bestaat`);
      if (s.afgeleid) {
        assert.equal(veld(bron, s.afgeleid.teller), m.teller === "linkklikken" ? "link_klikken" : m.teller, `${bron}.${metric} teller`);
        assert.equal(veld(bron, s.afgeleid.noemer), m.noemer, `${bron}.${metric} noemer`);
        assert.equal(s.afgeleid.maal ?? 1, m.factor ?? 1, `${bron}.${metric} factor`);
      } else {
        // Een optelbare statistiek per post hoort bij de metric "… per post" (geen noemer).
        assert.equal(m.noemer, undefined, `${bron}.${metric} heeft geen noemer`);
        assert.equal(veld(bron, s.id), m.teller, `${bron}.${metric} teller`);
      }
    }
  }
});

test("Kanalen rekent CTR en kosten per klik op álle klikken: bij Meta dus ctr_alle en cpc_alle", () => {
  assert.equal(KANAAL_METRIC.meta_ads?.ctr, "ctr_alle");
  assert.equal(KANAAL_METRIC.meta_ads?.cpc, "cpc_alle");
  assert.equal(SCORE_METRIC.ctr.Meta, "meta_ads.ctr_link", "de analyse rekent op linkklikken");
});

test("kanaalVraag: bedrijf, soort en subtype uit de regel", () => {
  assert.deepEqual(kanaalVraag("social-ads", { platform: "facebook", account: "Van den Udenhout", campagne: "A2 private lease actie" }, "ctr"), {
    bedrijf: "Van den Udenhout", bron: "meta_ads", soort: "actie", subtype: "", metric: "ctr_alle",
  });
  assert.equal(kanaalVraag("social-ads", { platform: "linkedin", account: "Van den Udenhout Groep", campagne: "Vacature monteur" }, "cpc")?.bron, "linkedin_ads");
  assert.equal(kanaalVraag("social-ads", { platform: "facebook", account: "Van den Udenhout", campagne: "x" }, "uitgaven"), null, "geen benchmark voor uitgaven");
  assert.equal(kanaalVraag("organisch", { platform: "instagram", account: "veloonl", post_type: "reels" }, "interactieratio", "Mooie rit")?.subtype, "Reel");
  assert.equal(kanaalVraag("website", { website: "www.pgz.nl", landingspagina: "/" }, "engagementratio"), null, "geen campagnepagina");
  assert.equal(kanaalVraag("website", { website: "www.pgz.nl", landingspagina: "/acties/zomer" }, "conversieratio")?.metric, "key_events_per_100");
});

test("onderDrempel: een kleine campagne krijgt geen oordeel", () => {
  assert.ok(onderDrempel("meta_ads", { uitgaven: 40, vertoningen: 5000 }));
  assert.equal(onderDrempel("meta_ads", { uitgaven: 400, vertoningen: 5000 }), null);
  assert.ok(onderDrempel("ga4", { sessies: 50 }));
});

test("metric uit kerncijfer of label", () => {
  assert.deepEqual(parseMetric("meta_ads.ctr_link"), { bron: "meta_ads", metric: "ctr_link" });
  assert.equal(parseMetric("meta_ads.bestaatniet"), null);
  assert.equal(parseMetric("x"), null);
  assert.deepEqual(metricUitLabel("CTR Meta"), { bron: "meta_ads", metric: "ctr_link" });
  assert.deepEqual(metricUitLabel("Kosten per klik Google"), { bron: "google_ads", metric: "cpc" });
  assert.deepEqual(metricUitLabel("Betrokkenheidstijd per sessie"), { bron: "ga4", metric: "tijd_per_sessie" });
  assert.equal(metricUitLabel("Sessies"), null, "sessies en vertoningen krijgen geen benchmark");
  assert.equal(metricUitLabel("Vertoningen"), null);
});

test("soortVanAnalyse: opgegeven soort, HRM is werving, anders uit de naam", () => {
  assert.equal(soortVanAnalyse("branding", "x"), "branding");
  assert.equal(soortVanAnalyse(null, "Monteurs gezocht", "HRM campagne"), "werving");
  assert.equal(soortVanAnalyse(undefined, "Audi A2 actie"), "actie");
  assert.equal(soortVanAnalyse(undefined, "Onbekende naam"), "actie");
});

test("platformSleutel", async () => {
  const { platformSleutel } = await import("./koppeling");
  assert.equal(platformSleutel("Meta Ads"), "Meta");
  assert.equal(platformSleutel("Google Ads"), "Google");
  assert.equal(platformSleutel("LinkedIn"), "LinkedIn");
  assert.equal(platformSleutel("Bing"), null);
});

test("analyseContext: één bedrijf, anders geen", async () => {
  const { analyseContext } = await import("./koppeling");
  assert.deepEqual(analyseContext(["Porsche Centrum Brabant"], "Taycan actie"), { bedrijf: "Porsche Centrum Brabant", soort: "actie" });
  assert.deepEqual(analyseContext(["Audi Sport"], "x", "branding"), { bedrijf: "Van den Udenhout", soort: "branding" });
  assert.equal(analyseContext(["PGZ", "VELOO"], "x").bedrijf, null);
});

test("groepDimensies: één account per campagne, Meta-platforms samen, gemengd = geen benchmark", async () => {
  const { groepDimensies } = await import("./koppeling");
  const kubus = {
    dimensies: ["account", "platform", "campagne"],
    labels: { account: ["Van den Udenhout", "VELOO"], platform: ["facebook", "instagram"], campagne: ["A", "B"] },
  };
  const g = groepDimensies(kubus, [[0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1]], "campagne", "social-ads");
  assert.deepEqual(g.get("A"), { campagne: "A", account: "Van den Udenhout", platform: "facebook" });
  assert.equal(g.get("B"), null);
});
