"use client";

import { useCallback, useEffect, useState } from "react";
import type { TaakVerdelingData } from "@/lib/taakverdeling/opslag";

/**
 * De taken verdeling uit `/api/taakverdeling`, gedeeld door de pagina Taken verdeling en de takenlijst. Eén keer per
 * pagina-load opgehaald en in het geheugen gehouden; elke wijziging op de pagina zet de nieuwe stand voor iedereen in
 * dit tabblad (ook de takenlijst) via een event.
 */

let cache: TaakVerdelingData | null = null;
let bezig: Promise<TaakVerdelingData> | null = null;
const EVENT = "taakverdeling-gewijzigd";

async function laad(): Promise<TaakVerdelingData> {
  const res = await fetch("/api/taakverdeling", { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as TaakVerdelingData & { fout?: string };
  if (!res.ok) throw new Error(data.fout ?? "Kon de taken verdeling niet ophalen.");
  return { regels: data.regels ?? [], personen: data.personen ?? [] };
}

export function zetTaakVerdeling(data: TaakVerdelingData) {
  cache = data;
  window.dispatchEvent(new CustomEvent<TaakVerdelingData>(EVENT, { detail: data }));
}

export function useTaakVerdeling(): { data: TaakVerdelingData | null; fout: string | null; herlaad: () => void } {
  const [data, setData] = useState<TaakVerdelingData | null>(cache);
  const [fout, setFout] = useState<string | null>(null);

  const herlaad = useCallback(() => {
    bezig ??= laad().finally(() => {
      bezig = null;
    });
    bezig
      .then((d) => {
        zetTaakVerdeling(d);
        setFout(null);
      })
      .catch((e) => setFout(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    const luister = (e: Event) => setData((e as CustomEvent<TaakVerdelingData>).detail);
    window.addEventListener(EVENT, luister);
    if (!cache) herlaad();
    return () => window.removeEventListener(EVENT, luister);
  }, [herlaad]);

  return { data, fout, herlaad };
}
