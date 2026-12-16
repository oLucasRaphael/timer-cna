import { Keyboard, Timer } from 'lucide-react';
import type { TimerMode } from '../types';
import './ModeSwitch.css';

interface ModeSwitchProps {
  mode: TimerMode;
  disabled: boolean;
  onChange: (mode: TimerMode) => void;
}

const MODES: readonly { mode: TimerMode; label: string; Icon: typeof Timer }[] = [
  { mode: 'keyboard', label: 'Teclado', Icon: Keyboard },
  { mode: 'stackmat', label: 'Cronômetro QiYi', Icon: Timer },
];

export function ModeSwitch({ mode, disabled, onChange }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="radiogroup" aria-label="Modo do timer">
      {MODES.map(({ mode: option, label, Icon }) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={mode === option}
          className="mode-switch__option"
          disabled={disabled}
          onClick={() => option !== mode && onChange(option)}
        >
          <Icon aria-hidden size="1.1em" />
          {label}
        </button>
      ))}
    </div>
  );
}
