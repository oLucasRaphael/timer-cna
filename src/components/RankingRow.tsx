import type { RankingEntry } from '../lib/ranking';
import { ATTEMPTS_PER_COMPETITOR } from '../lib/ranking';
import { formatSolve } from '../lib/format';
import { Ao5Value } from './Ao5Value';

interface RankingRowProps {
  entry: RankingEntry;
  isCurrent: boolean;
}

export function RankingRow({ entry, isCurrent }: RankingRowProps) {
  const { position, summary } = entry;
  const classes = ['ranking-row'];
  if (position !== null && position <= 3) classes.push(`ranking-row--top${position}`);
  if (isCurrent) classes.push('ranking-row--current');

  return (
    <li className={classes.join(' ')} aria-current={isCurrent || undefined}>
      <span className="ranking-row__position">{position ?? '·'}</span>
      <span className="ranking-row__name">{summary.name}</span>
      <span className="ranking-row__ao5">
        {summary.ao5.status === 'pending' ? (
          <span className="ranking-row__progress">
            {summary.ao5.done}/{ATTEMPTS_PER_COMPETITOR}
          </span>
        ) : (
          <Ao5Value result={summary.ao5} />
        )}
      </span>
      <span className="ranking-row__best">{summary.best ? formatSolve(summary.best) : '—'}</span>
    </li>
  );
}
