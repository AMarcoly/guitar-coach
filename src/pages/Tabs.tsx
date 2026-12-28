import { useCallback, useEffect, useRef, useState } from 'react';
import Fretboard from '../components/Fretboard';
import { beep, playMidi, speak } from '../lib/feedback';
import { freqToMidi, midiName, mod12, openStringMidi, pcName } from '../lib/music';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';
import { TAB_NOTE_MIDI, TAB_PIECES, type TabPiece } from '../lib/tabs';

const STRINGS_TOP_TO_BOTTOM = [1, 2, 3, 4, 5, 6];

export default function Tabs() {
  const p = useProgress();
  const { notation } = p.settings;
  const [pieceId, setPieceId] = useState(TAB_PIECES[0].id);
  const piece: TabPiece = TAB_PIECES.find((x) => x.id === pieceId) ?? TAB_PIECES[0];
  const [mode, setMode] = useState<'step' | 'tempo'>('step');
  const [bpm, setBpm] = useState(piece.bpm);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);

  const mic = useMicrophone();
  const stableRef = useRef<{ midi: number; since: number } | null>(null);
  const lastStepAt = useRef(0);
  const tempoTimer = useRef<number | null>(null);

  const currentNote = piece.notes[Math.min(cursor, piece.notes.length - 1)];
  const currentMidi = TAB_NOTE_MIDI(currentNote);

  const stopTempo = useCallback(() => {
    if (tempoTimer.current !== null) {
      clearTimeout(tempoTimer.current);
      tempoTimer.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(
    (nextPiece?: TabPiece) => {
      stopTempo();
      setCursor(0);
      setDone(false);
      stableRef.current = null;
      if (nextPiece) setBpm(nextPiece.bpm);
    },
    [stopTempo],
  );

  const finishPiece = useCallback(() => {
    setDone(true);
    setPlaying(false);
    beep('ok');
    progress.addXp(15);
    progress.completeTab(piece.id);
    speak(`Bravo ! Tablature ${piece.title} terminée.`, { force: true });
  }, [piece.id, piece.title]);

  const advance = useCallback(() => {
    const now = performance.now();
    if (now - lastStepAt.current < 180) return;
    lastStepAt.current = now;
    stableRef.current = null;
    setCursor((c) => {
      if (c + 1 >= piece.notes.length) {
        finishPiece();
        return c;
      }
      return c + 1;
    });
  }, [piece.notes.length, finishPiece]);

  // Validation au micro en mode Pas à pas
  useEffect(() => {
    if (mode !== 'step' || !mic.active || done) return;
    const freq = mic.frame?.freq;
    if (!freq) {
      stableRef.current = null;
      return;
    }
    const detectedMidi = Math.round(freqToMidi(freq));
    // On accepte la note exacte (ou la même classe de hauteur à ±1 octave pour les harmoniques)
    const match = Math.abs(detectedMidi - currentMidi) <= 0 || mod12(detectedMidi) === mod12(currentMidi);
    if (!match) {
      stableRef.current = null;
      return;
    }
    const now = performance.now();
    if (!stableRef.current || stableRef.current.midi !== currentMidi) {
      stableRef.current = { midi: currentMidi, since: now };
    } else if (now - stableRef.current.since >= 160) {
      beep('ok');
      advance();
    }
  }, [mode, mic.active, mic.frame, done, currentMidi, advance]);

  // Mode défilant au tempo
  useEffect(() => {
    if (mode !== 'tempo' || !playing || done) return;
    const note = piece.notes[cursor];
    if (!note) return;
    playMidi(TAB_NOTE_MIDI(note));
    const ms = ((note.beats ?? 1) * 60000) / bpm;
    tempoTimer.current = window.setTimeout(() => {
      if (cursor + 1 >= piece.notes.length) {
        finishPiece();
      } else {
        setCursor((c) => c + 1);
      }
    }, ms);
    return () => {
      if (tempoTimer.current !== null) clearTimeout(tempoTimer.current);
    };
  }, [mode, playing, cursor, done, bpm, piece.notes, finishPiece]);

  // Raccourci clavier Espace / Flèche droite en mode pas à pas
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'step' && !done && (e.code === 'ArrowRight' || e.code === 'Space')) {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        playMidi(currentMidi);
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, done, currentMidi, advance]);

  const previewAll = () => {
    let t = 0;
    for (const n of piece.notes) {
      playMidi(TAB_NOTE_MIDI(n), t);
      t += ((n.beats ?? 1) * 60) / bpm;
    }
  };

  // Géométrie de la tablature SVG
  const stepW = 54;
  const padL = 62;
  const padR = 32;
  const W = Math.max(540, padL + piece.notes.length * stepW + padR);
  const H = 196;
  const top = 26;
  const gap = 28;
  const yOfString = (s: number) => top + (s - 1) * gap; // corde 1 en haut, corde 6 en bas

  return (
    <div className="page">
      <header className="page-head">
        <h1>🔢 Tablatures</h1>
        <p className="muted">Lis la tablature corde par corde et valide chaque note au micro ou au tempo.</p>
      </header>

      <div className="row wrap">
        {TAB_PIECES.map((tp) => {
          const completed = p.tabsCompleted.includes(tp.id);
          return (
            <button
              key={tp.id}
              className={`chip ${tp.id === piece.id ? 'active' : ''} ${completed ? 'done' : ''}`}
              onClick={() => {
                setPieceId(tp.id);
                reset(tp);
              }}
            >
              Niv. {tp.level} · {tp.title} {completed && '✓'}
            </button>
          );
        })}
      </div>

      <section className="card">
        <div className="row between wrap">
          <div>
            <h2>{piece.title}</h2>
            <p className="muted small">
              Note {cursor + 1} / {piece.notes.length} · Corde {currentNote.string}, {currentNote.fret === 0 ? 'à vide' : `case ${currentNote.fret}`} (<strong>{midiName(currentMidi, notation)}</strong>)
            </p>
          </div>
          <div className="row" style={{ marginTop: 0 }}>
            <button className={`chip ${mode === 'step' ? 'active' : ''}`} onClick={() => { stopTempo(); setMode('step'); }}>
              🎯 Pas à pas
            </button>
            <button className={`chip ${mode === 'tempo' ? 'active' : ''}`} onClick={() => { setMode('tempo'); }}>
              ▶️ Défilant ({bpm} BPM)
            </button>
          </div>
        </div>

        <div className="tab-scroll">
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="tab-svg" role="img" aria-label="Tablature de guitare">
            {/* Curseur de la note courante */}
            <rect
              x={padL + cursor * stepW - 18}
              y={10}
              width={36}
              height={H - 20}
              rx={10}
              fill={done ? '#22e58428' : '#a46bff2c'}
              stroke={done ? '#22e584' : '#00e5ff'}
              strokeWidth={1.5}
            />

            {/* 6 cordes (1 = Mi aigu en haut, 6 = Mi grave en bas) */}
            {STRINGS_TOP_TO_BOTTOM.map((s) => (
              <g key={s}>
                <line x1={46} x2={W - 14} y1={yOfString(s)} y2={yOfString(s)} stroke="#4a4a6a" strokeWidth={1 + (s - 1) * 0.25} />
                <text x={10} y={yOfString(s) + 4} className="tab-str-label">
                  {s}·{pcName(openStringMidi(s), notation)}
                </text>
              </g>
            ))}

            {/* Notes */}
            {piece.notes.map((n, i) => {
              const x = padL + i * stepW;
              const y = yOfString(n.string);
              const isPast = i < cursor || done;
              const isCur = i === cursor && !done;
              const fill = isPast ? '#22e584' : isCur ? '#a46bff' : '#1f1f36';
              return (
                <g
                  key={i}
                  className="tab-note"
                  onClick={() => {
                    setCursor(i);
                    setDone(false);
                    playMidi(TAB_NOTE_MIDI(n));
                  }}
                >
                  <circle cx={x} cy={y} r={13} fill={fill} stroke={isCur ? '#00e5ff' : '#3a3a5c'} strokeWidth={isCur ? 2.5 : 1} />
                  <text x={x} y={y + 4} className="tab-fret-text">{n.fret}</text>
                </g>
              );
            })}
          </svg>
        </div>

        {done && (
          <div className="banner success">
            🎉 Tablature terminée ! +15 XP
            <button className="btn small" onClick={() => reset()}>Rejouer</button>
          </div>
        )}

        <div className="row wrap">
          {mode === 'step' ? (
            <>
              <button className={`btn ${mic.active ? 'danger' : ''}`} onClick={mic.active ? mic.stop : mic.start}>
                {mic.active ? '🎙️ Micro actif (joue la note)' : '🎙️ Activer le micro'}
              </button>
              <button className="btn ghost" onClick={() => { playMidi(currentMidi); advance(); }} disabled={done}>
                Suivante → (Espace)
              </button>
            </>
          ) : (
            <>
              <button
                className={`btn ${playing ? 'danger' : ''}`}
                onClick={() => {
                  if (playing) stopTempo();
                  else {
                    if (done) setCursor(0);
                    setDone(false);
                    setPlaying(true);
                  }
                }}
              >
                {playing ? '⏹️ Pause' : '▶️ Lancer le défilement'}
              </button>
              <label className="row" style={{ marginTop: 0 }}>
                <span className="muted small">{bpm} BPM</span>
                <input type="range" min={40} max={140} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
              </label>
            </>
          )}
          <button className="btn ghost" onClick={previewAll}>🔊 Écouter tout</button>
          <button className="btn ghost" onClick={() => reset()}>↺ Recommencer</button>
        </div>
        {mic.error && <p className="error">{mic.error}</p>}
        {mic.active && mode === 'step' && !done && (
          <p className="muted small" style={{ marginTop: 8 }}>
            {mic.frame?.freq
              ? `🎙️ J'entends : ${midiName(Math.round(freqToMidi(mic.frame.freq)), notation)}`
              : `🎙️ En attente de ${midiName(currentMidi, notation)} (corde ${currentNote.string}, case ${currentNote.fret})…`}
          </p>
        )}
      </section>

      <div className="reading-layout">
        <section className="card">
          <h3>Où poser ton doigt</h3>
          <Fretboard
            notation={notation}
            showOpen={false}
            dots={[{ string: currentNote.string, fret: currentNote.fret, status: done ? 'ok' : 'idle', label: String(currentNote.fret) }]}
          />
          <p className="tip">💡 {piece.tip}</p>
        </section>

        <section className="card">
          <h3>📌 Lire une tablature en 10 secondes</h3>
          <ul className="hint-list">
            <li><strong>6 lignes = 6 cordes</strong> : la plus fine (corde 1, Mi aigu) est en haut, la plus grosse (corde 6, Mi grave) est en bas.</li>
            <li><strong>Un chiffre = une case</strong> : <code>0</code> signifie jouer la corde à vide, <code>2</code> signifie appuyer en 2ᵉ case.</li>
            <li><strong>De gauche à droite</strong> : lis les notes dans l'ordre. Clique sur n'importe quel chiffre de la tablature pour l'écouter !</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
