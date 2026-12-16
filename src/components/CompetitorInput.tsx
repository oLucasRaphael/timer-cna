import type { KeyboardEvent } from 'react';
import './CompetitorInput.css';

interface CompetitorInputProps {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function CompetitorInput({ value, disabled, onChange }: CompetitorInputProps) {
  // Enter/Esc tiram o foco do campo, liberando o espaço para o timer.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
  };

  return (
    <label className="competitor">
      <span className="competitor__label">Competidor</span>
      <input
        className="competitor__input"
        type="text"
        value={value}
        placeholder="Digite o nome"
        maxLength={40}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </label>
  );
}
