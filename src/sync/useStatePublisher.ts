import { useEffect, useRef, useState } from 'react';
import type { SharedState } from './types';
import { parseSharedState } from './validate';

export type PublishStatus = 'off' | 'syncing' | 'ok' | 'error';

interface UseStatePublisherOptions {
  enabled: boolean;
  state: SharedState;
  /**
   * Chamado uma vez ao conectar, se este navegador não tem tempos e o servidor tem
   * (ex.: os dados do navegador do placar foram apagados).
   */
  onRestore: (state: SharedState) => void;
}

const DEBOUNCE_MS = 150;
const RETRY_MS = 3000;
const HEARTBEAT_MS = 5000;

async function putState(state: SharedState): Promise<boolean> {
  try {
    const response = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Placar: envia o estado da competição ao servidor a cada mudança (e tenta de novo se falhar). */
export function useStatePublisher({ enabled, state, onRestore }: UseStatePublisherOptions): PublishStatus {
  const [status, setStatus] = useState<PublishStatus>('off');
  const [ready, setReady] = useState(false);
  const latestRef = useRef(state);
  const onRestoreRef = useRef(onRestore);

  useEffect(() => {
    latestRef.current = state;
    onRestoreRef.current = onRestore;
  }, [state, onRestore]);

  // Ao conectar: recupera do servidor se o navegador está vazio; só depois começa a enviar.
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus('syncing');
    fetch('/api/state', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (cancelled) return;
        const remote = parseSharedState(body);
        if (remote && remote.solves.length > 0 && latestRef.current.solves.length === 0) {
          onRestoreRef.current(remote);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // Envia a cada mudança (agrupando mudanças rápidas). Em caso de erro, tenta de novo.
  useEffect(() => {
    if (!enabled || !ready) return;
    let cancelled = false;
    let timer = 0;
    const send = async (): Promise<void> => {
      const ok = await putState(latestRef.current);
      if (cancelled) return;
      setStatus(ok ? 'ok' : 'error');
      if (!ok) timer = window.setTimeout(() => void send(), RETRY_MS);
    };
    timer = window.setTimeout(() => void send(), DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, ready, state]);

  // Verificação periódica: percebe o servidor fora do ar mesmo sem mudanças, e reenvia tudo quando ele volta.
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    if (!enabled || !ready) return;
    let cancelled = false;
    const id = window.setInterval(async () => {
      const alive = await fetch('/api/info', { cache: 'no-store' })
        .then((response) => response.ok)
        .catch(() => false);
      if (cancelled) return;
      if (!alive) setStatus('error');
      else if (statusRef.current === 'error') setStatus((await putState(latestRef.current)) ? 'ok' : 'error');
    }, HEARTBEAT_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [enabled, ready]);

  return enabled ? status : 'off';
}
