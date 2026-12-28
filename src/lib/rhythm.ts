import { useCallback, useEffect, useRef, useState } from 'react';
import { getAudioContext, playClick } from './feedback';

export type StrumDir = '↓' | '↑' | '·';

export interface StrumPattern {
  id: string;
  name: string;
  level: number;
  beatsPerBar: number;
  /** 1 = noires, 2 = croches */
  subdivision: 1 | 2;
  /** Un symbole par pas dans la mesure (longueur = beatsPerBar * subdivision) */
  steps: StrumDir[];
  defaultBpm: number;
  tip: string;
}

export const STRUM_PATTERNS: StrumPattern[] = [
  {
    id: 'down-4',
    name: 'Noires (vers le bas)',
    level: 1,
    beatsPerBar: 4,
    subdivision: 1,
    steps: ['↓', '↓', '↓', '↓'],
    defaultBpm: 70,
    tip: 'Un coup vers le bas sur chaque temps : 1, 2, 3, 4. Garde le poignet souple.',
  },
  {
    id: 'waltz-3',
    name: 'Valse (3/4)',
    level: 1,
    beatsPerBar: 3,
    subdivision: 1,
    steps: ['↓', '↓', '↓'],
    defaultBpm: 80,
    tip: 'Accentue légèrement le 1er temps : UN - deux - trois.',
  },
  {
    id: 'eighth-8',
    name: 'Aller-retour (croches)',
    level: 1,
    beatsPerBar: 4,
    subdivision: 2,
    steps: ['↓', '↑', '↓', '↑', '↓', '↑', '↓', '↑'],
    defaultBpm: 65,
    tip: 'Bas sur les temps (1, 2, 3, 4), haut sur les « et ».',
  },
  {
    id: 'campfire',
    name: 'Feu de camp (Pop / Folk)',
    level: 2,
    beatsPerBar: 4,
    subdivision: 2,
    steps: ['↓', '·', '↓', '↑', '·', '↑', '↓', '↑'],
    defaultBpm: 75,
    tip: 'Le rythme le plus célèbre ! Ta main continue son balancier même sur les points (·).',
  },
  {
    id: 'rock-basic',
    name: 'Rock simple',
    level: 2,
    beatsPerBar: 4,
    subdivision: 2,
    steps: ['↓', '·', '↓', '·', '↓', '↑', '↓', '↑'],
    defaultBpm: 80,
    tip: 'Deux noires posées, puis quatre croches régulières.',
  },
];

export interface ChordDrill {
  id: string;
  label: string;
  chords: string[];
  level: number;
  tip: string;
}

export const CHORD_DRILLS: ChordDrill[] = [
  { id: 'Em-Am', label: 'Em ↔ Am', chords: ['Em', 'Am'], level: 1, tip: 'Garde les doigts 2 et 3 groupés en changeant de cordes.' },
  { id: 'E-A', label: 'E ↔ A', chords: ['E', 'A'], level: 1, tip: 'L\u2019index sert de repère entre la case 1 et la case 2.' },
  { id: 'D-A', label: 'D ↔ A', chords: ['D', 'A'], level: 2, tip: 'Fais glisser l\u2019index sur la corde de Sol (corde 3).' },
  { id: 'G-D', label: 'G ↔ D', chords: ['G', 'D'], level: 2, tip: 'L\u2019annulaire reste proche de la 3ᵉ case.' },
  { id: 'C-G', label: 'C ↔ G', chords: ['C', 'G'], level: 3, tip: 'Bouge l\u2019annulaire et le majeur ensemble comme un bloc.' },
  { id: 'G-D-Em-C', label: 'G → D → Em → C', chords: ['G', 'D', 'Em', 'C'], level: 3, tip: 'La suite des 4 accords magiques utilisée dans des centaines de chansons !' },
];

export interface ScheduledStep {
  index: number;
  /** Timestamp approximatif dans le repère performance.now() (en ms) */
  atMs: number;
  stepInBar: number;
  bar: number;
}

export interface MetronomeOptions {
  bpm: number;
  beatsPerBar: number;
  subdivision: 1 | 2;
  sound?: boolean;
  onStep?: (step: ScheduledStep) => void;
}

/**
 * Métronome Web Audio haute précision (planification lookahead sans dérive).
 */
export function useMetronome(opts: MetronomeOptions) {
  const [running, setRunning] = useState(false);
  const [stepInBar, setStepInBar] = useState(-1);
  const [bar, setBar] = useState(0);

  const optsRef = useRef(opts);
  optsRef.current = opts;
  const recentSteps = useRef<ScheduledStep[]>([]);
  const timerRef = useRef<number | null>(null);
  const visualTimers = useRef<number[]>([]);
  const nextNoteTime = useRef(0);
  const stepCounter = useRef(0);

  const clearVisuals = () => {
    visualTimers.current.forEach((id) => clearTimeout(id));
    visualTimers.current = [];
  };

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    clearVisuals();
    setRunning(false);
    setStepInBar(-1);
    setBar(0);
  }, []);

  const start = useCallback(() => {
    stop();
    const ctx = getAudioContext();
    nextNoteTime.current = ctx.currentTime + 0.08;
    stepCounter.current = 0;
    recentSteps.current = [];
    setRunning(true);

    const schedule = () => {
      const o = optsRef.current;
      const totalSteps = o.beatsPerBar * o.subdivision;
      const stepSec = 60 / o.bpm / o.subdivision;
      const nowAudio = ctx.currentTime;
      const nowPerf = performance.now();

      while (nextNoteTime.current < nowAudio + 0.14) {
        const idx = stepCounter.current;
        const sInBar = idx % totalSteps;
        const barNum = Math.floor(idx / totalSteps);
        const isBeat = sInBar % o.subdivision === 0;
        const atMs = nowPerf + (nextNoteTime.current - nowAudio) * 1000;

        if (o.sound !== false) {
          if (sInBar === 0) playClick(nextNoteTime.current, 'accent');
          else if (isBeat) playClick(nextNoteTime.current, 'beat');
          else playClick(nextNoteTime.current, 'sub');
        }

        const scheduled: ScheduledStep = { index: idx, atMs, stepInBar: sInBar, bar: barNum };
        recentSteps.current.push(scheduled);
        if (recentSteps.current.length > 32) recentSteps.current.shift();

        const delay = Math.max(0, atMs - performance.now());
        const tid = window.setTimeout(() => {
          setStepInBar(sInBar);
          setBar(barNum);
          optsRef.current.onStep?.(scheduled);
        }, delay);
        visualTimers.current.push(tid);
        if (visualTimers.current.length > 40) visualTimers.current.shift();

        nextNoteTime.current += stepSec;
        stepCounter.current += 1;
      }
    };

    schedule();
    timerRef.current = window.setInterval(schedule, 25);
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { running, stepInBar, bar, start, stop, recentSteps };
}

export type TimingGrade = 'perfect' | 'good' | 'miss';

export interface StrumHit {
  deltaMs: number;
  grade: TimingGrade;
  stepIndex: number;
}

/** Évalue un coup détecté à `nowMs` par rapport aux pas attendus (non muets). */
export function evaluateStrumTiming(
  nowMs: number,
  steps: ScheduledStep[],
  pattern: StrumDir[],
  usedSteps: Set<number>,
): StrumHit | null {
  let best: ScheduledStep | null = null;
  let bestAbs = Infinity;
  for (const s of steps) {
    if (pattern[s.stepInBar] === '·') continue;
    if (usedSteps.has(s.index)) continue;
    const d = Math.abs(nowMs - s.atMs);
    if (d < bestAbs) {
      bestAbs = d;
      best = s;
    }
  }
  if (!best || bestAbs > 260) return null;
  usedSteps.add(best.index);
  const deltaMs = nowMs - best.atMs;
  const grade: TimingGrade = bestAbs <= 75 ? 'perfect' : bestAbs <= 150 ? 'good' : 'miss';
  return { deltaMs, grade, stepIndex: best.index };
}
