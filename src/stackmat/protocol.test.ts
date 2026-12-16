import { describe, expect, it } from 'vitest';
import { parsePacket } from './protocol';
import { encodePacket } from './testing/simulate';

const ascii = (text: string): number[] => [...text].map((c) => c.charCodeAt(0));

describe('parsePacket', () => {
  it('lê o pacote de 9 bytes (5 dígitos)', () => {
    // S 1:23.45 → dígitos 1,2,3,4,5 → checksum 64 + 15 = 79 ('O')
    const bytes = [...ascii('S12345O'), 0x0a, 0x0d];
    expect(bytes).toHaveLength(9);
    expect(parsePacket(bytes)).toEqual({
      state: 'stopped',
      statusChar: 'S',
      handsOn: false,
      ready: false,
      timeMs: 83_450,
      hasMillis: false,
    });
  });

  it('lê o pacote de 10 bytes (6 dígitos, com milésimo)', () => {
    // ' ' 0:12.345 → dígitos 0,1,2,3,4,5 → checksum 64 + 15 = 79
    const bytes = [...ascii(' 012345O'), 0x0a, 0x0d];
    expect(bytes).toHaveLength(10);
    expect(parsePacket(bytes)).toMatchObject({ state: 'running', timeMs: 12_345, hasMillis: true });
  });

  it('é o inverso do simulador para vários tempos', () => {
    for (const timeMs of [0, 9, 10, 999, 1000, 59_990, 60_000, 599_990]) {
      const rounded = Math.floor(timeMs / 10) * 10;
      expect(parsePacket(encodePacket('S', timeMs))?.timeMs).toBe(rounded);
      expect(parsePacket(encodePacket('S', timeMs, true))?.timeMs).toBe(timeMs);
    }
  });

  it.each([
    ['I', 'idle', false, false],
    ['L', 'idle', true, false],
    ['R', 'idle', true, false],
    ['C', 'idle', true, false],
    ['A', 'idle', true, true],
    [' ', 'running', false, false],
    ['S', 'stopped', false, false],
  ] as const)('estado %j → %s (mãos: %s, pronto: %s)', (char, state, handsOn, ready) => {
    expect(parsePacket(encodePacket(char, 5000))).toMatchObject({ state, handsOn, ready, statusChar: char });
  });

  it('rejeita checksum errado', () => {
    const bytes = encodePacket('S', 12_340);
    bytes[6] = (bytes[6] ?? 0) + 1;
    expect(parsePacket(bytes)).toBeNull();
  });

  it('rejeita dígito que não é número', () => {
    const bytes = encodePacket('S', 12_340);
    bytes[2] = 'x'.charCodeAt(0);
    expect(parsePacket(bytes)).toBeNull();
  });

  it('rejeita estado desconhecido', () => {
    const bytes = encodePacket('S', 12_340);
    bytes[0] = 'Z'.charCodeAt(0);
    expect(parsePacket(bytes)).toBeNull();
  });

  it('rejeita terminador errado', () => {
    const bytes = encodePacket('S', 12_340);
    bytes[8] = 0x0a;
    expect(parsePacket(bytes)).toBeNull();
  });

  it('rejeita tamanhos diferentes de 9 e 10', () => {
    const bytes = encodePacket('S', 12_340);
    expect(parsePacket(bytes.slice(1))).toBeNull();
    expect(parsePacket([0x49, ...bytes])).toBeNull();
  });

  it('rejeita dezena de segundos acima de 5', () => {
    // I 0:60.00 → dígitos 0,6,0,0,0 → checksum 70 ('F')
    expect(parsePacket([...ascii('I06000F'), 0x0a, 0x0d])).toBeNull();
  });
});
