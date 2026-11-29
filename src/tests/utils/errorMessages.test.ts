import { describe, expect, it } from 'vitest';

import { formatFriendlyApiError } from '@/utils/errorMessages';

describe('formatFriendlyApiError', () => {
  it('translates network, timeout, quota, blocked, and syntax errors into friendly messages', () => {
    const netMsg = formatFriendlyApiError(new TypeError('Failed to fetch'), 'aqi', 'en');
    expect(netMsg).toMatch(/enter your AQI manually/i);
    expect(netMsg).not.toMatch(/TypeError/i);

    const timeoutMsg = formatFriendlyApiError(new Error('The operation timed out'), 'plan', 'en');
    expect(timeoutMsg).toMatch(/timed out/i);

    const parseMsg = formatFriendlyApiError(
      new SyntaxError('Unexpected token < in JSON at position 0'),
      'chat',
      'en'
    );
    expect(parseMsg).toMatch(/could not reply right now/i);
    expect(parseMsg).not.toMatch(/Unexpected token/i);

    const hindiQuota = formatFriendlyApiError(new Error('429 RESOURCE_EXHAUSTED'), 'plan', 'hi');
    expect(hindiQuota).toMatch(/कोटा सीमा/);

    const blocked = formatFriendlyApiError(new Error('CONTENT_BLOCKED'), 'chat', 'en');
    expect(blocked).toMatch(/filtered for safety/i);

    const missingKey = formatFriendlyApiError(new Error('API_KEY_MISSING'), 'community', 'en');
    expect(missingKey).toMatch(/API access is not configured/i);
  });

  it('preserves clean server-provided messages and handles all contexts in EN and HI', () => {
    const clean = 'Please type a question before sending.';
    expect(formatFriendlyApiError(new Error(clean), 'chat', 'en')).toBe(clean);

    const contexts = ['aqi', 'plan', 'chat', 'community', 'search'] as const;
    const errors = [
      new TypeError('Failed to fetch'),
      new Error('The operation timed out'),
      new Error('429 RESOURCE_EXHAUSTED'),
      new Error('403 API_KEY_INVALID'),
      new Error('CONTENT_BLOCKED'),
      new Error('API_KEY_MISSING'),
      new SyntaxError('Unexpected token <'),
      null,
    ];

    for (const ctx of contexts) {
      for (const lang of ['en', 'hi'] as const) {
        for (const err of errors) {
          const msg = formatFriendlyApiError(err, ctx, lang);
          expect(msg.length).toBeGreaterThan(8);
          expect(msg).not.toContain('TypeError');
          expect(msg).not.toContain('Unexpected token');
        }
      }
    }
  });
});
