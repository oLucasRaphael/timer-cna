import type { TimerPhase } from '../types';
import { parseSolveList } from '../lib/solves';
import type { LiveTimer, SharedState } from './types';

const PHASES: readonly TimerPhase[] = ['idle', 'inspecting', 'holding', 'ready', 'running', 'stopped'];
const MAX_COMPETITOR_LENGTH = 100;
const MAX_TEXT_LENGTH = 20;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseSharedState(value: unknown): SharedState | null {
  if (!isRecord(value)) return null;
  if (typeof value.competitor !== 'string' || value.competitor.length > MAX_COMPETITOR_LENGTH) return null;
  const solves = parseSolveList(value.solves);
  if (!solves) return null;
  return { competitor: value.competitor, solves };
}

export function parseLiveTimer(value: unknown): LiveTimer | null {
  if (!isRecord(value)) return null;
  if (!PHASES.includes(value.phase as TimerPhase)) return null;
  if (typeof value.text !== 'string' || value.text.length > MAX_TEXT_LENGTH) return null;
  const runningMs = value.runningMs;
  if (runningMs !== null && (typeof runningMs !== 'number' || !Number.isFinite(runningMs) || runningMs < 0)) {
    return null;
  }
  return { phase: value.phase as TimerPhase, text: value.text, runningMs };
}
