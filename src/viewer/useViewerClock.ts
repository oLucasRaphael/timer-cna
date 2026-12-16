import { useEffect, useRef, useState } from 'react';
import { formatTime } from '../lib/format';
import type { LiveTimer } from '../sync/types';

/** Quanto o telão pode avançar sozinho além do último envio do placar. */
const MAX_INTERPOLATION_MS = 1000;

/** Texto do cronômetro no telão: interpola entre os envios enquanto roda, para contar liso. */
export function useViewerClock(live: LiveTimer | null, receivedAt: number): string {
  const running = live?.phase === 'running' && live.runningMs !== null;
  const [text, setText] = useState(live?.text ?? formatTime(0));
  // Maior tempo já exibido neste solve: a variação de atraso da rede não pode fazer o tempo voltar.
  const shownRef = useRef(0);

  useEffect(() => {
    if (!live) return;
    if (!running || live.runningMs === null) {
      shownRef.current = 0;
      setText(live.text);
      return;
    }
    const base = live.runningMs;
    let frame = 0;
    const tick = (): void => {
      const ahead = Math.min(Math.max(0, performance.now() - receivedAt), MAX_INTERPOLATION_MS);
      shownRef.current = Math.max(shownRef.current, base + ahead);
      setText(formatTime(shownRef.current));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, receivedAt, running]);

  return text;
}
