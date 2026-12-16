import { useCallback, useEffect, useState } from 'react';

export interface AudioInput {
  deviceId: string;
  label: string;
}

/**
 * Lista as entradas de áudio. Os nomes só aparecem depois que o navegador libera o microfone,
 * então chame refresh() após conectar.
 */
export function useAudioInputs(): { inputs: AudioInput[]; refresh: () => void } {
  const [inputs, setInputs] = useState<AudioInput[]>([]);

  const refresh = useCallback(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    void navigator.mediaDevices.enumerateDevices().then((devices) => {
      setInputs(
        devices
          .filter((device) => device.kind === 'audioinput' && device.deviceId !== '')
          .map((device, index) => ({
            deviceId: device.deviceId,
            label: device.label || `Entrada de áudio ${index + 1}`,
          })),
      );
    });
  }, []);

  useEffect(() => {
    refresh();
    navigator.mediaDevices?.addEventListener('devicechange', refresh);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', refresh);
  }, [refresh]);

  return { inputs, refresh };
}
