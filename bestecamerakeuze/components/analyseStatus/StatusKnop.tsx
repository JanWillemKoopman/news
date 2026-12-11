"use client";

/**
 * Knop Status rechtsboven op AI analyses (11 december 2026, op verzoek; alleen de eigenaar): opent de pagina Status met
 * grijze, groene en rode balletjes per automatische analyse. Zelfde vorm als de knop Taken verdeling ernaast.
 */
export default function StatusKnop({ onKlik }: { onKlik: () => void }) {
  return (
    <button
      type="button"
      onClick={onKlik}
      data-tip="Of de automatische analyses en de nachtelijke cijfers gelukt zijn"
      className="flex h-9 items-center gap-2 rounded-control border border-line bg-surface px-3 text-sm text-ink-muted transition-colors duration-[var(--duur-snel)] ease-merk hover:bg-card hover:text-ink"
    >
      <span aria-hidden="true" className="flex items-center gap-0.5">
        <span className="h-1.5 w-1.5 rounded-full bg-ink-faint/50" />
        <span className="h-1.5 w-1.5 rounded-full bg-positive" />
        <span className="h-1.5 w-1.5 rounded-full bg-negative" />
      </span>
      Status
    </button>
  );
}
