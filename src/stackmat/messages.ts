import type { Polarity } from './decoder';
import type { StackmatPacket } from './protocol';

export const STACKMAT_PROCESSOR_NAME = 'stackmat-decoder';

export interface StackmatStats {
  /** Nível RMS da entrada no último intervalo (0–1). */
  rms: number;
  validPackets: number;
  invalidPackets: number;
  polarity: Polarity | null;
  packetLength: number | null;
}

/** Mensagens do AudioWorklet para a página. */
export type WorkletMessage = { type: 'packet'; packet: StackmatPacket } | ({ type: 'stats' } & StackmatStats);
