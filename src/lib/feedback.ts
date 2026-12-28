import { progress } from './progress';
import { midiToFreq } from './music';

let ctx: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Bip de validation (deux tons montants) ou d'erreur (ton grave). */
export function beep(kind: 'ok' | 'error') {
  if (!progress.get().settings.sound) return;
  const c = getAudioContext();
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime;
  o.type = kind === 'ok' ? 'sine' : 'square';
  if (kind === 'ok') {
    o.frequency.setValueAtTime(660, t);
    o.frequency.setValueAtTime(990, t + 0.09);
  } else {
    o.frequency.setValueAtTime(180, t);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(kind === 'ok' ? 0.18 : 0.08, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.3);
}

let lastSpeech = 0;

/** Voix de synthèse en français, limitée en fréquence pour ne pas saturer l'élève. */
export function speak(text: string, opts: { force?: boolean; minInterval?: number } = {}) {
  if (!progress.get().settings.voice || !('speechSynthesis' in window)) return;
  const now = Date.now();
  if (!opts.force && now - lastSpeech < (opts.minInterval ?? 4000)) return;
  lastSpeech = now;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

/** Corde pincée synthétisée (algorithme Karplus-Strong). */
export function pluck(freq: number, when = 0, duration = 2.2, gain = 0.35) {
  const c = getAudioContext();
  const sr = c.sampleRate;
  const len = Math.floor(sr * duration);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % period;
    const v = ring[idx];
    d[i] = v;
    ring[idx] = 0.996 * 0.5 * (v + ring[next]);
    idx = next;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(c.destination);
  src.start(c.currentTime + when);
}

export const playMidi = (midi: number, when = 0) => pluck(midiToFreq(midi), when);

export function strum(midis: number[], spacing = 0.045) {
  midis.forEach((m, i) => playMidi(m, i * spacing));
}

/** Clic précis du métronome planifié à un instant Web Audio `when`. */
export function playClick(when: number, kind: 'accent' | 'beat' | 'sub') {
  const c = getAudioContext();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = kind === 'sub' ? 'sine' : 'triangle';
  o.frequency.setValueAtTime(kind === 'accent' ? 1200 : kind === 'beat' ? 820 : 540, when);
  const vol = kind === 'accent' ? 0.35 : kind === 'beat' ? 0.22 : 0.08;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(vol, when + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
  o.connect(g).connect(c.destination);
  o.start(when);
  o.stop(when + 0.05);
}
