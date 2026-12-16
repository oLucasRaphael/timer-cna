import { useEffect, useState } from 'react';
import type { ServerInfo } from './types';

export type ServerStatus =
  | { status: 'checking' }
  /** Sem servidor (ex.: só `npm run dev`): o app funciona sozinho, como antes. */
  | { status: 'standalone' }
  | ({ status: 'connected' } & ServerInfo);

const TIMEOUT_MS = 2000;

function parseInfo(value: unknown): ServerInfo | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.canEdit !== 'boolean' || !Array.isArray(v.addresses)) return null;
  return { canEdit: v.canEdit, addresses: v.addresses.filter((a): a is string => typeof a === 'string') };
}

/** Descobre se o app está sendo servido pelo servidor do placar e se este computador pode editar. */
export function useServerInfo(): ServerStatus {
  const [info, setInfo] = useState<ServerStatus>({ status: 'checking' });

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    fetch('/api/info', { signal: controller.signal, cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        const parsed = parseInfo(body);
        setInfo(parsed ? { status: 'connected', ...parsed } : { status: 'standalone' });
      })
      .catch(() => setInfo({ status: 'standalone' }))
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return info;
}
