import { STACKMAT_BAUD_RATE, type StackmatStatusChar } from '../protocol';

/** Monta os bytes de um pacote Stackmat (9 bytes, ou 10 com o milésimo). */
export function encodePacket(statusChar: StackmatStatusChar, timeMs: number, withMillis = false): number[] {
  const minutes = Math.floor(timeMs / 60_000);
  const seconds = Math.floor((timeMs % 60_000) / 1000);
  const centis = Math.floor((timeMs % 1000) / 10);
  const millis = timeMs % 10;
  const digits = [minutes, Math.floor(seconds / 10), seconds % 10, Math.floor(centis / 10), centis % 10];
  if (withMillis) digits.push(millis);
  const checksum = 64 + digits.reduce((sum, digit) => sum + digit, 0);
  return [statusChar.charCodeAt(0), ...digits.map((d) => 0x30 + d), checksum, 0x0a, 0x0d];
}

export interface SignalOptions {
  sampleRate: number;
  /** Velocidade real do transmissor (para simular relógio fora do nominal). */
  baudRate?: number;
  inverted?: boolean;
  amplitude?: number;
  /** Desvio padrão do ruído gaussiano. */
  noise?: number;
  dcOffset?: number;
  /** Bits em repouso antes do primeiro byte e entre pacotes. */
  idleBits?: number;
  /** Corte do passa-alta que imita o acoplamento AC da entrada de microfone (0 = desligado). */
  acCouplingHz?: number;
  /** Corte do passa-baixa que arredonda as bordas (0 = desligado). */
  lowPassHz?: number;
  seed?: number;
}

/** Gerador pseudoaleatório com semente (mulberry32), para testes reproduzíveis. */
function createRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bits seriais 8N1 de uma sequência de pacotes, com repouso (1) entre eles. */
function packetsToBits(packets: readonly number[][], idleBits: number): (0 | 1)[] {
  const bits: (0 | 1)[] = [];
  const idle = (): void => {
    for (let i = 0; i < idleBits; i++) bits.push(1);
  };
  idle();
  for (const packet of packets) {
    for (const byte of packet) {
      bits.push(0);
      for (let i = 0; i < 8; i++) bits.push(((byte >> i) & 1) as 0 | 1);
      bits.push(1);
    }
    idle();
  }
  return bits;
}

/** Converte pacotes em amostras de áudio como chegariam pela entrada de microfone. */
export function packetsToSignal(packets: readonly number[][], options: SignalOptions): Float32Array {
  const {
    sampleRate,
    baudRate = STACKMAT_BAUD_RATE,
    inverted = false,
    amplitude = 0.5,
    noise = 0,
    dcOffset = 0,
    idleBits = 12,
    acCouplingHz = 20,
    lowPassHz = 8000,
    seed = 1,
  } = options;

  const bits = packetsToBits(packets, idleBits);
  const totalSamples = Math.ceil((bits.length / baudRate) * sampleRate);
  const out = new Float32Array(totalSamples);
  const random = createRandom(seed);
  const gaussian = (): number => {
    const u = Math.max(random(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  };

  const lowAlpha = lowPassHz > 0 ? 1 - Math.exp((-2 * Math.PI * lowPassHz) / sampleRate) : 1;
  const highR = acCouplingHz > 0 ? 1 - (2 * Math.PI * acCouplingHz) / sampleRate : 1;
  let smoothed = 0;
  let previousSmoothed = 0;
  let coupled = 0;

  for (let n = 0; n < totalSamples; n++) {
    const bit = bits[Math.min(bits.length - 1, Math.floor((n / sampleRate) * baudRate))] ?? 1;
    const logical = bit === 1 ? 1 : -1;
    const ideal = (inverted ? -logical : logical) * amplitude;

    smoothed += lowAlpha * (ideal - smoothed);
    coupled = acCouplingHz > 0 ? smoothed - previousSmoothed + highR * coupled : smoothed;
    previousSmoothed = smoothed;

    out[n] = coupled + dcOffset + noise * gaussian();
  }
  return out;
}
