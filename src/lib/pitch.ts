import { useCallback, useEffect, useRef, useState } from 'react';
import { PitchDetector } from 'pitchy';
import { getAudioContext } from './feedback';
import { freqToMidi, mod12 } from './music';

export interface MicFrame {
  /** Fréquence fondamentale détectée (Hz) ou null si pas de note claire */
  freq: number | null;
  clarity: number;
  rms: number;
  /** Volume instantané sur les ~10 dernières ms (idéal pour détecter les coups de grattage) */
  fastRms: number;
  /** Flux spectral positif (hausse soudaine des hautes/moyennes fréquences lors d'un grattage) */
  flux: number;
  /** Énergie normalisée par classe de hauteur (Do = 0 … Si = 11) */
  chroma: number[];
}

interface MicRefs {
  stream?: MediaStream;
  source?: MediaStreamAudioSourceNode;
  raf?: number;
}

export function useMicrophone() {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frame, setFrame] = useState<MicFrame | null>(null);
  const refs = useRef<MicRefs>({});

  const stop = useCallback(() => {
    const r = refs.current;
    if (r.raf) cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.source?.disconnect();
    refs.current = {};
    setActive(false);
    setFrame(null);
  }, []);

  const start = useCallback(async () => {
    if (refs.current.stream) return;
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = getAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);

      const time = new Float32Array(analyser.fftSize);
      const spectrum = new Float32Array(analyser.frequencyBinCount);
      const prevSpec = new Float32Array(analyser.frequencyBinCount);
      const detector = PitchDetector.forFloat32Array(analyser.fftSize);
      detector.minVolumeDecibels = -45;
      const binHz = ctx.sampleRate / analyser.fftSize;
      const lo = Math.max(1, Math.floor(70 / binHz));
      const hi = Math.ceil(1300 / binHz);
      const fluxLo = Math.max(1, Math.floor(300 / binHz));
      const fluxHi = Math.min(analyser.frequencyBinCount, Math.ceil(5000 / binHz));

      const loop = () => {
        analyser.getFloatTimeDomainData(time);
        analyser.getFloatFrequencyData(spectrum);
        let sum = 0;
        for (let i = 0; i < time.length; i++) sum += time[i] * time[i];
        const rms = Math.sqrt(sum / time.length);

        // RMS court sur les 512 derniers échantillons (~11 ms) pour capter les attaques nettes
        let fastSum = 0;
        const fastStart = Math.max(0, time.length - 512);
        for (let i = fastStart; i < time.length; i++) fastSum += time[i] * time[i];
        const fastRms = Math.sqrt(fastSum / (time.length - fastStart));

        // Flux spectral positif (hausse d'énergie en dB sur 300–5000 Hz)
        let fluxSum = 0;
        for (let i = fluxLo; i < fluxHi; i++) {
          const cur = Math.max(-100, spectrum[i]);
          const diff = cur - prevSpec[i];
          if (diff > 0) fluxSum += diff;
          prevSpec[i] = cur;
        }
        const flux = fluxSum / Math.max(1, fluxHi - fluxLo);

        const [pitch, clarity] = detector.findPitch(time, ctx.sampleRate);

        const chroma = new Array<number>(12).fill(0);
        for (let i = lo; i < hi; i++) {
          const mag = 10 ** (spectrum[i] / 20);
          chroma[mod12(Math.round(freqToMidi(i * binHz)))] += mag * mag;
        }
        const max = Math.max(...chroma) || 1;
        for (let i = 0; i < 12; i++) chroma[i] /= max;

        setFrame({
          freq: clarity > 0.9 && rms > 0.008 && pitch > 60 && pitch < 1400 ? pitch : null,
          clarity,
          rms,
          fastRms,
          flux,
          chroma,
        });
        refs.current.raf = requestAnimationFrame(loop);
      };

      refs.current = { stream, source };
      setActive(true);
      loop();
    } catch (e) {
      setError('Micro inaccessible : ' + (e as Error).message);
    }
  }, []);

  useEffect(() => stop, [stop]);

  return { active, start, stop, frame, error };
}
