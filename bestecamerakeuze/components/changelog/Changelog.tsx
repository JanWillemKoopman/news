"use client";

import { useEffect, useState } from "react";
import { IconTrash } from "@/components/icons";
import type { ChangelogRegel } from "@/lib/changelog";

function vandaag(): string {
  // Lokale datum (niet UTC), want de eigenaar werkt op Nederlandse tijd.
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function toonDatum(iso: string): string {
  const [j, m, d] = iso.split("-");
  return `${d}-${m}-${j}`;
}

/** Simpele tabel: kolom 1 datum, kolom 2 wat er veranderd is. Iedereen leest mee; alleen de beheerder voegt toe of verwijdert. */
export default function Changelog({ ingelogd, magBewerken }: { ingelogd: boolean; magBewerken: boolean }) {
  const [regels, setRegels] = useState<ChangelogRegel[] | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [datum, setDatum] = useState(vandaag);
  const [tekst, setTekst] = useState("");
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!ingelogd) return;
    let actueel = true;
    fetch("/api/changelog", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.fout ?? "Kon de changelog niet ophalen.");
        if (actueel) setRegels(j.regels);
      })
      .catch((e) => actueel && setFout(e instanceof Error ? e.message : "Kon de changelog niet ophalen."));
    return () => {
      actueel = false;
    };
  }, [ingelogd]);

  async function voegToe(e: React.FormEvent) {
    e.preventDefault();
    if (!tekst.trim() || bezig) return;
    setBezig(true);
    setFout(null);
    try {
      const r = await fetch("/api/changelog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datum, wijziging: tekst }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.fout ?? "Kon de regel niet opslaan.");
      setRegels((eerder) =>
        [j.regel as ChangelogRegel, ...(eerder ?? [])].sort((a, b) => b.datum.localeCompare(a.datum)),
      );
      setTekst("");
    } catch (err) {
      setFout(err instanceof Error ? err.message : "Kon de regel niet opslaan.");
    } finally {
      setBezig(false);
    }
  }

  async function verwijder(id: string) {
    if (!window.confirm("Deze regel verwijderen?")) return;
    setFout(null);
    try {
      const r = await fetch(`/api/changelog/${id}`, { method: "DELETE" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).fout ?? "Kon de regel niet verwijderen.");
      setRegels((eerder) => (eerder ?? []).filter((x) => x.id !== id));
    } catch (err) {
      setFout(err instanceof Error ? err.message : "Kon de regel niet verwijderen.");
    }
  }

  return (
    <div className="max-w-4xl">
      {fout && (
        <p className="mb-4 rounded-card border border-orange bg-card px-3 py-2 text-sm text-orange-dark">{fout}</p>
      )}
      <div className="overflow-hidden rounded-panel border border-line bg-card">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-surface text-left text-label text-ink-muted">
              <th className="w-44 border-b border-line px-4 py-3 font-medium">Datum</th>
              <th className="border-b border-line px-4 py-3 font-medium">Wat is er veranderd</th>
              {magBewerken && <th className="w-12 border-b border-line px-2 py-3" aria-label="Verwijderen" />}
            </tr>
          </thead>
          <tbody>
            {magBewerken && (
            <tr>
              <td className="border-b border-line-soft px-4 py-3 align-top">
                <input
                  type="date"
                  value={datum}
                  onChange={(e) => setDatum(e.target.value)}
                  aria-label="Datum"
                  className="w-full rounded-control border border-line bg-card px-2 py-1.5 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </td>
              <td className="border-b border-line-soft px-4 py-3 align-top" colSpan={2}>
                <form onSubmit={voegToe} className="flex items-start gap-2">
                  <textarea
                    value={tekst}
                    onChange={(e) => setTekst(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) voegToe(e);
                    }}
                    rows={2}
                    placeholder="Beschrijf de wijziging…"
                    aria-label="Wat is er veranderd"
                    className="min-h-[2.5rem] w-full resize-y rounded-control border border-line bg-card px-3 py-1.5 text-sm text-ink placeholder:text-ink-faint focus:border-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!tekst.trim() || bezig}
                    className="shrink-0 rounded-button bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Toevoegen
                  </button>
                </form>
              </td>
            </tr>
            )}
            {regels === null && !fout && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-ink-faint">
                  Laden…
                </td>
              </tr>
            )}
            {regels?.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-ink-faint">
                  Nog geen regels.
                </td>
              </tr>
            )}
            {regels?.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap border-b border-line-soft px-4 py-3 align-top text-ink-muted">
                  {toonDatum(r.datum)}
                </td>
                <td className="whitespace-pre-wrap border-b border-line-soft px-4 py-3 align-top text-ink">
                  {r.wijziging}
                </td>
                {magBewerken && (
                <td className="border-b border-line-soft px-2 py-3 align-top">
                  <button
                    type="button"
                    onClick={() => verwijder(r.id)}
                    aria-label="Regel verwijderen"
                    data-tip="Verwijderen"
                    className="rounded-control p-1.5 text-ink-faint transition-colors hover:bg-surface hover:text-ink"
                  >
                    <IconTrash className="h-4 w-4" />
                  </button>
                </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
