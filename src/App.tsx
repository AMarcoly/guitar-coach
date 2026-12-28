import { NavLink, Route, Routes } from 'react-router-dom';
import Toasts from './components/Toasts';
import Chords from './pages/Chords';
import Ear from './pages/Ear';
import Home from './pages/Home';
import Reading from './pages/Reading';
import Rhythm from './pages/Rhythm';
import Settings from './pages/Settings';
import Songs from './pages/Songs';
import Stats from './pages/Stats';
import Tabs from './pages/Tabs';
import Theory from './pages/Theory';
import Tuner from './pages/Tuner';
import { levelFromXp, useProgress } from './lib/progress';

const NAV = [
  { to: '/', label: 'Accueil', icon: '🏠' },
  { to: '/accordeur', label: 'Accordeur', icon: '🎚️' },
  { to: '/accords', label: 'Accords', icon: '🎸' },
  { to: '/lecture', label: 'Lecture', icon: '🎼' },
  { to: '/rythme', label: 'Rythme', icon: '🥁' },
  { to: '/oreille', label: 'Oreille', icon: '👂' },
  { to: '/theorie', label: 'Théorie', icon: '📐' },
  { to: '/tablatures', label: 'Tablatures', icon: '🔢' },
  { to: '/morceaux', label: 'Morceaux', icon: '🎵' },
  { to: '/stats', label: 'Statistiques', icon: '📊' },
  { to: '/reglages', label: 'Réglages', icon: '⚙️' },
];

export default function App() {
  const p = useProgress();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">🎸 <span>Guitar Coach</span></div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span>Niv. {levelFromXp(p.xp)}</span>
          <span>⭐ {p.xp} XP</span>
          <span>🔥 {p.streak} j</span>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/accordeur" element={<Tuner />} />
          <Route path="/accords" element={<Chords />} />
          <Route path="/lecture" element={<Reading />} />
          <Route path="/rythme" element={<Rhythm />} />
          <Route path="/oreille" element={<Ear />} />
          <Route path="/theorie" element={<Theory />} />
          <Route path="/tablatures" element={<Tabs />} />
          <Route path="/morceaux" element={<Songs />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/reglages" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Toasts />
    </div>
  );
}
