"use client";

import { useEffect, useRef, useState } from "react";
import Modal from "@/components/Modal";
import { AI_NAAM, MAX_VRAAG, legeChatLink, maakDossierLink, type DossierAi } from "@/lib/marketingAnalyse/dossier";
import { STANDAARD_SEMANTIEK } from "@/lib/marketingAnalyse/standaardSemantiek";
import type { MaAnalyse, MaSemantiek } from "@/lib/marketingAnalyse/types";
import { toonMelding } from "@/lib/meldingen";

/**
 * Plan §26: rechtsonder op de resultatenpagina van een Campagne analyse twee ronde knoppen,
 * ChatGPT en Claude. Een klik opent een venster waarin de collega een verdiepende vraag stelt;
 * "Naar ChatGPT/Claude" opent die AI in een nieuw tabblad met het campagnedossier en de vraag al in
 * het invoerveld (`?q=`). Verzenden doet de collega daar zelf. Past het dossier niet in de link,
 * dan gaat het naar het klembord en opent de AI leeg (één keer plakken).
 *
 * De werkwijze is het blok Verdieping van de semantic layer; die wordt opgehaald zodra het
 * venster opent, zodat de klik op de knop zelf synchroon blijft (anders blokkeert de browser het
 * nieuwe tabblad als pop-up).
 */
export default function VerdiepingKnoppen({ analyse, naam }: { analyse: MaAnalyse; naam: string }) {
  const [open, setOpen] = useState<DossierAi | null>(null);
  return (
    <>
      <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-2.5">
        {(["chatgpt", "claude"] as const).map((ai) => (
          <button
            key={ai}
            type="button"
            onClick={() => setOpen(ai)}
            aria-label={`Verdiepende vraag stellen aan ${AI_NAAM[ai]}`}
            data-tip={`Vraag het ${AI_NAAM[ai]}`}
            data-tip-plaats="links"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink shadow-dropdown transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink-faint"
          >
            {ai === "chatgpt" ? <IconChatGpt className="h-5 w-5" /> : <IconClaude className="h-5 w-5" />}
          </button>
        ))}
      </div>
      {open && <VraagVenster ai={open} analyse={analyse} naam={naam} onSluit={() => setOpen(null)} />}
    </>
  );
}

const VOORBEELDEN = [
  "Waarom is de CTR lager of hoger dan normaal?",
  "Welke advertentie of doelgroep presteert het best, en waarom?",
  "Waar in de funnel lekken de meeste bezoekers weg?",
];

function VraagVenster({ ai, analyse, naam, onSluit }: { ai: DossierAi; analyse: MaAnalyse; naam: string; onSluit: () => void }) {
  const [vraag, setVraag] = useState("");
  const [verdieping, setVerdieping] = useState<string | null>(null);
  const veld = useRef<HTMLTextAreaElement>(null);
  const naamAi = AI_NAAM[ai];

  useEffect(() => {
    veld.current?.focus();
    let actief = true;
    fetch("/api/marketing-analyse/semantiek")
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { semantiek?: MaSemantiek };
        if (!res.ok || !data.semantiek) throw new Error();
        return data.semantiek.inhoud.blokken.verdieping;
      })
      // Lukt het ophalen niet, dan de standaard werkwijze uit de code, zodat de knop blijft werken.
      .catch(() => STANDAARD_SEMANTIEK.blokken.verdieping)
      .then((tekst) => actief && setVerdieping(tekst || STANDAARD_SEMANTIEK.blokken.verdieping));
    return () => {
      actief = false;
    };
  }, []);

  const klaar = verdieping !== null && vraag.trim().length > 0;

  function verstuur() {
    if (!klaar || verdieping === null) return;
    const u = maakDossierLink(ai, { analyse, naam, verdieping, vraag });
    if (u.past && u.link) {
      window.open(u.link, "_blank", "noopener");
      toonMelding({
        titel: `${naamAi} is geopend`,
        regel: u.ingekort ? "Druk daar op verzenden. Het dossier is ingekort; de rest staat in de Dataverantwoording." : "Druk daar op verzenden.",
      });
    } else {
      // Te lang voor de link: via het klembord.
      void navigator.clipboard?.writeText(u.tekst).catch(() => undefined);
      window.open(legeChatLink(ai), "_blank", "noopener");
      toonMelding({ titel: "Dossier en vraag gekopieerd", regel: `Plak in ${naamAi} met Ctrl+V (Cmd+V) en druk op verzenden.` });
    }
    onSluit();
  }

  return (
    <Modal title={`Verdiepende vraag aan ${naamAi}`} onClose={onSluit}>
      <form
        className="flex flex-col gap-4 px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          verstuur();
        }}
      >
        <p className="text-sm text-ink-muted">
          Stel een vraag over <span className="font-medium text-ink">{naam}</span> die de analyse niet beantwoordt. {naamAi} opent in een
          nieuw tabblad met het dossier van deze campagne (versie {analyse.versie}) en je vraag; daar druk je op verzenden.
        </p>
        <div className="flex flex-col gap-2">
          <textarea
            ref={veld}
            value={vraag}
            onChange={(e) => setVraag(e.target.value.slice(0, MAX_VRAAG))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                verstuur();
              }
            }}
            aria-label="Je vraag"
            placeholder="Bijvoorbeeld: waarom is de CTR van de stories-advertenties lager dan die van de feed?"
            rows={4}
            className="w-full resize-y rounded-card border border-line bg-surface-tint px-4 py-3 text-sm text-ink outline-none focus:border-primary"
          />
          <div className="flex flex-wrap gap-1.5">
            {VOORBEELDEN.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setVraag(v);
                  veld.current?.focus();
                }}
                className="rounded-button border border-line px-2.5 py-1 text-meta text-ink-muted transition-colors hover:border-ink-faint hover:text-ink"
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <p className="text-meta text-ink-faint">
          Gebruik je zakelijke account, en zet in je Windsor-koppeling de schrijfacties uit: {naamAi} mag alleen lezen.
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onSluit}
            className="rounded-button border border-line px-4 py-2 text-sm font-medium text-ink-muted transition-colors hover:border-ink-faint hover:text-ink"
          >
            Annuleren
          </button>
          <button
            type="submit"
            disabled={!klaar}
            className="rounded-button bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-dark disabled:opacity-50"
          >
            Naar {naamAi}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Eenvoudige lijnversie van het ChatGPT-teken, in currentColor (geen officieel logo). */
function IconChatGpt(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" aria-hidden="true" {...props}>
      {[0, 60, 120, 180, 240, 300].map((hoek) => (
        <path key={hoek} transform={`rotate(${hoek} 12 12)`} d="M12 3.2c2.3 0 4 1.7 4 3.9v4.4L12 13.8l-4-2.3V7.1c0-2.2 1.7-3.9 4-3.9z" />
      ))}
    </svg>
  );
}

/** Eenvoudige versie van het Claude-teken (een ster met stralen), in currentColor (geen officieel logo). */
function IconClaude(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" {...props}>
      {[0, 30, 60, 90, 120, 150].map((hoek) => (
        <line key={hoek} x1="12" y1="3.5" x2="12" y2="20.5" transform={`rotate(${hoek} 12 12)`} />
      ))}
    </svg>
  );
}
