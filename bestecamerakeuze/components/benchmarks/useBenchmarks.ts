"use client";

import { useEffect, useState } from "react";
import type { BenchmarkRegel } from "@/lib/benchmarks/rekenen";
import { maakIndex, type BenchmarkIndex } from "@/lib/benchmarks/zoeken";

/**
 * De benchmarktabel, één keer per bezoek opgehaald (`GET /api/benchmarks`) en gedeeld door alle hovers. Null zolang hij
 * laadt of als ophalen mislukt: dan tonen de hovers gewoon geen benchmark.
 */
export interface Benchmarks {
  index: BenchmarkIndex;
  /** Bronnen waarvoor er minstens één regel is: alleen daar zegt "geen vergelijkbare …" iets. */
  bronnen: Set<string>;
}

let cache: Benchmarks | null = null;
let bezig: Promise<Benchmarks | null> | null = null;

function laad(): Promise<Benchmarks | null> {
  bezig ??= fetch("/api/benchmarks", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { regels?: BenchmarkRegel[] } | null) => {
      if (!d?.regels) return null;
      cache = { index: maakIndex(d.regels), bronnen: new Set(d.regels.map((r) => r.bron)) };
      return cache;
    })
    .catch(() => null);
  return bezig;
}

export function useBenchmarks(): Benchmarks | null {
  const [b, setB] = useState<Benchmarks | null>(cache);
  useEffect(() => {
    if (cache) return;
    let actief = true;
    laad().then((x) => {
      if (actief && x) setB(x);
    });
    return () => {
      actief = false;
    };
  }, []);
  return b;
}
