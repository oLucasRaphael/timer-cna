import { useCallback } from 'react';
import type { NewSolve, Penalty, Solve } from '../types';
import { createId, parseSolveList } from '../lib/solves';
import { useLocalStorage } from './useLocalStorage';

const STORAGE_KEY = 'ctrlplay-timer:solves:v1';
const EMPTY: Solve[] = [];

export interface UseSolvesResult {
  /** Todos os tempos, do mais recente para o mais antigo. */
  solves: Solve[];
  addSolve: (solve: NewSolve) => void;
  setPenalty: (id: string, penalty: Penalty) => void;
  removeSolve: (id: string) => void;
  /** Substitui todos os tempos (recuperação a partir do servidor). */
  replaceAll: (solves: Solve[]) => void;
}

export function useSolves(): UseSolvesResult {
  const [solves, setSolves] = useLocalStorage<Solve[]>(STORAGE_KEY, EMPTY, parseSolveList);

  const addSolve = useCallback(
    (solve: NewSolve) => {
      setSolves((prev) => [{ ...solve, id: createId(), createdAt: Date.now() }, ...prev]);
    },
    [setSolves],
  );

  const setPenalty = useCallback(
    (id: string, penalty: Penalty) => {
      setSolves((prev) => prev.map((s) => (s.id === id ? { ...s, penalty } : s)));
    },
    [setSolves],
  );

  const removeSolve = useCallback(
    (id: string) => {
      setSolves((prev) => prev.filter((s) => s.id !== id));
    },
    [setSolves],
  );

  const replaceAll = useCallback((next: Solve[]) => setSolves(next), [setSolves]);

  return { solves, addSolve, setPenalty, removeSolve, replaceAll };
}
