import { CHORDS } from '../lib/chords';
import { progress, useProgress } from '../lib/progress';

export default function Stats() {
  const p = useProgress();
  const errors = Object.entries(p.errors).sort((a, b) => b[1].count - a[1].count);
  const max = errors[0]?.[1].count ?? 1;

  return (
    <div className="page">
      <header className="page-head">
        <h1>📊 Statistiques</h1>
        <p className="muted">Repère tes points faibles pour mieux t'entraîner.</p>
      </header>

      <div className="stats-grid">
        <div className="card stat"><span className="stat-value">{p.xp}</span><span className="muted">XP total</span></div>
        <div className="card stat"><span className="stat-value">🔥 {p.streak}</span><span className="muted">jours de suite</span></div>
        <div className="card stat"><span className="stat-value">{p.readingCorrect}</span><span className="muted">notes lues</span></div>
        <div className="card stat"><span className="stat-value">{p.readingBest}</span><span className="muted">meilleure série</span></div>
        <div className="card stat"><span className="stat-value">{p.rhythmBestAccuracy} %</span><span className="muted">précision rythme</span></div>
        <div className="card stat"><span className="stat-value">{Math.max(0, ...Object.values(p.chordChangeBest))}</span><span className="muted">changements / min</span></div>
        <div className="card stat"><span className="stat-value">{p.earCorrect}</span><span className="muted">oreille (bonnes rép.)</span></div>
        <div className="card stat"><span className="stat-value">{p.tabsCompleted.length}</span><span className="muted">tablatures finies</span></div>
        <div className="card stat"><span className="stat-value">{p.songsCompleted.length}</span><span className="muted">morceaux joués</span></div>
        <div className="card stat"><span className="stat-value">{p.tuned}</span><span className="muted">accordages</span></div>
      </div>

      <section className="card">
        <h3>Accords maîtrisés</h3>
        <div className="row wrap">
          {CHORDS.map((c) => (
            <span key={c.id} className={`chip ${p.masteredChords.includes(c.id) ? 'done' : ''}`}>
              {c.symbol} {p.masteredChords.includes(c.id) ? '✓' : ''}
            </span>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="row between">
          <h3>Erreurs fréquentes</h3>
          {errors.length > 0 && <button className="btn small ghost" onClick={progress.resetErrors}>Effacer</button>}
        </div>
        {errors.length === 0 ? (
          <p className="muted">Aucune erreur enregistrée pour l'instant. 👌</p>
        ) : (
          <ul className="error-list">
            {errors.slice(0, 15).map(([k, e]) => (
              <li key={k}>
                <span>{e.label}</span>
                <div className="meter-bar"><div className="meter-fill bad" style={{ width: `${(e.count / max) * 100}%` }} /></div>
                <strong>{e.count}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
