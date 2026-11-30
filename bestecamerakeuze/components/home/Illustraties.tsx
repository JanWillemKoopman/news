/**
 * Isometrische lijntekeningen voor de tegels in de sidebar, in de stijl van
 * technische "FIG"-illustraties: dunne lijnen, geen kleur, vlakken in de kaartkleur zodat
 * wat erachter ligt wegvalt. Daardoor wisselen ze vanzelf mee met elk theme (ook de
 * donkere): lijn = `currentColor` (inkt), vlak = `--color-card`.
 *
 * De beweging bij hover staat in globals.css (`.iso-blok`, `.iso-beweeg`): een groep krijgt
 * een verschuiving mee via `--dx`/`--dy` (en eventueel `--vertraging`) en schuift pas als
 * de muis boven de tegel staat. Bewust klein — een paar pixels — en uit bij
 * `prefers-reduced-motion`.
 */

type Punt = [number, number];

/** Isometrische projectie: x loopt rechtsomlaag, y linksomlaag, z omhoog. */
function maakProjectie(cx: number, cy: number, schaal: number) {
  return (x: number, y: number, z: number): Punt => [
    cx + (x - y) * 0.866 * schaal,
    cy + (x + y) * 0.5 * schaal - z * schaal,
  ];
}

type Projectie = ReturnType<typeof maakProjectie>;

const pts = (p: Punt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Een blok met zijn drie zichtbare vlakken (boven, rechtsvoor, linksvoor). */
function Blok({
  p,
  x,
  y,
  z,
  b,
  d,
  h,
}: {
  p: Projectie;
  x: number;
  y: number;
  z: number;
  b: number;
  d: number;
  h: number;
}) {
  const boven = [p(x, y, z + h), p(x + b, y, z + h), p(x + b, y + d, z + h), p(x, y + d, z + h)];
  const rechts = [p(x + b, y, z), p(x + b, y + d, z), p(x + b, y + d, z + h), p(x + b, y, z + h)];
  const links = [p(x, y + d, z), p(x + b, y + d, z), p(x + b, y + d, z + h), p(x, y + d, z + h)];
  return (
    <g>
      <polygon points={pts(rechts)} />
      <polygon points={pts(links)} />
      <polygon points={pts(boven)} />
    </g>
  );
}

/** Schuif een groep bij hover; dx/dy in px. */
function beweeg(dx: number, dy: number, vertragingMs = 0): React.CSSProperties {
  return {
    ["--dx" as string]: `${dx.toFixed(1)}px`,
    ["--dy" as string]: `${dy.toFixed(1)}px`,
    ["--vertraging" as string]: `${vertragingMs}ms`,
  };
}

/**
 * `viewBox` is per tekening strak om de lijnen gelegd (met wat ruimte boven voor de
 * hover-beweging), zodat elke illustratie zijn vlak zo goed mogelijk vult.
 */
function Tekening({
  children,
  label,
  viewBox,
}: {
  children: React.ReactNode;
  label: string;
  viewBox: string;
}) {
  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={label}
      className="h-full w-full text-ink"
      fill="var(--color-card)"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g className="iso-lijnen">{children}</g>
    </svg>
  );
}

/**
 * Een auto in zijaanzicht op het voorvlak van een billboard. `f` zet een punt (u, v) op dat
 * vlak om naar tekenpunten; de linkerkant van de auto staat op u0 en de weg op v0, `k` is de
 * schaal. Gebruikt door `CampagneAnalyseIllustratie`.
 */
function ZijAuto({
  f,
  u0,
  v0,
  k,
}: {
  f: (u: number, v: number) => Punt;
  u0: number;
  v0: number;
  k: number;
}) {
  const auto = (pnt: [number, number][]) => pts(pnt.map(([u, v]) => f(u0 + u * k, v0 + v * k)));
  const carrosserie: [number, number][] = [
    [0.05, 0.22],
    [0, 0.55],
    [0.2, 0.68],
    [0.95, 0.8],
    [1.45, 1.28],
    [2.45, 1.28],
    [3.0, 0.82],
    [3.45, 0.72],
    [3.6, 0.5],
    [3.55, 0.22],
  ];
  const ruiten: [number, number][][] = [
    [
      [1.08, 0.84],
      [1.52, 1.2],
      [1.95, 1.2],
      [1.95, 0.84],
    ],
    [
      [2.05, 0.84],
      [2.05, 1.2],
      [2.4, 1.2],
      [2.78, 0.84],
    ],
  ];
  // Een wiel is een cirkel in het vlak van het bord; in deze projectie een scheve ellips,
  // dus als veelhoek berekend in plaats van als <ellipse>.
  const wiel = (cu: number, r: number) =>
    auto(
      Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return [cu + Math.cos(a) * r, 0.22 + Math.sin(a) * r] as [number, number];
      }),
    );
  return (
    <g>
      <polygon points={auto(carrosserie)} />
      {ruiten.map((r, i) => (
        <polygon key={i} points={auto(r)} />
      ))}
      {/* deurnaad en koplamp */}
      <polyline fill="none" strokeOpacity={0.6} points={auto([[2.0, 0.3], [2.0, 0.82]])} />
      <polyline fill="none" strokeOpacity={0.6} points={auto([[3.3, 0.58], [3.52, 0.58]])} />
      {[0.75, 2.85].map((cu) => (
        <g key={cu}>
          <polygon points={wiel(cu, 0.3)} />
          <polygon points={wiel(cu, 0.13)} />
        </g>
      ))}
    </g>
  );
}

/** Punten van een cirkel in het grondvlak (z vast), als veelhoek. */
function cirkelPunten(p: Projectie, cx: number, cy: number, z: number, r: number, n = 48): Punt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return p(cx + r * Math.cos(a), cy + r * Math.sin(a), z);
  });
}

/** Convexe omhullende (monotone chain), voor de zijkant van een schijf. */
function omhullende(punten: Punt[]): Punt[] {
  const s = [...punten].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kruis = (o: Punt, a: Punt, b: Punt) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const onder: Punt[] = [];
  for (const q of s) {
    while (onder.length > 1 && kruis(onder[onder.length - 2], onder[onder.length - 1], q) <= 0) onder.pop();
    onder.push(q);
  }
  const boven: Punt[] = [];
  for (const q of s.reverse()) {
    while (boven.length > 1 && kruis(boven[boven.length - 2], boven[boven.length - 1], q) <= 0) boven.pop();
    boven.push(q);
  }
  return onder.slice(0, -1).concat(boven.slice(0, -1));
}

/**
 * Marketing analyse: een rapport (twee bladen) met een titel, tekstregels en een
 * staafgrafiek, en een vergrootglas dat erboven zweeft en de trend uitvergroot — "het
 * rapport onder de loep". Bij hover komt het vergrootglas een stukje omhoog en groeien
 * de staafjes één voor één. Gekozen uit acht varianten (november 2026, optie H).
 * Staat in de sidebar (`components/Sidebar.tsx`).
 */
export function AnalyseIllustratie() {
  const s = 15;
  const p = maakProjectie(140, 60, s);
  const breed = 5.2;
  const diep = 6.8;
  const blad = 0.3;
  const T = (u: number, w: number) => p(u, w, blad);
  const vlak = (u1: number, w1: number, u2: number, w2: number) =>
    pts([T(u1, w1), T(u2, w1), T(u2, w2), T(u1, w2)]);
  const regel = (u1: number, u2: number, w: number) => pts([T(u1, w), T(u2, w)]);
  const staven = [
    { u: 0.6, h: 0.54 },
    { u: 1.3, h: 0.9 },
    { u: 2.0, h: 0.72 },
    { u: 2.7, h: 1.2 },
    { u: 3.4, h: 1.44 },
  ];

  // Het vergrootglas: een schijf (lens) op hoogte cz, met een plat handvat schuin naar
  // rechtsvoor.
  const cx = 3.0;
  const cy = 3.6;
  const cz = 2.6;
  const r = 1.55;
  const dik = 0.2;
  const lensOnder = cirkelPunten(p, cx, cy, cz - dik, r);
  const lensBoven = cirkelPunten(p, cx, cy, cz, r);
  const [dx, dy] = [0.96, -0.28];
  const [nx, ny] = [-dy, dx]; // loodrecht op het handvat
  const hb = 0.19; // halve breedte van het handvat
  const h = (t: number, k: number, z: number) =>
    p(cx + t * dx + k * nx, cy + t * dy + k * ny, z);
  const t0 = r - 0.05;
  const t1 = r + 1.9;
  const handvatBoven = [h(t0, -hb, cz - 0.05), h(t1, -hb, cz - 0.05), h(t1, hb, cz - 0.05), h(t0, hb, cz - 0.05)];
  const handvatZij = [h(t0, hb, cz - 0.05), h(t1, hb, cz - 0.05), h(t1, hb, cz - 0.2), h(t0, hb, cz - 0.2)];
  const handvatKop = [h(t1, -hb, cz - 0.05), h(t1, hb, cz - 0.05), h(t1, hb, cz - 0.2), h(t1, -hb, cz - 0.2)];
  const L = (u: number, w: number) => p(cx + u, cy + w, cz);

  return (
    <Tekening label="Een rapport met een vergrootglas boven de trend" viewBox="48 42 172 112">
      {/* twee bladen */}
      <Blok p={p} x={0.3} y={-0.3} z={0} b={breed} d={diep} h={0.12} />
      <Blok p={p} x={0} y={0} z={0.18} b={breed} d={diep} h={0.12} />
      {/* titel en tekstregels */}
      <polygon points={vlak(0.5, 0.6, 3.2, 1.0)} strokeOpacity={0.9} />
      <polyline fill="none" strokeOpacity={0.45} points={regel(0.5, 4.4, 1.5)} />
      <polyline fill="none" strokeOpacity={0.45} points={regel(0.5, 4.4, 1.9)} />
      <polyline fill="none" strokeOpacity={0.5} points={regel(0.5, 4.4, 6.2)} />
      {/* staafgrafiek */}
      {staven.map((st, i) => (
        <g key={i} className="iso-beweeg" style={beweeg(0, -(i + 1) * 1.2, 60 + i * 40)}>
          <Blok p={p} x={st.u} y={5.6} z={blad} b={0.45} d={0.45} h={st.h} />
        </g>
      ))}
      {/* vergrootglas */}
      <g className="iso-beweeg" style={beweeg(-2, -5)}>
        <polygon points={pts(handvatZij)} />
        <polygon points={pts(handvatKop)} />
        <polygon points={pts(handvatBoven)} />
        <polygon points={pts(omhullende([...lensOnder, ...lensBoven]))} />
        <polygon points={pts(lensBoven)} />
        <polygon points={pts(cirkelPunten(p, cx, cy, cz, r * 0.82))} fill="none" strokeOpacity={0.5} />
        <polyline
          fill="none"
          strokeOpacity={0.95}
          points={pts([L(-0.5, 0.9), L(-0.2, 0.1), L(0.3, 0.2), L(0.8, -1.2)])}
        />
      </g>
    </Tekening>
  );
}

/**
 * Campagne timeline: een grondplaat met vier balken als in een Gantt-planning, langs de
 * tijdas (x). Bij hover schuiven de balken elk een eigen stukje op in de tijd.
 * Staat in de sidebar (`components/Sidebar.tsx`).
 */
export function TimelineIllustratie() {
  const s = 15;
  const p = maakProjectie(140, 60, s);
  const lengte = 8.4;
  const diepte = 5;
  const balken = [
    { y: 0.5, x: 0.5, b: 3.4, h: 0.45, schuif: 0.5 },
    { y: 1.6, x: 2.4, b: 4.2, h: 0.7, schuif: -0.4 },
    { y: 2.7, x: 1.1, b: 2.6, h: 0.45, schuif: 0.7 },
    { y: 3.8, x: 3.6, b: 3.8, h: 0.6, schuif: -0.3 },
  ];
  // Een stap langs de tijdas (+x) in px.
  const langs = (eenheden: number, vertraging: number) =>
    beweeg(eenheden * 0.866 * s, eenheden * 0.5 * s, vertraging);

  return (
    <Tekening label="Een planning met balken langs een tijdas" viewBox="71 54 182 115">
      <Blok p={p} x={0} y={0} z={-0.3} b={lengte} d={diepte} h={0.3} />
      {/* maandstrepen op de grondplaat */}
      {[2.1, 4.2, 6.3].map((x) => (
        <polyline
          key={x}
          fill="none"
          strokeOpacity={0.5}
          strokeDasharray="2 3"
          points={pts([p(x, 0.15, 0), p(x, diepte - 0.15, 0)])}
        />
      ))}
      {balken.map((bk, i) => (
        <g key={i} className="iso-beweeg" style={langs(bk.schuif, i * 50)}>
          <Blok p={p} x={bk.x} y={bk.y} z={0} b={bk.b} d={0.7} h={bk.h} />
        </g>
      ))}
    </Tekening>
  );
}

/**
 * Campagne analyse: een billboard op twee palen met links de auto in zijaanzicht en rechts
 * drie staafjes (de campagnes naast elkaar vergeleken). Staat in de sidebar
 * (`components/Sidebar.tsx`). Bij hover komt het bord omhoog, rijdt de auto een stukje door
 * en schuiven de staafjes elk een eigen stukje omhoog.
 */
export function CampagneAnalyseIllustratie() {
  const s = 15;
  const p = maakProjectie(140, 100, s);
  const vy = 0.25;
  const bb = 8.4;
  const pz = 2.1;
  const ph = 3.7;
  const f = (u: number, v: number): Punt => p(u, vy, pz + v);
  const vlak = (u1: number, v1: number, u2: number, v2: number) =>
    pts([f(u1, v1), f(u2, v1), f(u2, v2), f(u1, v2)]);
  const lijn = (u1: number, u2: number, v: number) => pts([f(u1, v), f(u2, v)]);
  // Staafjes op het bord: plek, hoogte en hoeveel ze bij hover omhoogkomen (px).
  const staven = [
    { u: 5.55, h: 1.0, lift: 2 },
    { u: 6.35, h: 1.75, lift: 3.5 },
    { u: 7.15, h: 1.3, lift: 2.5 },
  ];

  return (
    <Tekening label="Billboard met een autoadvertentie en een staafgrafiek" viewBox="90 6 180 192">
      <Blok p={p} x={-0.6} y={-0.6} z={-0.25} b={bb + 1.2} d={3.4} h={0.25} />
      <Blok p={p} x={1.5} y={0} z={0} b={0.25} d={0.25} h={pz} />
      <Blok p={p} x={bb - 1.75} y={0} z={0} b={0.25} d={0.25} h={pz} />
      <g className="iso-beweeg" style={beweeg(0, -3)}>
        <Blok p={p} x={0} y={0} z={pz} b={bb} d={vy} h={ph} />
        <polygon points={vlak(0.25, 0.25, bb - 0.25, ph - 0.25)} />
        {/* de weg onder de auto */}
        <polyline fill="none" strokeOpacity={0.6} points={lijn(0.45, 5.0, 0.68)} />
        {/* grondlijn van de staafjes */}
        <polyline fill="none" strokeOpacity={0.6} points={lijn(5.35, bb - 0.45, 0.68)} />
        {staven.map((st, i) => (
          <g key={st.u} className="iso-beweeg" style={beweeg(0, -st.lift, i * 60)}>
            <polygon points={vlak(st.u, 0.68, st.u + 0.5, 0.68 + st.h)} />
          </g>
        ))}
        {/* kop boven de staafjes */}
        <polyline fill="none" points={lijn(5.35, bb - 0.9, ph - 0.7)} />
        <g className="iso-beweeg" style={beweeg(0.35 * 0.866 * s, 0.35 * 0.5 * s, 120)}>
          <ZijAuto f={f} u0={0.5} v0={0.7} k={1.2} />
        </g>
      </g>
    </Tekening>
  );
}
