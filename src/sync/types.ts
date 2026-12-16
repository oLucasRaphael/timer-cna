import type { Solve, TimerPhase } from '../types';

/** Estado da competição compartilhado pelo placar com os telões. */
export interface SharedState {
  competitor: string;
  /** Todos os tempos, do mais recente para o mais antigo. */
  solves: Solve[];
}

/** Cronômetro ao vivo enviado pelo placar (não é gravado em disco). */
export interface LiveTimer {
  phase: TimerPhase;
  /** Texto que o placar está mostrando (tempo, contagem da inspeção, DNF…). */
  text: string;
  /** Tempo decorrido no envio, se o cronômetro está rodando (o telão interpola a partir dele). */
  runningMs: number | null;
}

/** Resposta de GET /api/info. */
export interface ServerInfo {
  /** true só para o próprio computador do servidor (o placar). */
  canEdit: boolean;
  /** Endereços para abrir o telão em outros computadores. */
  addresses: string[];
}

export const EMPTY_SHARED_STATE: SharedState = { competitor: '', solves: [] };
