/**
 * @fileoverview Safe `localStorage` read/write helpers and React state persistence hook
 * that handle restricted storage environments and log failures without crashing.
 */

import { useCallback, useState } from 'react';

import { logger } from '@/utils/logger';

/**
 * Reads a JSON value from `localStorage` safely, returning `fallback` on missing keys,
 * corrupted JSON, or restricted storage environments.
 *
 * @param key - Browser storage key.
 * @param fallback - Value returned when storage is unavailable or corrupt.
 * @param storage - Optional custom `Storage`-compatible adapter for testing.
 * @returns Parsed stored value or `fallback`.
 */
export function safeReadLocalStorage<T>(
  key: string,
  fallback: T,
  storage?: Pick<Storage, 'getItem'> | null
): T {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) {
    return fallback;
  }
  try {
    const rawValue = store.getItem(key);
    return rawValue !== null ? (JSON.parse(rawValue) as T) : fallback;
  } catch (readError: unknown) {
    logger.warn('useLocalStorage', 'Failed to read key from storage', {
      key,
      reason: readError instanceof Error ? readError.message : String(readError),
    });
    return fallback;
  }
}

/**
 * Writes a JSON value to `localStorage` safely, logging quota or permission failures.
 *
 * @param key - Browser storage key.
 * @param value - Serializable payload to persist.
 * @param storage - Optional custom `Storage`-compatible adapter for testing.
 * @returns `true` if the write succeeded, otherwise `false`.
 */
export function safeWriteLocalStorage<T>(
  key: string,
  value: T,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) {
    return false;
  }
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch (writeError: unknown) {
    logger.warn('useLocalStorage', 'Failed to write key to storage', {
      key,
      reason: writeError instanceof Error ? writeError.message : String(writeError),
    });
    return false;
  }
}

/**
 * React state hook backed by safe `localStorage` persistence.
 *
 * @param key - Storage key under which state is persisted.
 * @param initialValue - Initial default value when no stored value exists.
 * @returns State tuple `[value, setValue]`.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (next: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => safeReadLocalStorage<T>(key, initialValue));

  const setPersisted = useCallback(
    (next: T | ((previous: T) => T)): void => {
      setValue((previous) => {
        const resolved =
          typeof next === 'function' ? (next as (prev: T) => T)(previous) : next;
        safeWriteLocalStorage(key, resolved);
        return resolved;
      });
    },
    [key]
  );

  return [value, setPersisted];
}
