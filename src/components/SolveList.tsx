import { Trophy } from 'lucide-react';
import type { Solve } from '../types';
import { formatSolve } from '../lib/format';
import { SolveListItem } from './SolveListItem';
import './SolveList.css';

interface SolveListProps {
  competitor: string;
  /** Tempos do competidor, do mais recente para o mais antigo. */
  solves: readonly Solve[];
  best: Solve | undefined;
  onDelete: (id: string) => void;
}

export function SolveList({ competitor, solves, best, onDelete }: SolveListProps) {
  return (
    <section className="solve-list" aria-label="Tempos">
      <header className="solve-list__header">
        <h2 className="solve-list__title">Tempos</h2>
        <p className="solve-list__competitor">{competitor.trim() || 'Sem nome'}</p>
      </header>

      <div className="solve-list__best">
        <Trophy aria-hidden size="1.2em" />
        <span>Melhor</span>
        <strong>{best ? formatSolve(best) : '—'}</strong>
      </div>

      {solves.length === 0 ? (
        <p className="solve-list__empty">Nenhum tempo ainda.</p>
      ) : (
        <ol className="solve-list__items">
          {solves.map((solve, index) => (
            <SolveListItem
              key={solve.id}
              number={solves.length - index}
              solve={solve}
              isBest={solve.id === best?.id}
              onDelete={onDelete}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
