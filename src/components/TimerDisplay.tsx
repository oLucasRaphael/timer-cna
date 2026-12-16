import type { Solve, TimerPhase } from '../types';
import { formatSolve, formatTime } from '../lib/format';
import { INSPECTION_MS } from '../hooks/useTimer';
import './TimerDisplay.css';

interface TimerDisplayProps {
  phase: TimerPhase;
  elapsedMs: number;
  inspectionElapsedMs: number | null;
  inspectionEnabled: boolean;
  /** Último tempo do competidor, mostrado em repouso (reflete +2/DNF aplicados depois). */
  lastSolve: Solve | undefined;
}

function displayText({ phase, elapsedMs, inspectionElapsedMs, lastSolve }: TimerDisplayProps): string {
  if (inspectionElapsedMs !== null) {
    return inspectionElapsedMs <= INSPECTION_MS
      ? String(Math.ceil((INSPECTION_MS - inspectionElapsedMs) / 1000))
      : '+2';
  }
  switch (phase) {
    case 'holding':
    case 'ready':
      return formatTime(0);
    case 'running':
      return formatTime(elapsedMs);
    default:
      return lastSolve ? formatSolve(lastSolve) : formatTime(0);
  }
}

function hintText(phase: TimerPhase, inspectionEnabled: boolean): string {
  switch (phase) {
    case 'inspecting':
      return 'Inspeção — segure ESPAÇO quando estiver pronto';
    case 'holding':
      return 'Continue segurando…';
    case 'ready':
      return 'Solte para começar!';
    case 'running':
      return 'Qualquer tecla para parar';
    default:
      return inspectionEnabled ? 'Aperte ESPAÇO para começar a inspeção' : 'Segure ESPAÇO para começar';
  }
}

const isDigit = (char: string): boolean => char >= '0' && char <= '9';

export function TimerDisplay(props: TimerDisplayProps) {
  const text = displayText(props);
  const classes = ['timer', `timer--${props.phase}`];
  if (text === 'DNF') classes.push('timer--dnf');

  return (
    <section className={classes.join(' ')} aria-live="off">
      <div className="timer__value" aria-label={text}>
        {/* Cada dígito tem largura fixa para o número não "tremer" enquanto conta. */}
        {[...text].map((char, index) => (
          <span key={index} className={isDigit(char) ? 'timer__digit' : 'timer__symbol'} aria-hidden>
            {char}
          </span>
        ))}
      </div>
      <p className="timer__hint dim-when-running">{hintText(props.phase, props.inspectionEnabled)}</p>
    </section>
  );
}
