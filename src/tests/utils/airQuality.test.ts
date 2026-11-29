import { describe, expect, it } from 'vitest';

import type { ActionItem, AirQualityData, CleanBreathPlan, HourlyForecastPoint } from '@/types';
import {
  calculateStreak,
  calculateTrackerStats,
  combineExposureReduction,
  DEMO_PROFILE,
  detectEmergencySymptoms,
  extractAllActions,
  findBestAndWorstWindows,
  formatPlanAsText,
  getAqiSeverity,
  getLast7Days,
  getTodayDateKey,
  localizeAirQualitySource,
  localizeRiskLevel,
} from '@/utils/airQuality';

describe('getAqiSeverity', () => {
  it('classifies every band boundary accurately (0, 50/51, 100/101, 200/201, 300/301, 500+)', () => {
    expect(getAqiSeverity(0).level).toBe('Good');
    expect(getAqiSeverity(50).level).toBe('Good');
    expect(getAqiSeverity(50).isEmergency).toBe(false);

    expect(getAqiSeverity(51).level).toBe('Moderate');
    expect(getAqiSeverity(100).level).toBe('Moderate');

    expect(getAqiSeverity(101).level).toBe('Poor');
    expect(getAqiSeverity(200).level).toBe('Poor');

    expect(getAqiSeverity(201).level).toBe('Very Poor');
    expect(getAqiSeverity(300).level).toBe('Very Poor');
    expect(getAqiSeverity(300).isEmergency).toBe(false);

    expect(getAqiSeverity(301).level).toBe('Severe');
    expect(getAqiSeverity(301).isEmergency).toBe(true);
    expect(getAqiSeverity(550).level).toBe('Severe');
    expect(getAqiSeverity(550).isEmergency).toBe(true);
  });

  it('handles NaN, negative, Infinity, and null-coerced values safely', () => {
    expect(getAqiSeverity(Number.NaN).level).toBe('Good');
    expect(getAqiSeverity(-25).level).toBe('Good');
    expect(getAqiSeverity(Number.POSITIVE_INFINITY).level).toBe('Good');
    expect(getAqiSeverity(null as unknown as number).level).toBe('Good');
  });
});

describe('localization helpers', () => {
  it('localizes risk levels and air quality sources in English and Hindi', () => {
    expect(localizeRiskLevel('Good', 'en')).toBe('Good');
    expect(localizeRiskLevel('Good', 'hi')).toBe('अच्छी हवा');
    expect(localizeRiskLevel('Moderate', 'hi')).toBe('मध्यम');
    expect(localizeRiskLevel('Poor', 'hi')).toBe('खराब');
    expect(localizeRiskLevel('Very Poor', 'hi')).toBe('बहुत खराब');
    expect(localizeRiskLevel('Severe', 'hi')).toBe('गंभीर स्मॉग');

    expect(localizeAirQualitySource('Manual Entry', 'en')).toBe('Manual Entry');
    expect(localizeAirQualitySource('Manual Entry', 'hi')).toBe('मैनुअल प्रविष्टि');
    expect(localizeAirQualitySource('Open-Meteo Air Quality API', 'en')).toBe(
      'Open-Meteo Air Quality API'
    );
    expect(localizeAirQualitySource('Open-Meteo Air Quality API', 'hi')).toBe(
      'Open-Meteo वायु गुणवत्ता API'
    );
  });
});

describe('detectEmergencySymptoms', () => {
  it('flags breathing difficulty and chest pain in English and Hindi', () => {
    expect(detectEmergencySymptoms('My toddler has breathing difficulty tonight')).toBe(true);
    expect(detectEmergencySymptoms('Grandpa is feeling chest pain and wheezing')).toBe(true);
    expect(detectEmergencySymptoms('मेरे पिता को सांस लेने में तकलीफ हो रही है')).toBe(true);
    expect(detectEmergencySymptoms('सीने में दर्द है क्या करें')).toBe(true);
    expect(detectEmergencySymptoms('What N95 mask size works for a 6 year old?')).toBe(false);
    expect(detectEmergencySymptoms('')).toBe(false);
    expect(detectEmergencySymptoms(null as unknown as string)).toBe(false);
  });
});

describe('combineExposureReduction', () => {
  it('applies diminishing returns, ignores NaN/negative inputs, and caps at 75%', () => {
    expect(combineExposureReduction([])).toBe(0);
    expect(combineExposureReduction([Number.NaN, -10])).toBe(0);

    const single = combineExposureReduction([40]);
    expect(single).toBeGreaterThanOrEqual(20);
    expect(single).toBeLessThanOrEqual(25);

    const stacked = combineExposureReduction([45, 45, 45, 45, 45, 45, 45, 45]);
    expect(stacked).toBeLessThanOrEqual(75);
    expect(stacked).toBeGreaterThanOrEqual(65);
  });
});

describe('calculateTrackerStats', () => {
  const actions: ActionItem[] = [
    {
      id: 'a1',
      title: 'Wear N95',
      action: 'Wear fitted N95 outdoors',
      why: 'Blocks fine particles',
      impact: 'Cuts outdoor PM2.5 exposure by ~40%',
      impactType: 'health',
      estimatedExposureReductionPct: 40,
      estimatedCo2SavedKg: 0,
    },
    {
      id: 'a2',
      title: 'Take Metro',
      action: 'Take metro instead of two-wheeler',
      why: 'Avoids tailpipe exhaust',
      impact: 'Saves ~1.4 kg CO2 per trip',
      impactType: 'both',
      estimatedExposureReductionPct: 20,
      estimatedCo2SavedKg: 1.4,
    },
  ];

  it('computes exposure reduction, CO2 savings, and preserves low/zero PM2.5 baselines', () => {
    const noneDone = calculateTrackerStats(actions, [], 200);
    expect(noneDone.completedCount).toBe(0);
    expect(noneDone.exposureReducedPct).toBe(0);
    expect(noneDone.currentPm25Exposure).toBe(200);
    expect(noneDone.co2AvoidedKg).toBe(0);

    const bothDone = calculateTrackerStats(actions, ['a1', 'a2'], 200);
    expect(bothDone.completedCount).toBe(2);
    expect(bothDone.co2AvoidedKg).toBe(1.4);
    expect(bothDone.exposureReducedPct).toBeGreaterThan(0);
    expect(bothDone.currentPm25Exposure).toBeLessThan(bothDone.baselinePm25Exposure);

    const zeroAir = calculateTrackerStats(actions, ['a1'], 0);
    expect(zeroAir.baselinePm25Exposure).toBe(0);
    expect(zeroAir.currentPm25Exposure).toBe(0);

    const cleanAir = calculateTrackerStats(actions, ['a1'], 6);
    expect(cleanAir.baselinePm25Exposure).toBe(6);
    expect(cleanAir.currentPm25Exposure).toBeLessThanOrEqual(6);

    const nanBaseline = calculateTrackerStats(actions, ['a1'], Number.NaN);
    expect(nanBaseline.baselinePm25Exposure).toBe(80);
  });
});

describe('calculateStreak & date helpers', () => {
  it('counts consecutive active days including yesterday grace period', () => {
    const history: Record<string, string[]> = {
      '2026-11-25': ['a1'],
      '2026-11-26': ['a1', 'a2'],
      '2026-11-27': ['a1'],
    };
    expect(calculateStreak(history, '2026-11-27')).toBe(3);

    const withoutToday: Record<string, string[]> = {
      '2026-11-25': ['a1'],
      '2026-11-26': ['a2'],
    };
    expect(calculateStreak(withoutToday, '2026-11-27')).toBe(2);

    const broken: Record<string, string[]> = {
      '2026-11-24': ['a1'],
    };
    expect(calculateStreak(broken, '2026-11-27')).toBe(0);
  });

  it('formats today key and localized last 7 days', () => {
    expect(getTodayDateKey(new Date(2026, 10, 5))).toBe('2026-11-05');

    const enDays = getLast7Days('2026-11-28', {}, 'en');
    const hiDays = getLast7Days('2026-11-28', {}, 'hi');
    expect(enDays).toHaveLength(7);
    expect(hiDays).toHaveLength(7);
    expect(enDays[6].dayShort).toBe('Sat');
    expect(hiDays[6].dayShort).toBe('शनि');
  });
});

describe('findBestAndWorstWindows', () => {
  it('selects lowest rolling 3-hour daytime window and highest AQI window', () => {
    const hourly: HourlyForecastPoint[] = [
      { time: '2026-11-27T06:00', hourLabel: '06:00', usAqi: 340, pm25: 250, pm10: 360 },
      { time: '2026-11-27T07:00', hourLabel: '07:00', usAqi: 360, pm25: 270, pm10: 390 },
      { time: '2026-11-27T08:00', hourLabel: '08:00', usAqi: 310, pm25: 220, pm10: 320 },
      { time: '2026-11-27T14:00', hourLabel: '14:00', usAqi: 180, pm25: 105, pm10: 170 },
      { time: '2026-11-27T15:00', hourLabel: '15:00', usAqi: 195, pm25: 115, pm10: 185 },
      { time: '2026-11-27T16:00', hourLabel: '16:00', usAqi: 210, pm25: 130, pm10: 200 },
    ];

    const windows = findBestAndWorstWindows(hourly);
    expect(windows.minAqi).toBe(180);
    expect(windows.maxAqi).toBe(360);
    expect(windows.bestStartIdx).toBe(3);
    expect(windows.bestEndIdx).toBe(5);
    expect(windows.bestWindow.startsWith('14:00')).toBe(true);
    expect(windows.worstWindow.startsWith('06:00')).toBe(true);
  });

  it('handles empty and single-point forecasts cleanly', () => {
    const empty = findBestAndWorstWindows([]);
    expect(empty.bestWindow).toBe('14:00 – 16:00');
    expect(empty.bestStartIdx).toBe(-1);

    const single = findBestAndWorstWindows([
      { time: '2026-11-27T02:00', hourLabel: '02:00', usAqi: 120, pm25: 55, pm10: 90 },
    ]);
    expect(single.bestWindow).toBe('02:00 – 04:00');
    expect(single.minAqi).toBe(120);
  });
});

describe('extractAllActions & formatPlanAsText', () => {
  const samplePlan: CleanBreathPlan = {
    generatedAt: '2026-11-28T06:00:00.000Z',
    language: 'en',
    todaySummary: {
      headline: 'Heavy winter smog today',
      verdict: 'Keep windows closed during morning peak.',
      riskLevel: 'Very Poor',
      keyTakeaway: 'Limit outdoor exposure during early morning inversion.',
    },
    localContext: {
      summary: 'Thermal inversion trapping PM2.5.',
      causes: ['Traffic', 'Inversion'],
      advisoryNote: 'Follow local GRAP guidelines.',
    },
    dailyRoutine: {
      bestHours: '14:00 – 16:00',
      worstHours: '06:00 – 09:00',
      morning: [
        {
          id: 'm1',
          title: 'Wear N95',
          action: 'Wear fitted N95 on commute',
          why: 'Blocks fine particles',
          impact: 'Estimated ~35% less PM2.5',
          impactType: 'health',
          estimatedExposureReductionPct: 35,
          estimatedCo2SavedKg: 0,
        },
      ],
      midday: [],
      evening: [],
    },
    indoorHacks: { free: [], under500: [], purifierOwners: [] },
    sustainableSwaps: [],
    memberAdvice: [
      {
        memberGroup: 'Children',
        riskNote: 'Developing lungs are more sensitive to fine particulate matter.',
        advice: [
          {
            id: 'm1', // duplicate ID should be deduplicated
            title: 'Duplicate',
            action: 'Dup',
            why: 'Dup',
            impact: 'Dup',
            impactType: 'health',
            estimatedExposureReductionPct: 5,
            estimatedCo2SavedKg: 0,
          },
          {
            id: 'c1',
            title: 'Indoor play',
            action: 'Move evening play indoors',
            why: 'Protects developing lungs',
            impact: 'Estimated ~25% less evening exposure',
            impactType: 'health',
            estimatedExposureReductionPct: 25,
            estimatedCo2SavedKg: 0,
          },
        ],
      },
    ],
  };

  const sampleAqi: AirQualityData = {
    usAqi: 245,
    pm25: 140,
    pm10: 195,
    hourly: [],
    source: 'Open-Meteo Air Quality API',
    fetchedAt: '2026-11-28T06:00:00.000Z',
    timezone: 'Asia/Kolkata',
  };

  it('deduplicates extracted actions and handles null plans', () => {
    expect(extractAllActions(null)).toEqual([]);
    const actions = extractAllActions(samplePlan);
    expect(actions.map((a) => a.id)).toEqual(['m1', 'c1']);
  });

  it('formats a shareable plain-text plan in English and Hindi', () => {
    const enText = formatPlanAsText(samplePlan, DEMO_PROFILE, sampleAqi, 'en');
    expect(enText).toContain('CleanBreath Daily Air Quality Plan');
    expect(enText).toContain('AQI: 245 (Very Poor)');
    expect(enText).toContain('Disclaimer: Not medical advice');

    const hiText = formatPlanAsText(samplePlan, DEMO_PROFILE, sampleAqi, 'hi');
    expect(hiText).toContain('CleanBreath दैनिक वायु गुणवत्ता योजना');
    expect(hiText).toContain('अस्वीकरण');
  });
});
