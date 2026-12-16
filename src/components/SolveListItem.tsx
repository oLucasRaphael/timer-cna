import { Trash2, Trophy } from 'lucide-react';
import type { Solve } from '../types';
import { formatSolve } from '../lib/format';

interface SolveListItemProps {
  number: number;
  solve: Solve;
  isBest: boolean;
  onDelete: (id: string) => void;
}

export function SolveListItem({ number, solve, isBest, onDelete }: SolveListItemProps) {
  const classes = ['solve-item'];
  if (isBest) classes.push('solve-item--best');
  if (solve.penalty === 'dnf') classes.push('solve-item--dnf');

  return (
    <li className={classes.join(' ')}>
      <span className="solve-item__number">{number}.</span>
      <span className="solve-item__time">{formatSolve(solve)}</span>
      {isBest && <Trophy className="solve-item__trophy" aria-label="Melhor tempo" size="1.1em" />}
      <button
        type="button"
        className="solve-item__delete"
        aria-label={`Apagar tempo ${number}`}
        onClick={() => onDelete(solve.id)}
      >
        <Trash2 aria-hidden size="1em" />
      </button>
    </li>
  );
}
