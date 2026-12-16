import { useEffect, useRef } from 'react';
import { isTypingTarget } from '../lib/dom';

/** Atalho de uma tecla (KeyboardEvent.code). Ignorado em campos de texto ou quando enabled é false. */
export function useHotkey(code: string, handler: () => void, enabled: boolean): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== code || event.repeat || isTypingTarget(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // Evita que a tecla seja digitada caso o atalho mova o foco para um campo.
      event.preventDefault();
      handlerRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [code, enabled]);
}
