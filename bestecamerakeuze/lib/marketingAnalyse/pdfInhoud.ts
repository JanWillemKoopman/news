/**
 * De inhoud van de PDF van een analyse (knop "PDF" rechtsboven op een resultatenpagina,
 * 8 december 2026, op verzoek). Doel van die PDF: een gebruiker uploadt hem in Claude en stelt er
 * vragen over, om verder te analyseren (hij heeft zelf ook de Windsor-data). Daarom staat er
 * **alles** in wat het dashboard toont, als tekst en als tabellen, en in deze volgorde:
 *
 *   1. Dataverantwoording — welke bronnen en datapunten erin zitten en welke bewust niet.
 *   2. Briefing — waarvoor de analyse gemaakt is.
 *   3. Resultaten — de samenvatting en daarna elke stap (tabblad) met al zijn cijfers, tabellen,
 *      datasets, grafiekreeksen, adviezen, bevindingen en acties.
 *
 * Deze module is puur: analyse erin, onderdelen eruit (zie `lib/pdf/opmaak.ts`), zodat hij te
 * testen is. Het tekenen doet `lib/pdf/schrijf.ts`.
 */

import type { Onderdeel } from "@/lib/pdf/opmaak";
import { datumKort, formatWaarde, looptijdLabel, tabbladenVoor, versieLabel } from "@/lib/marketingAnalyse/rekenen";
import { groepeerHerkenning, telVerantwoording } from "@/lib/marketingAnalyse/dataverantwoording";
import {
  DOEL_STATUS_NAAM,
  GEBEURTENIS_SOORT_NAAM,
  LABEL_NAAM,
  SAMENVATTING_ONDERDELEN,
  TAB_OORDEEL_NAAM,
  type AdviesTabel,
  type DataSet,
  type Eenheid,
  type Grafiek,
  type Herkenning,
  type Kerncijfer,
  type MaAnalyse,
  type MaKerncijfers,
  type MaUitsplitsingRegel,
  type Sectie,
  type Tabel,
} from "@/lib/marketingAnalyse/types";

const NL_DATUM = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Amsterdam" });

function tekst(waarde: unknown): string {
  return waarde === null || waarde === undefined ? "" : String(waarde);
}

/** Een cel in een tabel: lege waarden blijven leeg (niet "—"), want een streepje leest als nul. */
function cel(waarde: number | string | null | undefined, eenheid: Eenheid = "aantal"): string {
  if (waarde === null || waarde === undefined || waarde === "") return "";
  return formatWaarde(waarde, eenheid);
}

function datum(d: string | null | undefined): string {
  if (!d) return "";
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? datumKort(`${d}T12:00:00Z`) : d;
}

function lijst(items: readonly string[] | null | undefined, genummerd = false): Onderdeel[] {
  const schoon = (items ?? []).map(tekst).filter((x) => x.trim() !== "");
  return schoon.length > 0 ? [{ soort: "lijst", items: schoon, genummerd }] : [];
}

/** Een gewone tabel van de analyse (`Tabel`), met de totaalregel eronder. */
function tabelOnderdeel(t: Tabel, titel?: string): Onderdeel {
  const kolommen = t.kolommen.map((k) => k.label);
  const rijen = t.rijen.map((rij) => kolommen.map((_, i) => cel(rij[i], t.kolommen[i]?.eenheid ?? "aantal")));
  if (t.totaal) rijen.push(kolommen.map((_, i) => (i === 0 ? tekst(t.totaal?.[i]) || "Totaal" : cel(t.totaal?.[i], t.kolommen[i]?.eenheid ?? "aantal"))));
  return { soort: "tabel", titel: titel ?? t.titel ?? undefined, kolommen, rijen, voetnoot: t.voetnoot ?? undefined };
}

/** Een adviestabel (paginabeoordeling, budget-, beeld- en tekstadvies). */
function adviesOnderdelen(a: AdviesTabel): Onderdeel[] {
  const rijen = a.rijen.map((rij) => a.kolommen.map((_, i) => tekst(rij[i])));
  if (a.totaal) rijen.push(a.kolommen.map((_, i) => tekst(a.totaal?.[i]) || (i === 0 ? "Totaal" : "")));
  return [
    { soort: "kop3", tekst: a.titel },
    ...(a.uitleg ? ([{ soort: "meta", tekst: a.uitleg }] as Onderdeel[]) : []),
    { soort: "tabel", kolommen: a.kolommen, rijen },
  ];
}

/**
 * Een dataset (de flexibele tabel op een stap) als tabel: alle dimensies en alle metrics die in de
 * rijen staan, met de ruwe getallen. Een verhouding (CTR, kosten per klik) staat als eigen kolom
 * zodra de rij hem meelevert; anders staan teller en noemer er, waarmee hij na te rekenen is.
 */
function datasetOnderdeel(d: DataSet, titel: string): Onderdeel {
  const metrics = d.metrics.filter((m) => d.rijen.some((r) => r.m?.[m.id] !== undefined && r.m?.[m.id] !== null));
  const kolommen = [...d.dimensies.map((dim) => dim.label), ...metrics.map((m) => m.label)];
  const rijen = d.rijen.map((rij) => [
    ...d.dimensies.map((dim) => tekst(rij.d?.[dim.id])),
    ...metrics.map((m) => cel(rij.m?.[m.id] ?? null, m.eenheid)),
  ]);
  return { soort: "tabel", titel, kolommen, rijen, voetnoot: `${d.rijen.length} regels, ${metrics.length} cijfers per regel.` };
}

/** Een grafiek als tabel: de x-as als eerste kolom, elke reeks als kolom. */
function grafiekOnderdeel(g: Grafiek): Onderdeel {
  const kolommen = ["", ...g.reeksen.map((r) => r.naam)];
  const rijen = g.x.map((x, i) => [x, ...g.reeksen.map((r) => cel(r.waarden[i] ?? null, g.eenheid))]);
  return {
    soort: "tabel",
    titel: `${g.titel} (grafiek, ${g.type === "staaf" ? "staven" : "lijnen"})`,
    kolommen,
    rijen,
    voetnoot: g.voetnoot ?? undefined,
  };
}

/** De kerncijfers van een stap, met toelichting, vergelijking en benchmark. */
function kerncijferOnderdelen(cijfers: readonly Kerncijfer[], titel: string): Onderdeel[] {
  if (cijfers.length === 0) return [];
  const rijen = cijfers.map((k) => [
    k.label,
    formatWaarde(k.waarde, k.eenheid),
    k.vergelijking ? `${formatWaarde(k.vergelijking.waarde, k.eenheid)} (${k.vergelijking.label})` : "",
    k.benchmark
      ? `mediaan ${formatWaarde(k.benchmark.mediaan, k.eenheid)}, middelste helft ${formatWaarde(k.benchmark.p25, k.eenheid)}–${formatWaarde(
          k.benchmark.p75,
          k.eenheid,
        )} (${k.benchmark.groep})`
      : "",
    tekst(k.toelichting),
  ]);
  const uit: Onderdeel[] = [{ soort: "tabel", titel, kolommen: ["Cijfer", "Waarde", "Eerder", "Benchmark", "Wat telt mee"], rijen }];
  for (const k of cijfers) {
    for (const u of k.uitsplitsing ?? []) {
      const som = u.rijen.reduce((t, r) => t + (r.waarde ?? 0), 0);
      // Een aandeel alleen als de regels samen het cijfer zijn (op 2% na), net als in het dashboard:
      // bij een verhouding (CTR per platform) telt de som niet op en zegt een percentage niets.
      const telt =
        u.aandeel ?? (typeof k.waarde === "number" && k.waarde !== 0 && Math.abs(som - k.waarde) / Math.abs(k.waarde) <= 0.02);
      uit.push({
        soort: "tabel",
        titel: `${k.label} — ${u.titel}`,
        kolommen: telt ? ["Onderdeel", "Waarde", "Aandeel"] : ["Onderdeel", "Waarde"],
        rijen: u.rijen.map((r) => [
          r.label,
          formatWaarde(r.waarde, u.eenheid ?? k.eenheid),
          ...(telt ? [som > 0 ? `${Math.round((r.waarde / som) * 100)}%` : ""] : []),
        ]),
      });
    }
  }
  return uit;
}

/** De regels van een uitsplitsing van de hoofdcijfers (sessies per kanaal, leads per soort …). */
function uitsplitsingTabel(titel: string, regels: readonly MaUitsplitsingRegel[], eenheid: Eenheid = "aantal"): Onderdeel[] {
  if (regels.length === 0) return [];
  // De kolom Toelichting (de technische naam) alleen als er iets in staat.
  const detail = regels.some((r) => tekst(r.detail) !== "");
  return [
    {
      soort: "tabel",
      titel,
      kolommen: detail ? ["Onderdeel", "Toelichting", "Aantal"] : ["Onderdeel", "Aantal"],
      rijen: regels.map((r) => [r.naam, ...(detail ? [tekst(r.detail)] : []), formatWaarde(r.aantal, eenheid)]),
    },
  ];
}

const HOOFDCIJFERS: { sleutel: keyof MaKerncijfers; label: string; eenheid: Eenheid }[] = [
  { sleutel: "kosten", label: "Uitgaven (media + extra kanaalkosten)", eenheid: "euro" },
  { sleutel: "mediakosten", label: "Mediakosten (Google, Meta, LinkedIn)", eenheid: "euro" },
  { sleutel: "kanaalkosten", label: "Extra kanaalkosten", eenheid: "euro" },
  { sleutel: "vertoningen", label: "Vertoningen (totaal)", eenheid: "aantal" },
  { sleutel: "vertoningenAds", label: "Vertoningen advertenties", eenheid: "aantal" },
  { sleutel: "klikken", label: "Klikken", eenheid: "aantal" },
  { sleutel: "sessies", label: "Sessies op de campagnepagina", eenheid: "aantal" },
  { sleutel: "leadEvents", label: "Lead-events (alle)", eenheid: "aantal" },
  { sleutel: "leadsGa4", label: "Leads (Google Analytics)", eenheid: "aantal" },
  { sleutel: "leadsSyntec", label: "Leads (Syntec, alle)", eenheid: "aantal" },
  { sleutel: "leadsSyntecInternet", label: "Leads (Syntec, kanaalgroep Internet)", eenheid: "aantal" },
  { sleutel: "leadsInternet", label: "Leads (Syntec, internet, soort uit het doel)", eenheid: "aantal" },
  { sleutel: "ordersSyntec", label: "Orders (Syntec)", eenheid: "aantal" },
  { sleutel: "doelLeads", label: "Doel (aantal leads)", eenheid: "aantal" },
  { sleutel: "leadsDoel", label: "Leaddoel uit de briefing", eenheid: "aantal" },
];

/** De hoofdcijfers van de analyse (`kerncijfers`), met hun uitsplitsingen. */
function hoofdcijferOnderdelen(k: MaKerncijfers): Onderdeel[] {
  const rijen = HOOFDCIJFERS.map(({ sleutel, label, eenheid }) => {
    const waarde = k[sleutel];
    return typeof waarde === "number" ? [label, formatWaarde(waarde, eenheid)] : null;
  }).filter((r): r is string[] => r !== null);
  const uit: Onderdeel[] = [];
  if (k.leadBron) rijen.push(["Bron van het leadcijfer", k.leadBron === "syntec" ? "Syntec" : "Google Analytics 4"]);
  if (k.leadsInternetSoort) rijen.push(["Soort internetlead (Syntec)", tekst(k.leadsInternetSoort)]);
  if (k.ordersSoort) rijen.push(["Soort order (Syntec)", tekst(k.ordersSoort)]);
  if (k.leadsDoelSoort) rijen.push(["Soort uit het leaddoel", tekst(k.leadsDoelSoort)]);
  if (rijen.length > 0) uit.push({ soort: "tabel", titel: "Hoofdcijfers van de campagne", kolommen: ["Cijfer", "Waarde"], rijen });
  const u = k.uitsplitsing;
  if (u?.platforms?.length) {
    uit.push({
      soort: "tabel",
      titel: "Per advertentieplatform",
      kolommen: ["Platform", "Mediakosten", "Vertoningen", "Klikken"],
      rijen: u.platforms.map((p) => [p.naam, cel(p.kosten, "euro"), cel(p.vertoningen), cel(p.klikken)]),
    });
  }
  if (u?.kanaalkosten?.length) {
    uit.push({
      soort: "tabel",
      titel: "Extra kanaalkosten per bron/medium",
      kolommen: ["Kanaal", "Bron / medium", "Kosten", "Sessies op de pagina"],
      rijen: u.kanaalkosten.map((r) => [r.naam, tekst(r.detail), cel(r.kosten, "euro"), cel(r.sessies)]),
    });
  }
  if (u?.bereik?.length) {
    uit.push({
      soort: "tabel",
      titel: "Bereik en frequentie per platform (hele periode, niet per dag opgeteld)",
      kolommen: ["Platform", "Vertoningen", "Bereik", "Frequentie", "Toelichting"],
      rijen: u.bereik.map((b) => [
        b.naam,
        cel(b.vertoningen),
        cel(b.bereik),
        b.bereik > 0 ? formatWaarde(b.vertoningen / b.bereik, "aantal") : "",
        tekst(b.toelichting),
      ]),
    });
  }
  uit.push(...uitsplitsingTabel("Sessies per kanaal", u?.sessies ?? []));
  if (u?.leadsGa4?.length) {
    uit.push({
      soort: "tabel",
      titel: "Lead-events in Google Analytics",
      kolommen: ["Event", "Eventnaam", "Aantal", "Telt mee voor het doel"],
      rijen: u.leadsGa4.map((e) => [e.naam, tekst(e.detail), formatWaarde(e.aantal), e.telt ? "ja" : "nee"]),
    });
  }
  uit.push(...uitsplitsingTabel("Leads per kanaal (Google Analytics)", u?.leadsKanaal ?? []));
  uit.push(...uitsplitsingTabel("Internetleads per soort (Syntec)", u?.leadsInternet ?? []));
  uit.push(...uitsplitsingTabel("Orders per klantgroep (Syntec)", u?.orders ?? []));
  return uit;
}

/** Eén rij van de Dataverantwoording als tabelrij. */
function herkenningRij(h: Herkenning): string[] {
  const wanneer = h.datum && h.tot ? looptijdLabel(h.datum, h.tot) : h.datum ? datum(h.datum) : h.tot ? looptijdLabel(null, h.tot) : "";
  const cijfers = (h.cijfers ?? []).map((c) => `${formatWaarde(c.waarde, c.eenheid)} ${c.label}`).join(" · ");
  const reden = [h.reden, h.zekerheid && h.zekerheid !== "zeker" ? `zekerheid: ${h.zekerheid}` : null, h.viaCorrectie ? `via de Data correctie: ${h.viaCorrectie}` : null]
    .filter(Boolean)
    .join(" · ");
  return [h.soort, h.naam, tekst(h.account), wanneer, cijfers, reden];
}

const HERKENNING_KOLOMMEN = ["Soort", "Naam", "Account", "Periode", "Cijfers", "Reden"];

/** De Dataverantwoording: per groep en bron wat er in zit, en daarna wat er bewust niet in zit. */
function verantwoordingOnderdelen(analyse: MaAnalyse): Onderdeel[] {
  const r = analyse.resultaat;
  const bronFilters = r.bronFilters ?? [];
  const telling = telVerantwoording(r.herkenning ?? []);
  const uit: Onderdeel[] = [
    { soort: "kop1", tekst: "1. Dataverantwoording" },
    {
      soort: "alinea",
      tekst: `${telling.meegenomen} ${telling.meegenomen === 1 ? "onderdeel" : "onderdelen"} meegenomen uit ${telling.bronnen} ${
        telling.bronnen === 1 ? "bron" : "bronnen"
      }; ${telling.nietMeegenomen} ${telling.nietMeegenomen === 1 ? "mogelijk touchpoint" : "mogelijke touchpoints"} bewust niet meegenomen.`,
    },
  ];
  if (r.bronnen?.length) uit.push({ soort: "kop3", tekst: "Gebruikte bronnen" }, ...lijst(r.bronnen));
  if (bronFilters.length > 0) {
    uit.push({
      soort: "tabel",
      titel: "Hoe er per bron gefilterd is",
      kolommen: ["Bron", "Accounts", "Filter", "Periode"],
      rijen: bronFilters.map((f) => [f.bron, (f.accounts ?? []).join(", "), f.filter, tekst(f.periode)]),
    });
  }
  for (const [opgenomen, kop, leeg] of [
    [true, "Meegenomen in deze analyse", "Geen toewijzingen vastgelegd."],
    [false, "Mogelijke touchpoints, niet meegenomen", "Deze versie heeft geen twijfelgevallen vastgelegd."],
  ] as const) {
    uit.push({ soort: "kop2", tekst: kop });
    const groepen = groepeerHerkenning(r.herkenning ?? [], bronFilters, opgenomen);
    if (groepen.length === 0) {
      uit.push({ soort: "alinea", tekst: leeg });
      continue;
    }
    for (const groep of groepen) {
      uit.push({ soort: "kop3", tekst: groep.groep });
      for (const blok of groep.bronnen) {
        const kop = [blok.filter?.accounts?.join(", "), blok.filter?.filter, blok.filter?.periode].filter(Boolean).join(" · ");
        uit.push({
          soort: "tabel",
          titel: kop ? `${blok.bron} — ${kop}` : blok.bron,
          kolommen: HERKENNING_KOLOMMEN,
          rijen: blok.rijen.map(herkenningRij),
        });
      }
    }
  }
  if (r.correcties?.length) {
    uit.push({ soort: "kop2", tekst: "Wat er met de Data correctie is gedaan" });
    uit.push(...lijst(r.correcties.map((c) => `${c.correctie} → ${c.verwerking}`)));
  }
  if (analyse.briefing.dataCorrectie) {
    uit.push({ soort: "kop2", tekst: "Data correctie bij deze versie" }, { soort: "alinea", tekst: analyse.briefing.dataCorrectie });
  }
  if (r.datakwaliteit?.length) {
    uit.push({ soort: "kop2", tekst: "Kanttekeningen bij de data" }, ...lijst(r.datakwaliteit));
  }
  if (r.semantiekVoorstellen?.length) {
    uit.push({ soort: "kop2", tekst: "Voorstellen voor de semantic layer" });
    uit.push({
      soort: "tabel",
      kolommen: ["Blok", "Voorstel", "Reden"],
      rijen: r.semantiekVoorstellen.map((v) => [v.blok, v.voorstel, v.reden]),
    });
  }
  return uit;
}

/** De briefing: waarvoor de analyse gemaakt is. */
function briefingOnderdelen(analyse: MaAnalyse): Onderdeel[] {
  const b = analyse.briefing;
  const paren: { label: string; waarde: string }[] = [];
  const zet = (label: string, waarde: string | null | undefined) => {
    if (waarde && String(waarde).trim() !== "") paren.push({ label, waarde: String(waarde) });
  };
  zet("Naam", b.naam);
  zet("Soort analyse", b.opzet);
  zet("Bedrijven", (b.bedrijven ?? (b.bedrijf ? [b.bedrijf] : [])).join(", "));
  zet("Merk", b.merk);
  zet("Modellen", (b.modellen ?? []).join(", "));
  zet("Looptijd", looptijdLabel(b.startdatum, b.einddatum) || null);
  zet("Periode", b.periodeTekst);
  zet("Doel", b.doel);
  zet("Budget", typeof b.budget === "number" ? formatWaarde(b.budget, "euro") : null);
  zet("Campagnepagina's", (b.campagnePaginas ?? []).join("\n"));
  zet("Omschrijving", b.omschrijving);
  return [
    { soort: "kop1", tekst: "2. Briefing" },
    { soort: "meta", tekst: "De briefing zoals die bij deze versie van de analyse gold." },
    ...(paren.length > 0 ? ([{ soort: "paren", paren }] as Onderdeel[]) : ([{ soort: "alinea", tekst: "Geen briefing vastgelegd." }] as Onderdeel[])),
  ];
}

/** De samenvatting: conclusie, doel, hoofdcijfers, verloop per week, terugblik, acties en ideeën. */
function samenvattingOnderdelen(analyse: MaAnalyse): Onderdeel[] {
  const r = analyse.resultaat;
  const s = r.samenvatting;
  const uit: Onderdeel[] = [{ soort: "kop2", tekst: "Samenvatting" }];
  if (s.kop) uit.push({ soort: "alinea", tekst: s.kop });
  if (s.onderdelen) {
    const paren = SAMENVATTING_ONDERDELEN.map(({ sleutel, naam }) => ({ label: naam, waarde: tekst(s.onderdelen?.[sleutel]) })).filter(
      (p) => p.waarde.trim() !== "",
    );
    if (paren.length > 0) uit.push({ soort: "paren", paren });
  }
  uit.push(...lijst(s.regels));
  if (s.tekst) uit.push({ soort: "alinea", tekst: s.tekst });
  // Het oordeel over het doel staat in het resultaat of bij de hoofdcijfers; één keer is genoeg.
  const doel = r.doel ?? analyse.kerncijfers?.doel ?? null;
  if (doel) uit.push({ soort: "alinea", tekst: `Stand van het doel: ${DOEL_STATUS_NAAM[doel.status] ?? doel.status}. ${doel.toelichting}` });
  if (r.kernpunten?.plus) uit.push({ soort: "alinea", tekst: `Sterkste punt: ${r.kernpunten.plus.titel} — ${r.kernpunten.plus.toelichting}` });
  if (r.kernpunten?.min) uit.push({ soort: "alinea", tekst: `Belangrijkste verbeterpunt: ${r.kernpunten.min.titel} — ${r.kernpunten.min.toelichting}` });

  uit.push(...hoofdcijferOnderdelen(analyse.kerncijfers ?? {}));

  if (r.funnel?.length) {
    uit.push({
      soort: "tabel",
      titel: "Funnel",
      kolommen: ["Stap", "Waarde", "Toelichting"],
      rijen: r.funnel.map((f) => [f.label, cel(f.waarde, f.eenheid), tekst(f.toelichting)]),
    });
  }
  if (r.weekcijfers?.length) {
    uit.push({
      soort: "tabel",
      titel: "Per week (maandag van de week)",
      kolommen: ["Week vanaf", "Uitgaven", "Mediakosten", "Vertoningen", "Klikken", "Sessies", "Leads"],
      rijen: r.weekcijfers.map((w) => [
        datum(w.start),
        cel(w.uitgaven, "euro"),
        cel(w.mediakosten, "euro"),
        cel(w.vertoningen),
        cel(w.klikken),
        cel(w.sessies),
        cel(w.leads),
      ]),
    });
  }
  if (r.terugblik?.goed?.length) uit.push({ soort: "kop3", tekst: "Wat ging goed" }, ...lijst(r.terugblik.goed));
  if (r.terugblik?.beter?.length) uit.push({ soort: "kop3", tekst: "Wat kan beter" }, ...lijst(r.terugblik.beter));
  if (r.gebeurtenissen?.length) {
    uit.push({
      soort: "tabel",
      titel: "Gebeurtenissen tijdens de campagne",
      kolommen: ["Datum", "Soort", "Wat", "Toelichting"],
      rijen: [...r.gebeurtenissen]
        .sort((a, b) => a.datum.localeCompare(b.datum))
        .map((g) => [datum(g.datum), g.soort ? GEBEURTENIS_SOORT_NAAM[g.soort] ?? g.soort : "", g.label, tekst(g.toelichting)]),
    });
  }
  if (r.inzichten?.length) {
    uit.push({
      soort: "tabel",
      titel: "Inzichten",
      kolommen: ["Soort", "Inzicht", "Toelichting"],
      rijen: r.inzichten.map((i) => [i.soort, i.titel, i.toelichting]),
    });
  }
  if (r.aanbevelingen?.length) {
    uit.push({
      soort: "tabel",
      titel: "Verbeteren en aanpassen (voor de campagne als geheel)",
      kolommen: ["Prioriteit", "Actie", "Toelichting"],
      rijen: r.aanbevelingen.map((a) => [a.prioriteit, a.titel, a.toelichting]),
    });
  }
  if (r.ideeen?.length) {
    uit.push({
      soort: "tabel",
      titel: "Meer mogelijk (ideeën buiten de huidige campagne)",
      kolommen: ["Idee", "Middel", "Inspanning", "Verwacht effect", "Toelichting"],
      rijen: r.ideeen.map((i) => [i.titel, tekst(i.middel), tekst(i.inspanning), tekst(i.effect), i.toelichting]),
    });
  }
  return uit;
}

/** Eén sectie van een stap: oordeel, conclusie, cijfers, grafieken, tabellen, data en acties. */
function sectieOnderdelen(sectie: Sectie, meerdere: boolean, tabOordeel: string | null): Onderdeel[] {
  const uit: Onderdeel[] = [];
  if (meerdere) uit.push({ soort: "kop3", tekst: sectie.titel || "Onderdeel" });
  // Het oordeel staat al bij de kop van de stap; alleen een sectie met een eigen oordeel noemt het.
  const eigenOordeel = sectie.oordeel && sectie.oordeel !== tabOordeel ? sectie.oordeel : null;
  const kop = [eigenOordeel ? `Oordeel: ${TAB_OORDEEL_NAAM[eigenOordeel] ?? eigenOordeel}` : null, sectie.ondertitel].filter(Boolean).join(" · ");
  if (kop) uit.push({ soort: "meta", tekst: kop });
  if (sectie.kop) uit.push({ soort: "alinea", tekst: sectie.kop });
  if (sectie.tekst) uit.push({ soort: "alinea", tekst: sectie.tekst });
  uit.push(...kerncijferOnderdelen(sectie.kerncijfers ?? [], "Kerncijfers"));
  if (sectie.bevindingen?.length) uit.push({ soort: "kop3", tekst: "Wat we zien" }, ...lijst(sectie.bevindingen));
  if (sectie.goed?.length) uit.push({ soort: "kop3", tekst: "Wat ging goed" }, ...lijst(sectie.goed));
  if (sectie.beter?.length) uit.push({ soort: "kop3", tekst: "Wat kan beter" }, ...lijst(sectie.beter));
  for (const g of sectie.grafieken ?? []) uit.push(grafiekOnderdeel(g));
  for (const t of sectie.tabellen ?? []) uit.push(tabelOnderdeel(t));
  (sectie.data ?? []).forEach((d, i) => uit.push(datasetOnderdeel(d, d.titel ?? `Data${(sectie.data ?? []).length > 1 ? ` ${i + 1}` : ""}`)));
  for (const a of sectie.adviezen ?? []) uit.push(...adviesOnderdelen(a));
  if (sectie.acties?.length) {
    uit.push({
      soort: "tabel",
      titel: "Verbeteren en aanpassen",
      kolommen: ["Prioriteit", "Actie", "Toelichting"],
      rijen: sectie.acties.map((a) => [a.prioriteit, a.titel, a.toelichting]),
    });
  }
  return uit;
}

/** Het Maandrapport (formaat 4) heeft geen stappen; alles staat per bedrijf. */
function maandrapportOnderdelen(analyse: MaAnalyse): Onderdeel[] {
  const m = analyse.resultaat.maandrapport;
  if (!m) return [{ soort: "alinea", tekst: "Deze versie bevat geen maandrapport." }];
  const uit: Onderdeel[] = [{ soort: "kop2", tekst: `Maandrapport ${m.maand} (vorige maand: ${m.vorigeMaand})` }];
  const tegel = (naam: string, t: { waarde: number | null; vorige?: number | null; eenheid?: Eenheid } | null | undefined) =>
    t ? [naam, cel(t.waarde, t.eenheid ?? "aantal"), cel(t.vorige ?? null, t.eenheid ?? "aantal")] : null;
  for (const b of m.bedrijven ?? []) {
    uit.push({ soort: "kop3", tekst: b.naam });
    const rijen = [
      tegel("Leads", b.leads),
      tegel("Sessies", b.sessies),
      tegel("Bereik", b.bereik),
      b.uitgaven ? ["Uitgaven", cel(b.uitgaven.waarde, "euro"), cel(b.uitgaven.vorige ?? null, "euro")] : null,
    ].filter((r): r is string[] => r !== null);
    if (rijen.length > 0) uit.push({ soort: "tabel", kolommen: ["Cijfer", m.maand, m.vorigeMaand], rijen });
    if (b.campagnes?.length) {
      uit.push({
        soort: "tabel",
        titel: `${b.naam} — campagnes`,
        kolommen: ["Campagne", "Platform", "Uitgaven", "Leads", "Kosten per lead"],
        rijen: b.campagnes.map((c) => [c.campagne, c.platform, cel(c.uitgaven?.waarde, "euro"), cel(c.leads?.waarde), cel(c.cpl?.waarde, "euro")]),
      });
    }
    if (b.socialKanalen?.length) {
      uit.push({
        soort: "tabel",
        titel: `${b.naam} — organische social`,
        kolommen: ["Kanaal", "Account", "Volgers", "Bereik", "Vertoningen", "Likes", "Reacties", "Posts"],
        rijen: b.socialKanalen.map((s) => [
          s.kanaal,
          s.account,
          cel(s.volgers?.waarde),
          cel(s.bereik?.waarde),
          cel(s.vertoningen?.waarde),
          cel(s.likes?.waarde),
          cel(s.reacties?.waarde),
          cel(s.posts?.waarde),
        ]),
      });
    }
    if (b.topContent) {
      uit.push({
        soort: "alinea",
        tekst: `Beste content: ${b.topContent.titel} (${b.topContent.kanaal}, ${b.topContent.account}) — ${formatWaarde(
          b.topContent.metriek.waarde,
          b.topContent.metriek.eenheid,
        )} ${b.topContent.metriek.label}. ${b.topContent.waarom}`,
      });
    }
    if (b.mailPunten?.length) uit.push(...lijst(b.mailPunten));
  }
  return uit;
}

/** De bestandsnaam: "marketing-analyse-audi-a2-v3-2026-12-08.pdf". */
export function pdfBestandsnaam(analyse: MaAnalyse): string {
  const naam = (analyse.briefing.naam ?? "analyse")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `marketing-analyse-${naam || "analyse"}-v${analyse.versie}-${analyse.geanalyseerdOp.slice(0, 10)}.pdf`;
}

/** De titel van het document en de voettekst op elke pagina. */
export function pdfTitel(analyse: MaAnalyse): { titel: string; voettekst: string } {
  const naam = analyse.briefing.naam ?? "Marketing analyse";
  return { titel: `${naam} — ${analyse.briefing.opzet ?? "Campagne analyse"}`, voettekst: `${naam} · versie ${analyse.versie}` };
}

/** Het hele document: alles wat de resultatenpagina en de Dataverantwoording tonen. */
export function pdfOnderdelen(analyse: MaAnalyse): Onderdeel[] {
  const r = analyse.resultaat;
  const rapportage = analyse.briefing.formulier === "rapportage";
  const bedrijven = analyse.briefing.bedrijven ?? (analyse.briefing.bedrijf ? [analyse.briefing.bedrijf] : []);
  const naam = analyse.briefing.naam ?? "Marketing analyse";
  const periode = analyse.periodeVan ? looptijdLabel(analyse.periodeVan, analyse.periodeTot) : analyse.briefing.periodeTekst ?? "";
  const uit: Onderdeel[] = [
    { soort: "titel", tekst: naam },
    { soort: "alinea", tekst: `${analyse.briefing.opzet ?? "Campagne analyse"}${analyse.label ? ` · ${LABEL_NAAM[analyse.label]}` : ""}` },
    {
      soort: "paren",
      paren: [
        { label: "Versie", waarde: versieLabel(analyse.versie, analyse.geanalyseerdOp) },
        { label: "Geanalyseerd op", waarde: NL_DATUM.format(new Date(analyse.geanalyseerdOp)) },
        ...(periode ? [{ label: "Periode van de data", waarde: periode }] : []),
        ...(bedrijven.length > 0 ? [{ label: "Bedrijven", waarde: bedrijven.join(", ") }] : []),
        {
          label: "Gemaakt met",
          waarde: [
            analyse.model ? `model ${analyse.model}` : null,
            `prompt ${analyse.promptVersie ? `v${analyse.promptVersie}` : "standaard"}`,
            `semantic layer ${analyse.semantiekVersie ? `v${analyse.semantiekVersie}` : "standaard"}`,
          ]
            .filter(Boolean)
            .join(" · "),
        },
      ],
    },
    { soort: "kop2", tekst: "Over dit document" },
    {
      soort: "alinea",
      tekst:
        "Dit is de volledige uitvoer van één versie van een marketing analyse uit het campagnedashboard van de groep Van den Udenhout. " +
        "Alles wat in het dashboard op de resultatenpagina staat, staat hier als tekst en als tabel: eerst de dataverantwoording, " +
        "dan de briefing, dan de samenvatting en daarna elke stap van de funnel met zijn cijfers, tabellen, datasets, grafiekreeksen en acties.",
    },
    {
      soort: "alinea",
      tekst:
        "Het document is bedoeld om verder te analyseren. De cijfers komen uit Windsor (Google Ads, Meta Ads, LinkedIn Ads, Google Analytics 4, " +
        "organische social) en uit Syntec (leads en orders), met per bron het filter dat in de dataverantwoording staat. De getallen in de tabellen " +
        "zijn de getallen van de analyse zelf; een verhouding (CTR, kosten per klik, kosten per lead) is uit de kolommen na te rekenen. " +
        "Wie dezelfde bronnen zelf kan opvragen, kan verder inzoomen dan dit document gaat; " +
        "wat de analyse bewust niet heeft meegenomen staat onder “Mogelijke touchpoints, niet meegenomen”.",
    },
    {
      soort: "meta",
      tekst:
        "Let op bij het lezen: de dataverantwoording zegt wat er wel en niet in zit, en de kanttekeningen bij de data zeggen waar een cijfer " +
        "onzeker is. Neem die mee in elke conclusie.",
    },
    ...verantwoordingOnderdelen(analyse),
    ...briefingOnderdelen(analyse),
    { soort: "kop1", tekst: "3. Resultaten" },
  ];

  if (r.formaat === 4) {
    uit.push(...maandrapportOnderdelen(analyse));
    return uit;
  }

  uit.push(...samenvattingOnderdelen(analyse));
  const tabs = tabbladenVoor(r, { rapportage, bedrijven });
  tabs.forEach((tab, i) => {
    uit.push({ soort: "kop1", tekst: `3.${i + 1} ${tab.naam}` });
    const kop = [tab.groep, tab.oordeel ? `oordeel: ${TAB_OORDEEL_NAAM[tab.oordeel] ?? tab.oordeel}` : null].filter(Boolean).join(" · ");
    if (kop) uit.push({ soort: "meta", tekst: kop });
    if (tab.secties.length === 0) {
      uit.push({ soort: "alinea", tekst: tab.reden ?? "Deze analyse heeft hier geen onderdeel voor." });
      return;
    }
    for (const sectie of tab.secties) uit.push(...sectieOnderdelen(sectie, tab.secties.length > 1 || sectie.titel !== tab.naam, tab.oordeel ?? null));
  });
  return uit;
}
