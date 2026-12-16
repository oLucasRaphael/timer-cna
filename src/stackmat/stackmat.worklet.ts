/**
 * AudioWorkletProcessor: roda o decodificador na thread de áudio e envia à página
 * cada pacote válido e, a cada 250 ms, estatísticas do sinal.
 */
import { createDecoderState, stepDecoder, type DecoderState } from './decoder';
import { STACKMAT_PROCESSOR_NAME, type WorkletMessage } from './messages';

// Tipos do escopo do AudioWorklet (não fazem parte da lib DOM do TypeScript).
interface AudioWorkletProcessorBase {
  readonly port: MessagePort;
}
interface AudioWorkletScope {
  AudioWorkletProcessor: new () => AudioWorkletProcessorBase;
  registerProcessor: (name: string, processor: new () => AudioWorkletProcessorBase) => void;
  sampleRate: number;
}

const scope = globalThis as unknown as AudioWorkletScope;
const STATS_INTERVAL_S = 0.25;

class StackmatProcessor extends scope.AudioWorkletProcessor {
  private decoder: DecoderState = createDecoderState({ sampleRate: scope.sampleRate });
  private sumSquares = 0;
  private sampleCount = 0;

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (channel) {
      const { state, packets } = stepDecoder(this.decoder, channel);
      this.decoder = state;
      for (const packet of packets) this.post({ type: 'packet', packet });

      for (let i = 0; i < channel.length; i++) {
        const sample = channel[i] ?? 0;
        this.sumSquares += sample * sample;
      }
      this.sampleCount += channel.length;
    }

    if (this.sampleCount >= scope.sampleRate * STATS_INTERVAL_S) {
      this.post({
        type: 'stats',
        rms: Math.sqrt(this.sumSquares / this.sampleCount),
        validPackets: this.decoder.validPackets,
        invalidPackets: this.decoder.invalidPackets,
        polarity: this.decoder.lastPolarity,
        packetLength: this.decoder.lastPacketLength,
      });
      this.sumSquares = 0;
      this.sampleCount = 0;
    }
    return true; // continua ativo
  }

  private post(message: WorkletMessage): void {
    this.port.postMessage(message);
  }
}

scope.registerProcessor(STACKMAT_PROCESSOR_NAME, StackmatProcessor);
