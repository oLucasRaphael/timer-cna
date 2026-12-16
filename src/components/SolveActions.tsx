import { Ban, Plus, Trash2 } from 'lucide-react';
import type { Penalty, Solve } from '../types';
import './SolveActions.css';

interface SolveActionsProps {
  /** Tempo sobre o qual os botões agem (o último do competidor). */
  solve: Solve | undefined;
  disabled: boolean;
  onTogglePenalty: (penalty: Exclude<Penalty, 'none'>) => void;
  onDelete: () => void;
}

export function SolveActions({ solve, disabled, onTogglePenalty, onDelete }: SolveActionsProps) {
  const isDisabled = disabled || solve === undefined;

  return (
    <div className="solve-actions" role="group" aria-label="Ações do último tempo">
      <button
        type="button"
        className="solve-actions__button"
        aria-pressed={solve?.penalty === 'plus2'}
        disabled={isDisabled}
        onClick={() => onTogglePenalty('plus2')}
      >
        <Plus aria-hidden size="1.1em" /> 2
      </button>
      <button
        type="button"
        className="solve-actions__button"
        aria-pressed={solve?.penalty === 'dnf'}
        disabled={isDisabled}
        onClick={() => onTogglePenalty('dnf')}
      >
        <Ban aria-hidden size="1.1em" /> DNF
      </button>
      <button
        type="button"
        className="solve-actions__button solve-actions__button--danger"
        disabled={isDisabled}
        onClick={onDelete}
      >
        <Trash2 aria-hidden size="1.1em" /> Apagar
      </button>
    </div>
  );
}
