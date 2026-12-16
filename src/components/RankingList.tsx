import { competitorKey } from '../lib/solves';
import type { RankingEntry } from '../lib/ranking';
import { RankingRow } from './RankingRow';
import './RankingList.css';

interface RankingListProps {
  entries: readonly RankingEntry[];
  currentCompetitor: string;
}

export function RankingList({ entries, currentCompetitor }: RankingListProps) {
  const currentKey = competitorKey(currentCompetitor);
  const ranked = entries.filter((entry) => entry.position !== null);
  const pending = entries.filter((entry) => entry.position === null);

  const renderRows = (list: readonly RankingEntry[]) =>
    list.map((entry) => (
      <RankingRow key={entry.summary.key} entry={entry} isCurrent={entry.summary.key === currentKey} />
    ));

  return (
    <section className="panel ranking" aria-label="Ranking">
      <div className="ranking__columns" aria-hidden>
        <span>#</span>
        <span>Competidor</span>
        <span>Ao5</span>
        <span>Melhor</span>
      </div>

      {entries.length === 0 ? (
        <p className="ranking__empty">Nenhum competidor ainda.</p>
      ) : (
        <div className="ranking__scroll">
          {ranked.length > 0 && <ol className="ranking__list">{renderRows(ranked)}</ol>}
          {pending.length > 0 && (
            <>
              <h3 className="ranking__subtitle">Em andamento</h3>
              <ul className="ranking__list">{renderRows(pending)}</ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
