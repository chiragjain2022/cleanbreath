/**
 * @fileoverview Debounce hook delaying rapid value updates (e.g., city search input)
 * to minimise unnecessary network calls and cleans up timers on unmount.
 */

import { useEffect, useState } from 'react';

import { API_TIMEOUTS_MS } from '@/constants';

/**
 * Returns a debounced copy of `value` that only updates after `delayMs` milliseconds
 * without further changes.
 *
 * @param value - Input value to debounce.
 * @param delayMs - Quiet period in milliseconds before updating.
 * @returns Debounced value.
 */
export function useDebounce<T>(value: T, delayMs: number = API_TIMEOUTS_MS.DEBOUNCE_SEARCH): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timerHandle = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      clearTimeout(timerHandle);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
