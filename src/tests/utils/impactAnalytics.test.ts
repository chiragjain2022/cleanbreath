import { describe, expect, it } from 'vitest';

import type { AirQualityData, TrackerState, UserProfile } from '@/types';
import { DEMO_PROFILE, type TrackerStats } from '@/utils/airQuality';
import {
  buildExposureComparisonData,
  buildWeeklyScoreSeries,
  calculateCommunityMultiplier,
  calculateExposureSources,
  computeDailyScore,
  estimateBaselineSwapCo2Kg,
} from '@/utils/impactAnalytics';

const SAMPLE_AQI: AirQualityData = {
  usAqi: 245,
  pm25: 140,
  pm10: 185,
  hourly: [],
  source: 'Open-Meteo Air Quality API',
  fetchedAt: '2026-11-28T06:00:00.000Z',
};

const SAMPLE_STATS: TrackerStats = {
  completedCount: 4,
  totalCount: 12,
  exposureReducedPct: 38,
  potentialExposureReducedPct: 68,
  co2AvoidedKg: 1.8,
  potentialCo2AvoidedKg: 3.4,
  baselinePm25Exposure: 140,
  currentPm25Exposure: 87,
  potentialPm25Exposure: 45,
};

describe('impactAnalytics', () => {
  it('returns 4 exposure sources summing to 100% and responds to lifestyle profile', () => {
    const slices = calculateExposureSources(DEMO_PROFILE, SAMPLE_AQI, 'en');
    expect(slices).toHaveLength(4);
    expect(slices.reduce((acc, s) => acc + s.percentage, 0)).toBe(100);

    const biomassProfile: UserProfile = {
      ...DEMO_PROFILE,
      lifestyle: {
        ...DEMO_PROFILE.lifestyle,
        commuteMode: 'wfh',
        cookingFuel: 'wood_biomass',
        heatingMethod: 'wood_coal',
        hasPurifier: true,
      },
    };
    const biomassSlices = calculateExposureSources(biomassProfile, SAMPLE_AQI, 'hi');
    expect(biomassSlices.reduce((acc, s) => acc + s.percentage, 0)).toBe(100);

    const cookingDemo = slices.find((slice) => slice.key === 'cooking');
    const cookingBiomass = biomassSlices.find((slice) => slice.key === 'cooking');
    const trafficDemo = slices.find((slice) => slice.key === 'traffic');
    const trafficWfh = biomassSlices.find((slice) => slice.key === 'traffic');

    expect(cookingDemo).toBeDefined();
    expect(cookingBiomass).toBeDefined();
    expect(trafficDemo).toBeDefined();
    expect(trafficWfh).toBeDefined();
    expect(cookingBiomass?.percentage).toBeGreaterThan(cookingDemo?.percentage ?? 100);
    expect(trafficDemo?.percentage).toBeGreaterThan(trafficWfh?.percentage ?? 100);

    // Works when AQI is null
    const noAqiSlices = calculateExposureSources(DEMO_PROFILE, null, 'en');
    expect(noAqiSlices.reduce((acc, s) => acc + s.percentage, 0)).toBe(100);
  });

  it('produces ordered baseline, current, and full-plan PM2.5 bars', () => {
    const bars = buildExposureComparisonData(SAMPLE_STATS, 140, 'en');
    expect(bars).toHaveLength(3);
    expect(bars[0].pm25).toBe(140);
    expect(bars[1].pm25).toBe(87);
    expect(bars[2].pm25).toBe(45);
    expect(bars[0].pm25).toBeGreaterThan(bars[1].pm25);
    expect(bars[1].pm25).toBeGreaterThan(bars[2].pm25);

    const hiBars = buildExposureComparisonData(SAMPLE_STATS, 140, 'hi');
    expect(hiBars[0].label).toContain('योजना');
  });

  it('scales household CO2 and PM2.5 savings accurately to 100 families', () => {
    const todayImpact = calculateCommunityMultiplier(SAMPLE_STATS, DEMO_PROFILE, 140, 'today', 100);
    expect(todayImpact.families).toBe(100);
    expect(todayImpact.basis).toBe('today');
    expect(todayImpact.dailyCo2Kg).toBe(180);
    expect(todayImpact.monthlyCo2Kg).toBe(5400);
    expect(todayImpact.dailyPm25Kg).toBeGreaterThan(0.1);
    expect(todayImpact.monthlyPm25Kg).toBeGreaterThan(todayImpact.dailyPm25Kg * 25);

    const fullPlanImpact = calculateCommunityMultiplier(
      SAMPLE_STATS,
      DEMO_PROFILE,
      140,
      'fullPlan',
      100
    );
    expect(fullPlanImpact.dailyCo2Kg).toBe(340);
    expect(fullPlanImpact.monthlyPm25Kg).toBeGreaterThan(todayImpact.monthlyPm25Kg);
  });

  it('computes daily scores and weekly series from localStorage scores and live today score', () => {
    const score = computeDailyScore(38, 1.8);
    expect(score).toBe(49);
    expect(computeDailyScore(75, 10)).toBe(100);
    expect(computeDailyScore(0, 0)).toBe(0);

    const trackerState: TrackerState = {
      history: {
        '2026-11-24': ['a', 'b', 'c'],
        '2026-11-26': ['a', 'b'],
        '2026-11-28': ['a', 'b', 'c', 'd'],
      },
      dailyScores: {
        '2026-11-26': 62,
      },
    };

    const series = buildWeeklyScoreSeries('2026-11-28', trackerState, score);
    expect(series).toHaveLength(7);
    expect(series[6].dateKey).toBe('2026-11-28');
    expect(series[6].score).toBe(49);
    expect(series[6].isToday).toBe(true);
    expect(series.find((d) => d.dateKey === '2026-11-26')?.score).toBe(62);
    expect(series.find((d) => d.dateKey === '2026-11-24')?.score).toBe(36);
  });

  it('estimates baseline swap CO2 and handles zero-action stats and non-finite baselines safely', () => {
    const emptyStats: TrackerStats = {
      completedCount: 0,
      totalCount: 0,
      exposureReducedPct: 0,
      potentialExposureReducedPct: 0,
      co2AvoidedKg: 0,
      potentialCo2AvoidedKg: 0,
      baselinePm25Exposure: 0,
      currentPm25Exposure: 0,
      potentialPm25Exposure: 0,
    };

    const fallbackBars = buildExposureComparisonData(emptyStats, Number.NaN, 'en');
    expect(fallbackBars[0].pm25).toBe(90);
    expect(fallbackBars[2].reductionPct).toBe(45);

    const zeroCo2Multiplier = calculateCommunityMultiplier(
      emptyStats,
      DEMO_PROFILE,
      120,
      'fullPlan',
      50
    );
    expect(zeroCo2Multiplier.dailyCo2Kg).toBeGreaterThan(0);

    const zeroTodayMultiplier = calculateCommunityMultiplier(
      emptyStats,
      DEMO_PROFILE,
      120,
      'today',
      100
    );
    expect(zeroTodayMultiplier.basis).toBe('fullPlan');
    expect(zeroTodayMultiplier.dailyCo2Kg).toBeGreaterThan(0);

    const modes: Array<UserProfile['lifestyle']> = [
      { ...DEMO_PROFILE.lifestyle, commuteMode: 'car', cookingFuel: 'induction', heatingMethod: 'ac_heat', homeType: 'independent_house' },
      { ...DEMO_PROFILE.lifestyle, commuteMode: 'metro_bus', cookingFuel: 'lpg_png', heatingMethod: 'electric_oil', homeType: 'poorly_sealed' },
      { ...DEMO_PROFILE.lifestyle, commuteMode: 'walk_cycle', cookingFuel: 'wood_biomass', heatingMethod: 'gas_kerosene', homeType: 'apartment' },
      { ...DEMO_PROFILE.lifestyle, commuteMode: 'two_wheeler', cookingFuel: 'lpg_png', heatingMethod: 'none', homeType: 'apartment' },
    ];
    for (const lifestyle of modes) {
      const profile = { ...DEMO_PROFILE, lifestyle };
      const slices = calculateExposureSources(profile, SAMPLE_AQI, 'en');
      expect(slices.reduce((sum, item) => sum + item.percentage, 0)).toBe(100);
      expect(estimateBaselineSwapCo2Kg(profile)).toBeGreaterThan(0);
    }
  });
});
