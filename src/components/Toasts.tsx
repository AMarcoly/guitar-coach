import { useEffect, useState } from 'react';
import { progress, type Badge } from '../lib/progress';
import { beep, speak } from '../lib/feedback';

export default function Toasts() {
  const [items, setItems] = useState<(Badge & { key: number })[]>([]);

  useEffect(
    () =>
      progress.onBadge((b) => {
        const key = Date.now() + Math.random();
        setItems((xs) => [...xs, { ...b, key }]);
        beep('ok');
        speak(`Nouveau badge : ${b.name} !`, { force: true });
        setTimeout(() => setItems((xs) => xs.filter((x) => x.key !== key)), 4500);
      }),
    [],
  );

  return (
    <div className="toasts">
      {items.map((b) => (
        <div key={b.key} className="toast">
          <span className="toast-icon">{b.icon}</span>
          <div>
            <strong>Nouveau badge : {b.name}</strong>
            <div className="muted">{b.desc}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
