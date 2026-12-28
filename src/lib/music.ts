export type Notation = 'fr' | 'en';

const FR = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Classes de hauteur des notes naturelles (sans altération). */
export const NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11];

export const mod12 = (n: number) => ((n % 12) + 12) % 12;

export function pcName(pc: number, notation: Notation): string {
  return (notation === 'fr' ? FR : EN)[mod12(pc)];
}

/** Nom d'une note MIDI. Convention française : La3 = 440 Hz ; anglaise : A4 = 440 Hz. */
export function midiName(midi: number, notation: Notation, withOctave = true): string {
  const octave = Math.floor(midi / 12) - 1 - (notation === 'fr' ? 1 : 0);
  return pcName(midi, notation) + (withOctave ? String(octave) : '');
}

export const freqToMidi = (f: number) => 69 + 12 * Math.log2(f / 440);
export const midiToFreq = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Accordage standard, index 0 = 6ᵉ corde (Mi grave) … index 5 = 1ʳᵉ corde (Mi aigu). */
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64];

/** MIDI de la corde à vide. `string` : 6 = Mi grave … 1 = Mi aigu. */
export const openStringMidi = (string: number) => STANDARD_TUNING[6 - string];

export const isNatural = (midi: number) => NATURAL_PCS.includes(mod12(midi));

/** Position (1ʳᵉ position, cases 0-4) pour jouer une note qui *sonne* à `midi`. */
export function firstPosition(midi: number): { string: number; fret: number } | null {
  let best: { string: number; fret: number } | null = null;
  for (let s = 6; s >= 1; s--) {
    const fret = midi - openStringMidi(s);
    if (fret >= 0 && fret <= 4 && (!best || fret < best.fret)) best = { string: s, fret };
  }
  return best;
}
