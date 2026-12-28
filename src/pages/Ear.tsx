import { useCallback, useEffect, useRef, useState } from 'react';
import Fretboard from '../components/Fretboard';
import Staff from '../components/Staff';
import {
  INTERVALS,
  playEarChord,
  playInterval,
  randomEarChord,
  randomEarNote,
  randomInterval,
  type ChordQuality,
} from '../lib/ear';
import { beep, playMidi, speak } from '../lib/feedback';
import { firstPosition, freqToMidi, mod12, NATURAL_PCS, pcName } from '../lib/music';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';

type Tab = 'chords' | 'intervals' | 'notes';

export default function Ear() {
  const [tab, setTab] = useState<Tab>('chords');
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ good: 0, total: 0 });
  const p = useProgress();

  const onResult = useCallback(
    (ok: boolean, errorKey?: string, errorLabel?: string) => {
      setScore((s) => ({ good: s.good + (ok ? 1 : 0), total: s.total + 1 }));
      if (ok) {
        setStreak((prev) => {
          const next = prev + 1;
          progress.set((s) => ({ earCorrect: s.earCorrect + 1, earBest: Math.max(s.earBest, next) }));
          return next;
        });
        progress.addXp(5);
        beep('ok');
      } else {
        setStreak(0);
        beep('error');
        if (errorKey && errorLabel) progress.recordError(errorKey, errorLabel);
      }
    },
    [],
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1>👂 Oreille musicale</h1>
        <p className="muted">Entraîne ton oreille à reconnaître les accords, les intervalles et les notes.</p>
      </header>

      <div className="row between wrap">
        <div className="row wrap" style={{ marginTop: 0 }}>
          <button className={`chip ${tab === 'chords' ? 'active' : ''}`} onClick={() => setTab('chords')}>
            😊 Majeur / Mineur
          </button>
          <button className={`chip ${tab === 'intervals' ? 'active' : ''}`} onClick={() => setTab('intervals')}>
            📏 Intervalles
          </button>
          <button className={`chip ${tab === 'notes' ? 'active' : ''}`} onClick={() => setTab('notes')}>
            🎵 Notes simples
          </button>
        </div>
        <div className="reading-stats">
          <span>🔥 Série : <strong>{streak}</strong></span>
          <span>🎯 {score.good}/{score.total}</span>
          <span>🏅 Record : {p.earBest}</span>
        </div>
      </div>

      {tab === 'chords' && <EarChordsTab onResult={onResult} />}
      {tab === 'intervals' && <EarIntervalsTab onResult={onResult} />}
      {tab === 'notes' && <EarNotesTab onResult={onResult} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. MAJEUR OU MINEUR                                                        */
/* -------------------------------------------------------------------------- */

function EarChordsTab({ onResult }: { onResult: (ok: boolean, k?: string, l?: string) => void }) {
  const { notation } = useProgress().settings;
  const [q, setQ] = useState(() => randomEarChord());
  const [answer, setAnswer] = useState<{ picked: ChordQuality; ok: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const next = useCallback(() => {
    const nq = randomEarChord(q.rootMidi);
    setQ(nq);
    setAnswer(null);
    playEarChord(nq);
  }, [q.rootMidi]);

  const submit = (picked: ChordQuality) => {
    if (answer) return;
    const ok = picked === q.quality;
    setAnswer({ picked, ok });
    const label = q.quality === 'major' ? 'Majeur' : 'Mineur';
    onResult(ok, `ear:chord:${q.quality}`, `Oreille — Accord ${label}`);
    speak(ok ? `Oui, ${label} !` : `Non, c'était ${label}.`, { force: true });
    timer.current = window.setTimeout(next, ok ? 1500 : 2600);
  };

  return (
    <div className="reading-layout">
      <section className="card reading-card">
        <h2>Accord majeur ou mineur ?</h2>
        <div className="row center">
          <button className="btn big" onClick={() => playEarChord(q, false)}>🔊 Écouter l'accord</button>
          <button className="btn ghost" onClick={() => playEarChord(q, true)}>🎸 En arpège</button>
        </div>

        <div className="answer-feedback">
          {!answer
            ? 'Écoute la couleur de l\u2019accord…'
            : answer.ok
              ? `✅ Bravo ! C'était ${pcName(q.rootMidi, notation)} ${q.quality === 'major' ? 'Majeur' : 'Mineur'}`
              : `❌ C'était ${pcName(q.rootMidi, notation)} ${q.quality === 'major' ? 'Majeur' : 'Mineur'}`}
        </div>

        <div className="ear-choices two">
          <button
            className={`ear-btn ${answer && q.quality === 'major' ? 'right' : ''} ${answer && !answer.ok && answer.picked === 'major' ? 'wrong' : ''}`}
            disabled={!!answer}
            onClick={() => submit('major')}
          >
            <span className="ear-emoji">☀️</span>
            <strong>Majeur</strong>
            <span className="muted small">Joyeux, lumineux</span>
          </button>
          <button
            className={`ear-btn ${answer && q.quality === 'minor' ? 'right' : ''} ${answer && !answer.ok && answer.picked === 'minor' ? 'wrong' : ''}`}
            disabled={!!answer}
            onClick={() => submit('minor')}
          >
            <span className="ear-emoji">🌙</span>
            <strong>Mineur</strong>
            <span className="muted small">Doux, mélancolique</span>
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Astuce d'écoute</h3>
        <p className="tip">
          💡 La seule différence entre un accord majeur et un accord mineur est une seule note (la tierce), abaissée d'un demi-ton dans l'accord mineur.
        </p>
        <p className="muted small" style={{ marginTop: 12 }}>
          Si tu hésites, clique sur <strong>En arpège</strong> pour entendre les notes une par une.
        </p>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. INTERVALLES                                                             */
/* -------------------------------------------------------------------------- */

function EarIntervalsTab({ onResult }: { onResult: (ok: boolean, k?: string, l?: string) => void }) {
  const [level, setLevel] = useState<1 | 2>(1);
  const [q, setQ] = useState(() => randomInterval(1));
  const [answer, setAnswer] = useState<{ semitones: number; ok: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const options = INTERVALS.filter((i) => i.level <= level);

  const next = useCallback(
    (lvl = level) => {
      const nq = randomInterval(lvl, q.interval.semitones);
      setQ(nq);
      setAnswer(null);
      playInterval(nq, false);
    },
    [level, q.interval.semitones],
  );

  const submit = (semitones: number) => {
    if (answer) return;
    const ok = semitones === q.interval.semitones;
    setAnswer({ semitones, ok });
    onResult(ok, `ear:int:${q.interval.semitones}`, `Oreille — ${q.interval.name}`);
    speak(ok ? `Oui, ${q.interval.name} !` : `C'était une ${q.interval.name}.`, { force: true });
    timer.current = window.setTimeout(() => next(), ok ? 1700 : 3000);
  };

  return (
    <div className="reading-layout">
      <section className="card reading-card">
        <div className="row center" style={{ marginTop: 0 }}>
          <button
            className={`chip ${level === 1 ? 'active' : ''}`}
            onClick={() => {
              setLevel(1);
              next(1);
            }}
          >
            Niveau 1 · Essentiels (5)
          </button>
          <button
            className={`chip ${level === 2 ? 'active' : ''}`}
            onClick={() => {
              setLevel(2);
              next(2);
            }}
          >
            Niveau 2 · Complet (9)
          </button>
        </div>

        <div className="row center">
          <button className="btn big" onClick={() => playInterval(q, false)}>🔊 Écouter (2 notes)</button>
          <button className="btn ghost" onClick={() => playInterval(q, true)}>🎶 Ensemble</button>
        </div>

        <div className="answer-feedback">
          {!answer
            ? 'Quel est l\u2019écart entre ces deux notes ?'
            : answer.ok
              ? `✅ ${q.interval.name} (${q.interval.semitones} demi-tons)`
              : `❌ C'était : ${q.interval.name} — repère : ${q.interval.songHint}`}
        </div>

        <div className="ear-choices grid">
          {options.map((o) => (
            <button
              key={o.semitones}
              className={`ear-btn compact ${answer && o.semitones === q.interval.semitones ? 'right' : ''} ${answer && !answer.ok && answer.semitones === o.semitones ? 'wrong' : ''}`}
              disabled={!!answer}
              onClick={() => submit(o.semitones)}
            >
              <strong>{o.name}</strong>
              <span className="muted small">{o.semitones} demi-tons</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>📌 Repères chansons</h3>
        <ul className="hint-list">
          {options.map((o) => (
            <li key={o.semitones}>
              <strong>{o.name}</strong> : <span className="muted">{o.songHint}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. NOTES SIMPLES (BOUTONS OU GUITARE AU MICRO)                             */
/* -------------------------------------------------------------------------- */

function EarNotesTab({ onResult }: { onResult: (ok: boolean, k?: string, l?: string) => void }) {
  const { notation } = useProgress().settings;
  const [note, setNote] = useState(() => randomEarNote());
  const [answer, setAnswer] = useState<{ pc: number; ok: boolean } | null>(null);
  const [mode, setMode] = useState<'buttons' | 'mic'>('buttons');
  const mic = useMicrophone();
  const timer = useRef<number | undefined>(undefined);
  const askedAt = useRef(Date.now());
  const stable = useRef<{ pc: number; since: number } | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const next = useCallback(() => {
    const n = randomEarNote(note);
    setNote(n);
    setAnswer(null);
    askedAt.current = Date.now();
    stable.current = null;
    playMidi(n);
  }, [note]);

  const submit = useCallback(
    (pc: number) => {
      if (answer) return;
      const ok = mod12(pc) === mod12(note);
      setAnswer({ pc: mod12(pc), ok });
      onResult(ok, `ear:note:${mod12(note)}`, `Oreille — ${pcName(note, 'fr')} / ${pcName(note, 'en')}`);
      speak(ok ? `Oui, ${pcName(note, 'fr')} !` : `Non, c'était ${pcName(note, 'fr')}.`, { force: true });
      timer.current = window.setTimeout(next, ok ? 1600 : 2800);
    },
    [answer, note, onResult, next],
  );

  // Détection micro (réponse en jouant la note sur la guitare)
  useEffect(() => {
    if (mode !== 'mic' || answer || Date.now() - askedAt.current < 900) return;
    const freq = mic.frame?.freq;
    if (!freq) {
      stable.current = null;
      return;
    }
    const pc = mod12(Math.round(freqToMidi(freq)));
    if (!stable.current || stable.current.pc !== pc) stable.current = { pc, since: Date.now() };
    else if (Date.now() - stable.current.since > 350) submit(pc);
  }, [mic.frame, mode, answer, submit]);

  const pos = firstPosition(note);

  return (
    <div className="reading-layout">
      <section className="card reading-card">
        <div className="row center">
          <button className="btn big" onClick={() => playMidi(note)}>🔊 Écouter la note</button>
          <button className="btn ghost" onClick={() => playMidi(48)}>🎹 Référence ({pcName(0, notation)})</button>
        </div>

        <div className="answer-feedback">
          {!answer
            ? 'Quelle note viens-tu d\u2019entendre ?'
            : answer.ok
              ? `✅ ${pcName(note, notation)} !`
              : `❌ C'était ${pcName(note, notation)} (tu as répondu ${pcName(answer.pc, notation)})`}
        </div>

        <div className="row center">
          <button className={`chip ${mode === 'buttons' ? 'active' : ''}`} onClick={() => { setMode('buttons'); mic.stop(); }}>
            🖱️ Boutons
          </button>
          <button className={`chip ${mode === 'mic' ? 'active' : ''}`} onClick={() => { setMode('mic'); void mic.start(); }}>
            🎸 Retrouver à la guitare
          </button>
        </div>

        {mode === 'buttons' ? (
          <div className="note-buttons">
            {NATURAL_PCS.map((pc) => (
              <button
                key={pc}
                className={`note-btn ${answer && pc === mod12(note) ? 'right' : ''} ${answer && !answer.ok && pc === answer.pc ? 'wrong' : ''}`}
                disabled={!!answer}
                onClick={() => submit(pc)}
              >
                {pcName(pc, notation)}
              </button>
            ))}
          </div>
        ) : (
          <div className="mic-hint">
            {mic.error ??
              (mic.frame?.freq
                ? `J'entends : ${pcName(Math.round(freqToMidi(mic.frame.freq)), notation)}`
                : '🎙️ Joue la note sur ta guitare…')}
          </div>
        )}
      </section>

      <section className="card">
        <h3>Sur la portée & le manche</h3>
        {answer ? (
          <>
            <Staff midi={note + 12} color={answer.ok ? '#22e584' : '#ff4d6d'} />
            {pos && (
              <>
                <Fretboard notation={notation} showOpen={false} dots={[{ string: pos.string, fret: pos.fret, status: 'ok' }]} />
                <p className="muted small">Corde {pos.string}, {pos.fret === 0 ? 'à vide' : `case ${pos.fret}`}</p>
              </>
            )}
          </>
        ) : (
          <p className="muted">
            La note s'affichera sur la portée et le manche après ta réponse. Utilise le bouton <strong>Référence</strong> pour situer la note par rapport au {pcName(0, notation)}.
          </p>
        )}
      </section>
    </div>
  );
}
