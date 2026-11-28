import { groepeerHerkenning, herkenningSleutel, isOpgenomen, leesCorrectie } from "./dataverantwoording";
import { bedrijvenLabel, formatWaarde, looptijdLabel } from "./rekenen";
import { LABEL_NAAM, type Herkenning, type Kerncijfer, type MaAnalyse } from "./types";

/**
 * Het campagnedossier voor de knoppen ChatGPT en Claude op de resultatenpagina (plan §26).
 *
 * De collega stelt een verdiepende vraag; het dashboard zet het dossier en die vraag in de link
 * (`?q=`), en ChatGPT of Claude opent met alles al in het invoerveld (verzenden doet de collega
 * zelf). Er gaat geen detaildata mee: die haalt de AI zelf via de Windsor-koppeling van de
 * collega. Het dossier is de kaart naar de juiste data: werkwijze, afbakening, definities en wat
 * het dashboard al zegt.
 *
 * Getest door de eigenaar op 28 november 2026: een link van ±9.800 tekens werkte in ChatGPT en
 * Claude. Daarom blijft de link onder `MAX_LINK`; past hij niet, dan wordt het dossier stap voor
 * stap korter (minder rijen per bron, daarna zonder de kerncijfers per stap), en lukt ook dat
 * niet, dan valt de knop terug op het klembord (`maakDossierLink` geeft dan `past: false`).
 */

export type DossierAi = "chatgpt" | "claude";

export const AI_NAAM: Record<DossierAi, string> = { chatgpt: "ChatGPT", claude: "Claude" };

const BASIS: Record<DossierAi, string> = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/new",
};

/** De langste link die we maken; getest is ±9.800 tekens (plan §26.10). */
export const MAX_LINK = 10_000;

/** Het langste vraagveld; ruim genoeg voor een vraag, kort genoeg om het dossier niet te verdringen. */
export const MAX_VRAAG = 1_000;

export interface DossierInvoer {
  analyse: MaAnalyse;
  /** De naam van de campagne zoals hij nu in het dashboard staat. */
  naam: string;
  /** Het blok Verdieping uit de semantic layer: de werkwijze. */
  verdieping: string;
  vraag: string;
}

interface Opties {
  /** Hoeveel meegenomen datapunten per bron; daarna "en nog N". */
  rijenPerBron: number;
  /** De kerncijfers per stap (naast de samenvatting). */
  kerncijfersPerStap: boolean;
}

const STAPPEN: Opties[] = [
  { rijenPerBron: 40, kerncijfersPerStap: true },
  { rijenPerBron: 20, kerncijfersPerStap: true },
  { rijenPerBron: 10, kerncijfersPerStap: true },
  { rijenPerBron: 10, kerncijfersPerStap: false },
  { rijenPerBron: 5, kerncijfersPerStap: false },
  { rijenPerBron: 0, kerncijfersPerStap: false },
];

function regel(s: string | null | undefined): string {
  return (s ?? "").replace(/\s+/g, " ").trim();
}

function kort(s: string | null | undefined, max: number): string {
  const t = regel(s);
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** "Meta Ads" + "120200…" uit de sleutel `meta-ads:advertentie:120200…`; zonder eigen sleutel niets. */
function extId(h: Herkenning): string | null {
  if (typeof h.sleutel !== "string" || !h.sleutel.trim()) return null;
  const delen = herkenningSleutel(h).split(":");
  const id = delen.slice(2).join(":").trim();
  return id && id.toLowerCase() !== regel(h.naam).toLowerCase() ? id : null;
}

function herkenningRegel(h: Herkenning): string {
  const id = extId(h);
  const extra = [id ? `id ${id}` : null, h.account ? `account ${regel(h.account)}` : null, h.url && !id ? regel(h.url) : null]
    .filter(Boolean)
    .join(", ");
  return `- ${regel(h.soort)}: ${kort(h.naam, 120)}${extra ? ` (${extra})` : ""}`;
}

function kerncijferTekst(k: Kerncijfer): string {
  const waarde = formatWaarde(k.waarde, k.eenheid);
  const b = k.benchmark;
  const maat = b
    ? ` (eigen historie: mediaan ${formatWaarde(b.mediaan, k.eenheid)}, middelste helft ${formatWaarde(b.p25, k.eenheid)}–${formatWaarde(b.p75, k.eenheid)}, ${b.aantal} vergeleken)`
    : "";
  return `${regel(k.label)}: ${waarde}${maat}`;
}

function bouw({ analyse, naam, verdieping, vraag }: DossierInvoer, o: Opties): string {
  const b = analyse.briefing;
  const r = analyse.resultaat;
  const delen: string[] = [];

  delen.push(
    `# Campagnedossier: ${regel(naam)} (analyse versie ${analyse.versie})`,
    "Hieronder staat het dossier van één campagne uit het marketingdashboard van de groep Van den Udenhout. Volg de werkwijze in deel 1 en beantwoord daarna de vraag helemaal onderaan.",
  );

  delen.push("## Deel 1. Werkwijze", verdieping.trim() || "Gebruik alleen deze data en de Windsor-koppeling (alleen lezen).");

  const bedrijven = b.bedrijven?.length ? b.bedrijven : b.bedrijf ? [b.bedrijf] : [];
  const periode = analyse.periodeVan ? looptijdLabel(analyse.periodeVan, analyse.periodeTot) : looptijdLabel(b.startdatum, b.einddatum);
  const campagne = [
    bedrijven.length ? `- Bedrijf: ${bedrijvenLabel(bedrijven)}` : null,
    b.merk ? `- Merk: ${regel(b.merk)}${b.modellen?.length ? ` · modellen: ${b.modellen.map(regel).join(", ")}` : ""}` : null,
    periode ? `- Periode van de analyse: ${periode}` : null,
    analyse.label ? `- Soort evaluatie: ${LABEL_NAAM[analyse.label]}` : null,
    b.doel ? `- Doel: ${kort(b.doel, 300)}` : null,
    b.budget != null ? `- Budget: ${formatWaarde(b.budget, "euro")}` : null,
    b.omschrijving ? `- Omschrijving: ${kort(b.omschrijving, 400)}` : null,
    b.campagnePaginas?.length ? `- Campagnepagina's: ${b.campagnePaginas.slice(0, 8).map(regel).join(", ")}` : null,
    `- Analyse gemaakt op: ${analyse.geanalyseerdOp.slice(0, 10)}`,
  ].filter((x): x is string => x !== null);
  delen.push("## Deel 2. De campagne", campagne.join("\n"));

  // Deel 3: de afbakening per bron, met het filter en de meegenomen datapunten.
  const afbakening: string[] = [];
  const herkenning = r.herkenning ?? [];
  for (const groep of groepeerHerkenning(herkenning, r.bronFilters ?? [], true)) {
    for (const blok of groep.bronnen) {
      const f = blok.filter;
      const kop = [
        `### ${regel(blok.bron)}`,
        f?.accounts?.length ? `- Accounts: ${f.accounts.map(regel).join(", ")}` : null,
        f?.filter ? `- Filter: ${kort(f.filter, 300)}` : null,
        f?.periode ? `- Periode: ${regel(f.periode)}` : null,
      ].filter((x): x is string => x !== null);
      afbakening.push(kop.join("\n"));
      if (o.rijenPerBron > 0 && blok.rijen.length > 0) {
        const rijen = blok.rijen.slice(0, o.rijenPerBron).map(herkenningRegel);
        const rest = blok.rijen.length - rijen.length;
        if (rest > 0) rijen.push(`- … en nog ${rest} (zie de Dataverantwoording in het dashboard)`);
        afbakening.push(rijen.join("\n"));
      } else if (blok.rijen.length > 0) {
        afbakening.push(`- ${blok.rijen.length} datapunten meegenomen (zie de Dataverantwoording in het dashboard)`);
      }
    }
  }
  const nietMee = herkenning.filter((h) => !isOpgenomen(h));
  if (nietMee.length > 0) {
    afbakening.push(
      `### Bewust niet meegenomen\n${nietMee
        .slice(0, Math.max(o.rijenPerBron, 3))
        .map((h) => `- ${regel(h.bron)} · ${regel(h.soort)}: ${kort(h.naam, 100)}${h.reden ? ` (${kort(h.reden, 120)})` : ""}`)
        .join("\n")}`,
    );
  }
  if (afbakening.length === 0 && r.bronnen?.length) afbakening.push(r.bronnen.map((x) => `- ${regel(x)}`).join("\n"));
  delen.push(
    "## Deel 3. Afbakening",
    afbakening.length > 0
      ? afbakening.join("\n")
      : "Deze versie heeft geen Dataverantwoording. Bepaal de juiste accounts en campagnes zelf en zeg welke je gebruikt.",
  );

  // Deel 4: de Data correctie zoals hij gold bij deze versie, en wat de analyse ermee deed.
  const correctie = leesCorrectie(b.dataCorrectie);
  const correctieRegels = [
    ...correctie.regels.map((c) => `- ${regel(c.regel)}`),
    correctie.vrij.trim() ? `- ${kort(correctie.vrij, 600)}` : null,
    ...(r.correcties ?? []).slice(0, 8).map((c) => `- Verwerkt: ${kort(c.correctie, 120)} → ${kort(c.verwerking, 160)}`),
  ].filter((x): x is string => x !== null);
  if (correctieRegels.length > 0) delen.push("## Deel 4. Data correctie", correctieRegels.join("\n"));

  // Deel 5: wat het dashboard al zegt.
  const zegt: string[] = [];
  if (r.samenvatting?.kop) zegt.push(`Oordeel: ${regel(r.samenvatting.kop)}`);
  for (const z of r.samenvatting?.regels ?? []) zegt.push(`- ${regel(z)}`);
  if (r.doel) zegt.push(`Doel: ${regel(r.doel.toelichting)}`);
  for (const s of r.secties ?? []) {
    const cijfers = o.kerncijfersPerStap ? (s.kerncijfers ?? []) : (s.kerncijfers ?? []).slice(0, 1);
    if (cijfers.length === 0 && !s.kop) continue;
    zegt.push(`### ${regel(s.titel)}`);
    for (const k of cijfers) zegt.push(`- ${kerncijferTekst(k)}`);
    if (s.kop) zegt.push(`- Conclusie: ${kort(s.kop, 240)}`);
  }
  if (zegt.length > 0) delen.push("## Deel 5. Wat het dashboard zegt", zegt.join("\n"));

  if (r.datakwaliteit?.length) {
    delen.push("## Deel 6. Bekende gaten", r.datakwaliteit.slice(0, 8).map((d) => `- ${kort(d, 240)}`).join("\n"));
  }

  delen.push("## Vraag", vraag.trim());
  return delen.join("\n\n");
}

export function dossierLink(ai: DossierAi, tekst: string): string {
  return `${BASIS[ai]}?q=${encodeURIComponent(tekst)}`;
}

export interface DossierUitkomst {
  /** Het dossier met de vraag, zo volledig als in de link past (of de volledigste vorm als niets past). */
  tekst: string;
  /** De link met het dossier erin; null als het dossier niet in de link past. */
  link: string | null;
  past: boolean;
  /** Er is iets weggelaten om de link kort genoeg te houden. */
  ingekort: boolean;
}

/** Het dossier en de link voor één AI, zo volledig als in `MAX_LINK` past. */
export function maakDossierLink(ai: DossierAi, invoer: DossierInvoer, maxLink = MAX_LINK): DossierUitkomst {
  const vraag = invoer.vraag.trim().slice(0, MAX_VRAAG);
  const metVraag = { ...invoer, vraag };
  for (let i = 0; i < STAPPEN.length; i++) {
    const tekst = bouw(metVraag, STAPPEN[i]);
    const link = dossierLink(ai, tekst);
    if (link.length <= maxLink) return { tekst, link, past: true, ingekort: i > 0 };
  }
  return { tekst: bouw(metVraag, STAPPEN[0]), link: null, past: false, ingekort: false };
}

/** Bij te lang dossier: alleen de chat openen; het dossier gaat via het klembord. */
export function legeChatLink(ai: DossierAi): string {
  return BASIS[ai];
}
