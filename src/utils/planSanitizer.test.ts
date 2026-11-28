import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureChatSafetyLine,
  isBlockedGeminiResponse,
  normalizeActionItem,
  normalizeCleanBreathPlan,
  normalizeCommunityPlan,
  parseJsonLenient,
  sanitizeUserInput,
} from './planSanitizer';
import type { AirQualityData } from '../types';

const SAMPLE_AQI: AirQualityData = {
  usAqi: 315,
  pm25: 215,
  pm10: 310,
  hourly: [
    { time: '2026-11-28T07:00', hourLabel: '07:00', usAqi: 340, pm25: 240, pm10: 350 },
    { time: '2026-11-28T14:00', hourLabel: '14:00', usAqi: 220, pm25: 135, pm10: 210 },
  ],
  source: 'Open-Meteo Air Quality API',
  fetchedAt: '2026-11-28T06:00:00.000Z',
  timezone: 'Asia/Kolkata',
};

test('sanitizeUserInput strips control characters and clamps maxLength', () => {
  const dirty = '  Hello\u0000\u0007 world\t\twith   spaces  ';
  assert.equal(sanitizeUserInput(dirty, 50), 'Hello world with spaces');
  assert.equal(sanitizeUserInput('abcdefghij', 5), 'abcde');
  assert.equal(sanitizeUserInput(null, 50), '');
});

test('isBlockedGeminiResponse detects promptFeedback.blockReason and SAFETY finishReason', () => {
  assert.equal(isBlockedGeminiResponse({ promptFeedback: { blockReason: 'SAFETY' } }), true);
  assert.equal(
    isBlockedGeminiResponse({ candidates: [{ finishReason: 'PROHIBITED_CONTENT' }] }),
    true
  );
  assert.equal(isBlockedGeminiResponse({ candidates: [{ finishReason: 'STOP' }] }), false);
  assert.equal(isBlockedGeminiResponse(null), false);
});

test('parseJsonLenient handles plain JSON, markdown fences, prose-wrapped JSON, and invalid text', () => {
  assert.deepEqual(parseJsonLenient('{"ok": true}'), { ok: true });
  assert.deepEqual(parseJsonLenient('```json\n{"ok": 1}\n```'), { ok: 1 });
  assert.deepEqual(parseJsonLenient('Sure, here is JSON:\n{"plan": "ready"}\nHope this helps!'), {
    plan: 'ready',
  });
  assert.equal(parseJsonLenient('not valid json at all'), null);
  assert.equal(parseJsonLenient('[1, 2, 3]'), null);
});

test('normalizeActionItem provides safe defaults when action, why, or impact are missing', () => {
  const itemEn = normalizeActionItem({ title: 'Seal drafts' }, 'indoor-1', 'en', 'indoor');
  assert.equal(itemEn.id, 'indoor-1');
  assert.equal(itemEn.title, 'Seal drafts');
  assert.ok(itemEn.action.length > 10 && !itemEn.action.includes('undefined'));
  assert.ok(itemEn.why.length > 10 && !itemEn.why.includes('undefined'));
  assert.ok(itemEn.impact.length > 10 && !itemEn.impact.includes('undefined'));
  assert.equal(itemEn.estimatedExposureReductionPct, 10);

  const itemHi = normalizeActionItem({}, 'indoor-2', 'hi', 'indoor');
  assert.ok(itemHi.title.includes('दैनिक'));
  assert.ok(itemHi.action.includes('N95'));
  assert.ok(itemHi.impact.includes('अनुमानित'));
});

test('normalizeCleanBreathPlan fills safe fallbacks, deduplicates IDs, filters unsafe URLs, and enforces AQI riskLevel', () => {
  const malformedRaw = {
    todaySummary: {
      headline: '',
      riskLevel: 'Good', // intentionally contradictory to AQI 315
    },
    dailyRoutine: {
      morning: [
        { id: 'dup', title: 'Action 1', action: 'Do 1', why: 'Why 1', impact: 'Est 10%' },
        { id: 'dup', title: 'Action 2', action: '', why: null, impact: undefined },
      ],
    },
    localContext: {
      sources: [
        { title: 'Safe CPCB', uri: 'https://cpcb.nic.in/aqi' },
        { title: 'Bad JS', uri: 'javascript:alert(1)' },
        { title: 'Safe CPCB dup', uri: 'https://cpcb.nic.in/aqi' },
      ],
      groundedWithSearch: true,
    },
  };

  const plan = normalizeCleanBreathPlan(malformedRaw, SAMPLE_AQI, 'en');
  // Must enforce Severe to match measured AQI 315
  assert.equal(plan.todaySummary.riskLevel, 'Severe');
  assert.ok(plan.todaySummary.headline.includes('315'));
  assert.equal(plan.dailyRoutine.morning.length, 2);
  assert.notEqual(plan.dailyRoutine.morning[0].id, plan.dailyRoutine.morning[1].id);
  assert.ok(plan.dailyRoutine.morning[1].action.length > 5);
  assert.equal(plan.localContext.sources?.length, 1);
  assert.equal(plan.localContext.sources?.[0].uri, 'https://cpcb.nic.in/aqi');
});

test('normalizeCommunityPlan handles empty input safely in both languages', () => {
  const planEn = normalizeCommunityPlan({}, 'rwa', 'Gurugram', 'en');
  assert.ok(planEn.title.includes('Gurugram'));
  assert.ok(planEn.shareableNotice.length > 20);

  const planHi = normalizeCommunityPlan({}, 'school', 'नोएडा', 'hi');
  assert.ok(planHi.title.includes('नोएडा'));
  assert.ok(planHi.shareableNotice.includes('कचरा'));
});

test('ensureChatSafetyLine appends doctor advice for health queries without duplicating it', () => {
  const healthReply = ensureChatSafetyLine(
    'Keep windows shut and use a damp cloth mop.',
    'My child has a cough and asthma today, what should I do?',
    'en'
  );
  assert.match(healthReply, /See a doctor if/i);

  const alreadyIncluded = ensureChatSafetyLine(
    'Stay indoors. See a doctor if symptoms worsen.',
    'My elder has a cough',
    'en'
  );
  assert.equal((alreadyIncluded.match(/See a doctor if/gi) ?? []).length, 1);

  const hiHealthReply = ensureChatSafetyLine(
    'आज बाहर न निकलें और खिड़कियां बंद रखें।',
    'मेरे बच्चे को खांसी है',
    'hi'
  );
  assert.match(hiHealthReply, /डॉक्टर को कब दिखाएं/);

  const nonHealthReply = ensureChatSafetyLine(
    'Wet mopping traps dust better than dry sweeping.',
    'How can I clean dust without a purifier?',
    'en'
  );
  assert.doesNotMatch(nonHealthReply, /See a doctor if/i);
});
