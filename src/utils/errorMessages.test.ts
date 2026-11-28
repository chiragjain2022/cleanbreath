import test from 'node:test';
import assert from 'node:assert/strict';
import { formatFriendlyApiError } from './errorMessages';

test('formatFriendlyApiError translates network, timeout, and syntax errors into friendly messages', () => {
  const netMsg = formatFriendlyApiError(new TypeError('Failed to fetch'), 'aqi', 'en');
  assert.match(netMsg, /enter your AQI manually/i);
  assert.doesNotMatch(netMsg, /TypeError/i);

  const timeoutErr = new Error('The operation timed out');
  const timeoutMsg = formatFriendlyApiError(timeoutErr, 'plan', 'en');
  assert.match(timeoutMsg, /timed out/i);

  const htmlParseErr = new SyntaxError('Unexpected token < in JSON at position 0');
  const parseMsg = formatFriendlyApiError(htmlParseErr, 'chat', 'en');
  assert.match(parseMsg, /could not reply right now/i);
  assert.doesNotMatch(parseMsg, /Unexpected token/i);

  const hindiQuota = formatFriendlyApiError(new Error('429 RESOURCE_EXHAUSTED'), 'plan', 'hi');
  assert.match(hindiQuota, /कोटा सीमा/);
});

test('formatFriendlyApiError preserves clean server-provided messages', () => {
  const clean = 'Please type a question before sending.';
  assert.equal(formatFriendlyApiError(new Error(clean), 'chat', 'en'), clean);
});
