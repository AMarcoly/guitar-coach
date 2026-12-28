import { mod12, openStringMidi, pcName, type Notation } from './music';

export interface ScaleDef {
  id: string;
  name: string;
  intervals: number[];
  formula: string;
  desc: string;
}

export const SCALES: ScaleDef[] = [
  {
    id: 'minor-pent',
    name: 'Pentatonique mineure',
    intervals: [0, 3, 5, 7, 10],
    formula: '1½ - T - T - 1½ - T',
    desc: '5 notes incontournables pour improviser en rock, pop et blues.',
  },
  {
    id: 'major',
    name: 'Gamme majeure',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    formula: 'T - T - ½ - T - T - T - ½',
    desc: 'La gamme de référence du solfège (ex: Do Ré Mi Fa Sol La Si).',
  },
  {
    id: 'minor',
    name: 'Mineure naturelle',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    formula: 'T - ½ - T - T - ½ - T - T',
    desc: 'Sonorité plus douce et mélancolique, relative de la gamme majeure.',
  },
  {
    id: 'blues',
    name: 'Gamme blues',
    intervals: [0, 3, 5, 6, 7, 10],
    formula: '1½ - T - ½ - ½ - 1½ - T',
    desc: 'Pentatonique mineure + la fameuse « blue note » (quinte diminuée).',
  },
];

export interface ChordRecipe {
  id: string;
  name: string;
  suffix: string;
  intervals: number[];
  degrees: string[];
  desc: string;
}

export const CHORD_RECIPES: ChordRecipe[] = [
  { id: 'maj', name: 'Majeur', suffix: '', intervals: [0, 4, 7], degrees: ['1 (Fond.)', '3M', '5J'], desc: 'Triade joyeuse et stable : fondamentale + tierce majeure (4 demi-tons) + quinte juste (7).' },
  { id: 'min', name: 'Mineur', suffix: 'm', intervals: [0, 3, 7], degrees: ['1 (Fond.)', '3m', '5J'], desc: 'Triade mélancolique : la tierce est abaissée d\u2019un demi-ton (3 demi-tons).' },
  { id: '7', name: 'Septième (7)', suffix: '7', intervals: [0, 4, 7, 10], degrees: ['1', '3M', '5J', '7m'], desc: 'Accord de tension très utilisé en blues et pour revenir vers l\u2019accord principal.' },
  { id: 'maj7', name: 'Majeur 7', suffix: 'maj7', intervals: [0, 4, 7, 11], degrees: ['1', '3M', '5J', '7M'], desc: 'Couleur jazzy, douce et rêveuse.' },
  { id: 'm7', name: 'Mineur 7', suffix: 'm7', intervals: [0, 3, 7, 10], degrees: ['1', '3m', '5J', '7m'], desc: 'Plus doux et velouté qu\u2019un accord mineur simple.' },
  { id: 'sus4', name: 'Suspendu 4', suffix: 'sus4', intervals: [0, 5, 7], degrees: ['1', '4J', '5J'], desc: 'La tierce est remplacée par la quarte : crée une attente qui veut se résoudre.' },
];

export interface FifthKey {
  /** Classe de hauteur de la tonalité majeure (0 = Do … 11 = Si) */
  pc: number;
  /** Classe de hauteur de la relative mineure */
  relMinorPc: number;
  /** Armure : positif = nb de dièses, négatif = nb de bémols */
  accidentals: number;
}

/** Les 12 tonalités dans l'ordre horaire du cycle des quintes (en partant de Do en haut). */
export const CIRCLE_OF_FIFTHS: FifthKey[] = [
  { pc: 0, relMinorPc: 9, accidentals: 0 },
  { pc: 7, relMinorPc: 4, accidentals: 1 },
  { pc: 2, relMinorPc: 11, accidentals: 2 },
  { pc: 9, relMinorPc: 6, accidentals: 3 },
  { pc: 4, relMinorPc: 1, accidentals: 4 },
  { pc: 11, relMinorPc: 8, accidentals: 5 },
  { pc: 6, relMinorPc: 3, accidentals: 6 },
  { pc: 1, relMinorPc: 10, accidentals: -5 },
  { pc: 8, relMinorPc: 5, accidentals: -4 },
  { pc: 3, relMinorPc: 0, accidentals: -3 },
  { pc: 10, relMinorPc: 7, accidentals: -2 },
  { pc: 5, relMinorPc: 2, accidentals: -1 },
];

export interface DiatonicChord {
  roman: string;
  pc: number;
  quality: 'maj' | 'min';
  midis: number[];
}

/** Les 6 accords principaux d'une tonalité majeure (I, ii, iii, IV, V, vi). */
export function diatonicChords(rootPc: number): DiatonicChord[] {
  const degrees: { roman: string; offset: number; quality: 'maj' | 'min' }[] = [
    { roman: 'I', offset: 0, quality: 'maj' },
    { roman: 'ii', offset: 2, quality: 'min' },
    { roman: 'iii', offset: 4, quality: 'min' },
    { roman: 'IV', offset: 5, quality: 'maj' },
    { roman: 'V', offset: 7, quality: 'maj' },
    { roman: 'vi', offset: 9, quality: 'min' },
  ];
  return degrees.map((d) => {
    const pc = mod12(rootPc + d.offset);
    const base = 48 + pc;
    const third = d.quality === 'maj' ? 4 : 3;
    return { roman: d.roman, pc, quality: d.quality, midis: [base, base + third, base + 7, base + 12] };
  });
}

export function accidentalLabel(n: number): string {
  if (n === 0) return 'Aucune altération (que des touches blanches)';
  if (n > 0) return `${n} dièse${n > 1 ? 's' : ''} (♯)`;
  const b = Math.abs(n);
  return `${b} bémol${b > 1 ? 's' : ''} (♭)`;
}

/** Toutes les positions (corde, case, midi) appartenant à un ensemble de pitch classes sur `maxFret` cases. */
export function fretboardNotesForPcs(pcs: Set<number>, maxFret = 12) {
  const out: { string: number; fret: number; midi: number; pc: number }[] = [];
  for (let s = 6; s >= 1; s--) {
    const open = openStringMidi(s);
    for (let f = 0; f <= maxFret; f++) {
      const midi = open + f;
      const pc = mod12(midi);
      if (pcs.has(pc)) out.push({ string: s, fret: f, midi, pc });
    }
  }
  return out;
}

export function chordLabel(pc: number, quality: 'maj' | 'min', notation: Notation): string {
  return pcName(pc, notation) + (quality === 'min' ? 'm' : '');
}
