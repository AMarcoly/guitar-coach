import { useEffect, useMemo, useRef, useState } from 'react';
import CameraView, { type Marker } from '../components/CameraView';
import Fretboard from '../components/Fretboard';
import { CHORDS, CHORD_MAP, chordAudioScore, chordMidis, isChordLevelUnlocked } from '../lib/chords';
import { describeFinger, evaluateChord, smoothHands, speakFinger } from '../lib/chordCheck';
import { beep, speak, strum } from '../lib/feedback';
import { neckPoint, uForFretCenter, vForString } from '../lib/fretboard';
import { FINGER_NAMES, type Hand } from '../lib/hands';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';

export default function Chords() {
  const p = useProgress();
  const { settings } = p;
  const [chordId, setChordId] = useState('Em');
  const chord = CHORD_MAP[chordId];
  const [calibrating, setCalibrating] = useState(!p.calibration);
  const [hands, setHands] = useState<Hand[]>([]);
  const [aspect, setAspect] = useState(16 / 9);
  const [validated, setValidated] = useState(false);
  const mic = useMicrophone();

  const okSince = useRef<number | null>(null);
  const wrongSince = useRef<{ finger: number; t: number } | null>(null);
  const lastAudioOk = useRef(0);
  const prevHands = useRef<Hand[]>([]);

  const evaluation = useMemo(
    () => evaluateChord(chord, hands, p.calibration, aspect, settings.fingerTolerance),
    [chord, hands, p.calibration, aspect, settings.fingerTolerance],
  );
  const audioScore = mic.frame && mic.frame.rms > 0.015 ? chordAudioScore(mic.frame.chroma, chord) : 0;
  const audioOk = audioScore >= 0.6;

  useEffect(() => {
    setValidated(false);
    okSince.current = null;
    wrongSince.current = null;
  }, [chordId]);

  // Boucle de correction : combine caméra + micro, déclenche voix / bips / XP
  useEffect(() => {
    const now = Date.now();
    if (audioOk) lastAudioOk.current = now;
    if (validated || calibrating) return;

    if (evaluation.allOk) {
      wrongSince.current = null;
      okSince.current ??= now;
      const cameraOk = now - okSince.current >= 1000;
      const soundOk = !mic.active || now - lastAudioOk.current < 2500;
      if (cameraOk && soundOk) {
        setValidated(true);
        beep('ok');
        speak(`Bravo ! ${chord.nameFr} réussi.`, { force: true });
        progress.addXp(20);
        progress.masterChord(chord.id);
      } else if (cameraOk) {
        speak('Doigts bien placés ! Gratte les cordes maintenant.', { minInterval: 6000 });
      }
      return;
    }

    okSince.current = null;
    if (!evaluation.hand) {
      wrongSince.current = null;
      return;
    }
    const wrong = evaluation.fingers.find((f) => !f.ok)!;
    if (!wrongSince.current || wrongSince.current.finger !== wrong.finger) {
      wrongSince.current = { finger: wrong.finger, t: now };
    } else if (now - wrongSince.current.t > 2000) {
      wrongSince.current.t = now + 4000; // prochain rappel dans ~6 s
      beep('error');
      speak(speakFinger(wrong), { force: true });
      progress.recordError(
        `chord:${chord.id}:f${wrong.finger}`,
        `${chord.nameFr} — doigt ${wrong.finger} (${FINGER_NAMES[wrong.finger]})`,
      );
    }
  }, [evaluation, audioOk, validated, calibrating, mic.active, chord]);

  const markers: Marker[] = [];
  if (p.calibration && !calibrating) {
    for (const f of evaluation.fingers) {
      const target = neckPoint(p.calibration, uForFretCenter(f.expected.fret), vForString(f.expected.string));
      markers.push({ ...target, color: f.ok ? '#22e584' : '#ffd400', ghost: true });
      if (f.point && evaluation.hand) {
        markers.push({ ...f.point, color: f.ok ? '#22e584' : '#ff4d6d', label: String(f.finger) });
      }
    }
  }

  const levels = [...new Set(CHORDS.map((c) => c.level))];

  return (
    <div className="page">
      <header className="page-head">
        <h1>🎸 Accords</h1>
        <p className="muted">Place tes doigts face à la caméra : je vérifie leur position et le son de l'accord.</p>
      </header>

      <div className="chord-picker">
        {levels.map((lvl) => {
          const unlocked = isChordLevelUnlocked(lvl, p.masteredChords);
          return (
            <div key={lvl} className="chord-level">
              <span className="chord-level-label">Niveau {lvl}{!unlocked && ' 🔒'}</span>
              {CHORDS.filter((c) => c.level === lvl).map((c) => (
                <button key={c.id} disabled={!unlocked}
                  className={`chip ${c.id === chordId ? 'active' : ''} ${p.masteredChords.includes(c.id) ? 'done' : ''}`}
                  onClick={() => setChordId(c.id)} title={unlocked ? c.nameFr : 'Maîtrise le niveau précédent'}>
                  {c.symbol} {p.masteredChords.includes(c.id) && '✓'}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <div className="chord-layout">
        <section className="card camera-card">
          <CameraView
            calibration={p.calibration}
            calibrating={calibrating}
            showGrid={settings.showGrid}
            onCalibrated={(c) => {
              progress.set({ calibration: c });
              setCalibrating(false);
              speak('Calibration terminée. Vérifie que la grille suit bien ton manche.', { force: true });
            }}
            onFrame={(h, a) => {
              const smoothed = smoothHands(prevHands.current, h, settings.smoothing);
              prevHands.current = smoothed;
              setHands(smoothed);
              setAspect(a);
            }}
            markers={markers}
          />
          <div className="row">
            <button className="btn ghost" onClick={() => setCalibrating(!calibrating)}>
              {calibrating ? '✖ Annuler la calibration' : '📐 Recalibrer le manche'}
            </button>
            <label className="toggle">
              <input type="checkbox" checked={settings.showGrid}
                onChange={(e) => progress.updateSettings({ showGrid: e.target.checked })} />
              Afficher la grille
            </label>
          </div>
        </section>

        <section className="card side-card">
          <div className="chord-title">
            <h2>{chord.symbol}</h2>
            <span className="muted">{chord.nameFr}</span>
          </div>
          <Fretboard
            notation={settings.notation}
            muted={chord.muted}
            dots={evaluation.fingers.map((f) => ({
              string: f.expected.string,
              fret: f.expected.fret,
              finger: f.finger,
              status: !evaluation.hand ? 'idle' : f.ok ? 'ok' : 'error',
            }))}
          />
          <p className="tip">💡 {chord.tip}</p>

          <div className="row">
            <button className="btn" onClick={() => strum(chordMidis(chord))}>🔊 Écouter l'accord</button>
            <button className={`btn ${mic.active ? 'danger' : 'ghost'}`} onClick={mic.active ? mic.stop : mic.start}>
              {mic.active ? '🎙️ Couper le micro' : '🎙️ Activer le micro'}
            </button>
          </div>
          {mic.error && <p className="error">{mic.error}</p>}

          {validated ? (
            <div className="banner success">
              🎉 Accord réussi ! +20 XP
              <button className="btn small" onClick={() => setValidated(false)}>Recommencer</button>
            </div>
          ) : calibrating ? (
            <div className="banner info">📐 Calibre d'abord le manche en cliquant 4 points sur l'image.</div>
          ) : !evaluation.hand ? (
            <div className="banner info">👋 Je ne vois pas ta main sur le manche. Rapproche-toi de la caméra.</div>
          ) : evaluation.allOk ? (
            <div className="banner success">✅ Doigts bien placés {mic.active ? '— gratte les cordes !' : ''}</div>
          ) : (
            <div className="banner error">❌ Ajuste la position de tes doigts</div>
          )}

          <ul className="finger-list">
            {evaluation.fingers.map((f) => (
              <li key={f.finger} className={!evaluation.hand ? '' : f.ok ? 'ok' : 'ko'}>{describeFinger(f)}</li>
            ))}
          </ul>

          {mic.active && (
            <div className="meter">
              <span>Son de l'accord</span>
              <div className="meter-bar">
                <div className={`meter-fill ${audioOk ? 'ok' : ''}`} style={{ width: `${Math.round(audioScore * 100)}%` }} />
              </div>
              <span>{audioOk ? '✅' : `${Math.round(audioScore * 100)}%`}</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
