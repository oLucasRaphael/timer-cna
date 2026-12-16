import { useCallback, useEffect, useRef, useState } from 'react';
import workletUrl from '../stackmat/stackmat.worklet.ts?worker&url';
import { STACKMAT_PROCESSOR_NAME, type StackmatStats, type WorkletMessage } from '../stackmat/messages';
import type { StackmatPacket } from '../stackmat/protocol';

export type StackmatConnection = 'off' | 'connecting' | 'listening' | 'error';
/** none = sem áudio; noise = há áudio, mas nenhum pacote válido; ok = pacotes válidos chegando. */
export type StackmatSignal = 'none' | 'noise' | 'ok';

export interface UseStackmatOptions {
  /** Dispositivo de entrada (null = padrão do sistema). */
  deviceId: string | null;
  /** Chamado a cada pacote válido, com o horário de chegada (performance.now()). */
  onPacket: (packet: StackmatPacket, receivedAt: number) => void;
}

export interface UseStackmatResult {
  connection: StackmatConnection;
  error: string | null;
  signal: StackmatSignal;
  /** Último pacote válido. */
  packet: StackmatPacket | null;
  /** Tempo para a tela: interpolado entre pacotes enquanto o cronômetro roda. */
  liveTimeMs: number;
  stats: StackmatStats | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

/** Sem pacote válido por mais que isso: sem sinal. */
const SIGNAL_TIMEOUT_MS = 600;
/** Abaixo disso, consideramos que não há áudio na entrada. */
const AUDIO_PRESENT_RMS = 0.005;
/** Quanto a interpolação pode avançar além do último pacote. */
const MAX_INTERPOLATION_MS = 250;

function describeError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'Permissão do microfone negada no navegador.';
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return 'Dispositivo de áudio não encontrado.';
    }
    if (error.name === 'NotReadableError') return 'O dispositivo de áudio está em uso por outro programa.';
  }
  return error instanceof Error ? error.message : String(error);
}

interface AudioGraph {
  stream: MediaStream;
  context: AudioContext;
  node: AudioWorkletNode;
}

/**
 * Lê o cronômetro QiYi/Stackmat pela entrada de áudio: getUserMedia (sem processamento de voz)
 * → AudioWorklet que decodifica o sinal → pacotes e estatísticas.
 */
export function useStackmat({ deviceId, onPacket }: UseStackmatOptions): UseStackmatResult {
  const [connection, setConnection] = useState<StackmatConnection>('off');
  const [error, setError] = useState<string | null>(null);
  const [signal, setSignal] = useState<StackmatSignal>('none');
  const [packet, setPacket] = useState<StackmatPacket | null>(null);
  const [packetAt, setPacketAt] = useState(0);
  const [stats, setStats] = useState<StackmatStats | null>(null);
  const [liveTimeMs, setLiveTimeMs] = useState(0);

  const graphRef = useRef<AudioGraph | null>(null);
  const attemptRef = useRef(0);
  const lastPacketAtRef = useRef<number | null>(null);
  const connectionRef = useRef<StackmatConnection>('off');
  const onPacketRef = useRef(onPacket);

  useEffect(() => {
    onPacketRef.current = onPacket;
  }, [onPacket]);

  const updateConnection = useCallback((next: StackmatConnection) => {
    connectionRef.current = next;
    setConnection(next);
  }, []);

  const teardown = useCallback(() => {
    const graph = graphRef.current;
    graphRef.current = null;
    if (!graph) return;
    graph.node.port.onmessage = null;
    graph.node.disconnect();
    graph.stream.getTracks().forEach((track) => track.stop());
    void graph.context.close();
  }, []);

  const disconnect = useCallback(() => {
    attemptRef.current += 1; // invalida uma conexão em andamento
    teardown();
    lastPacketAtRef.current = null;
    setSignal('none');
    setPacket(null);
    setStats(null);
    setError(null);
    updateConnection('off');
  }, [teardown, updateConnection]);

  const handleMessage = useCallback((message: WorkletMessage) => {
    const now = performance.now();
    if (message.type === 'packet') {
      lastPacketAtRef.current = now;
      setPacket(message.packet);
      setPacketAt(now);
      setSignal('ok');
      onPacketRef.current(message.packet, now);
      return;
    }
    const { type: _type, ...rest } = message;
    setStats(rest);
    const lastPacketAt = lastPacketAtRef.current;
    const receiving = lastPacketAt !== null && now - lastPacketAt <= SIGNAL_TIMEOUT_MS;
    setSignal(receiving ? 'ok' : rest.rms >= AUDIO_PRESENT_RMS ? 'noise' : 'none');
  }, []);

  const connect = useCallback(async () => {
    teardown();
    const attempt = ++attemptRef.current;
    setError(null);
    updateConnection('connecting');

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('O navegador só libera o áudio em localhost ou HTTPS.');
      updateConnection('error');
      return;
    }

    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      context = new AudioContext();
      await context.audioWorklet.addModule(workletUrl);
      if (attempt !== attemptRef.current) throw new Error('cancelado');

      const source = context.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(context, STACKMAT_PROCESSOR_NAME, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        channelCountMode: 'explicit',
      });
      // Ganho zero até a saída: mantém o nó processando sem tocar nada no alto-falante.
      const mute = context.createGain();
      mute.gain.value = 0;
      source.connect(node).connect(mute).connect(context.destination);

      node.port.onmessage = (event: MessageEvent<WorkletMessage>) => handleMessage(event.data);
      for (const track of stream.getAudioTracks()) {
        track.addEventListener('ended', () => {
          if (graphRef.current?.stream !== stream) return;
          teardown();
          setSignal('none');
          setError('O dispositivo de áudio foi desconectado.');
          updateConnection('error');
        });
      }
      await context.resume();

      graphRef.current = { stream, context, node };
      lastPacketAtRef.current = null;
      updateConnection('listening');
    } catch (caught) {
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      if (attempt !== attemptRef.current) return; // substituída por outra conexão
      setError(describeError(caught));
      updateConnection('error');
    }
  }, [deviceId, handleMessage, teardown, updateConnection]);

  // Trocar de dispositivo com a conexão ativa (ou com erro) reconecta no novo.
  const previousDeviceRef = useRef(deviceId);
  useEffect(() => {
    if (previousDeviceRef.current === deviceId) return;
    previousDeviceRef.current = deviceId;
    if (connectionRef.current === 'listening' || connectionRef.current === 'error') void connect();
  }, [deviceId, connect]);

  // Encerra o áudio ao desmontar.
  useEffect(() => () => {
    attemptRef.current += 1;
    teardown();
  }, [teardown]);

  // Tempo ao vivo: o cronômetro manda ~12 pacotes/s; interpola entre eles enquanto roda.
  const running = packet?.state === 'running' && signal === 'ok';
  useEffect(() => {
    if (!packet) return;
    if (!running) {
      setLiveTimeMs(packet.timeMs);
      return;
    }
    let frame = 0;
    const tick = (): void => {
      const ahead = Math.min(performance.now() - packetAt, MAX_INTERPOLATION_MS);
      setLiveTimeMs(Math.floor((packet.timeMs + Math.max(0, ahead)) / 10) * 10);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [packet, packetAt, running]);

  return { connection, error, signal, packet, liveTimeMs, stats, connect, disconnect };
}
