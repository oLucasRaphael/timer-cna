import './LiveIndicator.css';

interface LiveIndicatorProps {
  connected: boolean;
}

/** Telão: mostra se está recebendo os dados do placar. */
export function LiveIndicator({ connected }: LiveIndicatorProps) {
  return (
    <span className={`live-indicator${connected ? ' live-indicator--on' : ''}`} role="status">
      <span className="live-indicator__dot" aria-hidden />
      {connected ? 'Ao vivo' : 'Reconectando ao placar…'}
    </span>
  );
}
