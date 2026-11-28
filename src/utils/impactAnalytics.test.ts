import test from 'node:test';
import assert from 'node:assert/strict';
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

test('calculateExposureSources returns 4 sources summing to 100% and responds to lifestyle profile', () => {
  const slices = calculateExposureSources(DEMO_PROFILE, SAMPLE_AQI, 'en');
  assert.equal(slices.length, 4);
  const sum = slices.reduce((acc, s) => acc + s.percentage, 0);
  assert.equal(sum, 100);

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
  const biomassSlices = calculateExposureSources(biomassProfile, SAMPLE_AQI, 'en');
  const biomassSum = biomassSlices.reduce((acc, s) => acc + s.percentage, 0);
  assert.equal(biomassSum, 100);

  const cookingDemo = slices.find((s) => s.key === 'cooking')!;
  const cookingBiomass = biomassSlices.find((s) => s.key === 'cooking')!;
  const trafficDemo = slices.find((s) => s.key === 'traffic')!;
  const trafficWfh = biomassSlices.find((s) => s.key === 'traffic')!;

  assert.ok(cookingBiomass.percentage > cookingDemo.percentage);
  assert.ok(trafficDemo.percentage > trafficWfh.percentage);
});

test('buildExposureComparisonData produces ordered baseline, current, and full-plan PM2.5 bars', () => {
  const bars = buildExposureComparisonData(SAMPLE_STATS, 140, 'en');
  assert.equal(bars.length, 3);
  assert.equal(bars[0].pm25, 140);
  assert.equal(bars[1].pm25, 87);
  assert.equal(bars[2].pm25, 45);
  assert.ok(bars[0].pm25 > bars[1].pm25 && bars[1].pm25 > bars[2].pm25);
});

test('calculateCommunityMultiplier scales household CO2 and PM2.5 savings accurately to 100 families', () => {
  const todayImpact = calculateCommunityMultiplier(SAMPLE_STATS, DEMO_PROFILE, 140, 'today', 100);
  assert.equal(todayImpact.families, 100);
  assert.equal(todayImpact.basis, 'today');
  assert.equal(todayImpact.dailyCo2Kg, 180);
  assert.equal(todayImpact.monthlyCo2Kg, 5400);
  assert.ok(todayImpact.dailyPm25Kg > 0.1 && todayImpact.dailyPm25Kg < 1);
  assert.ok(todayImpact.monthlyPm25Kg > todayImpact.dailyPm25Kg * 25);

  const fullPlanImpact = calculateCommunityMultiplier(SAMPLE_STATS, DEMO_PROFILE, 140, 'fullPlan', 100);
  assert.equal(fullPlanImpact.dailyCo2Kg, 340);
  assert.ok(fullPlanImpact.monthlyPm25Kg > todayImpact.monthlyPm25Kg);
});

test('computeDailyScore and buildWeeklyScoreSeries read stored localStorage scores and live today score', () => {
  const score = computeDailyScore(38, 1.8);
  assert.equal(score, 49);
  assert.equal(computeDailyScore(75, 10), 100);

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
  assert.equal(series.length, 7);
  assert.equal(series[6].dateKey, '2026-11-28');
  assert.equal(series[6].score, 49);
  assert.equal(series[6].isToday, true);
  assert.equal(series.find((d) => d.dateKey === '2026-11-26')?.score, 62);
  assert.equal(series.find((d) => d.dateKey === '2026-11-24')?.score, 36);
});
