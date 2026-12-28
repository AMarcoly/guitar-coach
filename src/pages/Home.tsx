import { Link } from 'react-router-dom';
import { BADGES, levelFromXp, useProgress, xpForLevel } from '../lib/progress';
import { CHORDS } from '../lib/chords';

const MODULES = [
  { to: '/accordeur', icon: '🎚️', title: 'Accordeur', desc: 'Accorde ta guitare au micro', ready: true },
  { to: '/accords', icon: '🎸', title: 'Accords', desc: 'Caméra + micro pour corriger tes doigts', ready: true },
  { to: '/lecture', icon: '🎼', title: 'Lecture de notes', desc: 'Lis la portée, joue la note', ready: true },
  { to: '/rythme', icon: '🥁', title: 'Rythme & métronome', desc: 'Métronome, grattage au micro et changements d\u2019accords', ready: true },
  { to: '/oreille', icon: '👂', title: 'Oreille musicale', desc: 'Accords majeurs/mineurs, intervalles et notes à l\u2019oreille', ready: true },
  { to: '/theorie', icon: '📐', title: 'Théorie', desc: 'Gammes sur le manche, accords et cycle des quintes', ready: true },
  { to: '/tablatures', icon: '🔢', title: 'Tablatures', desc: 'Lecture pas à pas ou défilante validée au micro', ready: true },
  { to: '/morceaux', icon: '🎵', title: 'Morceaux guidés', desc: 'Mode karaoké d\u2019accords synchronisé au micro', ready: true },
];

export default function Home() {
  const p = useProgress();
  const level = levelFromXp(p.xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  const pct = Math.round(((p.xp - from) / (to - from)) * 100);

  return (
    <div className="page">
      <section className="hero card">
        <div>
          <h1>Salut, guitariste ! 👋</h1>
          <p className="muted">Ta webcam surveille tes doigts, ton micro écoute ton son. On y va ?</p>
        </div>
        <div className="hero-stats">
          <div className="stat"><span className="stat-value">Niv. {level}</span><span className="muted">{p.xp} XP</span></div>
          <div className="stat"><span className="stat-value">🔥 {p.streak}</span><span className="muted">jours de suite</span></div>
          <div className="stat"><span className="stat-value">{p.masteredChords.length}/{CHORDS.length}</span><span className="muted">accords</span></div>
        </div>
        <div className="xp-bar"><div className="xp-fill" style={{ width: `${pct}%` }} /></div>
        <span className="muted small">{to - p.xp} XP avant le niveau {level + 1}</span>
      </section>

      <h2>Modules</h2>
      <div className="module-grid">
        {MODULES.map((m) =>
          m.ready ? (
            <Link key={m.title} to={m.to} className="module card">
              <span className="module-icon">{m.icon}</span>
              <strong>{m.title}</strong>
              <span className="muted small">{m.desc}</span>
            </Link>
          ) : (
            <div key={m.title} className="module card locked">
              <span className="module-icon">{m.icon}</span>
              <strong>{m.title}</strong>
              <span className="muted small">{m.desc}</span>
            </div>
          ),
        )}
      </div>

      <h2>Badges</h2>
      <div className="badge-grid">
        {BADGES.map((b) => (
          <div key={b.id} className={`badge ${p.badges.includes(b.id) ? 'earned' : ''}`} title={b.desc}>
            <span className="badge-icon">{b.icon}</span>
            <strong>{b.name}</strong>
            <span className="muted small">{b.desc}</span>
          </div>
        ))}
      </div>

      <section className="card setup-tips">
        <h3>📷 Bien installer ta caméra</h3>
        <ul>
          <li>Assieds-toi face à l'ordinateur, guitare en position, le manche entièrement visible.</li>
          <li>Éclaire bien ton manche (évite le contre-jour).</li>
          <li>Calibre le manche une fois dans « Accords » (4 clics), recommence si tu bouges beaucoup.</li>
          <li>Autorise l'accès à la caméra et au micro quand le navigateur le demande. Rien ne quitte ton ordinateur.</li>
        </ul>
      </section>
    </div>
  );
}
