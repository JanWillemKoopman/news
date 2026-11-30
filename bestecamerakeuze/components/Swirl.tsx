/**
 * De swirl, het beeldmerk van Van den Udenhout: drie bogen met ronde uiteinden.
 *
 * Geometrie en lijndikte komen uit `components/Swirl/preview.html` van het designsysteem
 * (viewBox -110 … 110, lijn 7). Regels uit dat systeem die hier gelden:
 * - altijd wit en zonder transparantie, dus alleen op navy, blauw of zand;
 * - helemaal binnen het vlak, nooit half over twee vlakken (de ouder moet hem dus niet
 *   afknippen);
 * - rotatie en lijndikte mogen per plek verschillen; hij staat stil, wordt niet geanimeerd.
 */
export default function Swirl({
  className,
  rotatie = 0,
  lijn = 7,
}: {
  className?: string;
  /** Graden; vrij te kiezen per plek. */
  rotatie?: number;
  /** Lijndikte in de eenheden van de viewBox (standaard 7 van 220). */
  lijn?: number;
}) {
  return (
    <svg viewBox="-110 -110 220 220" aria-hidden="true" className={className}>
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth={lijn}
        strokeLinecap="round"
        transform={`rotate(${rotatie})`}
      >
        <path d="M54.5 -83.9 A100 100 0 0 1 -51.5 85.7" />
        <path d="M-60 -37.9 A71 71 0 0 0 58.9 39.7" />
        <path d="M26.3 -39 A47 47 0 0 1 -23.9 40.5" />
      </g>
    </svg>
  );
}
