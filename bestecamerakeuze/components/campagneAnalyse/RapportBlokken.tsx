"use client";

import { IconArrowRight } from "@/components/icons";
import { navigeerIntern } from "@/lib/interneNavigatie";
import { rapportBlokken, type RapportBlokStand, type RapportIcoon } from "@/lib/campagneAnalyseRapporten";
import type { MaOpzet, MaOverzichtRegel } from "@/lib/marketingAnalyse/types";

/**
 * Vijf blokken naast elkaar boven de tabel op Campagne analyse (1 december 2026, op verzoek): de
 * maatwerk rapportages, zonder cijfers. Titel, de periode van de laatste analyse en "Naar analyse".
 * Een blok zonder analyse staat er wel, zonder link, met "Binnenkort beschikbaar" in de inktkleur. Los van de
 * filters: de blokken gaan niet over de campagnes in de tabel. Welke opzet bij welk blok hoort en hoe
 * de periode wordt bepaald: `lib/campagneAnalyseRapporten.ts`.
 */
export default function RapportBlokken({
  regels,
  opzetten,
}: {
  regels: readonly MaOverzichtRegel[];
  opzetten: readonly MaOpzet[];
}) {
  const blokken = rapportBlokken(regels, opzetten);
  return (
    <div className="grid grid-cols-5 gap-4">
      {blokken.map((b) => {
        if (b.delenStand.length > 0) return <GedeeldBlok key={b.sleutel} b={b} />;
        const inhoud = (
          <>
            <Illustratie soort={b.icoon} />
            <Overloop />
            <span className="relative text-base font-semibold leading-snug text-ink">{b.titel}</span>
            {b.href ? (
              <>
                <span className="relative mt-1 text-sm text-ink-muted">{b.label}</span>
                <span className="relative mt-auto inline-flex items-center gap-1.5 pt-4 text-meta font-medium text-ink-faint">
                  {b.vasteLink ? "Bekijk KPI's" : "Naar analyse"}
                  <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-[var(--duur-snel)] ease-merk group-hover:translate-x-0.5" />
                </span>
              </>
            ) : (
              // Op verzoek (2 december 2026) in de inktkleur zoals de titel: het oranje viel te veel op.
              <span className="relative mt-1 text-sm text-ink">Binnenkort beschikbaar</span>
            )}
          </>
        );
        const vorm =
          "group relative flex min-h-[156px] flex-col overflow-hidden rounded-card border border-line bg-card px-5 py-4 shadow-subtle";
        if (!b.href) {
          return (
            <div key={b.sleutel} className={vorm}>
              {inhoud}
            </div>
          );
        }
        const href = b.href;
        return (
          <a
            key={b.sleutel}
            href={href}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              // Zonder herladen, net als de rijen in de tabel (lib/interneNavigatie.ts).
              navigeerIntern(href);
            }}
            className={`${vorm} transition-colors duration-[var(--duur-snel)] ease-merk hover:border-ink`}
          >
            {inhoud}
          </a>
        );
      })}
    </div>
  );
}

/** Klik zonder herladen, net als de rijen in de tabel (lib/interneNavigatie.ts); met Cmd/Ctrl gewoon een nieuw tabblad. */
function klikIntern(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  navigeerIntern(href);
}

/**
 * Een blok in twee helften (8 december 2026, op verzoek): HRM met links HRM VDU en rechts HRM PGZ, elk met een eigen
 * titel, periode en link, gescheiden door een haarlijn. De tekening loopt over het hele blok; omdat er ook rechts
 * tekst staat, ligt er een gelijkmatige laag in de kaartkleur over in plaats van het verloop van links naar rechts.
 */
function GedeeldBlok({ b }: { b: RapportBlokStand }) {
  return (
    <div className="group relative flex min-h-[156px] overflow-hidden rounded-card border border-line bg-card shadow-subtle transition-colors duration-[var(--duur-snel)] ease-merk has-[a:hover]:border-ink">
      <Illustratie soort={b.icoon} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background:color-mix(in_srgb,var(--color-card)_80%,transparent)]"
      />
      {b.delenStand.map((d, i) => {
        const inhoud = (
          <>
            <span className="relative text-base font-semibold leading-snug text-ink">{d.titel}</span>
            {d.href ? (
              <>
                <span className="relative mt-1 text-sm text-ink-muted">{d.label}</span>
                <span className="relative mt-auto inline-flex items-center gap-1.5 pt-4 text-meta font-medium text-ink-faint transition-colors duration-[var(--duur-snel)] ease-merk group-hover/deel:text-ink">
                  Naar analyse
                  <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-[var(--duur-snel)] ease-merk group-hover/deel:translate-x-0.5" />
                </span>
              </>
            ) : (
              <span className="relative mt-1 text-sm text-ink">Binnenkort beschikbaar</span>
            )}
          </>
        );
        const vorm = `group/deel relative flex min-w-0 flex-1 flex-col px-5 py-4 ${i > 0 ? "border-l border-line" : ""}`;
        if (!d.href) {
          return (
            <div key={d.sleutel} className={vorm}>
              {inhoud}
            </div>
          );
        }
        const href = d.href;
        return (
          <a key={d.sleutel} href={href} onClick={(e) => klikIntern(e, href)} className={vorm} aria-label={`${d.titel}: ${d.label ?? ""}`}>
            {inhoud}
          </a>
        );
      })}
    </div>
  );
}

/**
 * Een gedetailleerde lijntekening over het hele blok (opzet 1 december 2026, "rijker en luxer"): fijne
 * haarlijnen in de inktkleur (`currentColor`), zodat hij met elk theme meewisselt. Links ligt er wit over
 * (`Overloop`: van wit naar doorzichtig), zodat de tekst altijd leesbaar blijft; bij hover wordt hij iets duidelijker, zonder beweging.
 */
function Illustratie({ soort }: { soort: RapportIcoon }) {
  return (
    <svg
      viewBox="0 0 240 160"
      preserveAspectRatio="xMaxYMid meet"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute -right-3 top-1/2 h-[calc(150%+3rem)] w-[150%] -translate-y-1/2 text-ink opacity-[0.45] transition-opacity duration-[var(--duur)] ease-merk group-hover:opacity-[0.6] [&_*]:[vector-effect:non-scaling-stroke]"
    >
      {soort === "kwartaal" && <Kwartaal />}
      {soort === "maand" && <Maand />}
      {soort === "hrm" && <Mensen />}
      {soort === "email" && <Post />}
      {soort === "seo" && <Wereld />}
    </svg>
  );
}

/**
 * Over de tekening: van links de kaartkleur (wit) naar rechts volledig doorzichtig, zodat de tekst op een
 * rustig vlak staat en de tekening rechts helemaal te zien is (op verzoek, 1 december 2026). In de
 * kaartkleur, dus ook in de donkere themes klopt hij.
 */
function Overloop() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 [background:linear-gradient(to_right,var(--color-card)_34%,color-mix(in_srgb,var(--color-card)_75%,transparent)_54%,transparent_84%)]"
    />
  );
}

const rond = (n: number) => n.toFixed(1);

/** Een wijzerplaat in vier kwartalen, met minuutstreepjes en het derde kwartaal uitgelicht. */
function Kwartaal() {
  const cx = 168;
  const cy = 82;
  const punt = (graden: number, r: number) => {
    const a = ((graden - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const streepjes = Array.from({ length: 60 }, (_, i) => {
    const [x1, y1] = punt(i * 6, 72);
    const [x2, y2] = punt(i * 6, i % 5 === 0 ? 64 : 68);
    return `M${rond(x1)} ${rond(y1)}L${rond(x2)} ${rond(y2)}`;
  }).join("");
  const boog = (van: number, tot: number, r: number) => {
    const [x1, y1] = punt(van, r);
    const [x2, y2] = punt(tot, r);
    return `M${rond(x1)} ${rond(y1)}A${r} ${r} 0 0 1 ${rond(x2)} ${rond(y2)}`;
  };
  const arcering = Array.from({ length: 16 }, (_, i) => {
    const g = 182 + i * 5.6;
    const [x1, y1] = punt(g, 46);
    const [x2, y2] = punt(g, 56);
    return `M${rond(x1)} ${rond(y1)}L${rond(x2)} ${rond(y2)}`;
  }).join("");
  const [hx, hy] = punt(225, 40);
  return (
    <g>
      <circle cx={cx} cy={cy} r={76} />
      <circle cx={cx} cy={cy} r={72} />
      <path d={streepjes} />
      <circle cx={cx} cy={cy} r={58} />
      <circle cx={cx} cy={cy} r={44} />
      <circle cx={cx} cy={cy} r={28} strokeDasharray="1.5 3" />
      {[0, 90, 180, 270].map((g) => {
        const [x1, y1] = punt(g, 28);
        const [x2, y2] = punt(g, 58);
        return <path key={g} d={`M${rond(x1)} ${rond(y1)}L${rond(x2)} ${rond(y2)}`} />;
      })}
      <path d={arcering} />
      <path d={boog(180, 270, 51)} strokeWidth={3} />
      {(["Q1", "Q2", "Q3", "Q4"] as const).map((q, i) => {
        const [x, y] = punt(45 + i * 90, 36);
        return (
          <text key={q} x={x} y={y + 2.5} textAnchor="middle" fontSize={7} fill="currentColor" stroke="none" letterSpacing={0.5}>
            {q}
          </text>
        );
      })}
      <path d={`M${cx} ${cy}L${rond(hx)} ${rond(hy)}`} strokeWidth={2} />
      <circle cx={cx} cy={cy} r={3} />
    </g>
  );
}

/** Een maandkalender: een blad met ringen, het raster met dagen, één week en één dag uitgelicht. */
function Maand() {
  const x0 = 82;
  const y0 = 40;
  const b = 146 / 7;
  const h = 19;
  const dagen: { x: number; y: number; d: number }[] = [];
  for (let d = 1; d <= 30; d++) {
    const i = d + 1; // de maand begint op woensdag
    dagen.push({ x: x0 + (i % 7) * b + b / 2, y: y0 + 14 + Math.floor(i / 7) * h + h / 2, d });
  }
  return (
    <g>
      <rect x={x0 + 8} y={y0 - 26} width={146} height={128} rx={8} />
      <rect x={x0 + 4} y={y0 - 22} width={146} height={128} rx={8} />
      <rect x={x0} y={y0 - 18} width={146} height={128} rx={8} />
      <path d={`M${x0} ${y0 + 14}h146`} />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i}>
          <rect x={x0 + 16 + i * 23} y={y0 - 25} width={5} height={14} rx={2.5} />
        </g>
      ))}
      <path d={`M${x0 + 12} ${y0 + 2}h44M${x0 + 12} ${y0 + 8}h24`} />
      {["m", "d", "w", "d", "v", "z", "z"].map((l, i) => (
        <text key={i} x={x0 + i * b + b / 2} y={y0 + 10} textAnchor="middle" fontSize={5.5} fill="currentColor" stroke="none">
          {l}
        </text>
      ))}
      {Array.from({ length: 4 }, (_, r) => (
        <path key={r} d={`M${x0} ${y0 + 14 + (r + 1) * h}h146`} strokeDasharray="1 2.5" />
      ))}
      {dagen.map((d) => (
        <text key={d.d} x={d.x} y={d.y + 2} textAnchor="middle" fontSize={6} fill="currentColor" stroke="none">
          {d.d}
        </text>
      ))}
      <rect x={x0 + 3} y={y0 + 14 + 2 * h + 2} width={140} height={h - 4} rx={4} strokeWidth={1.5} />
      <circle cx={x0 + 4 * b + b / 2} cy={y0 + 14 + 4 * h + h / 2} r={7.5} strokeWidth={1.5} />
      <path d={`M${x0 + 146} ${y0 + 92}l-14 18h14z`} />
    </g>
  );
}

/** Drie mensen met een badge, verbonden in een organogram. */
function Mensen() {
  const persoon = (x: number, y: number, s: number) => (
    <g>
      <circle cx={x} cy={y} r={11 * s} />
      <path
        d={`M${rond(x - 24 * s)} ${rond(y + 44 * s)}v-6c0-${rond(12 * s)} ${rond(10 * s)}-${rond(20 * s)} ${rond(24 * s)}-${rond(20 * s)}s${rond(24 * s)} ${rond(8 * s)} ${rond(24 * s)} ${rond(20 * s)}v6`}
      />
      <path d={`M${rond(x - 7 * s)} ${rond(y + 18 * s)}l${rond(7 * s)} ${rond(10 * s)}l${rond(7 * s)}-${rond(10 * s)}`} />
    </g>
  );
  return (
    <g>
      <rect x={138} y={10} width={44} height={18} rx={4} />
      <path d="M146 17h28M146 22h16" />
      <path d="M160 28v12M110 40h110M110 40v10M160 40v6M220 40v10" strokeDasharray="1.5 2.5" />
      <circle cx={110} cy={40} r={2} />
      <circle cx={160} cy={40} r={2} />
      <circle cx={220} cy={40} r={2} />
      {persoon(110, 66, 0.85)}
      {persoon(220, 66, 0.85)}
      {persoon(160, 70, 1.1)}
      <rect x={150} y={112} width={20} height={26} rx={3} />
      <path d="M154 120h12M154 125h12M154 130h8" />
      <circle cx={160} cy={116} r={1.5} />
      <path d="M90 150h150" />
      <path d="M100 150v-4M130 150v-4M190 150v-4M230 150v-4" />
    </g>
  );
}

/** Een open envelop met een brief, en twee kleinere enveloppen die wegvliegen. */
function Post() {
  return (
    <g>
      <path d="M100 74l58-40 58 40" />
      <rect x={112} y={30} width={92} height={70} rx={3} />
      <path d="M122 44h52M122 52h72M122 60h64M122 68h70M122 76h40" />
      <rect x={176} y={40} width={18} height={14} rx={2} />
      <path d="M100 74v68h116V74" />
      <path d="M100 74l58 42 58-42" />
      <path d="M100 142l44-34M216 142l-44-34" />
      <g>
        <rect x={60} y={22} width={30} height={20} rx={2} />
        <path d="M61 23l14 10 14-10" />
      </g>
      <g>
        <rect x={34} y={58} width={22} height={15} rx={2} />
        <path d="M35 59l10 7 10-7" />
      </g>
      <path d="M92 32c10-6 18-4 22 2M58 64c10 10 24 14 40 12" strokeDasharray="1.5 3" />
      <circle cx={226} cy={28} r={8} />
      <path d="M223 28h6M226 25v6" />
    </g>
  );
}

/** Een wereldbol met lengte- en breedtegraden, een vergrootglas, een zoekbalk en twee sterretjes (AI). */
function Wereld() {
  const cx = 176;
  const cy = 90;
  const r = 56;
  const ster = (x: number, y: number, s: number) =>
    `M${x} ${y - s}C${x} ${y - s / 4} ${x + s / 4} ${y} ${x + s} ${y}C${x + s / 4} ${y} ${x} ${y + s / 4} ${x} ${y + s}C${x} ${y + s / 4} ${x - s / 4} ${y} ${x - s} ${y}C${x - s / 4} ${y} ${x} ${y - s / 4} ${x} ${y - s}Z`;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} />
      {[0.25, 0.55, 0.82].map((f) => (
        <ellipse key={f} cx={cx} cy={cy} rx={r * f} ry={r} />
      ))}
      {[-0.66, -0.33, 0, 0.33, 0.66].map((f) => {
        const y = cy + f * r;
        const w = Math.sqrt(1 - f * f) * r;
        return <path key={f} d={`M${rond(cx - w)} ${rond(y)}H${rond(cx + w)}`} />;
      })}
      <circle cx={cx} cy={cy} r={r + 8} strokeDasharray="1.5 3.5" />
      <circle cx={118} cy={98} r={26} strokeWidth={1.5} />
      <circle cx={118} cy={98} r={21} />
      <path d="M99 117l-20 20" strokeWidth={4} />
      <rect x={96} y={10} width={136} height={18} rx={9} />
      <circle cx={108} cy={19} r={4} />
      <path d="M111 22l3 3M120 19h54" />
      <path d={ster(84, 52, 7)} />
      <path d={ster(232, 150, 5)} />
      <path d={ster(98, 70, 3.5)} />
    </g>
  );
}
