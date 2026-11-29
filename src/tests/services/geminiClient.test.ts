import { describe, expect, it, vi } from 'vitest';

import {
  callWithFallback,
  FALLBACK_MODEL,
  getAiClient,
  mapGeminiError,
  PRIMARY_MODEL,
  withTimeout,
} from '@/services/gemini/geminiClient';

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    config: unknown;
    models = { generateContent: vi.fn() };
    constructor(config: unknown) {
      this.config = config;
    }
  },
}));

describe('geminiClient service (mocked @google/genai SDK)', () => {
  it('getAiClient rejects missing or placeholder keys and constructs client with valid key', () => {
    expect(() => getAiClient({})).toThrow('GEMINI_API_KEY_MISSING');
    expect(() => getAiClient({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' })).toThrow(
      'GEMINI_API_KEY_MISSING'
    );

    const client = getAiClient({ GEMINI_API_KEY: 'test-valid-secret-key' });
    expect(client).toBeDefined();
  });

  it('withTimeout resolves fast promises and rejects slow ones with GEMINI_TIMEOUT', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 200)).resolves.toBe('ok');

    const neverResolves = new Promise<string>(() => {});
    await expect(withTimeout(neverResolves, 15)).rejects.toThrow('GEMINI_TIMEOUT');
  });

  it('callWithFallback succeeds on primary, fails over on 429, retries on 503, and stops on 403', async () => {
    const primaryOk = vi.fn(async (model: string) => `ok:${model}`);
    await expect(callWithFallback(primaryOk, 1, 1)).resolves.toBe(`ok:${PRIMARY_MODEL}`);
    expect(primaryOk).toHaveBeenCalledTimes(1);

    // 429 on primary fails over to fallback model
    const failoverRunner = vi.fn(async (model: string) => {
      if (model === PRIMARY_MODEL) {
        const err = new Error('RESOURCE_EXHAUSTED') as Error & { status: number };
        err.status = 429;
        throw err;
      }
      return `recovered:${model}`;
    });
    await expect(callWithFallback(failoverRunner, 0, 1)).resolves.toBe(
      `recovered:${FALLBACK_MODEL}`
    );

    // 503 retries before succeeding
    let attempts = 0;
    const retryRunner = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        const err = new Error('UNAVAILABLE') as Error & { status: number };
        err.status = 503;
        throw err;
      }
      return 'retried-ok';
    });
    await expect(callWithFallback(retryRunner, 1, 1)).resolves.toBe('retried-ok');
    expect(retryRunner).toHaveBeenCalledTimes(2);

    // 403 does NOT failover
    const authErrRunner = vi.fn(async () => {
      const err = new Error('API_KEY_INVALID') as Error & { status: number };
      err.status = 403;
      throw err;
    });
    await expect(callWithFallback(authErrRunner, 1, 1)).rejects.toThrow('API_KEY_INVALID');
    expect(authErrRunner).toHaveBeenCalledTimes(1);
  });

  it('mapGeminiError redacts API keys and maps all error categories in EN and HI', () => {
    const leakedKeyErr = Object.assign(
      new Error('403 API_KEY_INVALID for key AIzaSyABCDEFGHIJKLMNOPQRSTUV1234'),
      { status: 403 }
    );
    const mapped403 = mapGeminiError(leakedKeyErr, 'en');
    expect(mapped403.status).toBe(403);
    expect(mapped403.detail).not.toContain('AIzaSy');
    expect(mapped403.detail).toContain('[REDACTED]');

    expect(mapGeminiError(new Error('CONTENT_BLOCKED'), 'en').status).toBe(422);
    expect(mapGeminiError(new Error('CONTENT_BLOCKED'), 'hi').message).toContain('सुरक्षा');
    expect(mapGeminiError(new Error('GEMINI_TIMEOUT'), 'en').status).toBe(504);
    expect(mapGeminiError(new Error('GEMINI_API_KEY_MISSING'), 'en').status).toBe(503);
    expect(mapGeminiError({ status: 429 }, 'hi').status).toBe(429);
    expect(mapGeminiError(new Error('Unknown failure'), 'en').status).toBe(500);
  });
});
