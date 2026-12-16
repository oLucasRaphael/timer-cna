/**
 * Protocolo Stackmat (usado pelo cronômetro QiYi), implementado a partir da descrição do formato.
 *
 * Transmissão serial 1200 baud, 8N1 (start, 8 bits LSB primeiro, stop). Cada pacote:
 *
 *   9 bytes:  [estado][M][S][S][C][C][checksum][LF][CR]        → 5 dígitos
 *  10 bytes:  [estado][M][S][S][C][C][ms][checksum][LF][CR]    → 6 dígitos (com milésimo)
 *
 * Dígitos em ASCII ('0'–'9'). checksum = 64 + soma dos valores dos dígitos.
 */

export const STACKMAT_BAUD_RATE = 1200;
export const PACKET_LENGTH_SHORT = 9;
export const PACKET_LENGTH_LONG = 10;

const LF = 0x0a;
const CR = 0x0d;
const ZERO = 0x30;
const CHECKSUM_BASE = 64;

/** Estado do cronômetro: parado, rodando ou finalizado. */
export type StackmatState = 'idle' | 'running' | 'stopped';

/** Caractere de estado enviado no primeiro byte do pacote. */
export type StackmatStatusChar = 'I' | 'A' | 'L' | 'R' | 'C' | ' ' | 'S';

export interface StackmatPacket {
  state: StackmatState;
  statusChar: StackmatStatusChar;
  /** Uma ou as duas mãos no sensor (L, R, C ou A). */
  handsOn: boolean;
  /** Mãos seguras tempo suficiente: soltar inicia ('A'). */
  ready: boolean;
  timeMs: number;
  /** true para o pacote de 10 bytes (com o dígito do milésimo). */
  hasMillis: boolean;
}

interface StatusInfo {
  state: StackmatState;
  handsOn: boolean;
  ready: boolean;
}

const STATUS: Record<StackmatStatusChar, StatusInfo> = {
  I: { state: 'idle', handsOn: false, ready: false },
  L: { state: 'idle', handsOn: true, ready: false },
  R: { state: 'idle', handsOn: true, ready: false },
  C: { state: 'idle', handsOn: true, ready: false },
  A: { state: 'idle', handsOn: true, ready: true },
  ' ': { state: 'running', handsOn: false, ready: false },
  S: { state: 'stopped', handsOn: false, ready: false },
};

const isStatusChar = (char: string): char is StackmatStatusChar => Object.hasOwn(STATUS, char);

/**
 * Converte os bytes de um pacote completo (9 ou 10 bytes, terminando em LF CR) num pacote.
 * Retorna null se o tamanho, o estado, algum dígito, o terminador ou o checksum forem inválidos.
 */
export function parsePacket(bytes: ArrayLike<number>): StackmatPacket | null {
  const length = bytes.length;
  if (length !== PACKET_LENGTH_SHORT && length !== PACKET_LENGTH_LONG) return null;
  if (bytes[length - 2] !== LF || bytes[length - 1] !== CR) return null;

  const statusChar = String.fromCharCode(bytes[0] ?? 0);
  if (!isStatusChar(statusChar)) return null;

  const digitCount = length - 4; // estado + checksum + LF + CR
  const digits: number[] = [];
  for (let i = 1; i <= digitCount; i++) {
    const value = (bytes[i] ?? 0) - ZERO;
    if (value < 0 || value > 9) return null;
    digits.push(value);
  }

  const checksum = CHECKSUM_BASE + digits.reduce((sum, digit) => sum + digit, 0);
  if (bytes[length - 3] !== checksum) return null;

  const [minutes = 0, secondsTens = 0, seconds = 0, centisTens = 0, centis = 0, millis = 0] = digits;
  if (secondsTens > 5) return null;

  const timeMs =
    minutes * 60_000 + (secondsTens * 10 + seconds) * 1000 + (centisTens * 10 + centis) * 10 + millis;

  return { ...STATUS[statusChar], statusChar, timeMs, hasMillis: length === PACKET_LENGTH_LONG };
}
