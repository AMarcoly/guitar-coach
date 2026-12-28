import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { getHandLandmarker, HAND_CONNECTIONS, type Hand } from '../lib/hands';
import { CALIBRATION_STEPS, neckPoint, uForFret, vForString, type Calibration, type Pt } from '../lib/fretboard';

export interface Marker {
  x: number;
  y: number;
  color: string;
  label?: string;
  /** Cible « fantôme » (cercle pointillé) : là où le doigt devrait être */
  ghost?: boolean;
}

interface Props {
  calibration: Calibration | null;
  calibrating: boolean;
  showGrid: boolean;
  onCalibrated: (c: Calibration) => void;
  onFrame?: (hands: Hand[], aspect: number) => void;
  markers?: Marker[];
}

type Status = 'camera' | 'model' | 'ready' | 'error';

export default function CameraView(props: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [status, setStatus] = useState<Status>('camera');
  const [error, setError] = useState('');
  const [clicks, setClicks] = useState<Pt[]>([]);
  const clicksRef = useRef(clicks);
  clicksRef.current = clicks;

  useEffect(() => {
    if (!props.calibrating) setClicks([]);
  }, [props.calibrating]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let cancelled = false;
    let landmarker: HandLandmarker | null = null;
    let lastVideoTime = -1;
    let hands: Hand[] = [];

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setStatus('model');
        landmarker = await getHandLandmarker();
        if (!cancelled) setStatus('ready');
      } catch (e) {
        if (!cancelled) {
          setStatus('error');
          setError((e as Error).message);
        }
      }
    })();

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d')!;
      // Image en miroir : l'élève se voit comme dans une glace
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();

      if (landmarker && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const res = landmarker.detectForVideo(video, performance.now());
        hands = res.landmarks.map((hand) => hand.map((l) => ({ ...l, x: 1 - l.x })));
        propsRef.current.onFrame?.(hands, w / h);
      }
      drawOverlay(ctx, w, h, propsRef.current, clicksRef.current, hands);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!props.calibrating) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p = { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
    const next = [...clicks, p];
    if (next.length === 4) {
      props.onCalibrated({ nutLow: next[0], nutHigh: next[1], f12Low: next[2], f12High: next[3] });
      setClicks([]);
    } else {
      setClicks(next);
    }
  };

  return (
    <div className={`camera ${props.calibrating ? 'calibrating' : ''}`}>
      <video ref={videoRef} playsInline muted className="camera-video" />
      <canvas ref={canvasRef} onClick={onClick} className="camera-canvas" />
      {status !== 'ready' && (
        <div className="camera-status">
          {status === 'camera' && '📷 Démarrage de la caméra…'}
          {status === 'model' && '🧠 Chargement du suivi des mains…'}
          {status === 'error' && `❌ Caméra indisponible : ${error}`}
        </div>
      )}
      {props.calibrating && status !== 'error' && (
        <div className="camera-instruction">
          <strong>Calibration {clicks.length + 1}/4</strong> — {CALIBRATION_STEPS[clicks.length]}
          {clicks.length > 0 && (
            <button className="btn small ghost" onClick={() => setClicks(clicks.slice(0, -1))}>
              ↶ Annuler
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, props: Props, clicks: Pt[], hands: Hand[]) {
  const P = (p: Pt) => [p.x * w, p.y * h] as const;
  const cal = props.calibration;

  // Grille du manche
  if (cal && props.showGrid && !props.calibrating) {
    ctx.lineWidth = 2;
    for (let s = 6; s >= 1; s--) {
      const v = vForString(s);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(...P(neckPoint(cal, 0, v)));
      ctx.lineTo(...P(neckPoint(cal, 1, v)));
      ctx.stroke();
    }
    for (let f = 0; f <= 12; f++) {
      const u = uForFret(f);
      ctx.strokeStyle = f === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(180, 120, 255, 0.55)';
      ctx.lineWidth = f === 0 ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(...P(neckPoint(cal, u, -0.08)));
      ctx.lineTo(...P(neckPoint(cal, u, 1.08)));
      ctx.stroke();
      if ([1, 3, 5, 7, 9, 12].includes(f)) {
        const [x, y] = P(neckPoint(cal, f === 12 ? u : (uForFret(f - 1) + u) / 2, -0.35));
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `bold ${Math.round(h * 0.025)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.fillText(String(f), x, y);
      }
    }
  }

  // Squelette des mains
  for (const hand of hands) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(hand[a].x * w, hand[a].y * h);
      ctx.lineTo(hand[b].x * w, hand[b].y * h);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const l of hand) {
      ctx.beginPath();
      ctx.arc(l.x * w, l.y * h, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cibles et doigts surlignés
  const r = Math.max(10, h * 0.022);
  for (const m of props.markers ?? []) {
    const [x, y] = P(m);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (m.ghost) {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = m.color;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (m.label) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(r * 1.1)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.label, x, y);
      ctx.textBaseline = 'alphabetic';
    }
  }

  // Points de calibration en cours
  clicks.forEach((c, i) => {
    const [x, y] = P(c);
    ctx.fillStyle = '#ffd400';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = 'bold 11px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x, y);
    ctx.textBaseline = 'alphabetic';
  });
}
