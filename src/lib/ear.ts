import { playMidi, strum } from './feedback';
import { isNatural } from './music';

export interface IntervalDef {
  semitones: number;
  name: string;
  short: string;
  level: 1 | 2;
  songHint: string;
}

export const INTERVALS: IntervalDef[] = [
  { semitones: 0, name: 'Unisson', short: '1J', level: 1, songHint: 'Même note répétée deux fois' },
  { semitones: 2, name: 'Seconde majeure', short: '2M', level: 2, songHint: 'Frère Jacques (« Frè-re »)' },
  { semitones: 3, name: 'Tierce mineure', short: '3m', level: 1, songHint: 'Smoke on the Water / Berceuse de Brahms' },
  { semitones: 4, name: 'Tierce majeure', short: '3M', level: 1, songHint: 'Oh When the Saints / Au clair de la lune (début monté)' },
  { semitones: 5, name: 'Quarte juste', short: '4J', level: 2, songHint: 'La Marseillaise (« Al-lons »)' },
  { semitones: 7, name: 'Quinte juste', short: '5J', level: 1, songHint: 'Star Wars / Ah ! vous dirai-je, maman' },
  { semitones: 9, name: 'Sixte majeure', short: '6M', level: 2, songHint: 'My Bonnie Lies Over the Ocean' },
  { semitones: 10, name: 'Septième mineure', short: '7m', level: 2, songHint: 'Thème de Star Trek / Somewhere (West Side Story)' },
  { semitones: 12, name: 'Octave', short: '8J', level: 1, songHint: 'Somewhere Over the Rainbow' },
];

export type ChordQuality = 'major' | 'minor';

export interface EarChordQuestion {
  rootMidi: number;
  quality: ChordQuality;
  midis: number[];
}

export interface EarIntervalQuestion {
  rootMidi: number;
  interval: IntervalDef;
}

/** Tire une note naturelle jouable en 1ʳᵉ position de guitare (Mi2 = 40 à Sol4 = 67). */
export function randomEarNote(prev?: number): number {
  const pool: number[] = [];
  for (let m = 48; m <= 64; m++) {
    if (isNatural(m) && m !== prev) pool.push(m);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Tire un accord majeur ou mineur à l'oreille (triade + octave grave). */
export function randomEarChord(prevRoot?: number): EarChordQuestion {
  const roots = [45, 47, 48, 50, 52, 53, 55, 57].filter((r) => r !== prevRoot);
  const rootMidi = roots[Math.floor(Math.random() * roots.length)];
  const quality: ChordQuality = Math.random() < 0.5 ? 'major' : 'minor';
  const third = quality === 'major' ? 4 : 3;
  const midis = [rootMidi, rootMidi + third, rootMidi + 7, rootMidi + 12];
  return { rootMidi, quality, midis };
}

/** Tire un intervalle pour le niveau choisi. */
export function randomInterval(level: 1 | 2, prevSemitones?: number): EarIntervalQuestion {
  const candidates = INTERVALS.filter((i) => i.level <= level && i.semitones !== prevSemitones);
  const interval = candidates[Math.floor(Math.random() * candidates.length)];
  const rootMidi = 48 + Math.floor(Math.random() * 10); // Do3 à La3 (sonne bien à la guitare)
  return { rootMidi, interval };
}

export function playInterval(q: EarIntervalQuestion, harmonic = false) {
  if (harmonic) {
    playMidi(q.rootMidi, 0);
    playMidi(q.rootMidi + q.interval.semitones, 0.02);
  } else {
    playMidi(q.rootMidi, 0);
    playMidi(q.rootMidi + q.interval.semitones, 0.55);
  }
}

export function playEarChord(q: EarChordQuestion, arpeggio = false) {
  strum(q.midis, arpeggio ? 0.24 : 0.045);
}
