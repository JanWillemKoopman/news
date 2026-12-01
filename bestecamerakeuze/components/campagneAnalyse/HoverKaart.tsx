"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

const BREEDTE = 320;
const RAND = 12;
const OPEN_VERTRAGING_MS = 120;

/**
 * Een kaartje met meer uitleg bij een cijfer, dat opent als de muis erboven staat (of de toets-
 * focus erop ligt). Het kaartje staat in een portal op `<body>` met een vaste positie, niet in de
 * cel zelf: de tabel scrolt horizontaal (`overflow-x-auto`), en daarin zou een kaartje worden
 * afgesneden — dezelfde reden als bij `Modal` en `Drawer`. Het gaat onder het cijfer open en klapt
 * naar boven als er onder geen ruimte is. Een korte vertraging voorkomt geflikker als de muis over
 * meerdere cellen heen gaat.
 */
export default function HoverKaart({
  titel,
  kaart,
  children,
  className = "",
  focusbaar = true,
  style,
}: {
  titel: string;
  kaart: ReactNode;
  children: ReactNode;
  className?: string;
  /**
   * Zelf een tabstop. Uit als het kaartje om een link heen staat: dan opent het als de link de focus
   * krijgt (focus borrelt op), zonder een tweede tabstop voor hetzelfde.
   */
  focusbaar?: boolean;
  style?: CSSProperties;
}) {
  const anker = useRef<HTMLDivElement>(null);
  const kaartRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  const sluit = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
    setPos(null);
  }, []);

  const plan = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), OPEN_VERTRAGING_MS);
  }, []);

  // Positie bepalen zodra het kaartje er is, zodat we zijn hoogte kennen (onder of boven het anker).
  useLayoutEffect(() => {
    if (!open || !anker.current || !kaartRef.current) return;
    const r = anker.current.getBoundingClientRect();
    const hoogte = kaartRef.current.offsetHeight;
    const links = Math.min(Math.max(r.left, RAND), window.innerWidth - BREEDTE - RAND);
    const onder = r.bottom + 8;
    const pastOnder = onder + hoogte <= window.innerHeight - RAND;
    const pastBoven = r.top - 8 - hoogte >= RAND;
    if (pastOnder || !pastBoven) {
      if (pastOnder) return setPos({ left: links, top: onder });
      // Past hij onder noch boven (een lange uitsplitsing), dan naast het anker, verticaal binnen het scherm.
      const rechts = r.right + 8;
      const naast = rechts + BREEDTE <= window.innerWidth - RAND ? rechts : Math.max(RAND, r.left - 8 - BREEDTE);
      return setPos({ left: naast, top: Math.max(RAND, Math.min(r.top, window.innerHeight - RAND - hoogte)) });
    }
    setPos({ left: links, top: r.top - 8 - hoogte });
  }, [open]);

  // Scrollen of van grootte veranderen: het anker verschuift, dus sluiten we het kaartje.
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", sluit, true);
    window.addEventListener("resize", sluit);
    return () => {
      window.removeEventListener("scroll", sluit, true);
      window.removeEventListener("resize", sluit);
    };
  }, [open, sluit]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <div
      ref={anker}
      style={style}
      tabIndex={focusbaar ? 0 : undefined}
      role={focusbaar ? "group" : undefined}
      aria-label={focusbaar ? titel : undefined}
      onMouseEnter={plan}
      onMouseLeave={sluit}
      onFocus={plan}
      onBlur={sluit}
      onKeyDown={(e) => e.key === "Escape" && sluit()}
      className={`cursor-default rounded-control outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      {children}
      {open &&
        createPortal(
          <div
            ref={kaartRef}
            role="tooltip"
            style={{ width: BREEDTE, left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}
            className="pointer-events-none fixed z-50 rounded-card border border-line bg-card p-4 shadow-dropdown"
          >
            <p className="label-theme mb-2.5 text-label text-ink-faint">{titel}</p>
            {kaart}
          </div>,
          document.body,
        )}
    </div>
  );
}
