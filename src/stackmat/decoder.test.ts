import { describe, expect, it } from 'vitest';
import { createDecoderState, stepDecoder, type DecoderState } from './decoder';
import type { StackmatPacket, StackmatStatusChar } from './protocol';
import { encodePacket, packetsToSignal, type SignalOptions } from './testing/simulate';

type Spec = [StackmatStatusChar, number];

/** Uma tentativa completa: zerado, mãos, pronto, rodando, parado. */
const SEQUENCE: Spec[] = [
  ['I', 0],
  ['C', 0],
  ['A', 0],
  [' ', 0],
  [' ', 83],
  [' ', 1_666],
  [' ', 9_999],
  [' ', 61_234],
  ['S', 61_310],
  ['S', 61_310],
];

function decode(
  signal: Float32Array,
  sampleRate: number,
  chunkSize = 128,
): { packets: StackmatPacket[]; state: DecoderState } {
  let state = createDecoderState({ sampleRate });
  const packets: StackmatPacket[] = [];
  for (let i = 0; i < signal.length; i += chunkSize) {
    const step = stepDecoder(state, signal.subarray(i, i + chunkSize));
    state = step.state;
    packets.push(...step.packets);
  }
  return { packets, state };
}

/**
 * Pacotes de aquecimento: o cronômetro transmite sem parar, mas o decodificador começa no meio
 * do sinal e pode perder o primeiro pacote enquanto o filtro de DC se estabiliza.
 * Usam um tempo (0:59.99 zerado) que não aparece em nenhuma sequência dos testes.
 */
const WARM_UP: Spec = ['I', 59_990];
const warmUp = (withMillis: boolean): number[][] => [
  encodePacket(WARM_UP[0], WARM_UP[1], withMillis),
  encodePacket(WARM_UP[0], WARM_UP[1], withMillis),
];

const simulate = (specs: Spec[], options: SignalOptions, withMillis = false): Float32Array =>
  packetsToSignal(
    [...warmUp(withMillis), ...specs.map(([char, ms]) => encodePacket(char, ms, withMillis))],
    options,
  );

const isWarmUp = (p: StackmatPacket): boolean => p.statusChar === WARM_UP[0] && p.timeMs === WARM_UP[1];

/** Pacotes decodificados, sem os de aquecimento. */
const summary = (packets: StackmatPacket[]): Spec[] =>
  packets.filter((p) => !isWarmUp(p)).map((p) => [p.statusChar, p.timeMs]);
const expected = (specs: Spec[], withMillis: boolean): Spec[] =>
  specs.map(([char, ms]) => [char, withMillis ? ms : Math.floor(ms / 10) * 10]);

describe('stepDecoder com sinal simulado', () => {
  describe.each([44_100, 48_000])('%i Hz', (sampleRate) => {
    describe.each([
      ['normal', false],
      ['invertida', true],
    ])('polaridade %s', (_label, inverted) => {
      it.each([
        ['9 bytes', false],
        ['10 bytes', true],
      ])('decodifica todos os pacotes de %s', (_size, withMillis) => {
        const signal = simulate(SEQUENCE, { sampleRate, inverted }, withMillis);
        const { packets, state } = decode(signal, sampleRate);
        expect(summary(packets)).toEqual(expected(SEQUENCE, withMillis));
        expect(state.invalidPackets).toBeLessThanOrEqual(1); // só o aquecimento pode falhar
        expect(state.lastPolarity).toBe(inverted ? 'inverted' : 'normal');
        expect(state.lastPacketLength).toBe(withMillis ? 10 : 9);
      });
    });
  });

  it('dá o mesmo resultado em blocos de qualquer tamanho', () => {
    const sampleRate = 44_100;
    const signal = simulate(SEQUENCE, { sampleRate, noise: 0.02 });
    const reference = summary(decode(signal, sampleRate, signal.length).packets);
    expect(reference).toEqual(expected(SEQUENCE, false));
    for (const chunk of [1, 7, 128, 1000]) {
      expect(summary(decode(signal, sampleRate, chunk).packets)).toEqual(reference);
    }
  });

  it('aguenta sinal fraco, ruído e DC deslocado', () => {
    const sampleRate = 48_000;
    const cases: SignalOptions[] = [
      { sampleRate, amplitude: 0.02, noise: 0.002 },
      { sampleRate, amplitude: 0.3, noise: 0.04, seed: 7 },
      { sampleRate, amplitude: 0.2, dcOffset: 0.4 },
      { sampleRate, amplitude: 0.2, dcOffset: -0.3, inverted: true, noise: 0.02, seed: 3 },
      { sampleRate, acCouplingHz: 80, lowPassHz: 4000 },
    ];
    for (const options of cases) {
      const { packets } = decode(simulate(SEQUENCE, options), sampleRate);
      expect(summary(packets), JSON.stringify(options)).toEqual(expected(SEQUENCE, false));
    }
  });

  it.each([1176, 1224])('tolera transmissor a %i baud (±2%%)', (baudRate) => {
    const sampleRate = 44_100;
    const { packets } = decode(simulate(SEQUENCE, { sampleRate, baudRate }, true), sampleRate);
    expect(summary(packets)).toEqual(expected(SEQUENCE, true));
  });

  it('descarta pacote com checksum errado sem perder os vizinhos', () => {
    const sampleRate = 44_100;
    const bad = encodePacket(' ', 5_000);
    bad[6] = (bad[6] ?? 0) + 1;
    const signal = packetsToSignal([...warmUp(false), encodePacket(' ', 4_910), bad, encodePacket(' ', 5_090)], {
      sampleRate,
    });
    const { packets } = decode(signal, sampleRate);
    const clean = decode(simulate([[' ', 4_910], [' ', 5_090]], { sampleRate }), sampleRate);
    expect(summary(packets)).toEqual([
      [' ', 4_910],
      [' ', 5_090],
    ]);
    // Exatamente um pacote inválido a mais do que no mesmo sinal sem o pacote corrompido.
    const corrupted = decode(signal, sampleRate).state.invalidPackets;
    expect(corrupted - clean.state.invalidPackets).toBe(1);
  });

  it('não inventa pacotes em silêncio nem em ruído forte', () => {
    const sampleRate = 44_100;
    const silence = new Float32Array(sampleRate).fill(0);
    expect(decode(silence, sampleRate).packets).toEqual([]);

    // Ruído branco forte (2 s): a chance de gerar LF CR + checksum válido é desprezível.
    let seed = 42;
    const noise = new Float32Array(sampleRate * 2).map(() => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return (seed / 2_147_483_648 - 0.5) * 0.8;
    });
    const { packets, state } = decode(noise, sampleRate);
    expect(packets).toEqual([]);
    expect(state.validPackets).toBe(0);
  });

  it('é pura: não altera o estado recebido e repete o resultado', () => {
    const sampleRate = 44_100;
    const signal = simulate(SEQUENCE.slice(0, 3), { sampleRate });
    expect(summary(stepDecoder(createDecoderState({ sampleRate }), signal).packets)).toHaveLength(3);
    const initial = createDecoderState({ sampleRate });
    const snapshot = JSON.stringify(initial);
    const first = stepDecoder(initial, signal);
    const second = stepDecoder(initial, signal);
    expect(JSON.stringify(initial)).toBe(snapshot);
    expect(second.packets).toEqual(first.packets);
    expect(JSON.stringify(second.state)).toBe(JSON.stringify(first.state));
  });
});
