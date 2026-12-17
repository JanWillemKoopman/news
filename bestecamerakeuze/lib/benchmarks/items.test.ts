import assert from "node:assert/strict";
import { test } from "node:test";
import { isAutoleadEvent, isSollicitatieEvent, naarItems } from "./items";

test("naarItems: Meta-regels per campagne opgeteld, onbekende accounts overgeslagen", () => {
  const { items, overgeslagen } = naarItems("meta_ads", [
    { account_name: "Van den Udenhout", campaign: "A2 private lease actie", campaign_id: "1", spend: 100, impressions: "1000", actions_link_click: 10 },
    { account_name: "Van den Udenhout", campaign: "A2 private lease actie", campaign_id: "1", spend: "50,5", impressions: 500, actions_link_click: 5 },
    { account_name: "Onbekend bureau", campaign: "x", spend: 10 },
  ]);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].v, { uitgaven: 150.5, vertoningen: 1500, linkklikken: 15 });
  assert.equal(items[0].soort, "actie");
  assert.equal(overgeslagen.aantal, 1);
});

test("naarItems: GA4 alleen campagnepagina's, lead-events per pagina", () => {
  const { items } = naarItems("ga4", [
    { account_name: "GA4_https://udenhout.nl", landing_page: "/acties/a2", sessions: 300, engaged_sessions: 150, conversions: 9 },
    { account_name: "GA4_https://udenhout.nl", landing_page: "/", sessions: 9000 },
    { account_name: "GA4_https://udenhout.nl", landing_page: "/acties/a2", event_name: "generate_lead_proefrit", event_count: 4 },
    { account_name: "GA4_https://udenhout.nl", landing_page: "/acties/a2", event_name: "generate_lead_vacature", event_count: 2 },
  ]);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].v, { sessies: 300, betrokken_sessies: 150, key_events: 9, lead_events: 4, sollicitaties: 2 });
});

test("naarItems: posts met subtype, datum en betaald", () => {
  const { items } = naarItems("facebook", [
    { page_name: "veloonl", post_id: "p1", type: "video_inline", post_created_time: "2026-05-01T10:00:00", post_impressions: 800, post_impressions_paid: 200, post_message_oneline: "Kom werken bij VELOO" },
  ]);
  assert.equal(items[0].subtype, "Video");
  assert.equal(items[0].datum, "2026-05-01");
  assert.equal(items[0].betaald, true);
  assert.equal(items[0].soort, "werving");
});

test("lead-events: autoleads zonder vacature, nieuwsbrief en 'op de hoogte'", () => {
  assert.equal(isAutoleadEvent("generate_lead_offerte"), true);
  assert.equal(isAutoleadEvent("generate_lead_vacature"), false);
  assert.equal(isAutoleadEvent("generate_lead_nieuwsbrief"), false);
  assert.equal(isAutoleadEvent("generate_lead_hou_me_op_de_hoogte"), false);
  assert.equal(isSollicitatieEvent("generate_lead_vacature"), true);
});

test("naarItems: Meta-leads tellen eigen pixel-events mee, behalve contactLink en PageView4Plus", () => {
  const { items } = naarItems("meta_ads", [
    {
      account_name: "Porsche centrum Maastricht", campaign: "Proefritactie Macan", campaign_id: "9", spend: 100,
      actions_lead: 3,
      conversions_offsite_conversion_fb_pixel_custom_contactconfirm: 1,
      conversions_offsite_conversion_fb_pixel_custom_proefritconfirm: "2",
      conversion_values_offsite_conversion_fb_pixel_custom_proefritconfirm: 500,
      conversions_offsite_conversion_fb_pixel_custom_contactlink: 4,
      conversions_offsite_conversion_fb_pixel_custom_pageview4plus: 7,
    },
  ]);
  assert.equal(items[0].v.leads, 6);
});
