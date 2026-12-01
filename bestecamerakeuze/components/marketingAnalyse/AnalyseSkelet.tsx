import { SkeletBalk } from "@/components/Skelet";

/**
 * Laadskelet in de vorm van de resultatenpagina (1 december 2026): links de stappen, rechts het
 * conclusieblok en een rij kerncijfers. Staat er alleen zolang de analyse nog niet binnen is (meestal
 * is hij al vooraf opgehaald, zie lib/marketingAnalyse/cache.ts), en vervangt het overzicht met de
 * knoppen dat daar vroeger heel even verscheen.
 */
export function AnalyseSkelet() {
  return (
    <div role="status" aria-label="Analyse laden" className="flex flex-col gap-3">
      <div className="-mt-2 flex h-12 items-center">
        <SkeletBalk className="h-5 w-20" />
      </div>
      <div className="grid grid-cols-[272px_minmax(0,1fr)] items-start gap-6">
        <div className="flex flex-col gap-3 rounded-panel border border-line bg-card p-5">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <SkeletBalk className="h-6 w-6 rounded-full" />
              <SkeletBalk className={`h-3.5 ${i % 2 ? "w-28" : "w-36"}`} />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-card p-6">
            <SkeletBalk className="h-3 w-32" />
            <SkeletBalk className="h-7 w-2/3" />
            <SkeletBalk className="h-3.5 w-full" />
            <SkeletBalk className="h-3.5 w-11/12" />
            <SkeletBalk className="h-3.5 w-3/5" />
          </div>
          <div className="grid grid-cols-4 gap-5">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-panel border border-line bg-card p-5">
                <SkeletBalk className="h-3 w-24" />
                <SkeletBalk className="h-6 w-20" />
                <SkeletBalk className="h-3 w-32" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
