/**
 * @fileoverview Generic async execution hook backed by the discriminated-union
 * `AsyncState<T>`, automatic `AbortController` cancellation, and unmount safety.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import type { AsyncState } from '@/types';
import {
  createErrorState,
  createIdleState,
  createLoadingState,
  createSuccessState,
} from '@/types';
import { isAbortError } from '@/utils/errors';

/** Return contract of `useAsync`. */
export interface UseAsyncResult<T, TArgs extends unknown[]> {
  readonly state: AsyncState<T>;
  readonly execute: (...args: TArgs) => Promise<T | null>;
  readonly reset: () => void;
  readonly cancel: () => void;
}

/**
 * Coordinates an asynchronous task with discriminated state transitions
 * (`idle | loading | success | error`) and automatic request cancellation on re-run or unmount.
 *
 * @param asyncFn - Async operation receiving an `AbortSignal` as its final parameter.
 * @returns Current `AsyncState<T>` alongside `execute`, `reset`, and `cancel` controls.
 */
export function useAsync<T, TArgs extends unknown[] = []>(
  asyncFn: (...args: [...TArgs, AbortSignal]) => Promise<T>
): UseAsyncResult<T, TArgs> {
  const [state, setState] = useState<AsyncState<T>>(() => createIdleState<T>());
  const controllerRef = useRef<AbortController | null>(null);
  const latestDataRef = useRef<T | null>(null);

  const cancel = useCallback((): void => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const reset = useCallback((): void => {
    cancel();
    latestDataRef.current = null;
    setState(createIdleState<T>());
  }, [cancel]);

  const execute = useCallback(
    async (...args: TArgs): Promise<T | null> => {
      cancel();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState(createLoadingState<T>(latestDataRef.current));

      try {
        const result = await asyncFn(...args, controller.signal);
        if (controller.signal.aborted) {
          return null;
        }
        latestDataRef.current = result;
        setState(createSuccessState<T>(result));
        return result;
      } catch (caughtError: unknown) {
        if (controller.signal.aborted || isAbortError(caughtError)) {
          return null;
        }
        const message =
          caughtError instanceof Error ? caughtError.message : 'An unexpected error occurred.';
        setState(createErrorState<T>(message, latestDataRef.current));
        return null;
      }
    },
    [asyncFn, cancel]
  );

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  return { state, execute, reset, cancel };
}
