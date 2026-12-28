import { useMemo, useState } from 'react';
import Fretboard from '../components/Fretboard';
import { playMidi, strum } from '../lib/feedback';
import { mod12, pcName } from '../lib/music';
import { useProgress } from '../lib/progress';
import {
  accidentalLabel,
  chordLabel,
  CHORD_RECIPES,
  CIRCLE_OF_FIFTHS,
  diatonicChords,
  fretboardNotesForPcs,
  SCALES,
} from '../lib/theory';

type Tab = 'scales' | 'chords' | 'circle';
const ALL_PCS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export default function Theory() {
  const [tab, setTab] = useState<Tab>('scales');

  return (
    <div className="page">
      <header className="page-head">
        <h1>📐 Théorie interactive</h1>
        <p className="muted">Explore les gammes sur le manche, construis tes accords et découvre le cycle des quintes.</p>
      </header>

      <div className="row wrap">
        <button className={`chip ${tab === 'scales' ? 'active' : ''}`} onClick={() => setTab('scales')}>
          🎸 Gammes sur le manche
        </button>
        <button className={`chip ${tab === 'chords' ? 'active' : ''}`} onClick={() => setTab('chords')}>
          🧩 Construction des accords
        </button>
        <button className={`chip ${tab === 'circle' ? 'active' : ''}`} onClick={() => setTab('circle')}>
          ⭕ Cycle des quintes
        </button>
      </div>

      {tab === 'scales' && <ScalesTab />}
      {tab === 'chords' && <ChordBuilderTab />}
      {tab === 'circle' && <CircleTab />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. GAMMES SUR LE MANCHE                                                    */
/* -------------------------------------------------------------------------- */

function ScalesTab() {
  const { notation } = useProgress().settings;
  const [root, setRoot] = useState(9); // La (classique pour pentatonique mineure !)
  const [scaleId, setScaleId] = useState('minor-pent');
  const scale = SCALES.find((s) => s.id === scaleId) ?? SCALES[0];

  const pcs = useMemo(() => new Set(scale.intervals.map((i) => mod12(root + i))), [root, scale]);
  const notes = useMemo(() => fretboardNotesForPcs(pcs, 12), [pcs]);

  const playScale = () => {
    const base = 45 + mod12(root - 9); // autour de La2 (45)
    [...scale.intervals, 12].forEach((iv, i) => playMidi(base + iv, i * 0.24));
  };

  return (
    <div className="page">
      <section className="card">
        <div className="row wrap" style={{ marginTop: 0 }}>
          {SCALES.map((s) => (
            <button key={s.id} className={`chip ${s.id === scaleId ? 'active' : ''}`} onClick={() => setScaleId(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        <div className="row wrap">
          <span className="muted small">Tonique :</span>
          {ALL_PCS.map((pc) => (
            <button key={pc} className={`chip ${pc === root ? 'active' : ''}`} onClick={() => setRoot(pc)}>
              {pcName(pc, notation)}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="row between wrap">
          <div>
            <h2>{pcName(root, notation)} — {scale.name}</h2>
            <p className="muted small">Formule : <strong>{scale.formula}</strong> · Notes : {scale.intervals.map((i) => pcName(root + i, notation)).join(' – ')}</p>
          </div>
          <button className="btn" onClick={playScale}>🔊 Jouer la gamme</button>
        </div>

        <Fretboard
          frets={12}
          notation={notation}
          showOpen={false}
          dots={notes.map((n) => ({
            string: n.string,
            fret: n.fret,
            midi: n.midi,
            label: pcName(n.pc, notation),
            status: n.pc === root ? 'ok' : 'idle',
          }))}
          onDotClick={(d) => d.midi !== undefined && playMidi(d.midi)}
        />

        <div className="row wrap">
          <span className="legend-dot ok" /> <span className="muted small">Tonique ({pcName(root, notation)})</span>
          <span className="legend-dot idle" style={{ marginLeft: 12 }} /> <span className="muted small">Autres notes de la gamme · Clique sur une pastille pour l'entendre</span>
        </div>
        <p className="tip">💡 {scale.desc}</p>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. CONSTRUCTION DES ACCORDS                                                */
/* -------------------------------------------------------------------------- */

function ChordBuilderTab() {
  const { notation } = useProgress().settings;
  const [root, setRoot] = useState(0); // Do
  const [recipeId, setRecipeId] = useState('maj');
  const recipe = CHORD_RECIPES.find((r) => r.id === recipeId) ?? CHORD_RECIPES[0];

  const baseMidi = 48 + root;
  const chordMidis = recipe.intervals.map((i) => baseMidi + i);
  const pcs = useMemo(() => new Set(recipe.intervals.map((i) => mod12(root + i))), [root, recipe]);
  const fretNotes = useMemo(() => fretboardNotesForPcs(pcs, 12), [pcs]);

  return (
    <div className="page">
      <section className="card">
        <div className="row wrap" style={{ marginTop: 0 }}>
          {CHORD_RECIPES.map((r) => (
            <button key={r.id} className={`chip ${r.id === recipeId ? 'active' : ''}`} onClick={() => setRecipeId(r.id)}>
              {r.name}
            </button>
          ))}
        </div>
        <div className="row wrap">
          <span className="muted small">Fondamentale :</span>
          {ALL_PCS.map((pc) => (
            <button key={pc} className={`chip ${pc === root ? 'active' : ''}`} onClick={() => setRoot(pc)}>
              {pcName(pc, notation)}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="row between wrap">
          <div>
            <h2>{pcName(root, notation)}{recipe.suffix} <span className="muted small">({recipe.name})</span></h2>
            <p className="muted small">{recipe.desc}</p>
          </div>
          <div className="row" style={{ marginTop: 0 }}>
            <button className="btn" onClick={() => strum(chordMidis, 0.04)}>🔊 Plaquer</button>
            <button className="btn ghost" onClick={() => strum(chordMidis, 0.25)}>🎸 Arpège</button>
          </div>
        </div>

        <div className="recipe-cards">
          {recipe.intervals.map((iv, idx) => (
            <button key={iv} className={`recipe-note ${iv === 0 ? 'root' : ''}`} onClick={() => playMidi(baseMidi + iv)}>
              <span className="muted small">{recipe.degrees[idx]}</span>
              <strong>{pcName(root + iv, notation)}</strong>
              <span className="muted small">+{iv} demi-tons</span>
            </button>
          ))}
        </div>

        <h3 style={{ marginTop: 18 }}>Sur le manche (clique pour écouter)</h3>
        <Fretboard
          frets={12}
          notation={notation}
          showOpen={false}
          dots={fretNotes.map((n) => ({
            string: n.string,
            fret: n.fret,
            midi: n.midi,
            label: pcName(n.pc, notation),
            status: n.pc === root ? 'ok' : 'idle',
          }))}
          onDotClick={(d) => d.midi !== undefined && playMidi(d.midi)}
        />
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. CYCLE DES QUINTES INTERACTIF                                            */
/* -------------------------------------------------------------------------- */

function CircleTab() {
  const { notation } = useProgress().settings;
  const [selectedIdx, setSelectedIdx] = useState(0); // Do majeur
  const key = CIRCLE_OF_FIFTHS[selectedIdx];
  const chords = useMemo(() => diatonicChords(key.pc), [key.pc]);

  const playProgression = () => {
    // Progression célèbre : I - V - vi - IV
    const order = [0, 4, 5, 3];
    order.forEach((ci, step) => {
      const midis = chords[ci].midis;
      midis.forEach((m, i) => playMidi(m, step * 0.9 + i * 0.035));
    });
  };

  const cx = 180;
  const cy = 180;

  return (
    <div className="rhythm-grid">
      <section className="card rhythm-main">
        <svg viewBox="0 0 360 360" className="circle-svg" role="img" aria-label="Cycle des quintes">
          <circle cx={cx} cy={cy} r={155} fill="none" stroke="#2a2a45" strokeWidth={44} />
          <circle cx={cx} cy={cy} r={104} fill="none" stroke="#1e1e36" strokeWidth={36} />
          {CIRCLE_OF_FIFTHS.map((k, i) => {
            const angle = ((i * 30 - 90) * Math.PI) / 180;
            const ox = cx + Math.cos(angle) * 155;
            const oy = cy + Math.sin(angle) * 155;
            const ix = cx + Math.cos(angle) * 104;
            const iy = cy + Math.sin(angle) * 104;
            const active = i === selectedIdx;
            return (
              <g key={k.pc} className="circle-node" onClick={() => setSelectedIdx(i)}>
                <circle cx={ox} cy={oy} r={20} fill={active ? '#a46bff' : '#171729'} stroke={active ? '#00e5ff' : '#3a3a5c'} strokeWidth={2} />
                <text x={ox} y={oy + 4} className="circle-text major">{pcName(k.pc, notation)}</text>
                <circle cx={ix} cy={iy} r={15} fill={active ? '#22e58433' : '#12121f'} stroke={active ? '#22e584' : '#2a2a45'} strokeWidth={1.5} />
                <text x={ix} y={iy + 4} className="circle-text minor">{pcName(k.relMinorPc, notation)}m</text>
              </g>
            );
          })}
          <text x={cx} y={cy - 4} className="circle-center-title">{pcName(key.pc, notation)}</text>
          <text x={cx} y={cy + 16} className="circle-center-sub">rel. {pcName(key.relMinorPc, notation)}m</text>
        </svg>
      </section>

      <section className="card">
        <h2>Tonalité de {pcName(key.pc, notation)} majeur</h2>
        <p className="muted">Relative mineure : <strong>{pcName(key.relMinorPc, notation)} mineur</strong></p>
        <p className="muted">Armure : <strong>{accidentalLabel(key.accidentals)}</strong></p>

        <h3 style={{ marginTop: 18 }}>Les 6 accords qui sonnent bien ensemble</h3>
        <div className="diatonic-grid">
          {chords.map((c) => (
            <button key={c.roman} className="diatonic-card" onClick={() => strum(c.midis, 0.04)}>
              <span className="muted small">{c.roman}</span>
              <strong>{chordLabel(c.pc, c.quality, notation)}</strong>
              <span className="muted small">🔊</span>
            </button>
          ))}
        </div>

        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={playProgression}>▶️ Écouter I – V – vi – IV</button>
        </div>
        <p className="tip">
          💡 Dans le cycle des quintes, deux tonalités voisines sont très proches : elles partagent presque toutes les mêmes notes et les mêmes accords !
        </p>
      </section>
    </div>
  );
}
