import { mod12 } from '../lib/music';

const LETTER_INDEX: Record<number, number> = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };

/** Indice diatonique d'une note naturelle (Do0 = 0). */
const diatonic = (midi: number) => (Math.floor(midi / 12) - 1) * 7 + LETTER_INDEX[mod12(midi)];

interface Props {
  /** Note écrite (MIDI, naturelle) */
  midi: number;
  color?: string;
}

/** Portée en clé de sol avec une ronde. */
export default function Staff({ midi, color = '#ffffff' }: Props) {
  const W = 320;
  const H = 220;
  const gap = 16;
  const bottom = 130; // ligne du Mi (E4)
  const step = diatonic(midi) - diatonic(64);
  const yOf = (s: number) => bottom - (s * gap) / 2;
  const noteX = 210;
  const y = yOf(step);

  const ledgers: number[] = [];
  for (let s = -2; s >= step; s -= 2) ledgers.push(s);
  for (let s = 10; s <= step; s += 2) ledgers.push(s);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="staff" role="img" aria-label="Portée musicale">
      {[0, 2, 4, 6, 8].map((s) => (
        <line key={s} x1={10} x2={W - 10} y1={yOf(s)} y2={yOf(s)} stroke="#c9c9e0" strokeWidth={1.6} />
      ))}
      <text x={14} y={bottom + gap * 0.95} className="staff-clef" style={{ fontSize: gap * 6.2 }}>𝄞</text>
      {ledgers.map((s) => (
        <line key={s} x1={noteX - 22} x2={noteX + 22} y1={yOf(s)} y2={yOf(s)} stroke="#c9c9e0" strokeWidth={1.6} />
      ))}
      <ellipse cx={noteX} cy={y} rx={gap * 0.78} ry={gap * 0.52} fill="none" stroke={color} strokeWidth={4}
        transform={`rotate(-20 ${noteX} ${y})`} className="staff-note" />
    </svg>
  );
}
