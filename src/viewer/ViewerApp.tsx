import { useMemo, useState } from 'react';
import type { TimerPhase } from '../types';
import { competitorKey } from '../lib/solves';
import { buildRanking, summarizeCompetitor } from '../lib/ranking';
import { useHotkey } from '../hooks/useHotkey';
import { useSharedFeed } from '../sync/useSharedFeed';
import { EMPTY_SHARED_STATE } from '../sync/types';
import { useViewerClock } from './useViewerClock';
import { Header } from '../components/Header';
import { LiveIndicator } from '../components/LiveIndicator';
import { CompetitorName } from '../components/CompetitorName';
import { TimerDisplay } from '../components/TimerDisplay';
import { SolveList } from '../components/SolveList';
import { SidebarTabs, type SidebarView } from '../components/SidebarTabs';
import { RankingList } from '../components/RankingList';

const VIEWER_HINTS: Record<TimerPhase, string> = {
  idle: 'Aguardando o competidor',
  inspecting: 'Inspeção',
  holding: 'Preparando…',
  ready: 'Pronto!',
  running: 'Valendo!',
  stopped: 'Tempo final',
};

/**
 * Telão: mesma tela do placar, somente leitura, alimentada pelo servidor em tempo real.
 * Sem campo de nome, botões, seletor de modo nem controles do cronômetro.
 */
export function ViewerApp() {
  const feed = useSharedFeed();
  const { competitor, solves } = feed.state ?? EMPTY_SHARED_STATE;
  const phase: TimerPhase = feed.live?.phase ?? 'idle';
  const clock = useViewerClock(feed.live, feed.liveReceivedAt);

  const competitorSolves = useMemo(() => {
    const key = competitorKey(competitor);
    return solves.filter((solve) => competitorKey(solve.competitor) === key);
  }, [solves, competitor]);
  const summary = useMemo(() => summarizeCompetitor(competitorSolves), [competitorSolves]);
  const ranking = useMemo(() => buildRanking(solves), [solves]);

  const [sidebarView, setSidebarView] = useState<SidebarView>('ranking');
  useHotkey('KeyR', () => setSidebarView((view) => (view === 'solves' ? 'ranking' : 'solves')), true);

  const hint = feed.connected ? VIEWER_HINTS[phase] : 'Reconectando ao placar…';

  return (
    <div className={`app app--viewer${phase === 'running' ? ' app--running' : ''}`}>
      <Header>
        <LiveIndicator connected={feed.connected} />
      </Header>

      <main className="app__main">
        <div className="dim-when-running">
          <CompetitorName name={competitor} />
        </div>
        <TimerDisplay phase={phase} text={clock} hint={hint} />
      </main>

      <aside className="app__sidebar dim-when-running">
        <SidebarTabs view={sidebarView} onChange={setSidebarView} />
        {sidebarView === 'solves' ? (
          <SolveList competitor={competitor} solves={competitorSolves} summary={summary} />
        ) : (
          <RankingList entries={ranking} currentCompetitor={competitor} />
        )}
      </aside>
    </div>
  );
}
