"use client";

import { useEffect, useRef } from "react";
import {
  BEWAAR_ELKE_MS,
  MIN_ACTIEVE_SECONDEN,
  NIEUW_BEZOEK_NA_MS,
  actieveMs,
  detailsVoor,
  zelfdeBezoek,
  type BezoekDetails,
} from "@/lib/activiteit/bezoek";

/**
 * Meet welke pagina en welk subtabblad de ingelogde gebruiker bekijkt, en hoe lang (zie
 * `lib/activiteit/bezoek.ts` voor de regels). Tekent niets; staat één keer in `AppShell`.
 *
 * Elke seconde een tik: telt de actieve tijd op en kijkt of de pagina of het subtabblad (in de URL)
 * veranderde. Een bezoek begint pas bij de eerste actieve seconde, en wordt elke minuut bewaard,
 * en meteen bij wisselen, wegklikken (tabblad naar de achtergrond) en sluiten (`keepalive`, zodat
 * het verzoek het sluiten van de pagina overleeft).
 */

type Lopend = {
  id: string;
  pagina: string;
  details: BezoekDetails;
  begonnenOp: number;
  laatstActief: number;
  actiefMs: number;
  /** Wat er al bewaard is, om dubbel versturen te voorkomen. */
  bewaard: { seconden: number; laatstActief: number } | null;
};

function nieuwId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  // Oudere browser: een versie-4-uuid uit Math.random volstaat voor een bezoek-id.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function bewaar(bezoek: Lopend): void {
  const seconden = Math.floor(bezoek.actiefMs / 1000);
  if (seconden < MIN_ACTIEVE_SECONDEN) return;
  if (bezoek.bewaard && bezoek.bewaard.seconden === seconden && bezoek.bewaard.laatstActief === bezoek.laatstActief) {
    return;
  }
  bezoek.bewaard = { seconden, laatstActief: bezoek.laatstActief };
  fetch("/api/activiteit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      id: bezoek.id,
      pagina: bezoek.pagina,
      details: bezoek.details,
      begonnenOp: new Date(bezoek.begonnenOp).toISOString(),
      laatstActiefOp: new Date(bezoek.laatstActief).toISOString(),
      actieveSeconden: seconden,
    }),
  }).catch(() => {
    // Een gemiste minuut is geen ramp; de volgende keer gaat de hele stand opnieuw mee.
    bezoek.bewaard = null;
  });
}

export default function BezoekMeter({ pagina }: { pagina: string }) {
  const paginaRef = useRef(pagina);
  paginaRef.current = pagina;

  useEffect(() => {
    let lopend: Lopend | null = null;
    let vorigeTik = Date.now();
    let laatsteInteractie = Date.now();
    let laatstBewaard = Date.now();

    function sluit() {
      if (lopend) bewaar(lopend);
      lopend = null;
    }

    function tik() {
      const nu = Date.now();
      const sinds = nu - vorigeTik;
      vorigeTik = nu;

      const huidig = { pagina: paginaRef.current, details: detailsVoor(paginaRef.current, window.location.search) };
      if (lopend && !zelfdeBezoek(lopend, huidig)) sluit();

      const ms = actieveMs(sinds, document.visibilityState === "visible", nu - laatsteInteractie);
      if (ms > 0) {
        // Terug na een half uur zonder actieve seconde: een nieuw bezoek, ook op dezelfde pagina.
        if (lopend && nu - lopend.laatstActief > NIEUW_BEZOEK_NA_MS) sluit();
        if (!lopend) {
          lopend = { id: nieuwId(), ...huidig, begonnenOp: nu - ms, laatstActief: nu, actiefMs: 0, bewaard: null };
        }
        lopend.actiefMs += ms;
        lopend.laatstActief = nu;
      }

      if (lopend && nu - laatstBewaard >= BEWAAR_ELKE_MS) {
        laatstBewaard = nu;
        bewaar(lopend);
      }
    }

    const interactie = () => {
      laatsteInteractie = Date.now();
    };
    const zichtbaarheid = () => {
      if (document.visibilityState === "visible") interactie();
      else if (lopend) bewaar(lopend);
    };
    const wegklikken = () => {
      if (lopend) bewaar(lopend);
    };

    const opties = { passive: true, capture: true } as const;
    const gebeurtenissen = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"] as const;
    for (const g of gebeurtenissen) document.addEventListener(g, interactie, opties);
    window.addEventListener("focus", interactie);
    document.addEventListener("visibilitychange", zichtbaarheid);
    window.addEventListener("pagehide", wegklikken);
    const klok = window.setInterval(tik, 1000);

    return () => {
      window.clearInterval(klok);
      for (const g of gebeurtenissen) document.removeEventListener(g, interactie, opties);
      window.removeEventListener("focus", interactie);
      document.removeEventListener("visibilitychange", zichtbaarheid);
      window.removeEventListener("pagehide", wegklikken);
      sluit();
    };
  }, []);

  return null;
}
