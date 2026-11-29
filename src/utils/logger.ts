/**
 * @fileoverview Lightweight structured logger that centralises diagnostic output
 * without leaking sensitive environment secrets or polluting test stdout.
 */

/** Supported log severity levels. */
export type LogLevel = 'info' | 'warn' | 'error';

/** Structured log metadata payload. */
export type LogContext = Record<string, unknown>;

const REDACTED_KEYS = ['apikey', 'api_key', 'token', 'secret', 'password', 'authorization'];

/**
 * Removes potentially sensitive keys from structured log metadata before output.
 *
 * @param context - Optional key/value diagnostic metadata.
 * @returns Sanitized shallow copy safe for logging.
 */
export function sanitizeLogContext(context?: LogContext): LogContext | undefined {
  if (!context) {
    return undefined;
  }

  const sanitized: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    const normalizedKey = key.toLowerCase();
    const isSensitive = REDACTED_KEYS.some((needle) => normalizedKey.includes(needle));
    sanitized[key] = isSensitive ? '[REDACTED]' : value;
  }
  return sanitized;
}

function isSilentTestEnv(): boolean {
  if (typeof process === 'undefined' || !process.env) {
    return false;
  }
  if (process.env.CLEANBREATH_ENABLE_TEST_LOGS === 'true') {
    return false;
  }
  return process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
}

function writeLog(level: LogLevel, scope: string, message: string, context?: LogContext): void {
  if (isSilentTestEnv()) {
    return;
  }
  const prefix = `[CleanBreath:${scope}] ${message}`;
  const safeContext = sanitizeLogContext(context);

  if (level === 'error') {
    if (safeContext) {
      console.error(prefix, safeContext);
    } else {
      console.error(prefix);
    }
    return;
  }

  if (level === 'warn') {
    if (safeContext) {
      console.warn(prefix, safeContext);
    } else {
      console.warn(prefix);
    }
    return;
  }

  if (safeContext) {
    console.info(prefix, safeContext);
  } else {
    console.info(prefix);
  }
}

/**
 * Central application logger replacing raw `console.*` statements.
 */
export const logger = {
  /** Logs an informational operational event. */
  info(scope: string, message: string, context?: LogContext): void {
    writeLog('info', scope, message, context);
  },

  /** Logs a recoverable warning or fallback condition. */
  warn(scope: string, message: string, context?: LogContext): void {
    writeLog('warn', scope, message, context);
  },

  /** Logs an application or runtime error with sanitized context. */
  error(scope: string, message: string, context?: LogContext): void {
    writeLog('error', scope, message, context);
  },
} as const;
