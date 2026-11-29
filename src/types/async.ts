/**
 * Discriminated union representing the lifecycle state of any asynchronous operation.
 * Guarantees exhaustive handling of idle, loading, success, and error states.
 */
export type AsyncState<T> =
  | { readonly status: 'idle'; readonly data: null; readonly error: null }
  | { readonly status: 'loading'; readonly data: T | null; readonly error: null }
  | { readonly status: 'success'; readonly data: T; readonly error: null }
  | { readonly status: 'error'; readonly data: T | null; readonly error: string };

/** Creates the canonical idle AsyncState instance. */
export function createIdleState<T>(): AsyncState<T> {
  return { status: 'idle', data: null, error: null };
}

/** Creates a loading AsyncState while optionally preserving stale data for smooth transitions. */
export function createLoadingState<T>(previousData: T | null = null): AsyncState<T> {
  return { status: 'loading', data: previousData, error: null };
}

/** Creates a success AsyncState holding validated data. */
export function createSuccessState<T>(data: T): AsyncState<T> {
  return { status: 'success', data, error: null };
}

/** Creates an error AsyncState with a user-facing message and optional stale data fallback. */
export function createErrorState<T>(error: string, previousData: T | null = null): AsyncState<T> {
  return { status: 'error', data: previousData, error };
}
