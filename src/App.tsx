import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Penalty, Settings, TimerMode, TimerPhase } from './types';
import { DEFAULT_SETTINGS, competitorKey, parseSettings } from './lib/solves';
import { ATTEMPTS_PER_COMPETITOR, buildRanking, summarizeCompetitor } from './lib/ranking';
import { keyboardDisplay, stackmatDisplay, stackmatPhase } from './lib/timerText';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSolves } from './hooks/useSolves';
import { useTimer } from './hooks/useTimer';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useHotkey } from './hooks/useHotkey';
import { useStackmat } from './hooks/useStackmat';
import { useStackmatRecorder } from './hooks/useStackmatRecorder';
import { useAudioInputs } from './hooks/useAudioInputs';
import { Header } from './components/Header';
import { ModeSwitch } from './components/ModeSwitch';
import { InspectionToggle } from './components/InspectionToggle';
import { StackmatControls } from './components/StackmatControls';
import { CompetitorInput } from './components/CompetitorInput';
import { TimerDisplay } from './components/TimerDisplay';
import { SaveOfferBanner } from './components/SaveOfferBanner';
import { SolveActions } from './components/SolveActions';
import { SolveList } from './components/SolveList';
import { SidebarTabs, type SidebarView } from './components/SidebarTabs';
import { RankingList } from './components/RankingList';
import { ShareStatus } from './components/ShareStatus';
import type { ServerStatus } from './sync/useServerInfo';
import { useStatePublisher } from './sync/useStatePublisher';
import { useLivePublisher } from './sync/useLivePublisher';
import type { LiveTimer, SharedState } from './sync/types';

const SETTINGS_KEY = 'ctrlplay-timer:settings:v1';

interface AppProps {
  /** Resultado da verificação do servidor do placar (feita no Root). */
  server: ServerStatus;
}

/** Placar: registra os tempos (teclado ou QiYi) e, se houver servidor, envia aos telões. */
export function App({ server }: AppProps) {
  const [settings, setSettings] = useLocalStorage<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS, parseSettings);
  const { solves, addSolve, setPenalty, removeSolve, replaceAll } = useSolves();
  const isStackmat = settings.mode === 'stackmat';
  const competitor = settings.competitor.trim();

  // --- Modo teclado ---
  const handleKeyboardSolve = useCallback(
    (timeMs: number, penalty: Penalty) => addSolve({ competitor, timeMs, penalty }),
    [addSolve, competitor],
  );
  const timer = useTimer({
    inspectionEnabled: settings.inspection && !isStackmat,
    onSolve: handleKeyboardSolve,
  });
  useKeyboardControls(timer, !isStackmat);

  // --- Modo cronômetro QiYi ---
  const handleStackmatSave = useCallback(
    (timeMs: number) => addSolve({ competitor, timeMs, penalty: 'none' }),
    [addSolve, competitor],
  );
  const recorder = useStackmatRecorder(handleStackmatSave);
  const stackmat = useStackmat({ deviceId: settings.audioDeviceId, onPacket: recorder.handlePacket });
  const audioInputs = useAudioInputs();
  const { refresh: refreshAudioInputs } = audioInputs;

  // Depois de liberar o microfone, o navegador passa a mostrar os nomes das entradas.
  useEffect(() => {
    if (stackmat.connection === 'listening') refreshAudioInputs();
  }, [stackmat.connection, refreshAudioInputs]);

  // --- Dados do competidor ---
  const competitorSolves = useMemo(() => {
    const key = competitorKey(settings.competitor);
    return solves.filter((solve) => competitorKey(solve.competitor) === key);
  }, [solves, settings.competitor]);
  const summary = useMemo(() => summarizeCompetitor(competitorSolves), [competitorSolves]);
  const ranking = useMemo(() => buildRanking(solves), [solves]);
  const lastSolve = competitorSolves[0];

  // --- Tela do cronômetro ---
  const stackmatLive = stackmat.connection === 'listening' && stackmat.signal === 'ok';
  const phase: TimerPhase = isStackmat ? (stackmatLive ? stackmatPhase(stackmat.packet) : 'idle') : timer.phase;
  const display = isStackmat
    ? stackmatDisplay({
        phase,
        liveTimeMs: stackmat.liveTimeMs,
        offerMs: recorder.offerMs,
        lastSolve,
        connection: stackmat.connection,
        error: stackmat.error,
        signal: stackmat.signal,
      })
    : keyboardDisplay({
        phase: timer.phase,
        elapsedMs: timer.elapsedMs,
        inspectionElapsedMs: timer.inspectionElapsedMs,
        inspectionEnabled: settings.inspection,
        lastSolve,
      });
  const atRest = isStackmat ? phase !== 'running' : timer.phase === 'idle' || timer.phase === 'stopped';

  // --- Compartilhamento com os telões (só quando servido pelo servidor do placar) ---
  const publishing = server.status === 'connected' && server.canEdit;
  const sharedState = useMemo<SharedState>(
    () => ({ competitor: settings.competitor, solves }),
    [settings.competitor, solves],
  );
  const restoreFromServer = useCallback(
    (remote: SharedState) => {
      replaceAll(remote.solves);
      setSettings((prev) => ({ ...prev, competitor: remote.competitor }));
    },
    [replaceAll, setSettings],
  );
  const publishStatus = useStatePublisher({ enabled: publishing, state: sharedState, onRestore: restoreFromServer });
  const runningMs = isStackmat ? stackmat.liveTimeMs : timer.elapsedMs;
  const liveTimer = useMemo<LiveTimer>(
    () => ({ phase, text: display.text, runningMs: phase === 'running' ? runningMs : null }),
    [phase, display.text, runningMs],
  );
  useLivePublisher(publishing, liveTimer);

  // --- Lateral e atalhos ---
  const [sidebarView, setSidebarView] = useState<SidebarView>('solves');
  useHotkey('KeyR', () => setSidebarView((view) => (view === 'solves' ? 'ranking' : 'solves')), atRest);

  const competitorInputRef = useRef<HTMLInputElement>(null);
  const startNextCompetitor = (): void => {
    setSettings((prev) => ({ ...prev, competitor: '' }));
    setSidebarView('solves');
    competitorInputRef.current?.focus();
  };
  useHotkey('KeyN', startNextCompetitor, atRest);
  const competitorFinished = competitor !== '' && summary.attempts.length >= ATTEMPTS_PER_COMPETITOR;

  // --- Ações ---
  const changeMode = (mode: TimerMode): void => {
    setSettings((prev) => ({ ...prev, mode }));
    // O clique libera o áudio no navegador, então já conecta aqui.
    if (mode === 'stackmat') void stackmat.connect();
    else stackmat.disconnect();
  };

  const togglePenalty = (penalty: Exclude<Penalty, 'none'>): void => {
    if (!lastSolve) return;
    setPenalty(lastSolve.id, lastSolve.penalty === penalty ? 'none' : penalty);
  };

  const confirmDelete = (id: string): void => {
    if (window.confirm('Apagar este tempo?')) removeSolve(id);
  };

  return (
    <div className={`app${phase === 'running' ? ' app--running' : ''}`}>
      <Header>
        <ModeSwitch mode={settings.mode} disabled={!atRest} onChange={changeMode} />
        {isStackmat ? (
          <StackmatControls
            connection={stackmat.connection}
            signal={stackmat.signal}
            error={stackmat.error}
            stats={stackmat.stats}
            inputs={audioInputs.inputs}
            deviceId={settings.audioDeviceId}
            disabled={!atRest}
            onDeviceChange={(audioDeviceId) => setSettings((prev) => ({ ...prev, audioDeviceId }))}
            onConnect={() => void stackmat.connect()}
            onDisconnect={stackmat.disconnect}
          />
        ) : (
          <InspectionToggle
            enabled={settings.inspection}
            disabled={!atRest}
            onChange={(inspection) => setSettings((prev) => ({ ...prev, inspection }))}
          />
        )}
        {publishing && <ShareStatus status={publishStatus} addresses={server.addresses} />}
      </Header>

      <main className="app__main">
        <div className="dim-when-running">
          <CompetitorInput
            value={settings.competitor}
            disabled={!atRest}
            suggestNext={competitorFinished}
            inputRef={competitorInputRef}
            onChange={(name) => setSettings((prev) => ({ ...prev, competitor: name }))}
            onNext={startNextCompetitor}
          />
        </div>
        <TimerDisplay phase={phase} text={display.text} hint={display.hint} />
        {isStackmat && recorder.offerMs !== null && (
          <SaveOfferBanner
            timeMs={recorder.offerMs}
            competitor={settings.competitor}
            onSave={recorder.saveOffer}
            onDiscard={recorder.discardOffer}
          />
        )}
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
