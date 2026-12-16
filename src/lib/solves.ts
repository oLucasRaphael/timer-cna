import type { Penalty, Settings, Solve, TimerMode } from '../types';

/** Tempo que conta para o ranking, ou null se for DNF. */
export function effectiveTime(solve: Solve): number | null {
  if (solve.penalty === 'dnf') return null;
  return solve.penalty === 'plus2' ? solve.timeMs + 2000 : solve.timeMs;
}

export function bestSolve(solves: readonly Solve[]): Solve | undefined {
  let best: Solve | undefined;
  let bestTime = Infinity;
  for (const solve of solves) {
    const time = effectiveTime(solve);
    if (time !== null && time < bestTime) {
      best = solve;
      bestTime = time;
    }
  }
  return best;
}

/** Chave usada para comparar nomes: ignora espaços nas pontas e maiúsculas. */
export const competitorKey = (name: string): string => name.trim().toLocaleLowerCase('pt-BR');

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const PENALTIES: readonly Penalty[] = ['none', 'plus2', 'dnf'];

export function isSolve(value: unknown): value is Solve {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.competitor === 'string' &&
    typeof v.timeMs === 'number' &&
    typeof v.createdAt === 'number' &&
    PENALTIES.includes(v.penalty as Penalty)
  );
}

export function isSolveList(value: unknown): value is Solve[] {
  return Array.isArray(value) && value.every(isSolve);
}

export const DEFAULT_SETTINGS: Settings = {
  inspection: false,
  competitor: '',
  mode: 'keyboard',
  audioDeviceId: null,
};

const TIMER_MODES: readonly TimerMode[] = ['keyboard', 'stackmat'];

/**
 * Lê as configurações salvas, completando campos ausentes com o padrão
 * (configurações de versões anteriores continuam valendo).
 */
export function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  return {
    inspection: typeof v.inspection === 'boolean' ? v.inspection : DEFAULT_SETTINGS.inspection,
    competitor: typeof v.competitor === 'string' ? v.competitor : DEFAULT_SETTINGS.competitor,
    mode: TIMER_MODES.includes(v.mode as TimerMode) ? (v.mode as TimerMode) : DEFAULT_SETTINGS.mode,
    audioDeviceId: typeof v.audioDeviceId === 'string' ? v.audioDeviceId : DEFAULT_SETTINGS.audioDeviceId,
  };
}

export const parseSolveList = (value: unknown): Solve[] | null => (isSolveList(value) ? value : null);
