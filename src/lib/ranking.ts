import type { Solve } from '../types';
import { bestSolve, competitorKey, effectiveTime } from './solves';

/** Tentativas oficiais de cada competidor (média de 5). */
export const ATTEMPTS_PER_COMPETITOR = 5;

export type Ao5Result =
  | { status: 'pending'; done: number }
  | { status: 'dnf' }
  | { status: 'done'; ms: number };

export interface CompetitorSummary {
  key: string;
  name: string;
  /** Tentativas que contam: as 5 primeiras, em ordem cronológica. */
  attempts: Solve[];
  /** Tentativas além das 5 oficiais (não entram no ranking). */
  extraCount: number;
  /** Melhor tempo entre as tentativas que contam. */
  best: Solve | undefined;
  ao5: Ao5Result;
}

export interface RankingEntry {
  /** Posição no ranking, ou null para quem ainda não completou as 5 tentativas. */
  position: number | null;
  summary: CompetitorSummary;
}

const truncateToCentis = (ms: number): number => Math.floor(ms / 10) * 10;

/**
 * Média de 5 no padrão WCA: descarta o melhor e o pior e faz a média dos 3 do meio.
 * Um DNF conta como o pior tempo; dois ou mais DNF tornam a média DNF.
 */
export function averageOf5(attempts: readonly Solve[]): Ao5Result {
  if (attempts.length < ATTEMPTS_PER_COMPETITOR) {
    return { status: 'pending', done: attempts.length };
  }
  const times = attempts
    .slice(0, ATTEMPTS_PER_COMPETITOR)
    .map((solve) => {
      const time = effectiveTime(solve);
      return time === null ? Infinity : truncateToCentis(time);
    })
    .sort((a, b) => a - b);
  const middle = times.slice(1, -1);
  if (middle.includes(Infinity)) return { status: 'dnf' };
  const mean = middle.reduce((sum, time) => sum + time, 0) / middle.length;
  return { status: 'done', ms: Math.round(mean / 10) * 10 };
}

/** Resumo de um competidor a partir dos tempos dele (em qualquer ordem). */
export function summarizeCompetitor(solves: readonly Solve[]): CompetitorSummary {
  const chronological = [...solves].sort((a, b) => a.createdAt - b.createdAt);
  const attempts = chronological.slice(0, ATTEMPTS_PER_COMPETITOR);
  const latest = chronological[chronological.length - 1];
  return {
    key: competitorKey(latest?.competitor ?? ''),
    name: latest?.competitor.trim() || 'Sem nome',
    attempts,
    extraCount: chronological.length - attempts.length,
    best: bestSolve(attempts),
    ao5: averageOf5(attempts),
  };
}

const STATUS_ORDER: Record<Ao5Result['status'], number> = { done: 0, dnf: 1, pending: 2 };

const bestTime = (summary: CompetitorSummary): number =>
  (summary.best ? effectiveTime(summary.best) : null) ?? Infinity;

const averageTime = (summary: CompetitorSummary): number =>
  summary.ao5.status === 'done' ? summary.ao5.ms : Infinity;

const attemptsDone = (summary: CompetitorSummary): number =>
  summary.ao5.status === 'pending' ? summary.ao5.done : ATTEMPTS_PER_COMPETITOR;

function compareSummaries(a: CompetitorSummary, b: CompetitorSummary): number {
  return (
    STATUS_ORDER[a.ao5.status] - STATUS_ORDER[b.ao5.status] ||
    averageTime(a) - averageTime(b) ||
    attemptsDone(b) - attemptsDone(a) ||
    bestTime(a) - bestTime(b) ||
    a.name.localeCompare(b.name, 'pt-BR')
  );
}

const isTie = (a: CompetitorSummary, b: CompetitorSummary): boolean =>
  a.ao5.status === b.ao5.status && averageTime(a) === averageTime(b) && bestTime(a) === bestTime(b);

/**
 * Ranking por Ao5 (desempate pelo melhor tempo). DNF vem depois das médias válidas;
 * quem não completou as 5 tentativas aparece por último, sem posição.
 */
export function buildRanking(solves: readonly Solve[]): RankingEntry[] {
  const byCompetitor = new Map<string, Solve[]>();
  for (const solve of solves) {
    const key = competitorKey(solve.competitor);
    const group = byCompetitor.get(key);
    if (group) group.push(solve);
    else byCompetitor.set(key, [solve]);
  }

  const sorted = [...byCompetitor.values()].map(summarizeCompetitor).sort(compareSummaries);

  const entries: RankingEntry[] = [];
  sorted.forEach((summary, index) => {
    const previous = entries[index - 1];
    let position: number | null = null;
    if (summary.ao5.status !== 'pending') {
      position =
        previous && previous.position !== null && isTie(previous.summary, summary)
          ? previous.position
          : index + 1;
    }
    entries.push({ position, summary });
  });
  return entries;
}
