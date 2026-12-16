import type { Solve, TimerPhase } from '../types';
import type { StackmatPacket } from '../stackmat/protocol';
import { formatSolve, formatTime } from './format';
import { INSPECTION_MS } from '../hooks/useTimer';

interface KeyboardTextInput {
  phase: TimerPhase;
  elapsedMs: number;
  inspectionElapsedMs: number | null;
  inspectionEnabled: boolean;
  lastSolve: Solve | undefined;
}

export function keyboardDisplay({
  phase,
  elapsedMs,
  inspectionElapsedMs,
  inspectionEnabled,
  lastSolve,
}: KeyboardTextInput): { text: string; hint: string } {
  let text: string;
  if (inspectionElapsedMs !== null) {
    text =
      inspectionElapsedMs <= INSPECTION_MS
        ? String(Math.ceil((INSPECTION_MS - inspectionElapsedMs) / 1000))
        : '+2';
  } else if (phase === 'holding' || phase === 'ready') {
    text = formatTime(0);
  } else if (phase === 'running') {
    text = formatTime(elapsedMs);
  } else {
    text = lastSolve ? formatSolve(lastSolve) : formatTime(0);
  }

  const hints: Record<TimerPhase, string> = {
    idle: inspectionEnabled ? 'Aperte ESPAÇO para começar a inspeção' : 'Segure ESPAÇO para começar',
    stopped: inspectionEnabled ? 'Aperte ESPAÇO para começar a inspeção' : 'Segure ESPAÇO para começar',
    inspecting: 'Inspeção — segure ESPAÇO quando estiver pronto',
    holding: 'Continue segurando…',
    ready: 'Solte para começar!',
    running: 'Qualquer tecla para parar',
  };
  return { text, hint: hints[phase] };
}

/** Fase visual (cores) a partir do último pacote do cronômetro. */
export function stackmatPhase(packet: StackmatPacket | null): TimerPhase {
  if (!packet) return 'idle';
  if (packet.state === 'running') return 'running';
  if (packet.state === 'stopped') return 'stopped';
  if (packet.ready) return 'ready';
  if (packet.handsOn) return 'holding';
  return 'idle';
}

interface StackmatTextInput {
  phase: TimerPhase;
  liveTimeMs: number;
  offerMs: number | null;
  lastSolve: Solve | undefined;
  connection: 'off' | 'connecting' | 'listening' | 'error';
  error: string | null;
  signal: 'none' | 'noise' | 'ok';
}

export function stackmatDisplay({
  phase,
  liveTimeMs,
  offerMs,
  lastSolve,
  connection,
  error,
  signal,
}: StackmatTextInput): { text: string; hint: string } {
  let text: string;
  if (phase === 'running' || phase === 'holding' || phase === 'ready') text = formatTime(liveTimeMs);
  else if (offerMs !== null) text = formatTime(offerMs);
  else if (lastSolve) text = formatSolve(lastSolve);
  else text = formatTime(0);

  let hint: string;
  if (connection === 'off') hint = 'Conecte o cronômetro QiYi no painel acima';
  else if (connection === 'connecting') hint = 'Conectando ao cronômetro…';
  else if (connection === 'error') hint = error ?? 'Erro ao conectar o cronômetro';
  else if (signal === 'none') hint = 'Sem sinal — confira o cabo e se o QiYi está ligado';
  else if (signal === 'noise') hint = 'Sinal não reconhecido — confira a entrada de áudio escolhida';
  else if (phase === 'holding') hint = 'Segure as mãos no cronômetro…';
  else if (phase === 'ready') hint = 'Solte para começar!';
  else if (phase === 'running') hint = 'Cronômetro rodando';
  else if (offerMs !== null) hint = 'Este tempo não foi salvo automaticamente';
  else if (phase === 'stopped') hint = 'Tempo registrado — zere o cronômetro para a próxima tentativa';
  else hint = 'Coloque as mãos no cronômetro para começar';
  return { text, hint };
}
