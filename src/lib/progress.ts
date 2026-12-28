import { useSyncExternalStore } from 'react';
import type { Notation } from './music';
import type { Calibration } from './fretboard';
import { CHORDS } from './chords';

export interface Settings {
  notation: Notation;
  voice: boolean;
  sound: boolean;
  showGrid: boolean;
}

export interface ErrorStat {
  label: string;
  count: number;
  last: number;
}

export interface Progress {
  xp: number;
  streak: number;
  lastDay: string | null;
  badges: string[];
  masteredChords: string[];
  readingBest: number;
  readingCorrect: number;
  tuned: number;
  errors: Record<string, ErrorStat>;
  settings: Settings;
  calibration: Calibration | null;
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  desc: string;
  test: (s: Progress) => boolean;
}

export const BADGES: Badge[] = [
  { id: 'first-tune', icon: '🎚️', name: 'Bien accordé', desc: 'Accorder les 6 cordes', test: (s) => s.tuned >= 1 },
  { id: 'first-chord', icon: '🎸', name: 'Premier accord', desc: 'Réussir un accord', test: (s) => s.masteredChords.length >= 1 },
  { id: 'five-chords', icon: '🖐️', name: 'Cinq doigts d\u2019or', desc: 'Maîtriser 5 accords', test: (s) => s.masteredChords.length >= 5 },
  { id: 'all-chords', icon: '🏆', name: 'Maître des accords', desc: 'Maîtriser tous les accords', test: (s) => s.masteredChords.length >= CHORDS.length },
  { id: 'reader-10', icon: '🎼', name: 'Lecteur', desc: '10 notes justes d\u2019affilée', test: (s) => s.readingBest >= 10 },
  { id: 'reader-50', icon: '📖', name: 'Rat de partition', desc: '50 notes lues correctement', test: (s) => s.readingCorrect >= 50 },
  { id: 'streak-3', icon: '🔥', name: 'En rythme', desc: '3 jours d\u2019affilée', test: (s) => s.streak >= 3 },
  { id: 'streak-7', icon: '🌟', name: 'Assidu', desc: '7 jours d\u2019affilée', test: (s) => s.streak >= 7 },
  { id: 'xp-500', icon: '💎', name: '500 XP', desc: 'Gagner 500 XP', test: (s) => s.xp >= 500 },
];

const KEY = 'guitar-coach:v1';

const DEFAULT: Progress = {
  xp: 0,
  streak: 0,
  lastDay: null,
  badges: [],
  masteredChords: [],
  readingBest: 0,
  readingCorrect: 0,
  tuned: 0,
  errors: {},
  settings: { notation: 'fr', voice: true, sound: true, showGrid: true },
  calibration: null,
};

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Progress>;
      return { ...DEFAULT, ...parsed, settings: { ...DEFAULT.settings, ...parsed.settings } };
    }
  } catch {
    /* données corrompues : on repart de zéro */
  }
  return DEFAULT;
}

let state: Progress = load();
const listeners = new Set<() => void>();
const badgeListeners = new Set<(b: Badge) => void>();

function set(patch: Partial<Progress> | ((s: Progress) => Partial<Progress>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
  const fresh = BADGES.filter((b) => !state.badges.includes(b.id) && b.test(state));
  if (fresh.length) {
    set({ badges: [...state.badges, ...fresh.map((b) => b.id)] });
    fresh.forEach((b) => badgeListeners.forEach((l) => l(b)));
  }
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

function touchDay() {
  const today = dayKey(new Date());
  if (state.lastDay === today) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  set({ lastDay: today, streak: state.lastDay === dayKey(y) ? state.streak + 1 : 1 });
}

export const levelFromXp = (xp: number) => Math.floor(Math.sqrt(xp / 50)) + 1;
export const xpForLevel = (level: number) => 50 * (level - 1) ** 2;

export const progress = {
  get: () => state,
  set,
  addXp(n: number) {
    touchDay();
    set((s) => ({ xp: s.xp + n }));
  },
  recordError(key: string, label: string) {
    touchDay();
    set((s) => {
      const prev = s.errors[key];
      return { errors: { ...s.errors, [key]: { label, count: (prev?.count ?? 0) + 1, last: Date.now() } } };
    });
  },
  masterChord(id: string) {
    set((s) => (s.masteredChords.includes(id) ? {} : { masteredChords: [...s.masteredChords, id] }));
  },
  updateSettings(patch: Partial<Settings>) {
    set((s) => ({ settings: { ...s.settings, ...patch } }));
  },
  resetErrors() {
    set({ errors: {} });
  },
  resetAll() {
    set({ ...DEFAULT, settings: state.settings, calibration: state.calibration });
  },
  onBadge(l: (b: Badge) => void) {
    badgeListeners.add(l);
    return () => {
      badgeListeners.delete(l);
    };
  },
};

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, () => state);
}
