/**
 * @fileoverview Typed custom application error hierarchy and type guards
 * for consistent error classification across services, hooks, and UI boundaries.
 */

/** Standard error codes shared across client and server layers. */
export type AppErrorCode =
  | 'API_ERROR'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'RATE_LIMIT'
  | 'MISSING_KEY'
  | 'BLOCKED'
  | 'STORAGE_ERROR'
  | 'UNKNOWN';

/**
 * Base typed error class for all CleanBreath application failures.
 */
export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode?: number;

  /**
   * @param message - Human-readable error message.
   * @param code - Machine-readable error category.
   * @param options - Optional HTTP status and underlying cause.
   */
  public constructor(
    message: string,
    code: AppErrorCode = 'UNKNOWN',
    options?: { statusCode?: number; cause?: unknown }
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = options?.statusCode;
  }
}

/**
 * Error raised when a backend or third-party HTTP API returns a non-OK response
 * or an invalid payload.
 */
export class ApiError extends AppError {
  public constructor(
    message: string,
    statusCode: number,
    code: AppErrorCode = 'API_ERROR',
    cause?: unknown
  ) {
    super(message, code, { statusCode, cause });
    this.name = 'ApiError';
  }
}

/**
 * Error raised when user input, environment variables, or external payloads
 * fail runtime schema validation.
 */
export class ValidationError extends AppError {
  public readonly field?: string;

  public constructor(message: string, field?: string, cause?: unknown) {
    super(message, 'VALIDATION_ERROR', { statusCode: 400, cause });
    this.name = 'ValidationError';
    this.field = field;
  }
}

/**
 * Error raised on connectivity failures, offline states, or request timeouts.
 */
export class NetworkError extends AppError {
  public readonly isTimeout: boolean;

  public constructor(message: string, options?: { isTimeout?: boolean; cause?: unknown }) {
    const isTimeout = Boolean(options?.isTimeout);
    super(message, isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', {
      statusCode: isTimeout ? 504 : 503,
      cause: options?.cause,
    });
    this.name = 'NetworkError';
    this.isTimeout = isTimeout;
  }
}

/**
 * Error raised when an in-flight request is intentionally cancelled via AbortController.
 */
export class RequestAbortError extends AppError {
  public constructor(message = 'Request was cancelled', cause?: unknown) {
    super(message, 'ABORTED', { cause });
    this.name = 'RequestAbortError';
  }
}

/** Type guard checking whether an unknown error is an `ApiError`. */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Type guard checking whether an unknown error is a `ValidationError`. */
export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

/** Type guard checking whether an unknown error is a `NetworkError`. */
export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

/** Type guard checking whether an unknown error represents a cancelled/aborted request. */
export function isAbortError(error: unknown): boolean {
  if (error instanceof RequestAbortError) {
    return true;
  }
  if (error instanceof Error) {
    return error.name === 'AbortError' || error.message.toLowerCase().includes('abort');
  }
  return false;
}
