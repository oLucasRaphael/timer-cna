import { useEffect, useRef } from 'react';
import type { LiveTimer } from './types';

const RUNNING_INTERVAL_MS = 100;

/**
 * Placar: envia o cronômetro ao vivo. Mudanças de fase ou de texto vão na hora;
 * enquanto roda, envia ~10 vezes por segundo (o telão interpola entre os envios).
 */
export function useLivePublisher(enabled: boolean, live: LiveTimer): void {
  const latestRef = useRef(live);
  const inFlightRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    latestRef.current = live;
  }, [live]);

  const send = useRef(async (): Promise<void> => {
    // Um envio por vez. Se pedirem outro no meio, ele sai logo depois, com o valor mais novo
    // (assim o tempo final nunca se perde atrás de um envio de "rodando").
    if (inFlightRef.current) {
      pendingRef.current = true;
      return;
    }
    inFlightRef.current = true;
    do {
      pendingRef.current = false;
      try {
        await fetch('/api/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(latestRef.current),
        });
      } catch {
        // Sem servidor no momento: o próximo envio corrige.
      }
    } while (pendingRef.current);
    inFlightRef.current = false;
  }).current;

  const running = live.phase === 'running';
  // Fora do "rodando", o texto só muda em eventos (fase, contagem da inspeção, tempo final).
  const changeKey = running ? 'running' : `${live.phase}|${live.text}`;

  useEffect(() => {
    if (enabled) void send();
  }, [enabled, changeKey, send]);

  useEffect(() => {
    if (!enabled || !running) return;
    const id = window.setInterval(() => void send(), RUNNING_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [enabled, running, send]);
}
