import { openStringMidi, pcName, type Notation } from '../lib/music';

export interface Dot {
  string: number;
  fret: number;
  finger?: number;
  label?: string;
  status?: 'ok' | 'error' | 'idle';
  midi?: number;
}

interface Props {
  dots: Dot[];
  muted?: number[];
  frets?: number;
  notation: Notation;
  showOpen?: boolean;
  onDotClick?: (dot: Dot) => void;
}

const COLORS = { ok: '#22e584', error: '#ff4d6d', idle: '#a46bff' };

/**
 * Manche virtuel vu comme dans le miroir de la caméra :
 * sillet à gauche, corde de Mi grave en haut.
 */
export default function Fretboard({ dots, muted = [], frets = 5, notation, showOpen = true, onDotClick }: Props) {
  const W = frets > 7 ? 760 : 460;
  const H = 200;
  const nutX = 64;
  const top = 26;
  const spacing = (H - 2 * top) / 5;
  const fretW = (W - nutX - 16) / frets;
  const yOf = (s: number) => top + (6 - s) * spacing;
  const xOf = (f: number) => (f === 0 ? nutX - 16 : nutX + (f - 0.5) * fretW);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="fretboard" role="img" aria-label="Manche de guitare">
      <rect x={nutX} y={top - 10} width={W - nutX - 16} height={5 * spacing + 20} rx={6} fill="#2a1c12" />
      {[3, 5, 7, 9].filter((f) => f <= frets).map((f) => (
        <circle key={f} cx={nutX + (f - 0.5) * fretW} cy={top + 2.5 * spacing} r={6} fill="#5c4632" />
      ))}
      {frets >= 12 && (
        <>
          <circle cx={nutX + 11.5 * fretW} cy={top + 1.5 * spacing} r={6} fill="#5c4632" />
          <circle cx={nutX + 11.5 * fretW} cy={top + 3.5 * spacing} r={6} fill="#5c4632" />
        </>
      )}
      {Array.from({ length: frets + 1 }, (_, f) => (
        <line key={f} x1={nutX + f * fretW} x2={nutX + f * fretW} y1={top - 10} y2={top + 5 * spacing + 10}
          stroke={f === 0 ? '#f4ecd8' : '#9aa0a6'} strokeWidth={f === 0 ? 6 : 2} />
      ))}
      {Array.from({ length: frets }, (_, i) => (
        <text key={i} x={nutX + (i + 0.5) * fretW} y={H - 4} className="fb-fretnum">{i + 1}</text>
      ))}
      {[6, 5, 4, 3, 2, 1].map((s) => (
        <g key={s}>
          <line x1={nutX} x2={W - 16} y1={yOf(s)} y2={yOf(s)} stroke="#d8d2c4" strokeWidth={0.8 + (s - 1) * 0.45} />
          <text x={8} y={yOf(s) + 4} className="fb-label">{pcName(openStringMidi(s), notation)}</text>
          {muted.includes(s) && <text x={nutX - 22} y={yOf(s) + 5} className="fb-muted">✕</text>}
          {showOpen && !muted.includes(s) && !dots.some((d) => d.string === s) && (
            <circle cx={nutX - 16} cy={yOf(s)} r={6} fill="none" stroke="#22e584" strokeWidth={2} />
          )}
        </g>
      ))}
      {dots.map((d, i) => {
        const text = d.label ?? (d.finger !== undefined ? String(d.finger) : undefined);
        return (
          <g
            key={i}
            className={`fb-dot ${onDotClick ? 'clickable' : ''}`}
            onClick={onDotClick ? () => onDotClick(d) : undefined}
          >
            <circle cx={xOf(d.fret)} cy={yOf(d.string)} r={12} fill={COLORS[d.status ?? 'idle']}
              stroke="#fff" strokeWidth={d.status === 'error' ? 2.5 : 1} />
            {text !== undefined && (
              <text x={xOf(d.fret)} y={yOf(d.string) + 4} className="fb-finger" style={{ fontSize: text.length > 2 ? 10 : 12 }}>
                {text}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
