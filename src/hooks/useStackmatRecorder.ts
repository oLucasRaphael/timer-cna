import { useCallback, useEffect, useRef, useState } from 'react';
import type { StackmatPacket } from '../stackmat/protocol';
import {
  acceptOffer,
  dismissOffer,
  initialSaveTrackerState,
  trackPacket,
  type SaveTrackerState,
} from '../stackmat/saveTracker';

export interface UseStackmatRecorderResult {
  handlePacket: (packet: StackmatPacket, receivedAt: number) => void;
  /** Tempo finalizado que não foi salvo sozinho e aguarda o botão "Salvar este tempo". */
  offerMs: number | null;
  saveOffer: () => void;
  discardOffer: () => void;
}

/** Liga a regra de salvamento (saveTracker) aos pacotes do cronômetro. */
export function useStackmatRecorder(onSave: (timeMs: number) => void): UseStackmatRecorderResult {
  const trackerRef = useRef<SaveTrackerState>(initialSaveTrackerState);
  const [offerMs, setOfferMs] = useState<number | null>(null);
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const handlePacket = useCallback((packet: StackmatPacket, receivedAt: number) => {
    const step = trackPacket(trackerRef.current, packet, receivedAt);
    trackerRef.current = step.state;
    setOfferMs(step.state.offerMs);
    if (step.autoSaveMs !== null) onSaveRef.current(step.autoSaveMs);
  }, []);

  const saveOffer = useCallback(() => {
    // O ref muda na hora: um segundo clique rápido já encontra a oferta vazia.
    const { state, saveMs } = acceptOffer(trackerRef.current);
    trackerRef.current = state;
    setOfferMs(null);
    if (saveMs !== null) onSaveRef.current(saveMs);
  }, []);

  const discardOffer = useCallback(() => {
    trackerRef.current = dismissOffer(trackerRef.current);
    setOfferMs(null);
  }, []);

  return { handlePacket, offerMs, saveOffer, discardOffer };
}
