import { useCallback, useMemo, useRef, useState } from 'react';
import type { Penalty, Settings } from './types';
import { competitorKey, isSettings } from './lib/solves';
import { ATTEMPTS_PER_COMPETITOR, buildRanking, summarizeCompetitor } from './lib/ranking';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSolves } from './hooks/useSolves';
import { useTimer } from './hooks/useTimer';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useHotkey } from './hooks/useHotkey';
import { Header } from './components/Header';
import { InspectionToggle } from './components/InspectionToggle';
import { CompetitorInput } from './components/CompetitorInput';
import { TimerDisplay } from './components/TimerDisplay';
import { SolveActions } from './components/SolveActions';
import { SolveList } from './components/SolveList';
import { SidebarTabs, type SidebarView } from './components/SidebarTabs';
import { RankingList } from './components/RankingList';

const SETTINGS_KEY = 'ctrlplay-timer:settings:v1';
const DEFAULT_SETTINGS: Settings = { inspection: false, competitor: '' };

export function App() {
  const [settings, setSettings] = useLocalStorage<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS, isSettings);
  const { solves, addSolve, setPenalty, removeSolve } = useSolves();

  const handleSolve = useCallback(
    (timeMs: number, penalty: Penalty) => {
      addSolve({ competitor: settings.competitor.trim(), timeMs, penalty });
    },
    [addSolve, settings.competitor],
  );

  const timer = useTimer({ inspectionEnabled: settings.inspection, onSolve: handleSolve });
  useKeyboardControls(timer);

  const competitorSolves = useMemo(() => {
    const key = competitorKey(settings.competitor);
    return solves.filter((solve) => competitorKey(solve.competitor) === key);
  }, [solves, settings.competitor]);

  const summary = useMemo(() => summarizeCompetitor(competitorSolves), [competitorSolves]);
  const ranking = useMemo(() => buildRanking(solves), [solves]);
  const lastSolve = competitorSolves[0];
  const atRest = timer.phase === 'idle' || timer.phase === 'stopped';

  const [sidebarView, setSidebarView] = useState<SidebarView>('solves');
  useHotkey('KeyR', () => setSidebarView((view) => (view === 'solves' ? 'ranking' : 'solves')), atRest);

  const competitorInputRef = useRef<HTMLInputElement>(null);
  const startNextCompetitor = (): void => {
    setSettings((prev) => ({ ...prev, competitor: '' }));
    setSidebarView('solves');
    competitorInputRef.current?.focus();
  };
  useHotkey('KeyN', startNextCompetitor, atRest);
  const competitorFinished =
    settings.competitor.trim() !== '' && summary.attempts.length >= ATTEMPTS_PER_COMPETITOR;

  const togglePenalty = (penalty: Exclude<Penalty, 'none'>): void => {
    if (!lastSolve) return;
    setPenalty(lastSolve.id, lastSolve.penalty === penalty ? 'none' : penalty);
  };

  const confirmDelete = (id: string): void => {
    if (window.confirm('Apagar este tempo?')) removeSolve(id);
  };

  return (
    <div className={`app${timer.phase === 'running' ? ' app--running' : ''}`}>
      <Header>
        <InspectionToggle
          enabled={settings.inspection}
          disabled={!atRest}
          onChange={(inspection) => setSettings((prev) => ({ ...prev, inspection }))}
        />
      </Header>

      <main className="app__main">
        <div className="dim-when-running">
          <CompetitorInput
            value={settings.competitor}
            disabled={!atRest}
            suggestNext={competitorFinished}
            inputRef={competitorInputRef}
            onChange={(competitor) => setSettings((prev) => ({ ...prev, competitor }))}
            onNext={startNextCompetitor}
          />
        </div>
        <TimerDisplay
          phase={timer.phase}
          elapsedMs={timer.elapsedMs}
          inspectionElapsedMs={timer.inspectionElapsedMs}
          inspectionEnabled={settings.inspection}
          lastSolve={lastSolve}
        />
        <div className="dim-when-running">
          <SolveActions
            solve={lastSolve}
            disabled={!atRest}
            onTogglePenalty={togglePenalty}
            onDelete={() => lastSolve && confirmDelete(lastSolve.id)}
          />
        </div>
      </main>

      <aside className="app__sidebar dim-when-running">
        <SidebarTabs view={sidebarView} onChange={setSidebarView} />
        {sidebarView === 'solves' ? (
          <SolveList
            competitor={settings.competitor}
            solves={competitorSolves}
            summary={summary}
            onDelete={confirmDelete}
          />
        ) : (
          <RankingList entries={ranking} currentCompetitor={settings.competitor} />
        )}
      </aside>
    </div>
  );
}
