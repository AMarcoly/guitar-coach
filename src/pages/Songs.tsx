import { useEffect, useRef, useState } from 'react';
import Fretboard from '../components/Fretboard';
import { CHORD_MAP, chordAudioScore, chordMidis } from '../lib/chords';
import { beep, speak, strum } from '../lib/feedback';
import { useMicrophone } from '../lib/pitch';
import { progress, useProgress } from '../lib/progress';
import { useMetronome } from '../lib/rhythm';
import { GUIDED_SONGS, type GuidedSong } from '../lib/songs';

export default function Songs() {
  const p = useProgress();
  const { notation } = p.settings;
  const [songId, setSongId] = useState(GUIDED_SONGS[0].id);
  const song: GuidedSong = GUIDED_SONGS.find((s) => s.id === songId) ?? GUIDED_SONGS[0];
  const [bpm, setBpm] = useState(song.bpm);
  const [clickOn, setClickOn] = useState(true);
  const [backingOn, setBackingOn] = useState(true);
  const [hitBars, setHitBars] = useState<Set<number>>(new Set());
  const [finished, setFinished] = useState<{ hits: number; total: number } | null>(null);

  const mic = useMicrophone();
  const hitBarsRef = useRef<Set<number>>(new Set());
  hitBarsRef.current = hitBars;
  const lastPlayedBar = useRef(-1);

  const metro = useMetronome({
    bpm,
    beatsPerBar: song.beatsPerBar,
    subdivision: 1,
    sound: clickOn,
  });

  const barIdx = metro.running && metro.bar >= 1 ? Math.min(metro.bar - 1, song.bars.length - 1) : 0;
  const currentBar = song.bars[barIdx];
  const nextBar = song.bars[barIdx + 1] ?? null;
  const currentChord = CHORD_MAP[currentBar.chord];
  const nextChord = nextBar ? CHORD_MAP[nextBar.chord] : null;

  // Accompagnement guitare sur le 1er temps de chaque mesure + détection de fin
  useEffect(() => {
    if (!metro.running) {
      lastPlayedBar.current = -1;
      return;
    }
    if (metro.bar > song.bars.length) {
      metro.stop();
      const hits = hitBarsRef.current.size;
      setFinished({ hits, total: song.bars.length });
      progress.addXp(25);
      progress.completeSong(song.id);
      beep('ok');
      speak(
        mic.active
          ? `Morceau terminé ! ${hits} mesures validées sur ${song.bars.length}.`
          : `Bravo ! Morceau ${song.title} terminé.`,
        { force: true },
      );
      return;
    }
    if (metro.bar >= 1 && metro.stepInBar === 0 && lastPlayedBar.current !== metro.bar) {
      lastPlayedBar.current = metro.bar;
      if (backingOn) {
        const ch = CHORD_MAP[song.bars[metro.bar - 1].chord];
        if (ch) strum(chordMidis(ch), 0.04);
      }
    }
  }, [metro.running, metro.bar, metro.stepInBar, metro.stop, backingOn, song, mic.active]);

  // Validation de l'accord courant au micro
  const audioScore =
    mic.frame && mic.frame.rms > 0.015 ? chordAudioScore(mic.frame.chroma, currentChord) : 0;

  useEffect(() => {
    if (!metro.running || metro.bar < 1 || metro.bar > song.bars.length || !mic.active) return;
    if (audioScore >= 0.52 && !hitBarsRef.current.has(barIdx)) {
      setHitBars((prev) => new Set(prev).add(barIdx));
    }
  }, [metro.running, metro.bar, song.bars.length, mic.active, audioScore, barIdx]);

  const startSong = () => {
    setHitBars(new Set());
    setFinished(null);
    lastPlayedBar.current = -1;
    metro.start();
  };

  const selectSong = (s: GuidedSong) => {
    metro.stop();
    setSongId(s.id);
    setBpm(s.bpm);
    setHitBars(new Set());
    setFinished(null);
  };

  const statusText = !metro.running
    ? 'Prêt à jouer'
    : metro.bar === 0
      ? `Décompte : ${metro.stepInBar + 1} / ${song.beatsPerBar} — prépare ${song.bars[0].chord} !`
      : `Mesure ${Math.min(metro.bar, song.bars.length)} / ${song.bars.length} · Temps ${metro.stepInBar + 1}`;

  return (
    <div className="page">
      <header className="page-head">
        <h1>🎵 Morceaux guidés</h1>
        <p className="muted">Joue tes premiers morceaux en mode « karaoké » : suis la grille, anticipe l'accord suivant et laisse le micro valider tes mesures.</p>
      </header>

      <div className="row wrap">
        {GUIDED_SONGS.map((s) => {
          const done = p.songsCompleted.includes(s.id);
          return (
            <button
              key={s.id}
              className={`chip ${s.id === song.id ? 'active' : ''} ${done ? 'done' : ''}`}
              onClick={() => selectSong(s)}
            >
              Niv. {s.level} · {s.title} {done && '✓'}
            </button>
          );
        })}
      </div>

      {/* Frise karaoké des mesures */}
      <section className="card">
        <div className="row between wrap">
          <div>
            <h2>{song.title} <span className="muted small">({song.style})</span></h2>
            <p className="muted small">{statusText}</p>
          </div>
          <div className="beat-mini">
            {Array.from({ length: song.beatsPerBar }, (_, i) => (
              <span key={i} className={`beat-pill ${metro.running && metro.stepInBar === i ? 'on' : ''}`}>
                {i + 1}
              </span>
            ))}
          </div>
        </div>

        <div className="song-grid">
          {song.bars.map((b, i) => {
            const isCur = metro.running && metro.bar >= 1 && i === barIdx;
            const isNext = metro.running && metro.bar >= 1 && i === barIdx + 1;
            const isHit = hitBars.has(i);
            return (
              <div
                key={i}
                className={`song-bar ${isCur ? 'current' : ''} ${isNext ? 'next' : ''} ${isHit ? 'hit' : ''}`}
                onClick={() => strum(chordMidis(CHORD_MAP[b.chord]), 0.04)}
                title="Cliquer pour écouter l'accord"
              >
                <span className="song-bar-num muted small">{b.cue ?? `M${i + 1}`}</span>
                <strong className="song-bar-chord">{b.chord}</strong>
                {isHit && <span className="song-bar-check">✓</span>}
              </div>
            );
          })}
        </div>

        {finished && (
          <div className="banner success">
            <span>
              🎉 Bravo ! Morceau terminé (+25 XP)
              {mic.active && ` — ${finished.hits}/${finished.total} mesures reconnues au micro`}
            </span>
            <button className="btn small" onClick={startSong}>Rejouer</button>
          </div>
        )}

        <div className="row wrap">
          <button className={`btn big ${metro.running ? 'danger' : ''}`} onClick={metro.running ? metro.stop : startSong}>
            {metro.running ? '⏹️ Arrêter' : '▶️ Jouer le morceau'}
          </button>
          <button className={`btn ${mic.active ? 'danger' : 'ghost'}`} onClick={mic.active ? mic.stop : mic.start}>
            {mic.active ? '🎙️ Micro actif' : '🎙️ Valider au micro'}
          </button>
          <label className="row" style={{ marginTop: 0 }}>
            <span className="muted small">{bpm} BPM</span>
            <input type="range" min={50} max={120} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
          </label>
          <label className="toggle">
            <input type="checkbox" checked={backingOn} onChange={(e) => setBackingOn(e.target.checked)} />
            Guitare guide
          </label>
          <label className="toggle">
            <input type="checkbox" checked={clickOn} onChange={(e) => setClickOn(e.target.checked)} />
            Métronome
          </label>
        </div>
        {mic.error && <p className="error">{mic.error}</p>}
      </section>

      {/* Accord actuel + Aperçu suivant */}
      <div className="reading-layout">
        <section className="card">
          <div className="chord-title">
            <h2>{currentChord.symbol}</h2>
            <span className="muted">{currentChord.nameFr} — maintenant</span>
          </div>
          <Fretboard
            notation={notation}
            muted={currentChord.muted}
            dots={currentChord.fingers.map((f) => ({
              string: f.string,
              fret: f.fret,
              finger: f.finger,
              status: hitBars.has(barIdx) ? 'ok' : 'idle',
            }))}
          />
          {mic.active && metro.running && metro.bar >= 1 && (
            <div className="meter">
              <span>Son {currentChord.symbol}</span>
              <div className="meter-bar">
                <div className={`meter-fill ${audioScore >= 0.52 ? 'ok' : ''}`} style={{ width: `${Math.round(audioScore * 100)}%` }} />
              </div>
              <span>{hitBars.has(barIdx) ? '✅' : `${Math.round(audioScore * 100)}%`}</span>
            </div>
          )}
          <p className="tip">💡 {song.strumHint}</p>
        </section>

        <section className="card">
          <h3>Accord suivant</h3>
          {nextChord ? (
            <>
              <div className="chord-title">
                <h2 style={{ fontSize: '1.8rem' }}>{nextChord.symbol}</h2>
                <span className="muted">{nextChord.nameFr}</span>
              </div>
              <Fretboard
                notation={notation}
                muted={nextChord.muted}
                dots={nextChord.fingers.map((f) => ({
                  string: f.string,
                  fret: f.fret,
                  finger: f.finger,
                  status: 'idle',
                }))}
              />
            </>
          ) : (
            <p className="muted">Dernière mesure du morceau ! 🏁</p>
          )}
        </section>
      </div>
    </div>
  );
}
