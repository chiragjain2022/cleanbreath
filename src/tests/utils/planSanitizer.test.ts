import { describe, expect, it } from 'vitest';

import type { AirQualityData } from '@/types';
import {
  ensureChatSafetyLine,
  isBlockedGeminiResponse,
  normalizeActionItem,
  normalizeCleanBreathPlan,
  normalizeCommunityPlan,
  parseJsonLenient,
  sanitizeUserInput,
} from '@/utils/planSanitizer';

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

describe('planSanitizer', () => {
  it('strips control characters and clamps maxLength in sanitizeUserInput', () => {
    const dirty = '  Hello\u0000\u0007 world\t\twith   spaces  ';
    expect(sanitizeUserInput(dirty, 50)).toBe('Hello world with spaces');
    expect(sanitizeUserInput('abcdefghij', 5)).toBe('abcde');
    expect(sanitizeUserInput(null, 50)).toBe('');
    expect(sanitizeUserInput('line1\n\nline2', 50, true)).toBe('line1\n\nline2');
  });

  it('detects promptFeedback.blockReason and SAFETY finishReason', () => {
    expect(isBlockedGeminiResponse({ promptFeedback: { blockReason: 'SAFETY' } })).toBe(true);
    expect(
      isBlockedGeminiResponse({ candidates: [{ finishReason: 'PROHIBITED_CONTENT' }] })
    ).toBe(true);
    expect(isBlockedGeminiResponse({ candidates: [{ finishReason: 'STOP' }] })).toBe(false);
    expect(isBlockedGeminiResponse(null)).toBe(false);
  });

  it('handles plain JSON, markdown fences, prose-wrapped JSON, empty and invalid text', () => {
    expect(parseJsonLenient('{"ok": true}')).toEqual({ ok: true });
    expect(parseJsonLenient('```json\n{"ok": 1}\n```')).toEqual({ ok: 1 });
    expect(
      parseJsonLenient('Sure, here is JSON:\n{"plan": "ready"}\nHope this helps!')
    ).toEqual({ plan: 'ready' });
    expect(parseJsonLenient('not valid json at all')).toBeNull();
    expect(parseJsonLenient('')).toBeNull();
    expect(parseJsonLenient('[1, 2, 3]')).toBeNull();
  });

  it('provides safe defaults when action, why, or impact are missing', () => {
    const itemEn = normalizeActionItem({ title: 'Seal drafts' }, 'indoor-1', 'en', 'indoor');
    expect(itemEn.id).toBe('indoor-1');
    expect(itemEn.title).toBe('Seal drafts');
    expect(itemEn.action).not.toContain('undefined');
    expect(itemEn.why).not.toContain('undefined');
    expect(itemEn.impact).not.toContain('undefined');
    expect(itemEn.estimatedExposureReductionPct).toBe(10);

    const itemHi = normalizeActionItem({}, 'indoor-2', 'hi', 'indoor');
    expect(itemHi.title).toContain('दैनिक');
    expect(itemHi.action).toContain('N95');
    expect(itemHi.impact).toContain('अनुमानित');
  });

  it('fills safe fallbacks, deduplicates IDs, filters unsafe URLs, and enforces AQI riskLevel', () => {
    const malformedRaw = {
      todaySummary: {
        headline: '',
        riskLevel: 'Good',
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
    expect(plan.todaySummary.riskLevel).toBe('Severe');
    expect(plan.todaySummary.headline).toContain('315');
    expect(plan.dailyRoutine.morning).toHaveLength(2);
    expect(plan.dailyRoutine.morning[0].id).not.toBe(plan.dailyRoutine.morning[1].id);
    expect(plan.dailyRoutine.morning[1].action.length).toBeGreaterThan(5);
    expect(plan.localContext.sources).toHaveLength(1);
    expect(plan.localContext.sources?.[0].uri).toBe('https://cpcb.nic.in/aqi');

    // Populated memberAdvice and localContext causes in EN & HI
    const populatedPlan = normalizeCleanBreathPlan(
      {
        todaySummary: {
          headline: 'Severe winter inversion',
          verdict: 'Keep children indoors today',
          keyTakeaway: 'Run wet mopping and N95 outdoors',
        },
        memberAdvice: [
          {
            memberGroup: 'School Children',
            riskNote: 'Higher breathing rate outdoors',
            advice: [{ id: 'kid-1', title: 'Indoor play', action: 'Move recess inside', why: 'Peak PM2.5', impact: '30% less exposure' }],
          },
          {
            advice: [{ title: 'Fallback group' }],
          },
        ],
        localContext: {
          summary: 'Calm winds trapping dust',
          causes: ['Vehicle exhaust', '', 'Construction dust'],
          advisoryNote: 'GRAP Stage III active',
          groundedWithSearch: true,
        },
        generatedAt: '2026-11-28T07:00:00.000Z',
      },
      SAMPLE_AQI,
      'en'
    );
    expect(populatedPlan.memberAdvice).toHaveLength(2);
    expect(populatedPlan.memberAdvice[1].memberGroup).toBe('Household Group 2');
    expect(populatedPlan.localContext.causes).toEqual(['Vehicle exhaust', 'Construction dust']);
    expect(populatedPlan.generatedAt).toBe('2026-11-28T07:00:00.000Z');

    // Empty / null Gemini payload still yields a valid non-crashing plan in Hindi
    const emptyPlan = normalizeCleanBreathPlan(
      {
        memberAdvice: [{ advice: [{ title: 'बच्चे' }] }],
      },
      SAMPLE_AQI,
      'hi'
    );
    expect(emptyPlan.todaySummary.riskLevel).toBe('Severe');
    expect(emptyPlan.memberAdvice[0].memberGroup).toContain('परिवार समूह');
    expect(emptyPlan.dailyRoutine.bestHours).toBeTruthy();
  });

  it('normalizes empty and populated community plans safely in English and Hindi', () => {
    const planEn = normalizeCommunityPlan(
      {
        pillars: [
          {
            title: 'Zero Leaf Burning',
            leadAction: 'Compost dry leaves inside the society',
            howToStart: 'Issue RWA circular to gardening staff',
            estimatedImpact: 'Cuts local smoke spikes by 40%',
            budgetLevel: 'Free',
          },
          {},
        ],
        sevenDayRollout: ['Day 1: Brief security guards', '', 'Day 2: Install wet-mopping schedule'],
      },
      'rwa',
      'Gurugram',
      'en'
    );
    expect(planEn.title).toContain('Gurugram');
    expect(planEn.pillars).toHaveLength(2);
    expect(planEn.pillars[1].title).toBe('Community Pillar 2');
    expect(planEn.sevenDayRollout).toHaveLength(2);
    expect(planEn.shareableNotice.length).toBeGreaterThan(20);

    const planHi = normalizeCommunityPlan({ pillars: [{}] }, 'school', 'नोएडा', 'hi');
    expect(planHi.title).toContain('नोएडा');
    expect(planHi.pillars[0].title).toContain('समुदाय स्तंभ');
    expect(planHi.shareableNotice).toContain('कचरा');
  });

  it('appends doctor safety line for health queries without duplicating it', () => {
    const healthReply = ensureChatSafetyLine(
      'Keep windows shut and use a damp cloth mop.',
      'My child has a cough and asthma today, what should I do?',
      'en'
    );
    expect(healthReply).toMatch(/See a doctor if/i);

    const alreadyIncluded = ensureChatSafetyLine(
      'Stay indoors. See a doctor if symptoms worsen.',
      'My elder has a cough',
      'en'
    );
    expect(alreadyIncluded.match(/See a doctor if/gi) ?? []).toHaveLength(1);

    const hiHealthReply = ensureChatSafetyLine(
      'आज बाहर न निकलें और खिड़कियां बंद रखें।',
      'मेरे बच्चे को खांसी है',
      'hi'
    );
    expect(hiHealthReply).toMatch(/डॉक्टर को कब दिखाएं/);

    const nonHealthReply = ensureChatSafetyLine(
      'Wet mopping traps dust better than dry sweeping.',
      'How can I clean dust without a purifier?',
      'en'
    );
    expect(nonHealthReply).not.toMatch(/See a doctor if/i);
  });
});
