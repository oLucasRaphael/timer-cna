import { useCallback, useEffect, useRef, useState } from 'react';
import type { Penalty, TimerPhase } from '../types';

/** Quanto tempo segurar o espaço até o timer ficar pronto. */
export const HOLD_MS = 300;
export const INSPECTION_MS = 15_000;
/** Depois disso a inspeção vira DNF (regra WCA). */
export const INSPECTION_DNF_MS = 17_000;

export interface UseTimerOptions {
  inspectionEnabled: boolean;
  /** Chamado quando um solve termina. timeMs é o tempo bruto; penalty vem da inspeção. */
  onSolve: (timeMs: number, penalty: Penalty) => void;
}

export interface UseTimerResult {
  phase: TimerPhase;
  /** Tempo do solve em andamento (ou do último), arredondado para baixo em centésimos. */
  elapsedMs: number;
  /** Tempo decorrido da inspeção, ou null se não há inspeção ativa. */
  inspectionElapsedMs: number | null;
  /** Gatilho apertado (espaço desceu). */
  press: () => void;
  /** Gatilho solto (espaço subiu). */
  release: () => void;
  /** Para o timer. Retorna true se ele estava rodando. */
  stop: () => boolean;
  /** Cancela inspeção / preparação e volta ao repouso. */
  cancel: () => void;
}

const isRestPhase = (phase: TimerPhase): boolean => phase === 'idle' || phase === 'stopped';

function inspectionPenalty(inspectionElapsed: number): Penalty {
  if (inspectionElapsed > INSPECTION_DNF_MS) return 'dnf';
  if (inspectionElapsed > INSPECTION_MS) return 'plus2';
  return 'none';
}

export function useTimer({ inspectionEnabled, onSolve }: UseTimerOptions): UseTimerResult {
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [inspectionElapsedMs, setInspectionElapsedMs] = useState<number | null>(null);

  // Refs: eventos de teclado podem chegar antes do próximo render,
  // então a máquina de estados lê sempre os valores atuais daqui.
  const phaseRef = useRef<TimerPhase>('idle');
  const restPhaseRef = useRef<TimerPhase>('idle');
  const startRef = useRef(0);
  const inspectionStartRef = useRef<number | null>(null);
  const penaltyRef = useRef<Penalty>('none');
  const holdTimeoutRef = useRef<number | null>(null);
  const pressedRef = useRef(false);
  const inspectionEnabledRef = useRef(inspectionEnabled);
  const onSolveRef = useRef(onSolve);

  useEffect(() => {
    inspectionEnabledRef.current = inspectionEnabled;
    onSolveRef.current = onSolve;
  }, [inspectionEnabled, onSolve]);

  const goTo = useCallback((next: TimerPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearHold = useCallback(() => {
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
  }, []);

  const endInspection = useCallback(() => {
    inspectionStartRef.current = null;
    setInspectionElapsedMs(null);
  }, []);

  const finishSolve = useCallback(
    (timeMs: number, penalty: Penalty) => {
      clearHold();
      endInspection();
      pressedRef.current = false; // a tecla que parou não pode rearmar o timer ao ser solta
      setElapsedMs(timeMs);
      goTo('stopped');
      onSolveRef.current(timeMs, penalty);
    },
    [clearHold, endInspection, goTo],
  );

  const press = useCallback(() => {
    const current = phaseRef.current;
    if (current !== 'inspecting' && !isRestPhase(current)) return;
    pressedRef.current = true;

    // Com inspeção ligada, a contagem começa ao soltar (ver release).
    if (isRestPhase(current) && inspectionEnabledRef.current) return;

    restPhaseRef.current = current;
    goTo('holding');
    holdTimeoutRef.current = window.setTimeout(() => {
      holdTimeoutRef.current = null;
      if (phaseRef.current === 'holding') goTo('ready');
    }, HOLD_MS);
  }, [goTo]);

  const release = useCallback(() => {
    if (!pressedRef.current) return;
    pressedRef.current = false;
    const current = phaseRef.current;
    const now = performance.now();

    if (isRestPhase(current)) {
      if (inspectionEnabledRef.current) {
        inspectionStartRef.current = now;
        setInspectionElapsedMs(0);
        goTo('inspecting');
      }
      return;
    }

    if (current === 'holding') {
      // Soltou cedo demais: volta para onde estava.
      clearHold();
      goTo(restPhaseRef.current);
      return;
    }

    if (current === 'ready') {
      const inspectionStart = inspectionStartRef.current;
      penaltyRef.current = inspectionStart === null ? 'none' : inspectionPenalty(now - inspectionStart);
      if (penaltyRef.current === 'dnf') {
        finishSolve(0, 'dnf');
        return;
      }
      endInspection();
      startRef.current = now;
      setElapsedMs(0);
      goTo('running');
    }
  }, [clearHold, endInspection, finishSolve, goTo]);

  const stop = useCallback((): boolean => {
    if (phaseRef.current !== 'running') return false;
    finishSolve(performance.now() - startRef.current, penaltyRef.current);
    return true;
  }, [finishSolve]);

  const cancel = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'running' || isRestPhase(current)) return;
    clearHold();
    endInspection();
    pressedRef.current = false;
    const cameFromInspection = current === 'inspecting' || restPhaseRef.current === 'inspecting';
    goTo(cameFromInspection ? 'idle' : restPhaseRef.current);
  }, [clearHold, endInspection, goTo]);

  // Loop de animação: só roda enquanto há algo contando na tela.
  useEffect(() => {
    if (isRestPhase(phase)) return;
    let frame = 0;

    const tick = (): void => {
      const now = performance.now();
      if (phaseRef.current === 'running') {
        // Arredondar para centésimos evita re-renderizar quando o texto não muda.
        setElapsedMs(Math.floor((now - startRef.current) / 10) * 10);
      } else if (inspectionStartRef.current !== null) {
        const inspectionElapsed = now - inspectionStartRef.current;
        if (inspectionElapsed > INSPECTION_DNF_MS) {
          finishSolve(0, 'dnf');
          return;
        }
        setInspectionElapsedMs(Math.floor(inspectionElapsed / 100) * 100);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, finishSolve]);

  useEffect(() => clearHold, [clearHold]);

  return { phase, elapsedMs, inspectionElapsedMs, press, release, stop, cancel };
}
