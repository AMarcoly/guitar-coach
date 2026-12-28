import { useCallback, useEffect, useRef, useState } from 'react';
import Fretboard from '../components/Fretboard';
import Staff from '../components/Staff';
import { beep, playMidi, speak } from '../lib/feedback';
import { firstPosition, freqToMidi, isNatural, mod12, NATURAL_PCS, pcName } from '../lib/music';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';

const LEVELS = [
  { id: 1, name: 'La portée', desc: 'Mi → Fa, sans lignes supplémentaires', min: 64, max: 77, unlockAt: 0 },
  { id: 2, name: 'Lignes supplémentaires', desc: 'Do → La', min: 60, max: 81, unlockAt: 10 },
  { id: 3, name: '1ʳᵉ position complète', desc: 'Mi grave → Sol aigu', min: 52, max: 79, unlockAt: 20 },
];

function randomNote(min: number, max: number, prev?: number): number {
  const pool: number[] = [];
  for (let m = min; m <= max; m++) if (isNatural(m) && m !== prev) pool.push(m);
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function Reading() {
  const p = useProgress();
  const { notation } = p.settings;
  const [level, setLevel] = useState(LEVELS[0]);
  const [note, setNote] = useState(() => randomNote(64, 77));
  const [answer, setAnswer] = useState<{ pc: number; ok: boolean } | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ good: 0, total: 0 });
  const [mode, setMode] = useState<'buttons' | 'mic'>('buttons');
  const mic = useMicrophone();
  const timer = useRef<number | undefined>(undefined);
  const askedAt = useRef(Date.now());
  const stable = useRef<{ pc: number; since: number } | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const next = useCallback(
    (lvl = level) => {
      setNote((prev) => randomNote(lvl.min, lvl.max, prev));
      setAnswer(null);
      askedAt.current = Date.now();
      stable.current = null;
    },
    [level],
  );

  const submit = useCallback(
    (pc: number) => {
      if (answer) return;
      const ok = mod12(pc) === mod12(note);
      setAnswer({ pc: mod12(pc), ok });
      setScore((s) => ({ good: s.good + (ok ? 1 : 0), total: s.total + 1 }));
      if (ok) {
        const st = streak + 1;
        setStreak(st);
        beep('ok');
        speak(`Oui, ${pcName(note, 'fr')} !`, { force: true });
        progress.addXp(5);
        progress.set((s) => ({ readingCorrect: s.readingCorrect + 1, readingBest: Math.max(s.readingBest, st) }));
      } else {
        setStreak(0);
        beep('error');
        speak(`Non, c'était ${pcName(note, 'fr')}.`, { force: true });
        progress.recordError(`reading:${mod12(note)}`, `Lecture — ${pcName(note, 'fr')} / ${pcName(note, 'en')}`);
      }
      // En mode micro on évite de rejouer la note (le micro l'entendrait)
      if (mode === 'buttons') playMidi(note - 12);
      timer.current = window.setTimeout(() => next(), ok ? 1300 : 2600);
    },
    [answer, note, streak, mode, next],
  );

  // Réponse au micro : la note jouée doit rester stable ~350 ms
  useEffect(() => {
    if (mode !== 'mic' || answer || Date.now() - askedAt.current < 700) return;
    const freq = mic.frame?.freq;
    if (!freq) {
      stable.current = null;
      return;
    }
    const pc = mod12(Math.round(freqToMidi(freq)));
    if (!stable.current || stable.current.pc !== pc) stable.current = { pc, since: Date.now() };
    else if (Date.now() - stable.current.since > 350) submit(pc);
  }, [mic.frame, mode, answer, submit]);

  const pos = firstPosition(note - 12);
  const noteColor = !answer ? '#ffffff' : answer.ok ? '#22e584' : '#ff4d6d';

  return (
    <div className="page">
      <header className="page-head">
        <h1>🎼 Lecture de notes</h1>
        <p className="muted">Lis la note sur la portée (clé de sol) et réponds avec les boutons… ou joue-la sur ta guitare !</p>
      </header>

      <div className="row wrap">
        {LEVELS.map((l) => {
          const unlocked = p.readingBest >= l.unlockAt;
          return (
            <button key={l.id} disabled={!unlocked} className={`chip ${level.id === l.id ? 'active' : ''}`}
              title={unlocked ? l.desc : `Fais une série de ${l.unlockAt} pour débloquer`}
              onClick={() => { setLevel(l); next(l); }}>
              Niveau {l.id} · {l.name} {!unlocked && '🔒'}
            </button>
          );
        })}
      </div>

      <div className="reading-layout">
        <section className="card reading-card">
          <div className="reading-stats">
            <span>🔥 Série : <strong>{streak}</strong></span>
            <span>🎯 {score.good}/{score.total}</span>
            <span>🏅 Record : {p.readingBest}</span>
          </div>
          <Staff midi={note} color={noteColor} />
          <div className="answer-feedback">
            {answer ? (answer.ok ? `✅ ${pcName(note, notation)} !` : `❌ C'était ${pcName(note, notation)} (tu as répondu ${pcName(answer.pc, notation)})`) : 'Quelle est cette note ?'}
          </div>

          <div className="row center">
            <button className={`chip ${mode === 'buttons' ? 'active' : ''}`} onClick={() => { setMode('buttons'); mic.stop(); }}>🖱️ Boutons</button>
            <button className={`chip ${mode === 'mic' ? 'active' : ''}`} onClick={() => { setMode('mic'); void mic.start(); }}>🎸 Jouer la note</button>
          </div>

          {mode === 'buttons' ? (
            <div className="note-buttons">
              {NATURAL_PCS.map((pc) => (
                <button key={pc} className={`note-btn ${answer && pc === mod12(note) ? 'right' : ''} ${answer && !answer.ok && pc === answer.pc ? 'wrong' : ''}`}
                  disabled={!!answer} onClick={() => submit(pc)}>
                  {pcName(pc, notation)}
                </button>
              ))}
            </div>
          ) : (
            <div className="mic-hint">
              {mic.error ?? (mic.frame?.freq ? `J'entends : ${pcName(Math.round(freqToMidi(mic.frame.freq)), notation)}` : '🎙️ Joue la note sur ta guitare…')}
            </div>
          )}
        </section>

        <section className="card">
          <h3>Où la jouer ?</h3>
          <p className="muted small">La guitare sonne une octave plus bas que la note écrite.</p>
          {answer && pos ? (
            <>
              <Fretboard notation={notation} showOpen={false} dots={[{ string: pos.string, fret: pos.fret, status: 'ok' }]} />
              <p>Corde {pos.string}, {pos.fret === 0 ? 'à vide' : `case ${pos.fret}`}</p>
              <button className="btn small ghost" onClick={() => playMidi(note - 12)}>🔊 Réécouter</button>
            </>
          ) : (
            <p className="muted">La position s'affichera après ta réponse.</p>
          )}
          <details className="memo">
            <summary>📌 Moyen mnémotechnique</summary>
            <p>Lignes (de bas en haut) : <strong>Mi Sol Si Ré Fa</strong></p>
            <p>Interlignes : <strong>Fa La Do Mi</strong></p>
          </details>
        </section>
      </div>
    </div>
  );
}
