import type { Chord, Finger } from './chords';
import { FINGER_NAMES, FINGERTIPS, type Hand } from './hands';
import { fretFromU, isOnNeck, stringFromV, toNeck, uForFret, type Calibration, type Pt } from './fretboard';

export interface FingerResult {
  finger: Finger;
  expected: { string: number; fret: number };
  detected: { string: number; fret: number } | null;
  ok: boolean;
  point: Pt | null;
}

export interface ChordEvaluation {
  hand: Hand | null;
  fingers: FingerResult[];
  allOk: boolean;
}

/** Choisit la main posée sur le manche (celle qui a le plus de bouts de doigts dans la zone). */
export function pickFrettingHand(hands: Hand[], cal: Calibration, aspect: number): Hand | null {
  let best: Hand | null = null;
  let bestScore = 1;
  for (const h of hands) {
    const score = Object.values(FINGERTIPS).filter((i) => isOnNeck(toNeck(h[i], cal, aspect))).length;
    if (score > bestScore) {
      best = h;
      bestScore = score;
    }
  }
  return best;
}

/** Lisse les positions des mains sur plusieurs images (moyenne exponentielle). */
export function smoothHands(prev: Hand[], next: Hand[], alpha: number): Hand[] {
  if (!alpha || prev.length !== next.length) return next;
  const a = Math.max(0, Math.min(0.9, alpha));
  return next.map((hand, hi) =>
    hand.map((lm, li) => {
      const p = prev[hi]?.[li];
      if (!p) return lm;
      return {
        ...lm,
        x: p.x * a + lm.x * (1 - a),
        y: p.y * a + lm.y * (1 - a),
        z: p.z * a + lm.z * (1 - a),
      };
    }),
  );
}

export function evaluateChord(
  chord: Chord,
  hands: Hand[],
  cal: Calibration | null,
  aspect: number,
  tolerance = 0.35,
): ChordEvaluation {
  const empty: ChordEvaluation = {
    hand: null,
    allOk: false,
    fingers: chord.fingers.map((f) => ({
      finger: f.finger,
      expected: { string: f.string, fret: f.fret },
      detected: null,
      ok: false,
      point: null,
    })),
  };
  if (!cal) return empty;
  const hand = pickFrettingHand(hands, cal, aspect);
  if (!hand) return empty;

  const fingers = chord.fingers.map<FingerResult>((f) => {
    const tip = hand[FINGERTIPS[f.finger]];
    const nk = toNeck(tip, cal, aspect);
    const detected = isOnNeck(nk) ? { string: stringFromV(nk.v), fret: fretFromU(nk.u) } : null;
    let ok = false;
    if (detected) {
      const stringDist = Math.abs(nk.v * 5 - (6 - f.string));
      const uLo = uForFret(f.fret - 1);
      const uHi = uForFret(f.fret);
      const marginU = (uHi - uLo) * tolerance * 0.6;
      const stringOk = stringDist <= 0.5 + tolerance;
      const fretOk = nk.u >= uLo - marginU && nk.u <= uHi + marginU;
      ok = stringOk && fretOk;
    }
    return {
      finger: f.finger,
      expected: { string: f.string, fret: f.fret },
      detected: ok ? { string: f.string, fret: f.fret } : detected,
      ok,
      point: { x: tip.x, y: tip.y },
    };
  });
  return { hand, fingers, allOk: fingers.every((f) => f.ok) };
}

/** Phrase d'explication de l'erreur d'un doigt (pour l'affichage et la voix). */
export function describeFinger(r: FingerResult): string {
  const name = `Doigt ${r.finger} (${FINGER_NAMES[r.finger]})`;
  const target = `corde ${r.expected.string}, case ${r.expected.fret}`;
  if (r.ok) return `${name} : bien placé ✔`;
  if (!r.detected) return `${name} : introuvable sur le manche — place-le ${target}`;
  const hints: string[] = [];
  if (r.detected.string !== r.expected.string) {
    hints.push(r.detected.string > r.expected.string ? 'descends d\u2019une corde vers les aiguës' : 'remonte vers les cordes graves');
  }
  if (r.detected.fret !== r.expected.fret) {
    hints.push(r.detected.fret > r.expected.fret ? 'recule vers la tête' : 'avance vers le corps');
  }
  return `${name} : vise ${target} (détecté corde ${r.detected.string}, case ${r.detected.fret}) — ${hints.join(', ')}`;
}

export function speakFinger(r: FingerResult): string {
  return `Doigt ${r.finger}, ${FINGER_NAMES[r.finger]} : place-le corde ${r.expected.string}, case ${r.expected.fret}.`;
}
