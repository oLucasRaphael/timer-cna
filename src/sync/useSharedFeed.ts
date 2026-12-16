import { useEffect, useState } from 'react';
import type { LiveTimer, SharedState } from './types';
import { parseLiveTimer, parseSharedState } from './validate';

export interface SharedFeed {
  /** false enquanto o telão está sem conexão com o servidor (o navegador reconecta sozinho). */
  connected: boolean;
  state: SharedState | null;
  live: LiveTimer | null;
  /** performance.now() de quando o último cronômetro ao vivo chegou. */
  liveReceivedAt: number;
}

/** Telão: recebe estado e cronômetro ao vivo do servidor por Server-Sent Events. */
export function useSharedFeed(): SharedFeed {
  const [feed, setFeed] = useState<SharedFeed>({ connected: false, state: null, live: null, liveReceivedAt: 0 });

  useEffect(() => {
    const source = new EventSource('/api/events');
    const parse = (event: MessageEvent<string>): unknown => {
      try {
        return JSON.parse(event.data);
      } catch {
        return null;
      }
    };

    source.onopen = () => setFeed((prev) => ({ ...prev, connected: true }));
    source.onerror = () => setFeed((prev) => ({ ...prev, connected: false }));
    source.addEventListener('state', (event) => {
      const state = parseSharedState(parse(event as MessageEvent<string>));
      if (state) setFeed((prev) => ({ ...prev, connected: true, state }));
    });
    source.addEventListener('live', (event) => {
      const live = parseLiveTimer(parse(event as MessageEvent<string>));
      if (live) setFeed((prev) => ({ ...prev, connected: true, live, liveReceivedAt: performance.now() }));
    });
    return () => source.close();
  }, []);

  return feed;
}
