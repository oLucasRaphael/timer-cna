import type { Solve } from '../types';

const pad = (value: number, length: number): string => String(value).padStart(length, '0');

/** Formata milissegundos como "mm:ss.cc" (centésimos truncados, como na WCA). */
export function formatTime(ms: number): string {
  const totalCentis = Math.floor(Math.max(0, ms) / 10);
  const minutes = Math.floor(totalCentis / 6000);
  const seconds = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  return `${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(centis, 2)}`;
}

/** Texto final de um tempo, já com a penalidade aplicada. */
export function formatSolve(solve: Solve): string {
  if (solve.penalty === 'dnf') return 'DNF';
  if (solve.penalty === 'plus2') return `${formatTime(solve.timeMs + 2000)}+`;
  return formatTime(solve.timeMs);
}
