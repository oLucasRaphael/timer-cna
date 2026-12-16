import { useCallback, useMemo } from 'react';
import type { Penalty, Settings } from './types';
import { bestSolve, competitorKey, isSettings } from './lib/solves';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSolves } from './hooks/useSolves';
import { useTimer } from './hooks/useTimer';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { Header } from './components/Header';
import { InspectionToggle } from './components/InspectionToggle';
import { CompetitorInput } from './components/CompetitorInput';
import { TimerDisplay } from './components/TimerDisplay';
import { SolveActions } from './components/SolveActions';
import { SolveList } from './components/SolveList';
import { MascotCard } from './components/MascotCard';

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

  const best = useMemo(() => bestSolve(competitorSolves), [competitorSolves]);
  const lastSolve = competitorSolves[0];
  const atRest = timer.phase === 'idle' || timer.phase === 'stopped';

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
            onChange={(competitor) => setSettings((prev) => ({ ...prev, competitor }))}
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
        <SolveList
          competitor={settings.competitor}
          solves={competitorSolves}
          best={best}
          onDelete={confirmDelete}
        />
        <MascotCard />
      </aside>
    </div>
  );
}
