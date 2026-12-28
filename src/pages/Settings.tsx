import { speak } from '../lib/feedback';
import { progress, useProgress } from '../lib/progress';

export default function Settings() {
  const { settings, calibration } = useProgress();

  return (
    <div className="page">
      <header className="page-head">
        <h1>⚙️ Réglages</h1>
      </header>

      <section className="card settings">
        <label className="setting">
          <span>Notation des notes</span>
          <select value={settings.notation} onChange={(e) => progress.updateSettings({ notation: e.target.value as 'fr' | 'en' })}>
            <option value="fr">Française (Do, Ré, Mi…)</option>
            <option value="en">Anglaise (C, D, E…)</option>
          </select>
        </label>
        <label className="setting">
          <span>Voix de synthèse (explications)</span>
          <input type="checkbox" checked={settings.voice} onChange={(e) => progress.updateSettings({ voice: e.target.checked })} />
        </label>
        <button className="btn small ghost" onClick={() => speak('Bonjour ! Je suis ton professeur de guitare.', { force: true })}>
          🔈 Tester la voix
        </button>
        <label className="setting">
          <span>Bips de validation / d'erreur</span>
          <input type="checkbox" checked={settings.sound} onChange={(e) => progress.updateSettings({ sound: e.target.checked })} />
        </label>
        <label className="setting">
          <span>Grille du manche sur la caméra</span>
          <input type="checkbox" checked={settings.showGrid} onChange={(e) => progress.updateSettings({ showGrid: e.target.checked })} />
        </label>
        <label className="setting">
          <span>
            Tolérance des doigts{' '}
            <strong className="muted small">
              ({settings.fingerTolerance <= 0.15 ? 'Strict' : settings.fingerTolerance <= 0.4 ? 'Normal' : 'Souple'})
            </strong>
          </span>
          <input
            type="range"
            min={0}
            max={0.6}
            step={0.05}
            value={settings.fingerTolerance}
            onChange={(e) => progress.updateSettings({ fingerTolerance: Number(e.target.value) })}
          />
        </label>
        <label className="setting">
          <span>
            Lissage de la caméra{' '}
            <strong className="muted small">({Math.round(settings.smoothing * 100)} %)</strong>
          </span>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.05}
            value={settings.smoothing}
            onChange={(e) => progress.updateSettings({ smoothing: Number(e.target.value) })}
          />
        </label>
      </section>

      <section className="card settings">
        <h3>Données</h3>
        <div className="row">
          <button className="btn ghost" disabled={!calibration} onClick={() => progress.set({ calibration: null })}>
            📐 Effacer la calibration
          </button>
          <button className="btn danger" onClick={() => {
            if (confirm('Effacer toute ta progression (XP, badges, statistiques) ?')) progress.resetAll();
          }}>
            🗑️ Réinitialiser la progression
          </button>
        </div>
        <p className="muted small">Toutes tes données restent dans ce navigateur (localStorage). Aucune image ni son n'est envoyé.</p>
      </section>
    </div>
  );
}
