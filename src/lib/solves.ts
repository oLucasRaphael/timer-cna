import type { Penalty, Settings, Solve } from '../types';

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

export function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.inspection === 'boolean' && typeof v.competitor === 'string';
}
