import { useEffect } from 'react';
import type { UseTimerResult } from './useTimer';

type TimerControls = Pick<UseTimerResult, 'press' | 'release' | 'stop' | 'cancel'>;

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * Liga o teclado ao timer:
 * - espaço segurado/solto → press/release
 * - qualquer tecla com o timer rodando → stop
 * - Esc → cancela inspeção/preparação
 * Teclas digitadas em campos de texto são ignoradas.
 */
export function useKeyboardControls({ press, release, stop, cancel }: TimerControls): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // Com o timer rodando, qualquer tecla para — mesmo com foco num campo.
      if (!event.repeat && stop()) {
        event.preventDefault();
        return;
      }
      if (isTypingTarget(event.target)) return;
      const isSpace = event.code === 'Space';
      // Evita rolar a página ou "clicar" um botão focado com o espaço.
      if (isSpace) event.preventDefault();
      if (event.repeat) return;

      if (isSpace) press();
      else if (event.code === 'Escape') cancel();
    };

    const onKeyUp = (event: KeyboardEvent): void => {
      if (isTypingTarget(event.target)) return;
      if (event.code !== 'Space') return;
      event.preventDefault();
      release();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [press, release, stop, cancel]);
}
