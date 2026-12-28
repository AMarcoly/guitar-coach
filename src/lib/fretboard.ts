/**
 * Géométrie du manche à partir d'une calibration en 4 points (coordonnées normalisées 0-1
 * de l'image affichée, déjà en miroir).
 *
 * Repère du manche : u = 0 au sillet, u = 1 à la 12ᵉ frette ; v = 0 corde de Mi grave, v = 1 Mi aigu.
 */
export interface Pt {
  x: number;
  y: number;
}

export interface Calibration {
  nutLow: Pt;
  nutHigh: Pt;
  f12Low: Pt;
  f12High: Pt;
}

export const CALIBRATION_STEPS = [
  'Clique sur le SILLET, côté corde de Mi GRAVE (la plus épaisse)',
  'Clique sur le SILLET, côté corde de Mi AIGU (la plus fine)',
  'Clique sur la 12ᵉ FRETTE (repère double point), côté Mi GRAVE',
  'Clique sur la 12ᵉ FRETTE, côté Mi AIGU',
];

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function project(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1e-9;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
}

/** Convertit un point de l'image en coordonnées manche (u, v) — inversion bilinéaire itérative. */
export function toNeck(p: Pt, c: Calibration, aspect: number): { u: number; v: number } {
  const s = (q: Pt): Pt => ({ x: q.x * aspect, y: q.y });
  const P = s(p);
  const NL = s(c.nutLow);
  const NH = s(c.nutHigh);
  const FL = s(c.f12Low);
  const FH = s(c.f12High);
  let u = 0.5;
  let v = 0.5;
  for (let i = 0; i < 8; i++) {
    u = project(P, lerp(NL, NH, v), lerp(FL, FH, v));
    v = project(P, lerp(NL, FL, u), lerp(NH, FH, u));
  }
  return { u, v };
}

/** Point de l'image correspondant à (u, v) sur le manche. */
export function neckPoint(c: Calibration, u: number, v: number): Pt {
  return lerp(lerp(c.nutLow, c.f12Low, u), lerp(c.nutHigh, c.f12High, u), v);
}

/** Position u de la frette n (la 12ᵉ frette est à mi-diapason, donc u = 1). */
export const uForFret = (n: number) => 2 * (1 - 2 ** (-n / 12));

/** Centre de la case n (un peu plus près de la frette, là où le doigt doit appuyer). */
export const uForFretCenter = (n: number) => (n <= 0 ? -0.03 : uForFret(n - 1) * 0.35 + uForFret(n) * 0.65);

/** v de la corde (6 = grave → 0 ; 1 = aigu → 1). */
export const vForString = (string: number) => (6 - string) / 5;

/** Case correspondant à u (0 = corde à vide / derrière le sillet). */
export function fretFromU(u: number): number {
  const x = u / 2;
  if (x <= 0.005) return 0;
  if (x >= 0.95) return 24;
  return Math.max(1, Math.ceil(-12 * Math.log2(1 - x) - 0.1));
}

export function stringFromV(v: number): number {
  return 6 - Math.round(Math.min(1, Math.max(0, v)) * 5);
}

export const isOnNeck = ({ u, v }: { u: number; v: number }) => u > -0.1 && u < 1.4 && v > -0.4 && v < 1.4;
