/**
 * @fileoverview Shared HTTP client helpers providing bounded request timeouts,
 * external AbortSignal cancellation, and safe JSON parsing with structured logging.
 */

import { API_TIMEOUTS_MS } from '../constants/index.ts';
import { isAbortError, NetworkError, RequestAbortError } from '../utils/errors.ts';
import { logger } from '../utils/logger.ts';

/**
 * Error thrown when a caller explicitly aborts an in-flight request via AbortSignal.
 * Extends `RequestAbortError` so both `isRequestCancelled` and `isAbortError` recognise it.
 */
export class RequestCancelledError extends RequestAbortError {
  public constructor() {
    super('REQUEST_CANCELLED');
    this.name = 'RequestCancelledError';
  }
}

/**
 * Checks whether an unknown error represents an intentional client cancellation.
 *
 * @param error - Unknown error caught from an async request.
 * @returns `true` when the request was aborted by the caller rather than timed out.
 */
export function isRequestCancelled(error: unknown): boolean {
  return (
    error instanceof RequestCancelledError ||
    (error instanceof Error && error.name === 'RequestCancelledError')
  );
}

/**
 * Wraps `fetch` with a strict deadline and optional caller-controlled `AbortSignal`.
 * Throws `RequestCancelledError` on caller abort and `NetworkError` on timeout.
 *
 * @param url - Absolute HTTPS or same-origin relative URL.
 * @param options - Standard Fetch `RequestInit` options.
 * @param timeoutMs - Maximum wait time in milliseconds before aborting.
 * @param externalSignal - Optional caller `AbortSignal` for cancellation on unmount.
 * @returns Resolved `Response` instance.
 */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = API_TIMEOUTS_MS.OPEN_METEO_AIR_QUALITY,
  externalSignal?: AbortSignal
): Promise<Response> {
  if (externalSignal?.aborted) {
    throw new RequestCancelledError();
  }

  const controller = new AbortController();
  let isTimedOut = false;

  const handleExternalAbort = (): void => {
    controller.abort();
  };
  externalSignal?.addEventListener('abort', handleExternalAbort, { once: true });

  const timeoutHandle = setTimeout(() => {
    isTimedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (caughtError: unknown) {
    if (externalSignal?.aborted && !isTimedOut) {
      throw new RequestCancelledError();
    }
    if (isTimedOut || isAbortError(caughtError)) {
      throw new NetworkError('Request timed out', { isTimeout: true, cause: caughtError });
    }
    throw new NetworkError(
      caughtError instanceof Error ? caughtError.message : 'Network request failed',
      { cause: caughtError }
    );
  } finally {
    clearTimeout(timeoutHandle);
    externalSignal?.removeEventListener('abort', handleExternalAbort);
  }
}

/**
 * Safely parses a JSON HTTP response body, logging malformed payloads instead of throwing.
 *
 * @param response - Fetch `Response` whose body should be decoded as JSON.
 * @returns Parsed unknown payload or `null` when decoding fails.
 */
export async function parseJsonSafely(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch (parseError: unknown) {
    logger.warn('httpClient', 'Failed to parse JSON response body', {
      status: response.status,
      reason: parseError instanceof Error ? parseError.message : String(parseError),
    });
    return null;
  }
}
