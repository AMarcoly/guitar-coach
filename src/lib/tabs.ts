import { openStringMidi } from './music';

export interface TabNote {
  /** 6 = Mi grave … 1 = Mi aigu */
  string: number;
  fret: number;
  /** Durée en temps (1 = noire, 2 = blanche, 0.5 = croche) */
  beats?: number;
}

export interface TabPiece {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  bpm: number;
  tip: string;
  notes: TabNote[];
}

export const TAB_NOTE_MIDI = (n: TabNote) => openStringMidi(n.string) + n.fret;

export const TAB_PIECES: TabPiece[] = [
  {
    id: 'open-strings',
    title: 'Les 6 cordes à vide',
    level: 1,
    bpm: 65,
    tip: 'Attention : sur une tablature, la corde la plus FINE (1 · Mi aigu) est la ligne du HAUT, et la plus ÉPAISSE (6 · Mi grave) est en BAS.',
    notes: [
      { string: 6, fret: 0 }, { string: 5, fret: 0 }, { string: 4, fret: 0 },
      { string: 3, fret: 0 }, { string: 2, fret: 0 }, { string: 1, fret: 0 },
      { string: 2, fret: 0 }, { string: 3, fret: 0 }, { string: 4, fret: 0 },
      { string: 5, fret: 0 }, { string: 6, fret: 0 },
    ],
  },
  {
    id: 'spider-1234',
    title: 'Échauffement 1-2-3-4',
    level: 1,
    bpm: 70,
    tip: 'Un doigt par case : index case 1, majeur case 2, annulaire case 3, auriculaire case 4.',
    notes: [
      { string: 1, fret: 1 }, { string: 1, fret: 2 }, { string: 1, fret: 3 }, { string: 1, fret: 4 },
      { string: 2, fret: 1 }, { string: 2, fret: 2 }, { string: 2, fret: 3 }, { string: 2, fret: 4 },
      { string: 2, fret: 4 }, { string: 2, fret: 3 }, { string: 2, fret: 2 }, { string: 2, fret: 1 },
      { string: 1, fret: 4 }, { string: 1, fret: 3 }, { string: 1, fret: 2 }, { string: 1, fret: 1 },
    ],
  },
  {
    id: 'clair-de-lune',
    title: 'Au clair de la lune',
    level: 1,
    bpm: 85,
    tip: 'Tout se joue sur la corde de Sol (3) et la corde de Si (2).',
    notes: [
      { string: 3, fret: 0 }, { string: 3, fret: 0 }, { string: 3, fret: 0 }, { string: 3, fret: 2 },
      { string: 2, fret: 0, beats: 2 }, { string: 3, fret: 2, beats: 2 },
      { string: 3, fret: 0 }, { string: 2, fret: 0 }, { string: 3, fret: 2 }, { string: 3, fret: 2 },
      { string: 3, fret: 0, beats: 2 },
    ],
  },
  {
    id: 'ode-to-joy',
    title: 'Ode à la joie (Beethoven)',
    level: 2,
    bpm: 95,
    tip: 'Mélodie sur les deux cordes aiguës : garde l\u2019index en case 1 et l\u2019annulaire en case 3.',
    notes: [
      { string: 1, fret: 0 }, { string: 1, fret: 0 }, { string: 1, fret: 1 }, { string: 1, fret: 3 },
      { string: 1, fret: 3 }, { string: 1, fret: 1 }, { string: 1, fret: 0 }, { string: 2, fret: 3 },
      { string: 2, fret: 1 }, { string: 2, fret: 1 }, { string: 2, fret: 3 }, { string: 1, fret: 0 },
      { string: 1, fret: 0 }, { string: 2, fret: 3 }, { string: 2, fret: 3, beats: 2 },
    ],
  },
  {
    id: 'arpeggio-em',
    title: 'Arpège doux (Mi mineur)',
    level: 2,
    bpm: 80,
    tip: 'Laisse résonner chaque corde pendant que tu joues la suivante.',
    notes: [
      { string: 6, fret: 0 }, { string: 3, fret: 0 }, { string: 2, fret: 0 }, { string: 1, fret: 0 },
      { string: 2, fret: 0 }, { string: 3, fret: 0 },
      { string: 5, fret: 2 }, { string: 3, fret: 0 }, { string: 2, fret: 0 }, { string: 1, fret: 0 },
      { string: 2, fret: 0 }, { string: 3, fret: 0 },
      { string: 6, fret: 0, beats: 2 },
    ],
  },
  {
    id: 'blues-riff-e',
    title: 'Riff Blues en Mi',
    level: 3,
    bpm: 95,
    tip: 'Un grand classique sur les cordes graves ! Utilise l\u2019annulaire sur la case 3 et le majeur sur la case 2.',
    notes: [
      { string: 6, fret: 0 }, { string: 6, fret: 3 }, { string: 5, fret: 0 }, { string: 5, fret: 1 },
      { string: 5, fret: 2 }, { string: 4, fret: 0 }, { string: 4, fret: 2 }, { string: 5, fret: 2 },
      { string: 5, fret: 1 }, { string: 5, fret: 0 }, { string: 6, fret: 3 }, { string: 6, fret: 0, beats: 2 },
    ],
  },
];
