import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * Estado React persistido no localStorage. `parse` valida (e pode migrar) o que foi lido;
 * se devolver null, usa o fallback.
 */
export function useLocalStorage<T>(
  key: string,
  fallback: T,
  parse: (value: unknown) => T | null,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return parse(JSON.parse(raw)) ?? fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // localStorage cheio ou indisponível (ex.: modo privado): segue só em memória.
    }
  }, [key, value]);

  return [value, setValue];
}
