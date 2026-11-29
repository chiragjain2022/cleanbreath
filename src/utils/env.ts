/**
 * @fileoverview Runtime environment variable validation executed on server startup.
 * Ensures invalid port or runtime configuration fails fast with clear guidance.
 */

import { z } from 'zod';

import { ValidationError } from './errors.ts';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z
    .string()
    .optional()
    .transform((rawPort) => {
      if (!rawPort || rawPort.trim() === '') {
        return 3000;
      }
      const parsedPort = Number(rawPort);
      return parsedPort;
    })
    .refine((port) => Number.isInteger(port) && port >= 1 && port <= 65535, {
      message: 'PORT must be an integer between 1 and 65535',
    }),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  APP_URL: z
    .string()
    .trim()
    .optional()
    .refine((url) => !url || /^https?:\/\//i.test(url) || url === 'MY_APP_URL', {
      message: 'APP_URL must be a valid http(s) URL when provided',
    }),
  DISABLE_HMR: z
    .string()
    .optional()
    .transform((flag) => flag === 'true'),
});

/** Validated, strictly typed server runtime configuration. */
export interface ServerEnvConfig {
  readonly nodeEnv: 'development' | 'production' | 'test';
  readonly port: number;
  readonly geminiApiKey: string;
  readonly hasGeminiApiKey: boolean;
  readonly appUrl?: string;
  readonly isHmrDisabled: boolean;
}

/**
 * Validates and normalises server environment variables at startup.
 * Throws a `ValidationError` with actionable field details if critical values are malformed.
 *
 * @param envSource - Raw environment map (defaults to `process.env`).
 * @returns Strongly typed validated runtime config.
 */
export function validateServerEnv(
  envSource: Record<string, string | undefined> = process.env
): ServerEnvConfig {
  const result = serverEnvSchema.safeParse({
    NODE_ENV: envSource.NODE_ENV || undefined,
    PORT: envSource.PORT,
    GEMINI_API_KEY: envSource.GEMINI_API_KEY,
    APP_URL: envSource.APP_URL,
    DISABLE_HMR: envSource.DISABLE_HMR,
  });

  if (!result.success) {
    const issue = result.error.issues[0];
    const fieldName = issue?.path?.join('.') || 'environment';
    const message = `Invalid server environment variable (${fieldName}): ${issue?.message ?? 'validation failed'}`;
    throw new ValidationError(message, fieldName, result.error);
  }

  const parsed = result.data;
  const normalizedKey = parsed.GEMINI_API_KEY === 'MY_GEMINI_API_KEY' ? '' : parsed.GEMINI_API_KEY;

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    geminiApiKey: normalizedKey,
    hasGeminiApiKey: normalizedKey.length > 0,
    appUrl: parsed.APP_URL && parsed.APP_URL !== 'MY_APP_URL' ? parsed.APP_URL : undefined,
    isHmrDisabled: parsed.DISABLE_HMR,
  };
}
