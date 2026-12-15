import { NextResponse } from "next/server";
import { getGebruiker } from "@/lib/auth";
import { bewaarSemantiek, bewaarSemantiekBlokken, haalSemantiek } from "@/lib/marketingAnalyse/opslag";
import { leesSemantiek } from "@/lib/marketingAnalyse/rekenen";
import {
  ALTIJD_MEE,
  BEDRIJFSBLOKKEN,
  isSemantiekEigenaar,
  magBedrijfsblokkenBewerken,
  zichtbareBlokken,
} from "@/lib/marketingAnalyse/semantiekToegang";
import { SEMANTIEK_BLOKKEN, type SemantiekInhoud, type SemantiekSleutel } from "@/lib/marketingAnalyse/types";
import { haalProfielen } from "@/lib/profielen";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ALLE = SEMANTIEK_BLOKKEN.map((b) => b.sleutel);

/**
 * Marketing analyse — de semantic layer (kennis per databron). Wat je terugkrijgt hangt af van wie je bent
 * (semantiekToegang.ts, 15 december 2026): de eigenaar alles; Floor en Jana de blokken Porsche en Bentley;
 * ieder ander geen blok. Iedereen krijgt de bedrijvenlijst (keuzelijst Bedrijf in de briefing) en het blok
 * Verdieping (knoppen ChatGPT en Claude). Opslaan, altijd als nieuwe versie: de eigenaar alles, Floor en Jana
 * alleen Porsche en Bentley.
 */
export async function GET() {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Niet ingelogd." }, { status: 401 });
  try {
    const supabase = await createClient();
    const { opgeslagenDoor, ...semantiek } = await haalSemantiek(supabase);
    const zichtbaar = zichtbareBlokken(gebruiker.email, ALLE);
    const mee = new Set<SemantiekSleutel>([...zichtbaar, ...ALTIJD_MEE]);
    const blokken = Object.fromEntries(
      ALLE.map((s) => [s, mee.has(s) ? semantiek.inhoud.blokken[s] : ""]),
    ) as SemantiekInhoud["blokken"];
    const namen = opgeslagenDoor ? await haalProfielen(supabase, [opgeslagenDoor]).catch(() => ({}) as Record<string, { naam: string | null }>) : {};
    return NextResponse.json({
      semantiek: {
        ...semantiek,
        inhoud: { bedrijven: semantiek.inhoud.bedrijven, blokken },
        opgeslagenDoorNaam: opgeslagenDoor ? (namen[opgeslagenDoor]?.naam ?? null) : null,
      },
      magBewerken: zichtbaar.length > 0,
      zichtbareBlokken: zichtbaar,
      alles: isSemantiekEigenaar(gebruiker.email),
    });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const gebruiker = await getGebruiker();
  if (!gebruiker) return NextResponse.json({ fout: "Niet ingelogd." }, { status: 401 });
  const eigenaar = isSemantiekEigenaar(gebruiker.email);
  if (!eigenaar && !magBedrijfsblokkenBewerken(gebruiker.email)) {
    return NextResponse.json({ fout: "Je mag de semantic layer niet aanpassen." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { inhoud?: unknown } | null;
  const inhoud = leesSemantiek(body?.inhoud);
  try {
    const supabase = await createClient();
    let opgeslagen;
    if (eigenaar) {
      if (inhoud.bedrijven.length === 0) {
        return NextResponse.json({ fout: "Geef in het blok Algemeen minstens één bedrijf op." }, { status: 400 });
      }
      opgeslagen = await bewaarSemantiek(supabase, inhoud, gebruiker.id);
    } else {
      // Floor en Jana: alleen Porsche en Bentley; de rest komt uit de nieuwste versie.
      const blokken = Object.fromEntries(BEDRIJFSBLOKKEN.map((s) => [s, inhoud.blokken[s]]));
      opgeslagen = await bewaarSemantiekBlokken(supabase, blokken, gebruiker.id);
    }
    const { opgeslagenDoor: _door, ...semantiek } = opgeslagen;
    const zichtbaar = new Set<SemantiekSleutel>([...zichtbareBlokken(gebruiker.email, ALLE), ...ALTIJD_MEE]);
    const blokken = Object.fromEntries(
      ALLE.map((s) => [s, zichtbaar.has(s) ? semantiek.inhoud.blokken[s] : ""]),
    ) as SemantiekInhoud["blokken"];
    return NextResponse.json({ semantiek: { ...semantiek, inhoud: { bedrijven: semantiek.inhoud.bedrijven, blokken }, opgeslagenDoorNaam: null } });
  } catch (err) {
    return NextResponse.json({ fout: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
