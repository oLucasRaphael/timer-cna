import { describe, expect, it } from 'vitest';
import {
  SIGNAL_GAP_MS,
  acceptOffer,
  dismissOffer,
  initialSaveTrackerState,
  trackPacket,
  type SaveTrackerState,
  type TrackerPacket,
} from './saveTracker';

const PACKET_INTERVAL = 80;

/** Alimenta pacotes em sequência e devolve o estado final e os tempos salvos sozinhos. */
function feed(
  packets: (TrackerPacket | 'gap')[],
  start: SaveTrackerState = initialSaveTrackerState,
): { state: SaveTrackerState; saved: number[] } {
  let state = start;
  let now = 1000;
  const saved: number[] = [];
  for (const packet of packets) {
    if (packet === 'gap') {
      now += SIGNAL_GAP_MS * 4;
      continue;
    }
    now += PACKET_INTERVAL;
    const step = trackPacket(state, packet, now);
    state = step.state;
    if (step.autoSaveMs !== null) saved.push(step.autoSaveMs);
  }
  return { state, saved };
}

const idle: TrackerPacket = { state: 'idle', timeMs: 0 };
const running = (timeMs: number): TrackerPacket => ({ state: 'running', timeMs });
const stopped = (timeMs: number): TrackerPacket => ({ state: 'stopped', timeMs });

describe('saveTracker', () => {
  it('salva sozinho, uma única vez, ao ver rodando → finalizado', () => {
    const { state, saved } = feed([idle, running(0), running(5_000), stopped(9_870), stopped(9_870), stopped(9_870)]);
    expect(saved).toEqual([9_870]);
    expect(state.offerMs).toBeNull();
  });

  it('ao conectar já em "finalizado", não salva: oferece o botão', () => {
    const { state, saved } = feed([stopped(12_340), stopped(12_340)]);
    expect(saved).toEqual([]);
    expect(state.offerMs).toBe(12_340);
  });

  it('se o sinal cai durante o solve, não salva sozinho: oferece o botão', () => {
    const { state, saved } = feed([running(1_000), running(2_000), 'gap', stopped(8_000)]);
    expect(saved).toEqual([]);
    expect(state.offerMs).toBe(8_000);
  });

  it('o botão salva uma única vez', () => {
    const { state } = feed([stopped(12_340)]);
    const first = acceptOffer(state);
    expect(first.saveMs).toBe(12_340);
    const second = acceptOffer(first.state);
    expect(second.saveMs).toBeNull();
    // Mais pacotes do mesmo tempo (ou reconexão) não reabrem a oferta.
    const after = feed(['gap', stopped(12_340), stopped(12_340)], first.state);
    expect(after.state.offerMs).toBeNull();
    expect(after.saved).toEqual([]);
  });

  it('descartar a oferta não salva e não a reabre', () => {
    const { state } = feed([stopped(7_000)]);
    const dismissed = dismissOffer(state);
    expect(acceptOffer(dismissed).saveMs).toBeNull();
    expect(feed([stopped(7_000)], dismissed).state.offerMs).toBeNull();
  });

  it('queda de sinal depois de salvar não duplica', () => {
    const { saved } = feed([running(0), running(3_000), stopped(4_560), 'gap', stopped(4_560), 'gap', stopped(4_560)]);
    expect(saved).toEqual([4_560]);
  });

  it('zerar libera o próximo tempo, mesmo que seja igual', () => {
    const { saved } = feed([running(0), stopped(5_000), idle, running(0), stopped(5_000)]);
    expect(saved).toEqual([5_000, 5_000]);
  });

  it('novo tempo finalizado durante uma queda vira oferta, não é perdido', () => {
    const { state, saved } = feed([running(0), stopped(5_000), 'gap', stopped(6_120)]);
    expect(saved).toEqual([5_000]);
    expect(state.offerMs).toBe(6_120);
  });

  it('voltar a rodar retira a oferta pendente', () => {
    const { state } = feed([stopped(5_000), idle, running(10)]);
    expect(state.offerMs).toBeNull();
  });
});
