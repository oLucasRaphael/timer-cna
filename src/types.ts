export type Penalty = 'none' | 'plus2' | 'dnf';

export interface Solve {
  id: string;
  competitor: string;
  /** Tempo bruto medido, em milissegundos (sem a penalidade de +2). */
  timeMs: number;
  penalty: Penalty;
  createdAt: number;
}

export type NewSolve = Omit<Solve, 'id' | 'createdAt'>;

export type TimerPhase =
  | 'idle'
  | 'inspecting'
  | 'holding'
  | 'ready'
  | 'running'
  | 'stopped';

export interface Settings {
  inspection: boolean;
  competitor: string;
}
