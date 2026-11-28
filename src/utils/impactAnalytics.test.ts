import { describe, expect, it } from 'vitest';
import {
  buildExposureComparisonData,
  buildWeeklyScoreSeries,
  calculateCommunityMultiplier,
  calculateExposureSources,
  computeDailyScore,
} from './impactAnalytics';
import { DEMO_PROFILE, type TrackerStats } from './airQuality';
import type { AirQualityData, TrackerState, UserProfile } from '../types';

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

    const cookingDemo = slices.find((s) => s.key === 'cooking')!;
    const cookingBiomass = biomassSlices.find((s) => s.key === 'cooking')!;
    const trafficDemo = slices.find((s) => s.key === 'traffic')!;
    const trafficWfh = biomassSlices.find((s) => s.key === 'traffic')!;

    expect(cookingBiomass.percentage).toBeGreaterThan(cookingDemo.percentage);
    expect(trafficDemo.percentage).toBeGreaterThan(trafficWfh.percentage);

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
});
