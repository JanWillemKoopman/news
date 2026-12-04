import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bedrijfVanAccount,
  googleSubtype,
  postSubtype,
  samenvoegingVan,
  soortVanCampagne,
  soortVanPagina,
  soortVanPost,
} from "./indeling";

test("bedrijfVanAccount: id, naam en naamdelen; Audi Sport en Instra horen bij Van den Udenhout", () => {
  assert.equal(bedrijfVanAccount("act_69324444"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount(null, "Udenhout"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount("Audi Sport Eindhoven"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount("audisportdealer"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount("Instra"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount("Porsche centrum Maastricht"), "Porsche Centrum Maastricht");
  assert.equal(bedrijfVanAccount("Porsche Centrum Brabant"), "Porsche Centrum Brabant");
  assert.equal(bedrijfVanAccount("PON Bentley Maastricht"), "Bentley Maastricht");
  assert.equal(bedrijfVanAccount("www.pgz.nl"), "PGZ");
  assert.equal(bedrijfVanAccount("GA4_https://udenhout.nl"), "Van den Udenhout");
  assert.equal(bedrijfVanAccount("veloonl"), "VELOO");
  assert.equal(bedrijfVanAccount("JP.cars"), null);
  assert.equal(bedrijfVanAccount("", undefined), null);
});

test("samenvoeging: alleen de twee Porsche-centra, Van den Udenhout zit altijd alleen", () => {
  assert.equal(samenvoegingVan("Porsche Centrum Brabant"), "Porsche Brabant en Maastricht");
  assert.equal(samenvoegingVan("Porsche Centrum Maastricht"), "Porsche Brabant en Maastricht");
  assert.equal(samenvoegingVan("Van den Udenhout"), null);
  assert.equal(samenvoegingVan("PGZ"), null);
  assert.equal(samenvoegingVan("Bentley Maastricht"), null);
});

test("soortVanCampagne: werving wint, en de valkuilen uit het plan", () => {
  assert.equal(soortVanCampagne("4. Vacatures - Branding video's"), "werving");
  assert.equal(soortVanCampagne("Werkplaats monteur vacature"), "werving");
  assert.equal(soortVanCampagne("LL14--monteur"), "werving");
  assert.equal(soortVanCampagne("Werkplaatscampagne Porsche"), "after-sales");
  assert.equal(soortVanCampagne("Winterbanden actie 2026"), "after-sales");
  assert.equal(soortVanCampagne("Verhuur bedrijfswagens"), "verhuur");
  assert.equal(soortVanCampagne("T | Branding VDU"), "branding");
  assert.equal(soortVanCampagne("Promotie organische berichten"), "branding");
  assert.equal(soortVanCampagne("Audi A2 private lease actie"), "actie");
  assert.equal(soortVanCampagne("Zakelijke lease VW"), "actie");
  assert.equal(soortVanCampagne("T | Sales - Occasions"), "always-on");
  assert.equal(soortVanCampagne("Vehicle ads Udenhout"), "always-on");
  assert.equal(soortVanCampagne("Iets zonder treffer", "OUTCOME_AWARENESS"), "branding");
  assert.equal(soortVanCampagne("Iets zonder treffer", "OUTCOME_TRAFFIC"), "overig");
  assert.equal(soortVanCampagne(null), "overig");
});

test("soortVanPagina: alleen campagnepagina's", () => {
  assert.equal(soortVanPagina("/acties/audi-a2"), "actie");
  assert.equal(soortVanPagina("/acties/winterbanden-service"), "after-sales");
  assert.equal(soortVanPagina("/acties/verhuur-zomer"), "verhuur");
  assert.equal(soortVanPagina("/werken-bij/monteur"), "werving");
  assert.equal(soortVanPagina("/vacatures/verkoper?utm_source=meta"), "werving");
  assert.equal(soortVanPagina("/aanbiedingen/taycan"), "actie");
  assert.equal(soortVanPagina("/"), null);
  assert.equal(soortVanPagina("/occasions/vw-polo-123"), null);
  assert.equal(soortVanPagina("(not set)"), null);
});

test("soortVanPost: werving, actie, anders overig", () => {
  assert.equal(soortVanPost("Wij zoeken een nieuwe collega! #vacature"), "werving");
  assert.equal(soortVanPost("Nu de ID.3 private lease vanaf € 399"), "actie");
  assert.equal(soortVanPost("Mooie aflevering vandaag 🎉"), "overig");
});

test("subtypes", () => {
  assert.equal(googleSubtype("PERFORMANCE_MAX"), "Pmax");
  assert.equal(googleSubtype("DEMAND_GEN"), "Demand Gen");
  assert.equal(googleSubtype("SEARCH"), "Search");
  assert.equal(googleSubtype(""), "");
  assert.equal(postSubtype("reels"), "Reel");
  assert.equal(postSubtype("REELS"), "Reel");
  assert.equal(postSubtype("album"), "Carrousel");
  assert.equal(postSubtype("multiImage"), "Carrousel");
  assert.equal(postSubtype("video_inline"), "Video");
  assert.equal(postSubtype("photo"), "Afbeelding");
  assert.equal(postSubtype("article"), "Link");
  assert.equal(postSubtype(""), "");
});
