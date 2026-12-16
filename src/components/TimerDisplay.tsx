import type { TimerPhase } from '../types';
import './TimerDisplay.css';

interface TimerDisplayProps {
  /** Define a cor (vermelho segurando, verde pronto, etc.). */
  phase: TimerPhase;
  text: string;
  hint: string;
}

const isDigit = (char: string): boolean => char >= '0' && char <= '9';

export function TimerDisplay({ phase, text, hint }: TimerDisplayProps) {
  const classes = ['timer', `timer--${phase}`];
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
      <p className="timer__hint dim-when-running">{hint}</p>
    </section>
  );
}
