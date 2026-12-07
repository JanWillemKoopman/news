import type Anthropic from "@anthropic-ai/sdk";

/**
 * De takenlijst ontdubbelen en op verwachte impact zetten met een extra prompt aan Claude (7 december 2026, op verzoek
 * van de eigenaar: "geen dubbelingen" en "standaard gesorteerd op verwachte meeste impact").
 *
 * Waarom een prompt: de vaste woordvergelijking in `taken.ts` vangt dezelfde handeling in bijna dezelfde woorden,
 * maar niet "Instagram-stories uitsluiten als plaatsing" naast "Advantage+-plaatsingen laten staan, maar stories
 * uitsluiten", of "binnen een dag nabellen" naast "dagelijks downloaden en nabellen". Dat is betekenis, geen spelling.
 *
 * De route `taken` draait dit één keer per versie, na het aanvullen. Claude krijgt de hele zichtbare lijst (ook eigen
 * en aangepaste taken) en geeft elke taak terug in volgorde van impact, met bij een dubbele taak de taak die blijft.
 * Wat het team zelf heeft aangemaakt, aangepast of afgevinkt (`vast`) gaat nooit weg; is een AI-taak daar een
 * dubbeling van, dan gaat de AI-taak weg. Mislukt de aanroep of klopt het antwoord niet, dan blijft de terugvalvolgorde
 * uit `aiTaken` staan en wordt het bij het volgende openen opnieuw geprobeerd.
 *
 * `bouwInvoer` en `leesOrdening` zijn puur (getest in `takenOrdenen.test.ts`); `ordenMetClaude` doet de aanroep.
 */

export const ORDEN_MODEL = process.env.TAKEN_MODEL || "claude-sonnet-5";

export interface TeOrdenenTaak {
  id: string;
  taak: string;
  toelichting: string | null;
  herkomst: string | null;
  /** Door het team gemaakt, aangepast of afgevinkt: mag niet weg. */
  vast: boolean;
}

export interface Ordening {
  /** Alle taken die blijven, van meeste naar minste verwachte impact. */
  volgorde: string[];
  /** Taken die weg mogen, met de taak waarvan ze een dubbeling zijn. */
  dubbel: { id: string; van: string }[];
}

const SYSTEEM = `Je ordent de takenlijst van een marketingcampagne van een autodealergroep. De lijst komt uit een campagne-analyse en uit wat het team zelf heeft toegevoegd.

Doe twee dingen.

1. Dubbelingen. Twee taken zijn dubbel als ze dezelfde handeling vragen of hetzelfde onderdeel op dezelfde manier willen veranderen, ook in andere woorden of met een ander detailniveau. Voorbeelden van dubbel: "Dagbudget Meta op € 20 vastzetten" en "Dagbudget Meta op € 20 en verdeling 15/5"; "Instagram-stories uitsluiten als plaatsing" en "Advantage+ laten staan, maar stories uitsluiten"; "Formulierleads binnen een dag nabellen" en "Meta-formulierleads dagelijks downloaden en nabellen"; "Startbonus boven de vouw" en "Zet de bonus onder de kop". Niet dubbel: twee verschillende handelingen aan hetzelfde onderdeel, zoals "formulier korter maken" en "klik-event op de formulierknop meten". Houd van een groep dubbelingen de taak die het meest concreet en volledig is. Een taak met "vast": true blijft altijd; is een andere taak daar een dubbeling van, dan gaat die andere weg.

2. Impact. Zet alle taken die blijven op volgorde van verwachte impact op het campagnedoel (aanmeldingen, leads, verkopen), de grootste eerst. Weeg hoeveel resultaat een taak naar verwachting oplevert en hoe snel. Iets dat geld of leads nu laat weglopen gaat voor een verbetering voor een volgende campagne. Een meting of rapportage zonder direct effect komt lager, tenzij zonder die meting geen sturing mogelijk is.

Geef elke id precies één keer terug via de tool, in de volgorde van impact, ook de taken die dubbel zijn.`;

/** De lijst voor de prompt, met korte ids (t1, t2 …) zodat Claude geen lange uuid hoeft over te nemen. */
export function bouwInvoer(taken: readonly TeOrdenenTaak[]): { tekst: string; idVan: Map<string, string> } {
  const idVan = new Map<string, string>();
  const regels = taken.map((t, i) => {
    const kort = `t${i + 1}`;
    idVan.set(kort, t.id);
    return {
      id: kort,
      taak: t.taak,
      ...(t.toelichting ? { toelichting: t.toelichting.slice(0, 400) } : {}),
      ...(t.herkomst ? { herkomst: t.herkomst } : {}),
      vast: t.vast,
    };
  });
  return { tekst: JSON.stringify(regels, null, 1), idVan };
}

/**
 * Het antwoord van Claude controleren en vertalen naar uuids. Null als het niet klopt (een id ontbreekt, staat er
 * twee keer in of bestaat niet): dan liever de terugvalvolgorde dan een lijst waar iets uit verdwijnt.
 * Een vaste taak gaat nooit weg: staat hij als dubbel van een niet-vaste taak, dan gaat die andere weg.
 */
export function leesOrdening(antwoord: unknown, taken: readonly TeOrdenenTaak[], idVan: Map<string, string>): Ordening | null {
  const lijst = (antwoord as { taken?: unknown } | null)?.taken;
  if (!Array.isArray(lijst)) return null;
  const vast = new Map(taken.map((t) => [t.id, t.vast]));
  const gezien = new Set<string>();
  const rijen: { id: string; van: string | null }[] = [];
  for (const r of lijst) {
    const id = idVan.get(String((r as { id?: unknown })?.id ?? ""));
    if (!id || gezien.has(id)) return null;
    gezien.add(id);
    const vanRuw = (r as { dubbel_van?: unknown })?.dubbel_van;
    const van = typeof vanRuw === "string" ? (idVan.get(vanRuw) ?? null) : null;
    rijen.push({ id, van: van === id ? null : van });
  }
  if (gezien.size !== taken.length) return null;

  const weg = new Map<string, string>();
  for (const r of rijen) {
    if (!r.van) continue;
    if (!vast.get(r.id)) weg.set(r.id, r.van);
    // Een vaste taak als dubbel van een AI-taak: de AI-taak gaat weg, de vaste blijft.
    else if (!vast.get(r.van)) weg.set(r.van, r.id);
  }
  // De taak die blijft moet zelf blijven; anders (een keten of een kring) liever niets weghalen.
  for (const [id, van] of [...weg]) if (weg.has(van)) weg.delete(id);

  return {
    volgorde: rijen.map((r) => r.id).filter((id) => !weg.has(id)),
    dubbel: [...weg].map(([id, van]) => ({ id, van })),
  };
}

export async function ordenMetClaude(
  client: Anthropic,
  taken: readonly TeOrdenenTaak[],
  context: { campagne: string; doel: string | null },
): Promise<{ ordening: Ordening | null; usage: Anthropic.Usage | null }> {
  if (taken.length < 2) return { ordening: { volgorde: taken.map((t) => t.id), dubbel: [] }, usage: null };
  const { tekst, idVan } = bouwInvoer(taken);
  const response = await client.messages.create(
    {
      model: ORDEN_MODEL,
      max_tokens: 4000,
      system: SYSTEEM,
      tools: [
        {
          name: "geef_takenlijst",
          description: "De takenlijst op volgorde van verwachte impact, met per taak of hij een dubbeling is.",
          input_schema: {
            type: "object",
            properties: {
              taken: {
                type: "array",
                description: "Elke id precies één keer, van meeste naar minste verwachte impact.",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    dubbel_van: { type: ["string", "null"], description: "De id van de taak die blijft, of null." },
                  },
                  required: ["id", "dubbel_van"],
                },
              },
            },
            required: ["taken"],
          },
        },
      ],
      tool_choice: { type: "tool", name: "geef_takenlijst" },
      messages: [
        {
          role: "user",
          content: `Campagne: ${context.campagne}${context.doel ? `\nDoel: ${context.doel}` : ""}\n\nTaken:\n${tekst}`,
        },
      ],
    },
    { timeout: 45_000 },
  );
  const blok = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  return { ordening: blok ? leesOrdening(blok.input, taken, idVan) : null, usage: response.usage };
}
