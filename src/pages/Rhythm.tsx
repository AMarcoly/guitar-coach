import { useCallback, useEffect, useRef, useState } from 'react';
import Fretboard from '../components/Fretboard';
import { CHORD_MAP, chordAudioScore, chordMidis } from '../lib/chords';
import { beep, speak, strum } from '../lib/feedback';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';
import {
  CHORD_DRILLS,
  STRUM_PATTERNS,
  evaluateStrumTiming,
  useMetronome,
  type StrumHit,
} from '../lib/rhythm';

type Tab = 'metronome' | 'strum' | 'changes';

export default function Rhythm() {
  const [tab, setTab] = useState<Tab>('strum');

  return (
    <div className="page">
      <header className="page-head">
        <h1>🥁 Rythme & métronome</h1>
        <p className="muted">Travaille ton tempo, tes rythmes de grattage au micro et tes changements d'accords.</p>
      </header>

      <div className="row wrap">
        <button className={`chip ${tab === 'strum' ? 'active' : ''}`} onClick={() => setTab('strum')}>
          🎸 Grattage en rythme
        </button>
        <button className={`chip ${tab === 'changes' ? 'active' : ''}`} onClick={() => setTab('changes')}>
          ⚡ Changements d'accords (1 min)
        </button>
        <button className={`chip ${tab === 'metronome' ? 'active' : ''}`} onClick={() => setTab('metronome')}>
          ⏱️ Métronome libre
        </button>
      </div>

      {tab === 'metronome' && <MetronomeTab />}
      {tab === 'strum' && <StrumTab />}
      {tab === 'changes' && <ChordChangesTab />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. MÉTRONOME LIBRE                                                         */
/* -------------------------------------------------------------------------- */

function MetronomeTab() {
  const [bpm, setBpm] = useState(80);
  const [beats, setBeats] = useState(4);
  const [sub, setSub] = useState<1 | 2>(1);
  const taps = useRef<number[]>([]);
  const metro = useMetronome({ bpm, beatsPerBar: beats, subdivision: sub, sound: true });

  const onTap = () => {
    const now = performance.now();
    const recent = taps.current.filter((t) => now - t < 2500);
    recent.push(now);
    taps.current = recent.slice(-5);
    if (taps.current.length >= 2) {
      const diffs = taps.current.slice(1).map((t, i) => t - taps.current[i]);
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      setBpm(Math.max(40, Math.min(200, Math.round(60000 / avg))));
    }
  };

  const activeBeat = metro.stepInBar >= 0 ? Math.floor(metro.stepInBar / sub) : -1;

  return (
    <div className="rhythm-grid">
      <section className="card rhythm-main">
        <div className="bpm-display">
          <button className="btn ghost" onClick={() => setBpm((b) => Math.max(40, b - 5))}>−5</button>
          <div className="bpm-value">
            <strong>{bpm}</strong>
            <span className="muted small">BPM</span>
          </div>
          <button className="btn ghost" onClick={() => setBpm((b) => Math.min(200, b + 5))}>+5</button>
        </div>

        <input
          type="range"
          min={40}
          max={200}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          className="bpm-slider"
        />

        <div className="beat-dots">
          {Array.from({ length: beats }, (_, i) => (
            <div
              key={i}
              className={`beat-dot ${i === 0 ? 'accent' : ''} ${activeBeat === i ? 'on' : ''}`}
            >
              {i + 1}
            </div>
          ))}
        </div>

        <div className="row center">
          <button className={`btn big ${metro.running ? 'danger' : ''}`} onClick={metro.running ? metro.stop : metro.start}>
            {metro.running ? '⏹️ Arrêter' : '▶️ Démarrer'}
          </button>
          <button className="btn ghost" onClick={onTap}>👆 Tap tempo</button>
        </div>
      </section>

      <section className="card">
        <h3>Signature & subdivision</h3>
        <div className="row wrap">
          {[2, 3, 4, 6].map((b) => (
            <button key={b} className={`chip ${beats === b ? 'active' : ''}`} onClick={() => setBeats(b)}>
              {b === 6 ? '6/8' : `${b}/4`}
            </button>
          ))}
        </div>
        <h3 style={{ marginTop: 18 }}>Subdivision</h3>
        <div className="row">
          <button className={`chip ${sub === 1 ? 'active' : ''}`} onClick={() => setSub(1)}>♩ Noires</button>
          <button className={`chip ${sub === 2 ? 'active' : ''}`} onClick={() => setSub(2)}>♫ Croches</button>
        </div>
        <p className="tip">💡 Commence lentement (60–75 BPM) : la régularité compte plus que la vitesse.</p>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. GRATTAGE EN RYTHME (DÉTECTION AU MICRO + CLAVIER)                       */
/* -------------------------------------------------------------------------- */

const SESSION_BARS = 8;

function StrumTab() {
  const [patternId, setPatternId] = useState(STRUM_PATTERNS[0].id);
  const pattern = STRUM_PATTERNS.find((p) => p.id === patternId) ?? STRUM_PATTERNS[0];
  const [bpm, setBpm] = useState(pattern.defaultBpm);
  const [soundOn, setSoundOn] = useState(true);
  /** Sensibilité du micro : 1 (peu sensible) à 10 (très sensible), défaut 7 */
  const [sensitivity, setSensitivity] = useState(7);
  const [hits, setHits] = useState<StrumHit[]>([]);
  const [lastHit, setLastHit] = useState<StrumHit | null>(null);
  const [flashOnset, setFlashOnset] = useState(false);
  const [doneSummary, setDoneSummary] = useState<{ accuracy: number; perfect: number; total: number } | null>(null);

  const mic = useMicrophone();
  const usedSteps = useRef<Set<number>>(new Set());
  const baselineRms = useRef(0.005);
  const lastOnset = useRef(0);
  const flashTimer = useRef<number | undefined>(undefined);
  const hitsRef = useRef<StrumHit[]>([]);
  hitsRef.current = hits;

  const metro = useMetronome({
    bpm,
    beatsPerBar: pattern.beatsPerBar,
    subdivision: pattern.subdivision,
    sound: soundOn,
  });

  // Fin automatique après 1 mesure de décompte + SESSION_BARS mesures
  useEffect(() => {
    if (!metro.running) return;
    if (metro.bar >= SESSION_BARS + 1) {
      metro.stop();
      const expectedCount = SESSION_BARS * pattern.steps.filter((s) => s !== '·').length;
      const list = hitsRef.current;
      const perfect = list.filter((h) => h.grade === 'perfect').length;
      const good = list.filter((h) => h.grade === 'good').length;
      const scorePts = perfect + good * 0.6;
      const accuracy = Math.min(100, Math.round((scorePts / Math.max(1, expectedCount)) * 100));
      setDoneSummary({ accuracy, perfect, total: expectedCount });
      progress.addXp(15);
      progress.set((s) => ({
        rhythmSessions: s.rhythmSessions + 1,
        rhythmBestAccuracy: Math.max(s.rhythmBestAccuracy, accuracy),
      }));
      if (accuracy >= 70) {
        beep('ok');
        speak(`Bravo ! ${accuracy} pour cent de précision.`, { force: true });
      } else {
        speak(`Exercice terminé, ${accuracy} pour cent. Essaie un peu plus lentement.`, { force: true });
      }
    }
  }, [metro.bar, metro.running, metro.stop, pattern]);

  const registerOnset = useCallback(
    (nowMs: number) => {
      if (!metro.running || metro.bar < 1) return; // 1ʳᵉ mesure = décompte
      const hit = evaluateStrumTiming(nowMs, metro.recentSteps.current, pattern.steps, usedSteps.current);
      if (!hit) return;
      setLastHit(hit);
      setHits((prev) => [...prev, hit]);
    },
    [metro.running, metro.bar, metro.recentSteps, pattern.steps],
  );

  // Détection des attaques (onsets) au micro : combine volume instantané (fastRms) + flux spectral
  useEffect(() => {
    if (!mic.active || !mic.frame) return;
    const { fastRms, flux } = mic.frame;
    const now = performance.now();
    // Plus `sensitivity` (1..10) est élevé, plus les seuils sont bas
    const t = (11 - sensitivity) / 10; // 0.1 (très sensible) à 1.0 (peu sensible)
    const minVol = 0.005 + t * 0.035; // 0.0085 à 0.04 (défaut ~0.019 → ~0.015)
    const ratio = 1.15 + t * 0.35; // 1.18 à 1.50
    const fluxThresh = 1.4 + t * 3.2; // 1.7 à 4.6 dB de saut moyen

    const volAttack = fastRms > minVol && fastRms > baselineRms.current * ratio;
    const spectralAttack = fastRms > minVol * 0.75 && flux > fluxThresh;

    // Ligne de base lente : suit doucement le volume ambiant/résonance sans effacer l'attaque
    baselineRms.current = baselineRms.current * 0.92 + fastRms * 0.08;

    if ((volAttack || spectralAttack) && now - lastOnset.current > 135) {
      lastOnset.current = now;
      setFlashOnset(true);
      clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlashOnset(false), 160);
      registerOnset(now);
    }
  }, [mic.active, mic.frame, sensitivity, registerOnset]);

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  // Permet aussi de taper Espace pour tester sans guitare
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && metro.running && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        registerOnset(performance.now());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [metro.running, registerOnset]);

  const startExercise = () => {
    usedSteps.current.clear();
    setHits([]);
    setLastHit(null);
    setDoneSummary(null);
    metro.start();
  };

  const selectPattern = (id: string) => {
    metro.stop();
    const p = STRUM_PATTERNS.find((x) => x.id === id)!;
    setPatternId(id);
    setBpm(p.defaultBpm);
    setDoneSummary(null);
  };

  const barLabel = !metro.running
    ? 'Prêt'
    : metro.bar === 0
      ? 'Décompte… prépare-toi !'
      : `Mesure ${Math.min(metro.bar, SESSION_BARS)} / ${SESSION_BARS}`;

  const deltaClamped = lastHit ? Math.max(-180, Math.min(180, lastHit.deltaMs)) : 0;

  return (
    <div className="rhythm-grid">
      <section className="card rhythm-main">
        <div className="row between" style={{ width: '100%' }}>
          <strong>{pattern.name}</strong>
          <span className="muted">{barLabel}</span>
        </div>

        <div className="strum-strip">
          {pattern.steps.map((dir, i) => {
            const isBeat = i % pattern.subdivision === 0;
            const label = isBeat ? String(i / pattern.subdivision + 1) : 'et';
            const active = metro.running && metro.stepInBar === i;
            return (
              <div key={i} className={`strum-cell ${active ? 'active' : ''} ${dir === '·' ? 'rest' : ''}`}>
                <span className="strum-arrow">{dir}</span>
                <span className="muted small">{label}</span>
              </div>
            );
          })}
        </div>

        <div className="timing-box">
          <div className="timing-labels">
            <span>Trop tôt</span>
            <span>Pile !</span>
            <span>Trop tard</span>
          </div>
          <div className="timing-track">
            <div className="timing-center" />
            {lastHit && (
              <div
                className={`timing-marker ${lastHit.grade}`}
                style={{ left: `${50 + (deltaClamped / 180) * 45}%` }}
              />
            )}
          </div>
          <div className="timing-msg">
            {!lastHit
              ? metro.running
                ? 'Gratte ta guitare (ou appuie sur Espace) en rythme !'
                : 'Lance l\u2019exercice pour commencer.'
              : lastHit.grade === 'perfect'
                ? `✅ Parfait ! (${lastHit.deltaMs >= 0 ? '+' : ''}${Math.round(lastHit.deltaMs)} ms)`
                : lastHit.grade === 'good'
                  ? `👍 Bien (${lastHit.deltaMs < 0 ? 'un peu tôt' : 'un peu tard'})`
                  : `❌ Décalé (${lastHit.deltaMs < 0 ? 'trop tôt' : 'trop tard'})`}
          </div>
        </div>

        {doneSummary && (
          <div className={`banner ${doneSummary.accuracy >= 70 ? 'success' : 'info'}`} style={{ width: '100%' }}>
            <span>
              🥁 Terminé ! Précision : <strong>{doneSummary.accuracy} %</strong> ({doneSummary.perfect} coups parfaits / {doneSummary.total}) · +15 XP
            </span>
          </div>
        )}

        <div className="row center">
          <button className={`btn big ${metro.running ? 'danger' : ''}`} onClick={metro.running ? metro.stop : startExercise}>
            {metro.running ? '⏹️ Arrêter' : '▶️ Lancer (8 mesures)'}
          </button>
          <button className={`btn ${mic.active ? 'danger' : 'ghost'}`} onClick={mic.active ? mic.stop : mic.start}>
            {mic.active ? '🎙️ Micro actif' : '🎙️ Activer le micro'}
          </button>
        </div>
        {mic.active && (
          <div className="meter" style={{ width: '100%' }}>
            <span>🎙️ Niveau</span>
            <div className="meter-bar">
              <div
                className={`meter-fill ${flashOnset ? 'ok' : ''}`}
                style={{ width: `${Math.min(100, Math.round((mic.frame?.fastRms ?? 0) * 1400))}%` }}
              />
            </div>
            <span>{flashOnset ? '⚡ Coup !' : '…'}</span>
          </div>
        )}
        {mic.error && <p className="error">{mic.error}</p>}
      </section>

      <section className="card">
        <h3>Motifs de grattage</h3>
        <div className="pattern-list">
          {STRUM_PATTERNS.map((p) => (
            <button
              key={p.id}
              className={`pattern-btn ${p.id === patternId ? 'active' : ''}`}
              onClick={() => selectPattern(p.id)}
            >
              <span><strong>{p.name}</strong> <span className="muted small">Niv. {p.level}</span></span>
              <span className="pattern-preview">{p.steps.join(' ')}</span>
            </button>
          ))}
        </div>
        <p className="tip">💡 {pattern.tip}</p>

        <div className="settings" style={{ marginTop: 14 }}>
          <label className="setting">
            <span>Tempo : <strong>{bpm} BPM</strong></span>
            <input type="range" min={45} max={140} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
          </label>
          <label className="setting">
            <span>Sensibilité micro <strong className="muted small">({sensitivity}/10)</strong></span>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={sensitivity}
              onChange={(e) => setSensitivity(Number(e.target.value))}
            />
          </label>
          <label className="toggle">
            <input type="checkbox" checked={soundOn} onChange={(e) => setSoundOn(e.target.checked)} />
            Son du métronome
          </label>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. CHANGEMENTS D'ACCORDS CHRONOMÉTRÉS (60 SECONDES)                        */
/* -------------------------------------------------------------------------- */

const DRILL_SECONDS = 60;

function ChordChangesTab() {
  const p = useProgress();
  const [drillId, setDrillId] = useState(CHORD_DRILLS[0].id);
  const drill = CHORD_DRILLS.find((d) => d.id === drillId) ?? CHORD_DRILLS[0];
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(DRILL_SECONDS);
  const [idx, setIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const mic = useMicrophone();
  const lastAdvance = useRef(0);
  const countRef = useRef(0);
  countRef.current = count;

  const currentChord = CHORD_MAP[drill.chords[idx % drill.chords.length]];
  const nextChord = CHORD_MAP[drill.chords[(idx + 1) % drill.chords.length]];
  const best = p.chordChangeBest[drill.id] ?? 0;

  const advance = useCallback(() => {
    const now = performance.now();
    if (now - lastAdvance.current < 350) return;
    lastAdvance.current = now;
    beep('ok');
    setIdx((i) => i + 1);
    setCount((c) => c + 1);
  }, []);

  // Compte à rebours de 60 s
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          setRunning(false);
          setFinished(true);
          const finalCount = countRef.current;
          progress.addXp(20);
          progress.set((s) => ({
            chordChangeBest: {
              ...s.chordChangeBest,
              [drill.id]: Math.max(s.chordChangeBest[drill.id] ?? 0, finalCount),
            },
          }));
          speak(`Temps écoulé ! Tu as fait ${finalCount} changements.`, { force: true });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, drill.id]);

  // Détection audio de l'accord courant
  const audioScore =
    mic.frame && mic.frame.rms > 0.01 ? chordAudioScore(mic.frame.chroma, currentChord) : 0;

  useEffect(() => {
    if (!running || !mic.active) return;
    if (audioScore >= 0.5) {
      advance();
    }
  }, [running, mic.active, audioScore, advance]);

  // Raccourci clavier Espace pour compter manuellement
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && running) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, advance]);

  const startDrill = () => {
    setIdx(0);
    setCount(0);
    setTimeLeft(DRILL_SECONDS);
    setFinished(false);
    lastAdvance.current = performance.now();
    setRunning(true);
  };

  const stopDrill = () => {
    setRunning(false);
  };

  return (
    <div className="rhythm-grid">
      <section className="card rhythm-main">
        <div className="change-header">
          <div className="stat">
            <span className="stat-value">⏱️ {timeLeft}s</span>
            <span className="muted small">Temps restant</span>
          </div>
          <div className="stat">
            <span className="stat-value">{count}</span>
            <span className="muted small">Changements</span>
          </div>
          <div className="stat">
            <span className="stat-value">🏅 {best}</span>
            <span className="muted small">Record</span>
          </div>
        </div>

        <div className="change-stage">
          <div className="chord-title">
            <h2>{currentChord.symbol}</h2>
            <span className="muted">{currentChord.nameFr}</span>
            <span className="muted" style={{ marginLeft: 'auto' }}>Suivant : <strong>{nextChord.symbol}</strong></span>
          </div>
          <Fretboard
            notation={p.settings.notation}
            muted={currentChord.muted}
            dots={currentChord.fingers.map((f) => ({
              string: f.string,
              fret: f.fret,
              finger: f.finger,
              status: running ? 'idle' : 'ok',
            }))}
          />
          {mic.active && running && (
            <div className="meter">
              <span>Son {currentChord.symbol}</span>
              <div className="meter-bar">
                <div className={`meter-fill ${audioScore >= 0.58 ? 'ok' : ''}`} style={{ width: `${Math.round(audioScore * 100)}%` }} />
              </div>
              <span>{Math.round(audioScore * 100)}%</span>
            </div>
          )}
        </div>

        {finished && (
          <div className="banner success" style={{ width: '100%' }}>
            🎉 Temps écoulé : <strong>{count}</strong> changements en 1 minute ! (+20 XP)
          </div>
        )}

        <div className="row center">
          <button className={`btn big ${running ? 'danger' : ''}`} onClick={running ? stopDrill : startDrill}>
            {running ? '⏹️ Arrêter' : '▶️ Démarrer (60s)'}
          </button>
          {running && (
            <button className="btn" onClick={advance}>
              ✓ Accord joué (Espace)
            </button>
          )}
          <button className={`btn ${mic.active ? 'danger' : 'ghost'}`} onClick={mic.active ? mic.stop : mic.start}>
            {mic.active ? '🎙️ Micro actif' : '🎙️ Détection micro'}
          </button>
          <button className="btn ghost" onClick={() => strum(chordMidis(currentChord))}>
            🔊 Écouter {currentChord.symbol}
          </button>
        </div>
        {mic.error && <p className="error">{mic.error}</p>}
      </section>

      <section className="card">
        <h3>Enchaînements</h3>
        <div className="pattern-list">
          {CHORD_DRILLS.map((d) => (
            <button
              key={d.id}
              className={`pattern-btn ${d.id === drillId ? 'active' : ''}`}
              onClick={() => {
                setRunning(false);
                setFinished(false);
                setTimeLeft(DRILL_SECONDS);
                setIdx(0);
                setCount(0);
                setDrillId(d.id);
              }}
            >
              <span><strong>{d.label}</strong> <span className="muted small">Niv. {d.level}</span></span>
              <span className="muted small">Record : {p.chordChangeBest[d.id] ?? 0}</span>
            </button>
          ))}
        </div>
        <p className="tip">💡 {drill.tip}</p>
        <p className="muted small" style={{ marginTop: 12 }}>
          Objectif débutant : vise <strong>20 changements par minute</strong> pour enchaîner un morceau avec fluidité.
        </p>
      </section>
    </div>
  );
}
