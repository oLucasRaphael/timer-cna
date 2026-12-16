import { Trash2, Trophy } from 'lucide-react';
import type { Solve } from '../types';
import { formatSolve } from '../lib/format';

interface SolveListItemProps {
  number: number;
  solve: Solve;
  isBest: boolean;
  /** false para tentativas além das 5 oficiais. */
  isCounted: boolean;
  /** Sem onDelete, a linha é somente leitura (telão). */
  onDelete?: (id: string) => void;
}

export function SolveListItem({ number, solve, isBest, isCounted, onDelete }: SolveListItemProps) {
  const classes = ['solve-item'];
  if (isBest) classes.push('solve-item--best');
  if (solve.penalty === 'dnf') classes.push('solve-item--dnf');
  if (!isCounted) classes.push('solve-item--extra');

  return (
    <li className={classes.join(' ')} title={isCounted ? undefined : 'Tentativa extra: não conta no Ao5'}>
      <span className="solve-item__number">{number}.</span>
      <span className="solve-item__time">{formatSolve(solve)}</span>
      {isBest && <Trophy className="solve-item__trophy" aria-label="Melhor tempo" size="1.1em" />}
      {onDelete && (
        <button
          type="button"
          className="solve-item__delete"
          aria-label={`Apagar tempo ${number}`}
          onClick={() => onDelete(solve.id)}
        >
          <Trash2 aria-hidden size="1em" />
        </button>
      )}
    </li>
  );
}
