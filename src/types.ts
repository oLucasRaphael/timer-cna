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

/** Origem do tempo: teclado (espaço) ou cronômetro QiYi pela entrada de áudio. */
export type TimerMode = 'keyboard' | 'stackmat';

export interface Settings {
  inspection: boolean;
  competitor: string;
  mode: TimerMode;
  /** Entrada de áudio do cronômetro (null = padrão do sistema). */
  audioDeviceId: string | null;
}
