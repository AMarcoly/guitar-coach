import { mod12, openStringMidi } from './music';

export type Finger = 1 | 2 | 3 | 4;

export interface ChordFinger {
  /** 6 = Mi grave … 1 = Mi aigu */
  string: number;
  fret: number;
  finger: Finger;
}

export interface Chord {
  id: string;
  symbol: string;
  nameFr: string;
  level: number;
  fingers: ChordFinger[];
  /** Cordes à ne pas jouer */
  muted: number[];
  tip: string;
}

export const CHORDS: Chord[] = [
  {
    id: 'Em', symbol: 'Em', nameFr: 'Mi mineur', level: 1, muted: [],
    fingers: [
      { string: 5, fret: 2, finger: 2 },
      { string: 4, fret: 2, finger: 3 },
    ],
    tip: 'Le plus facile : deux doigts côte à côte, on gratte les 6 cordes.',
  },
  {
    id: 'Am', symbol: 'Am', nameFr: 'La mineur', level: 1, muted: [6],
    fingers: [
      { string: 4, fret: 2, finger: 2 },
      { string: 3, fret: 2, finger: 3 },
      { string: 2, fret: 1, finger: 1 },
    ],
    tip: 'Même forme que Mi majeur, décalée d\u2019une corde vers le bas. Ne gratte pas le Mi grave.',
  },
  {
    id: 'E', symbol: 'E', nameFr: 'Mi majeur', level: 2, muted: [],
    fingers: [
      { string: 5, fret: 2, finger: 2 },
      { string: 4, fret: 2, finger: 3 },
      { string: 3, fret: 1, finger: 1 },
    ],
    tip: 'Mi mineur + l\u2019index en case 1 sur la corde de Sol.',
  },
  {
    id: 'A', symbol: 'A', nameFr: 'La majeur', level: 2, muted: [6],
    fingers: [
      { string: 4, fret: 2, finger: 1 },
      { string: 3, fret: 2, finger: 2 },
      { string: 2, fret: 2, finger: 3 },
    ],
    tip: 'Trois doigts serrés dans la case 2. Garde les doigts bien arrondis.',
  },
  {
    id: 'D', symbol: 'D', nameFr: 'Ré majeur', level: 2, muted: [6, 5],
    fingers: [
      { string: 3, fret: 2, finger: 1 },
      { string: 1, fret: 2, finger: 2 },
      { string: 2, fret: 3, finger: 3 },
    ],
    tip: 'Forme de triangle. Gratte seulement les 4 cordes aiguës.',
  },
  {
    id: 'Dm', symbol: 'Dm', nameFr: 'Ré mineur', level: 3, muted: [6, 5],
    fingers: [
      { string: 3, fret: 2, finger: 2 },
      { string: 2, fret: 3, finger: 3 },
      { string: 1, fret: 1, finger: 1 },
    ],
    tip: 'Comme Ré majeur mais l\u2019index descend en case 1 sur le Mi aigu.',
  },
  {
    id: 'C', symbol: 'C', nameFr: 'Do majeur', level: 3, muted: [6],
    fingers: [
      { string: 5, fret: 3, finger: 3 },
      { string: 4, fret: 2, finger: 2 },
      { string: 2, fret: 1, finger: 1 },
    ],
    tip: 'Un escalier : annulaire case 3, majeur case 2, index case 1.',
  },
  {
    id: 'G', symbol: 'G', nameFr: 'Sol majeur', level: 3, muted: [],
    fingers: [
      { string: 6, fret: 3, finger: 2 },
      { string: 5, fret: 2, finger: 1 },
      { string: 1, fret: 3, finger: 3 },
    ],
    tip: 'Les doigts s\u2019écartent sur tout le manche. Gratte les 6 cordes.',
  },
];

export const CHORD_MAP: Record<string, Chord> = Object.fromEntries(CHORDS.map((c) => [c.id, c]));

/** Notes MIDI jouées par l'accord (de la corde grave à l'aiguë). */
export function chordMidis(chord: Chord): number[] {
  const out: number[] = [];
  for (let s = 6; s >= 1; s--) {
    if (chord.muted.includes(s)) continue;
    const f = chord.fingers.find((x) => x.string === s);
    out.push(openStringMidi(s) + (f ? f.fret : 0));
  }
  return out;
}

export const chordPitchClasses = (chord: Chord) => new Set(chordMidis(chord).map(mod12));

/** Proportion de l'énergie du chromagramme qui tombe dans les notes de l'accord (0-1). */
export function chordAudioScore(chroma: number[], chord: Chord): number {
  const pcs = chordPitchClasses(chord);
  let inside = 0;
  let total = 0;
  chroma.forEach((v, i) => {
    total += v;
    if (pcs.has(i)) inside += v;
  });
  if (!total) return 0;
  // Chaque note de l'accord doit être un minimum présente
  for (const pc of pcs) if (chroma[pc] < 0.12) return (inside / total) * 0.5;
  return inside / total;
}

/** Un niveau d'accords est débloqué si tous les accords du niveau précédent sont maîtrisés. */
export function isChordLevelUnlocked(level: number, mastered: string[]): boolean {
  if (level <= 1) return true;
  return CHORDS.filter((c) => c.level === level - 1).every((c) => mastered.includes(c.id));
}
