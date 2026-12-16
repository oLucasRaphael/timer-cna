import type { Solve } from '../types';
import { formatSolve } from '../lib/format';
import { ATTEMPTS_PER_COMPETITOR, type CompetitorSummary } from '../lib/ranking';
import { Ao5Value } from './Ao5Value';
import { SolveListItem } from './SolveListItem';
import './SolveList.css';

interface SolveListProps {
  competitor: string;
  /** Tempos do competidor, do mais recente para o mais antigo. */
  solves: readonly Solve[];
  summary: CompetitorSummary;
  /** Sem onDelete, a lista é somente leitura (telão). */
  onDelete?: (id: string) => void;
}

export function SolveList({ competitor, solves, summary, onDelete }: SolveListProps) {
  const countedIds = new Set(summary.attempts.map((solve) => solve.id));

  return (
    <section className="panel solve-list" aria-label="Tempos">
      <header className="solve-list__header">
        <p className="solve-list__competitor">{competitor.trim() || 'Sem nome'}</p>
        <span className="solve-list__progress">
          {summary.attempts.length}/{ATTEMPTS_PER_COMPETITOR}
        </span>
      </header>

      <dl className="solve-list__stats">
        <div className="solve-list__stat">
          <dt>Melhor</dt>
          <dd>{summary.best ? formatSolve(summary.best) : '—'}</dd>
        </div>
        <div className="solve-list__stat solve-list__stat--highlight">
          <dt>Ao5</dt>
          <dd>
            <Ao5Value result={summary.ao5} />
          </dd>
        </div>
      </dl>

      {solves.length === 0 ? (
        <p className="solve-list__empty">Nenhum tempo ainda.</p>
      ) : (
        <ol className="solve-list__items">
          {solves.map((solve, index) => (
            <SolveListItem
              key={solve.id}
              number={solves.length - index}
              solve={solve}
              isBest={solve.id === summary.best?.id}
              isCounted={countedIds.has(solve.id)}
              onDelete={onDelete}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
