import { Plug, Unplug } from 'lucide-react';
import type { AudioInput } from '../hooks/useAudioInputs';
import type { StackmatConnection, StackmatSignal } from '../hooks/useStackmat';
import type { StackmatStats } from '../stackmat/messages';
import './StackmatControls.css';

interface StackmatControlsProps {
  connection: StackmatConnection;
  signal: StackmatSignal;
  error: string | null;
  stats: StackmatStats | null;
  inputs: readonly AudioInput[];
  deviceId: string | null;
  disabled: boolean;
  onDeviceChange: (deviceId: string | null) => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

type Tone = 'ok' | 'warn' | 'bad' | 'off';

function indicator(connection: StackmatConnection, signal: StackmatSignal): { tone: Tone; label: string } {
  if (connection === 'off') return { tone: 'off', label: 'Desconectado' };
  if (connection === 'connecting') return { tone: 'warn', label: 'Conectando…' };
  if (connection === 'error') return { tone: 'bad', label: 'Erro' };
  if (signal === 'ok') return { tone: 'ok', label: 'Sinal OK' };
  if (signal === 'noise') return { tone: 'warn', label: 'Sinal não reconhecido' };
  return { tone: 'bad', label: 'Sem sinal' };
}

function formatLevel(rms: number): string {
  return rms > 0 ? `${Math.round(20 * Math.log10(rms))} dB` : '−∞ dB';
}

export function StackmatControls({
  connection,
  signal,
  error,
  stats,
  inputs,
  deviceId,
  disabled,
  onDeviceChange,
  onConnect,
  onDisconnect,
}: StackmatControlsProps) {
  const { tone, label } = indicator(connection, signal);
  const active = connection === 'listening' || connection === 'connecting';
  // Mantém o dispositivo salvo na lista mesmo antes de o navegador liberar os nomes.
  const knownDevice = deviceId === null || inputs.some((input) => input.deviceId === deviceId);

  return (
    <div className="stackmat-controls">
      <div className="stackmat-controls__row">
        <select
          className="stackmat-controls__device"
          aria-label="Entrada de áudio do cronômetro"
          value={deviceId ?? ''}
          disabled={disabled}
          onChange={(event) => onDeviceChange(event.target.value || null)}
        >
          <option value="">Entrada padrão do sistema</option>
          {!knownDevice && deviceId && <option value={deviceId}>Entrada salva</option>}
          {inputs.map((input) => (
            <option key={input.deviceId} value={input.deviceId}>
              {input.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="stackmat-controls__connect"
          disabled={disabled}
          onClick={active ? onDisconnect : onConnect}
        >
          {active ? <Unplug aria-hidden size="1.1em" /> : <Plug aria-hidden size="1.1em" />}
          {active ? 'Desconectar' : 'Conectar'}
        </button>

        <span className={`signal signal--${tone}`} role="status" title={error ?? undefined}>
          <span className="signal__dot" aria-hidden />
          {label}
        </span>
      </div>

      {connection === 'listening' && stats && (
        <p className="stackmat-controls__diagnostics">
          Nível {formatLevel(stats.rms)} · {stats.validPackets} pacotes OK · {stats.invalidPackets} com erro
          {stats.polarity && ` · polaridade ${stats.polarity === 'normal' ? 'normal' : 'invertida'}`}
          {stats.packetLength && ` · ${stats.packetLength} bytes`}
        </p>
      )}
    </div>
  );
}
