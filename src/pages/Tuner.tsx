import { useEffect, useRef, useState } from 'react';
import { beep, playMidi, speak } from '../lib/feedback';
import { freqToMidi, midiName, openStringMidi } from '../lib/music';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';

const STRINGS = [6, 5, 4, 3, 2, 1];

export default function Tuner() {
  const { settings } = useProgress();
  const mic = useMicrophone();
  const [manual, setManual] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [cents, setCents] = useState<number | null>(null);
  const [tuned, setTuned] = useState<Set<number>>(new Set());
  const smooth = useRef<number | null>(null);
  const inTuneSince = useRef<number | null>(null);

  useEffect(() => {
    const freq = mic.frame?.freq;
    if (!freq) {
      inTuneSince.current = null;
      return;
    }
    const m = freqToMidi(freq);
    const s = manual ?? STRINGS.reduce((a, b) => (Math.abs(m - openStringMidi(b)) < Math.abs(m - openStringMidi(a)) ? b : a));
    const raw = (m - openStringMidi(s)) * 100;
    if (target !== s) smooth.current = raw;
    smooth.current = smooth.current === null ? raw : smooth.current * 0.8 + raw * 0.2;
    setTarget(s);
    setCents(smooth.current);

    if (Math.abs(smooth.current) < 5) {
      inTuneSince.current ??= Date.now();
      if (Date.now() - inTuneSince.current > 1000 && !tuned.has(s)) {
        const next = new Set(tuned).add(s);
        setTuned(next);
        beep('ok');
        if (next.size === 6) {
          speak('Bravo, ta guitare est accordée !', { force: true });
          progress.set((st) => ({ tuned: st.tuned + 1 }));
          progress.addXp(10);
        } else {
          speak(`Corde ${s} accordée.`, { force: true });
        }
      }
    } else {
      inTuneSince.current = null;
    }
  }, [mic.frame, manual, target, tuned]);

  const c = cents ?? 0;
  const clamped = Math.max(-50, Math.min(50, c));
  const color = Math.abs(c) < 5 ? '#22e584' : Math.abs(c) < 20 ? '#ffb020' : '#ff4d6d';
  const hasNote = !!mic.frame?.freq && target !== null;

  return (
    <div className="page">
      <header className="page-head">
        <h1>🎚️ Accordeur</h1>
        <p className="muted">Joue une corde à vide : l'aiguille doit s'arrêter au centre.</p>
      </header>

      <div className="tuner-layout">
        <section className="card tuner-card">
          {!mic.active ? (
            <button className="btn big" onClick={mic.start}>🎙️ Démarrer l'accordeur</button>
          ) : (
            <>
              <svg viewBox="0 0 300 170" className="gauge">
                <path d="M 30 150 A 120 120 0 0 1 270 150" fill="none" stroke="#2c2c44" strokeWidth={18} strokeLinecap="round" />
                <path d="M 141 31 A 120 120 0 0 1 159 31" fill="none" stroke="#22e584" strokeWidth={18} />
                {[-50, -25, 0, 25, 50].map((t) => {
                  const a = ((t * 0.9 - 90) * Math.PI) / 180;
                  return (
                    <text key={t} x={150 + Math.cos(a) * 95} y={150 + Math.sin(a) * 95 + 4} className="gauge-tick">{t}</text>
                  );
                })}
                <g style={{ transform: `rotate(${hasNote ? clamped * 0.9 : 0}deg)`, transformOrigin: '150px 150px', transition: 'transform 0.08s' }}>
                  <line x1={150} y1={150} x2={150} y2={40} stroke={hasNote ? color : '#555'} strokeWidth={5} strokeLinecap="round" />
                </g>
                <circle cx={150} cy={150} r={9} fill={hasNote ? color : '#555'} />
              </svg>
              <div className="tuner-note" style={{ color: hasNote ? color : undefined }}>
                {hasNote ? midiName(openStringMidi(target!), settings.notation) : '—'}
              </div>
              <div className="tuner-msg">
                {!hasNote
                  ? 'Joue une corde…'
                  : Math.abs(c) < 5
                    ? '✅ Juste !'
                    : c < 0
                      ? `⬆️ Trop bas (${Math.round(c)} cents) : tends la corde`
                      : `⬇️ Trop haut (+${Math.round(c)} cents) : détends la corde`}
              </div>
              <button className="btn ghost small" onClick={mic.stop}>Arrêter</button>
            </>
          )}
          {mic.error && <p className="error">{mic.error}</p>}
        </section>

        <section className="card">
          <h3>Cordes</h3>
          <p className="muted small">Clique pour cibler une corde (sinon détection automatique). 🔊 pour entendre la note.</p>
          <div className="string-list">
            {STRINGS.map((s) => (
              <div key={s} className={`string-item ${target === s && hasNote ? 'current' : ''} ${tuned.has(s) ? 'tuned' : ''}`}>
                <button className={`chip ${manual === s ? 'active' : ''}`} onClick={() => setManual(manual === s ? null : s)}>
                  {s} · {midiName(openStringMidi(s), settings.notation)}
                </button>
                <button className="btn small ghost" onClick={() => playMidi(openStringMidi(s))} aria-label="Écouter">🔊</button>
                <span>{tuned.has(s) ? '✅' : ''}</span>
              </div>
            ))}
          </div>
          <div className="row">
            <button className="chip" onClick={() => setManual(null)} disabled={manual === null}>🔄 Auto</button>
            <button className="chip" onClick={() => setTuned(new Set())}>Réinitialiser</button>
          </div>
        </section>
      </div>
    </div>
  );
}
