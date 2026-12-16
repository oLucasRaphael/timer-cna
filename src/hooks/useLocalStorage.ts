import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/** Estado React persistido no localStorage, com validação do que foi lido. */
export function useLocalStorage<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed: unknown = JSON.parse(raw);
      return isValid(parsed) ? parsed : fallback;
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
