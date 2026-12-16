import type { KeyboardEvent, Ref } from 'react';
import { UserPlus } from 'lucide-react';
import './CompetitorInput.css';

interface CompetitorInputProps {
  value: string;
  disabled: boolean;
  /** Destaca o botão de próximo competidor (ex.: quando o atual terminou as tentativas). */
  suggestNext: boolean;
  inputRef: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onNext: () => void;
}

export function CompetitorInput({ value, disabled, suggestNext, inputRef, onChange, onNext }: CompetitorInputProps) {
  // Enter/Esc tiram o foco do campo, liberando o espaço para o timer.
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
  };

  return (
    <div className="competitor">
      <label className="competitor__label" htmlFor="competitor-name">
        Competidor
      </label>
      <div className="competitor__row">
        <input
          ref={inputRef}
          id="competitor-name"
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
        <button
          type="button"
          className={`competitor__next${suggestNext ? ' competitor__next--suggested' : ''}`}
          disabled={disabled}
          onClick={onNext}
          title="Próximo competidor (tecla N)"
        >
          <UserPlus aria-hidden size="1.1em" />
          <span>Próximo</span>
          <kbd>N</kbd>
        </button>
      </div>
    </div>
  );
}
