import type { StackmatState } from './protocol';

/**
 * Regra pura de quando salvar um tempo vindo do cronômetro:
 *
 * - Viu a passagem "rodando" → "finalizado" sem interrupção de sinal: salva sozinho.
 * - Apareceu um tempo finalizado sem ter visto essa passagem (acabou de conectar ou o sinal caiu):
 *   não salva; oferece o botão "Salvar este tempo" (offerMs).
 * - Cada tempo finalizado é tratado uma única vez, mesmo com pacotes repetidos ou reconexão.
 * - Zerar ou iniciar o cronômetro libera para o próximo tempo.
 */

/** Intervalo sem pacotes a partir do qual consideramos que o sinal caiu. */
export const SIGNAL_GAP_MS = 500;

export interface SaveTrackerState {
  lastPacketAt: number | null;
  lastState: StackmatState | null;
  /** Tempo finalizado já tratado (salvo, oferecido ou descartado). */
  handledStopMs: number | null;
  /** Tempo aguardando o botão "Salvar este tempo". */
  offerMs: number | null;
}

export interface TrackerPacket {
  state: StackmatState;
  timeMs: number;
}

export interface TrackStep {
  state: SaveTrackerState;
  /** Tempo a salvar automaticamente agora, ou null. */
  autoSaveMs: number | null;
}

export const initialSaveTrackerState: SaveTrackerState = {
  lastPacketAt: null,
  lastState: null,
  handledStopMs: null,
  offerMs: null,
};

export function trackPacket(previous: SaveTrackerState, packet: TrackerPacket, now: number): TrackStep {
  const continuous = previous.lastPacketAt !== null && now - previous.lastPacketAt <= SIGNAL_GAP_MS;
  const stateBefore = continuous ? previous.lastState : null;
  const base: SaveTrackerState = { ...previous, lastPacketAt: now, lastState: packet.state };

  if (packet.state !== 'stopped') {
    return { state: { ...base, handledStopMs: null, offerMs: null }, autoSaveMs: null };
  }

  if (previous.handledStopMs === packet.timeMs) {
    return { state: base, autoSaveMs: null };
  }

  if (stateBefore === 'running') {
    return { state: { ...base, handledStopMs: packet.timeMs, offerMs: null }, autoSaveMs: packet.timeMs };
  }
  return { state: { ...base, handledStopMs: packet.timeMs, offerMs: packet.timeMs }, autoSaveMs: null };
}

/** Clique em "Salvar este tempo": devolve o tempo a salvar e retira a oferta. */
export function acceptOffer(previous: SaveTrackerState): { state: SaveTrackerState; saveMs: number | null } {
  return { state: { ...previous, offerMs: null }, saveMs: previous.offerMs };
}

/** Descarta a oferta sem salvar (o tempo continua marcado como tratado). */
export function dismissOffer(previous: SaveTrackerState): SaveTrackerState {
  return { ...previous, offerMs: null };
}
