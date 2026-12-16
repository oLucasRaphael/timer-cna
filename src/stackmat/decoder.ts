import {
  PACKET_LENGTH_LONG,
  PACKET_LENGTH_SHORT,
  STACKMAT_BAUD_RATE,
  parsePacket,
  type StackmatPacket,
} from './protocol';

/**
 * Decodificador de áudio → pacotes Stackmat, como função pura:
 * stepDecoder(estado, amostras) devolve um estado novo e os pacotes encontrados,
 * sem alterar o estado recebido. Funciona em blocos de qualquer tamanho
 * (o AudioWorklet entrega 128 amostras por vez).
 *
 * Etapas:
 * 1. Detecta bordas: compara cada amostra com a de ~¼ de bit antes. A entrada de microfone é
 *    acoplada em AC, então o nível de base deriva e o nível "alto" afunda em intervalos longos;
 *    o salto de uma borda, por outro lado, é rápido e grande. Isso também ignora DC.
 * 2. Cada borda além de uma fração do maior salto recente troca o nível lógico.
 * 3. Dois receptores seriais (UART 8N1) em paralelo, um para cada polaridade,
 *    já que o sinal pode chegar invertido pela entrada de microfone.
 * 4. Junta bytes até LF CR e valida com parsePacket (checksum incluído).
 */

export type Polarity = 'normal' | 'inverted';

export interface DecoderConfig {
  sampleRate: number;
  baudRate?: number;
}

interface UartState {
  polarity: Polarity;
  previousBit: 0 | 1;
  inFrame: boolean;
  /** Amostras desde a borda do start bit. */
  samplesInFrame: number;
  /** -1 = conferindo o start bit; 0–7 = bits de dados; 8 = stop bit. */
  bitIndex: number;
  value: number;
  buffer: number[];
}

export interface DecoderState {
  samplesPerBit: number;
  envelopeDecay: number;
  /** Últimas amostras (buffer circular de ~¼ de bit) para medir o salto. */
  history: number[];
  historyIndex: number;
  /** Maior salto recente, decaindo devagar: escala do limiar. */
  envelope: number;
  level: 0 | 1;
  uarts: [UartState, UartState];
  validPackets: number;
  invalidPackets: number;
  /** Polaridade e tamanho do último pacote válido (diagnóstico). */
  lastPolarity: Polarity | null;
  lastPacketLength: number | null;
}

export interface DecoderStep {
  state: DecoderState;
  packets: StackmatPacket[];
}

const ENVELOPE_HALF_LIFE_S = 0.05;
/** Fração do maior salto recente que caracteriza uma borda. */
const EDGE_RATIO = 0.4;
/** Abaixo disso é silêncio/ruído: não muda de nível. */
const MIN_THRESHOLD = 0.004;
/** Janela da comparação, em fração de bit. */
const EDGE_WINDOW_BITS = 0.25;
const MAX_BUFFER = 16;
const LF = 0x0a;
const CR = 0x0d;

const createUart = (polarity: Polarity): UartState => ({
  polarity,
  previousBit: 1,
  inFrame: false,
  samplesInFrame: 0,
  bitIndex: -1,
  value: 0,
  buffer: [],
});

export function createDecoderState({ sampleRate, baudRate = STACKMAT_BAUD_RATE }: DecoderConfig): DecoderState {
  const samplesPerBit = sampleRate / baudRate;
  return {
    samplesPerBit,
    envelopeDecay: Math.pow(0.5, 1 / (ENVELOPE_HALF_LIFE_S * sampleRate)),
    history: [],
    historyIndex: 0,
    envelope: 0,
    level: 1,
    uarts: [createUart('normal'), createUart('inverted')],
    validPackets: 0,
    invalidPackets: 0,
    lastPolarity: null,
    lastPacketLength: null,
  };
}

const historyLength = (state: DecoderState): number =>
  Math.max(2, Math.round(state.samplesPerBit * EDGE_WINDOW_BITS));

const cloneState = (state: DecoderState): DecoderState => ({
  ...state,
  history: [...state.history],
  uarts: [
    { ...state.uarts[0], buffer: [...state.uarts[0].buffer] },
    { ...state.uarts[1], buffer: [...state.uarts[1].buffer] },
  ],
});

/** Tenta formar um pacote com os últimos bytes, depois de receber LF CR. */
function takePacket(buffer: readonly number[]): { packet: StackmatPacket; length: number } | null {
  for (const length of [PACKET_LENGTH_LONG, PACKET_LENGTH_SHORT]) {
    if (buffer.length < length) continue;
    const packet = parsePacket(buffer.slice(buffer.length - length));
    if (packet) return { packet, length };
  }
  return null;
}

function receiveByte(state: DecoderState, uart: UartState, byte: number, packets: StackmatPacket[]): void {
  uart.buffer.push(byte);
  if (uart.buffer.length > MAX_BUFFER) uart.buffer.shift();

  const n = uart.buffer.length;
  if (n < 2 || uart.buffer[n - 2] !== LF || uart.buffer[n - 1] !== CR) return;

  const result = takePacket(uart.buffer);
  uart.buffer = [];
  if (result) {
    packets.push(result.packet);
    state.validPackets += 1;
    state.lastPolarity = uart.polarity;
    state.lastPacketLength = result.length;
  } else {
    state.invalidPackets += 1;
  }
}

function stepUart(state: DecoderState, uart: UartState, bit: 0 | 1, packets: StackmatPacket[]): void {
  if (!uart.inFrame) {
    // Borda de descida: início do start bit.
    if (uart.previousBit === 1 && bit === 0) {
      uart.inFrame = true;
      uart.samplesInFrame = 0;
      uart.bitIndex = -1;
      uart.value = 0;
    }
  } else {
    uart.samplesInFrame += 1;
    // Lê cada bit no meio do seu período: start em 0,5; dados em 1,5…8,5; stop em 9,5.
    if (uart.samplesInFrame >= (uart.bitIndex + 1.5) * state.samplesPerBit) {
      if (uart.bitIndex === -1) {
        if (bit !== 0) uart.inFrame = false; // ruído, não era start bit
      } else if (uart.bitIndex < 8) {
        if (bit === 1) uart.value |= 1 << uart.bitIndex;
      } else {
        uart.inFrame = false;
        if (bit === 1) receiveByte(state, uart, uart.value, packets);
        else uart.buffer = []; // erro de enquadramento: descarta o pacote parcial
      }
      uart.bitIndex += 1;
    }
  }
  uart.previousBit = bit;
}

export function stepDecoder(previous: DecoderState, samples: ArrayLike<number>): DecoderStep {
  const state = cloneState(previous);
  const packets: StackmatPacket[] = [];

  for (let i = 0; i < samples.length; i++) {
    const input = samples[i] ?? 0;

    // 1. Salto em relação a ~¼ de bit atrás. As primeiras amostras só enchem o buffer.
    const window = historyLength(state);
    if (state.history.length < window) {
      state.history.push(input);
      continue;
    }
    const past = state.history[state.historyIndex] ?? input;
    state.history[state.historyIndex] = input;
    state.historyIndex = (state.historyIndex + 1) % window;
    const delta = input - past;

    // 2. Borda grande o bastante troca o nível lógico.
    state.envelope = Math.max(Math.abs(delta), state.envelope * state.envelopeDecay);
    const threshold = Math.max(MIN_THRESHOLD, EDGE_RATIO * state.envelope);
    if (state.level === 1 && delta < -threshold) state.level = 0;
    else if (state.level === 0 && delta > threshold) state.level = 1;

    // 3. Um receptor para cada polaridade.
    const [normal, inverted] = state.uarts;
    stepUart(state, normal, state.level, packets);
    stepUart(state, inverted, state.level === 1 ? 0 : 1, packets);
  }

  return { state, packets };
}
