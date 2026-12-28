export interface SongBar {
  /** Identifiant d'accord dans CHORD_MAP (ex: 'Em', 'G', 'C') */
  chord: string;
  /** Parole ou repère visuel optionnel affiché sous la mesure */
  cue?: string;
}

export interface GuidedSong {
  id: string;
  title: string;
  style: string;
  level: 1 | 2 | 3;
  bpm: number;
  beatsPerBar: number;
  strumHint: string;
  bars: SongBar[];
}

export const GUIDED_SONGS: GuidedSong[] = [
  {
    id: 'ballade-2',
    title: 'Première ballade (2 accords)',
    style: 'Acoustique lent',
    level: 1,
    bpm: 68,
    beatsPerBar: 4,
    strumHint: 'Gratte 1 fois par mesure (ou 4 coups vers le bas : ↓ ↓ ↓ ↓)',
    bars: [
      { chord: 'Em', cue: 'Intro' }, { chord: 'Em' },
      { chord: 'Am', cue: 'Changement !' }, { chord: 'Am' },
      { chord: 'Em', cue: 'Retour' }, { chord: 'Em' },
      { chord: 'Am' }, { chord: 'Em', cue: 'Fin' },
    ],
  },
  {
    id: 'folk-3',
    title: 'Balade Folk (3 accords)',
    style: 'Folk',
    level: 1,
    bpm: 74,
    beatsPerBar: 4,
    strumHint: '↓ ↓ ↓ ↓ sur chaque mesure',
    bars: [
      { chord: 'G', cue: 'Couplet' }, { chord: 'D' }, { chord: 'Em' }, { chord: 'Em' },
      { chord: 'G', cue: 'Suite' }, { chord: 'D' }, { chord: 'Em' }, { chord: 'G', cue: 'Fin' },
    ],
  },
  {
    id: 'pop-4-chords',
    title: 'Les 4 accords magiques',
    style: 'Pop / Rock',
    level: 2,
    bpm: 80,
    beatsPerBar: 4,
    strumHint: 'Rythme feu de camp : ↓ · ↓ ↑ · ↑ ↓ ↑ (ou 4 noires)',
    bars: [
      { chord: 'G', cue: 'I' }, { chord: 'D', cue: 'V' }, { chord: 'Em', cue: 'vi' }, { chord: 'C', cue: 'IV' },
      { chord: 'G', cue: 'I' }, { chord: 'D', cue: 'V' }, { chord: 'Em', cue: 'vi' }, { chord: 'C', cue: 'IV' },
    ],
  },
  {
    id: 'campfire-am',
    title: 'Soirée feu de camp',
    style: 'Folk / Pop',
    level: 2,
    bpm: 78,
    beatsPerBar: 4,
    strumHint: 'Laisse bien sonner les cordes aiguës',
    bars: [
      { chord: 'Am', cue: 'Départ' }, { chord: 'C' }, { chord: 'G' }, { chord: 'D' },
      { chord: 'Am', cue: 'Refrain' }, { chord: 'C' }, { chord: 'G' }, { chord: 'Em', cue: 'Fin' },
    ],
  },
  {
    id: 'blues-12-a',
    title: 'Blues 12 mesures en La',
    style: 'Blues',
    level: 3,
    bpm: 86,
    beatsPerBar: 4,
    strumHint: 'Un grand classique ! 4 coups réguliers par mesure.',
    bars: [
      { chord: 'A', cue: '1' }, { chord: 'A', cue: '2' }, { chord: 'A', cue: '3' }, { chord: 'A', cue: '4' },
      { chord: 'D', cue: '5' }, { chord: 'D', cue: '6' }, { chord: 'A', cue: '7' }, { chord: 'A', cue: '8' },
      { chord: 'E', cue: '9' }, { chord: 'D', cue: '10' }, { chord: 'A', cue: '11' }, { chord: 'E', cue: '12 (Turnaround)' },
    ],
  },
];
