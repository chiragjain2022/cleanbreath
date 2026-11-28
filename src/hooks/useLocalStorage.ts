import { useCallback, useState } from 'react';

/**
 * Reads a JSON value from localStorage safely, returning fallback on missing keys,
 * corrupted JSON, or restricted storage environments.
 */
export function safeReadLocalStorage<T>(
  key: string,
  fallback: T,
  storage?: Pick<Storage, 'getItem'> | null
): T {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    return raw !== null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Writes a JSON value to localStorage safely, swallowing quota/security errors.
 */
export function safeWriteLocalStorage<T>(
  key: string,
  value: T,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * React state hook backed by safe localStorage persistence.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => safeReadLocalStorage<T>(key, initialValue));

  const setPersisted = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        safeWriteLocalStorage(key, resolved);
        return resolved;
      });
    },
    [key]
  );

  return [value, setPersisted];
}
