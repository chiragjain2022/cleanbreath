import { describe, expect, it, vi } from 'vitest';

import { getCopy, translate } from '@/i18n';
import { createErrorState, createIdleState, createLoadingState, createSuccessState } from '@/types';
import { cn } from '@/utils/cn';
import { validateServerEnv } from '@/utils/env';
import {
  ApiError,
  AppError,
  isAbortError,
  isApiError,
  isNetworkError,
  isValidationError,
  NetworkError,
  RequestAbortError,
  ValidationError,
} from '@/utils/errors';
import { logger, sanitizeLogContext } from '@/utils/logger';
import {
  chatApiResponseSchema,
  groundedLocalContextSchema,
  isChatMessageArray,
  isPlainRecord,
  nominatimReverseSchema,
  openMeteoAirQualitySchema,
  openMeteoGeocodingSchema,
} from '@/utils/schemas';

describe('cn utility', () => {
  it('merges strings, numbers, and nested arrays while dropping falsy values', () => {
    expect(cn('px-4', false, null, undefined, '', ['py-2', ['rounded-xl', true]], 0)).toBe(
      'px-4 py-2 rounded-xl'
    );
    expect(cn('   ', [false, ''])).toBe('');
  });
});

describe('AsyncState discriminated union factories', () => {
  it('produces exhaustive typed state variants', () => {
    expect(createIdleState<string>()).toEqual({ status: 'idle', data: null, error: null });
    expect(createLoadingState<string>('stale')).toEqual({
      status: 'loading',
      data: 'stale',
      error: null,
    });
    expect(createLoadingState<string>()).toEqual({
      status: 'loading',
      data: null,
      error: null,
    });
    expect(createSuccessState<number>(42)).toEqual({ status: 'success', data: 42, error: null });
    expect(createErrorState<string>('Boom', 'prev')).toEqual({
      status: 'error',
      data: 'prev',
      error: 'Boom',
    });
    expect(createErrorState<string>('Boom')).toEqual({
      status: 'error',
      data: null,
      error: 'Boom',
    });
  });
});

describe('custom error hierarchy and type guards', () => {
  it('classifies AppError, ApiError, ValidationError, NetworkError, and RequestAbortError', () => {
    const base = new AppError('Base failure');
    const apiErr = new ApiError('Server failed', 503, 'API_ERROR', base);
    const valErr = new ValidationError('Invalid port', 'PORT');
    const netErr = new NetworkError('Offline');
    const timeoutErr = new NetworkError('Timed out', { isTimeout: true });
    const abortErr = new RequestAbortError();
    const domAbort = new Error('The user aborted a request');
    domAbort.name = 'AbortError';

    expect(base.code).toBe('UNKNOWN');
    expect(isApiError(apiErr)).toBe(true);
    expect(isApiError(valErr)).toBe(false);
    expect(apiErr.statusCode).toBe(503);
    expect(isValidationError(valErr)).toBe(true);
    expect(valErr.field).toBe('PORT');
    expect(isNetworkError(netErr)).toBe(true);
    expect(netErr.isTimeout).toBe(false);
    expect(timeoutErr.isTimeout).toBe(true);
    expect(timeoutErr.code).toBe('TIMEOUT');
    expect(isAbortError(abortErr)).toBe(true);
    expect(isAbortError(domAbort)).toBe(true);
    expect(isAbortError(new Error('Other'))).toBe(false);
    expect(isAbortError('raw string')).toBe(false);
  });
});

describe('structured logger and secret redaction', () => {
  it('redacts sensitive keys and emits logs outside NODE_ENV=test', () => {
    expect(sanitizeLogContext(undefined)).toBeUndefined();
    expect(
      sanitizeLogContext({
        apiKey: 'AIzaSecretValue',
        authToken: 'tok-123',
        clientSecret: 'sec',
        authorization: 'Bearer xyz',
        city: 'Delhi NCR',
      })
    ).toEqual({
      apiKey: '[REDACTED]',
      authToken: '[REDACTED]',
      clientSecret: '[REDACTED]',
      authorization: '[REDACTED]',
      city: 'Delhi NCR',
    });

    // Silent in test mode
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    logger.info('test', 'suppressed in test');
    expect(infoSpy).not.toHaveBeenCalled();

    const prevLogFlag = process.env.CLEANBREATH_ENABLE_TEST_LOGS;
    process.env.CLEANBREATH_ENABLE_TEST_LOGS = 'true';
    try {
      logger.info('boot', 'started');
      logger.info('boot', 'started with meta', { port: 3000 });
      logger.warn('cache', 'quota exceeded');
      logger.warn('cache', 'quota with key', { apiKey: 'secret' });
      logger.error('api', 'failed');
      logger.error('api', 'failed with detail', { status: 500 });

      expect(infoSpy).toHaveBeenCalledTimes(2);
      expect(warnSpy).toHaveBeenCalledTimes(2);
      expect(errorSpy).toHaveBeenCalledTimes(2);
    } finally {
      if (prevLogFlag === undefined) {
        delete process.env.CLEANBREATH_ENABLE_TEST_LOGS;
      } else {
        process.env.CLEANBREATH_ENABLE_TEST_LOGS = prevLogFlag;
      }
      infoSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });
});

describe('validateServerEnv runtime startup validation', () => {
  it('normalises valid environment values and strips placeholder keys', () => {
    const config = validateServerEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
      APP_URL: 'https://cleanbreath.example.com',
      DISABLE_HMR: 'true',
    });

    expect(config).toEqual({
      nodeEnv: 'production',
      port: 8080,
      geminiApiKey: '',
      hasGeminiApiKey: false,
      appUrl: 'https://cleanbreath.example.com',
      isHmrDisabled: true,
    });

    const defaults = validateServerEnv({});
    expect(defaults.nodeEnv).toBe('development');
    expect(defaults.port).toBe(3000);
    expect(defaults.hasGeminiApiKey).toBe(false);
    expect(defaults.isHmrDisabled).toBe(false);

    const withKey = validateServerEnv({ GEMINI_API_KEY: 'real-key-value', APP_URL: 'MY_APP_URL' });
    expect(withKey.hasGeminiApiKey).toBe(true);
    expect(withKey.appUrl).toBeUndefined();
  });

  it('throws ValidationError on invalid PORT or malformed APP_URL', () => {
    expect(() => validateServerEnv({ PORT: '99999' })).toThrow(ValidationError);
    expect(() => validateServerEnv({ PORT: 'not-a-number' })).toThrow(ValidationError);
    expect(() => validateServerEnv({ APP_URL: 'ftp://invalid.local' })).toThrow(ValidationError);
  });
});

describe('Zod runtime schemas and type guards', () => {
  it('validates Open-Meteo, Nominatim, Chat, and Grounded Context payloads', () => {
    expect(
      openMeteoAirQualitySchema.safeParse({
        timezone: 'Asia/Kolkata',
        current: { us_aqi: 220, pm2_5: 135.4, pm10: 190 },
        hourly: { time: ['2026-11-28T06:00'], us_aqi: [220], pm2_5: [135] },
      }).success
    ).toBe(true);

    expect(
      openMeteoGeocodingSchema.safeParse({
        results: [{ name: 'Delhi', latitude: 28.61, longitude: 77.2 }],
      }).success
    ).toBe(true);

    expect(nominatimReverseSchema.safeParse({ address: { city: 'Noida' } }).success).toBe(true);
    expect(chatApiResponseSchema.safeParse({ reply: 'Keep windows closed.' }).success).toBe(true);
    expect(chatApiResponseSchema.safeParse({ reply: '' }).success).toBe(false);
    expect(
      groundedLocalContextSchema.safeParse({
        summary: 'Winter inversion trapping PM2.5.',
      }).success
    ).toBe(true);

    expect(isPlainRecord({ a: 1 })).toBe(true);
    expect(isPlainRecord(null)).toBe(false);
    expect(isPlainRecord([])).toBe(false);

    expect(
      isChatMessageArray([
        { id: '1', role: 'user', text: 'Hi', timestamp: '2026-11-28T06:00:00Z' },
      ])
    ).toBe(true);
    expect(isChatMessageArray('not-array')).toBe(false);
    expect(isChatMessageArray([{ id: 123 }])).toBe(false);
  });
});

describe('i18n catalog lookup and English fallback', () => {
  it('resolves English and Hindi keys and safely falls back when missing', () => {
    expect(getCopy('en').brand).toBe('CleanBreath');
    expect(getCopy('hi').nav.plan).toBeTruthy();
    expect(getCopy('fr' as 'en').brand).toBe('CleanBreath');

    expect(translate('a11y.skipToMain', 'en')).toContain('Skip');
    expect(translate('a11y.skipToMain', 'hi')).toBeTruthy();
    expect(translate('nonexistent.deep.key', 'hi', 'Default Label')).toBe('Default Label');
    expect(translate('nonexistent.deep.key', 'en')).toBe('nonexistent.deep.key');
    expect(translate('brand', 'en')).toBe('CleanBreath');
  });
});
