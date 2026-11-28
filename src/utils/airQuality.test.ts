import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStreak,
  calculateTrackerStats,
  combineExposureReduction,
  detectEmergencySymptoms,
  findBestAndWorstWindows,
  getAqiSeverity,
  getLast7Days,
} from './airQuality';
import type { ActionItem, HourlyForecastPoint } from '../types';

test('getAqiSeverity classifies AQI ranges and emergency threshold accurately', () => {
  assert.equal(getAqiSeverity(0).level, 'Good');
  assert.equal(getAqiSeverity(35).level, 'Good');
  assert.equal(getAqiSeverity(35).isEmergency, false);

  assert.equal(getAqiSeverity(85).level, 'Moderate');
  assert.equal(getAqiSeverity(155).level, 'Poor');
  assert.equal(getAqiSeverity(265).level, 'Very Poor');
  assert.equal(getAqiSeverity(300).isEmergency, false);

  assert.equal(getAqiSeverity(301).level, 'Severe');
  assert.equal(getAqiSeverity(301).isEmergency, true);
  assert.equal(getAqiSeverity(550).isEmergency, true);
});

test('detectEmergencySymptoms flags breathing difficulty and chest pain in English and Hindi', () => {
  assert.equal(detectEmergencySymptoms('My toddler has breathing difficulty tonight'), true);
  assert.equal(detectEmergencySymptoms('Grandpa is feeling chest pain and wheezing'), true);
  assert.equal(detectEmergencySymptoms('मेरे पिता को सांस लेने में तकलीफ हो रही है'), true);
  assert.equal(detectEmergencySymptoms('सीने में दर्द है क्या करें'), true);
  assert.equal(detectEmergencySymptoms('What N95 mask size works for a 6 year old?'), false);
});

test('combineExposureReduction applies diminishing returns and caps at 75%', () => {
  assert.equal(combineExposureReduction([]), 0);
  const single = combineExposureReduction([40]);
  assert.ok(single >= 20 && single <= 25, `expected ~22%, got ${single}`);

  const stacked = combineExposureReduction([45, 45, 45, 45, 45, 45, 45, 45]);
  assert.ok(stacked <= 75, `expected cap <= 75%, got ${stacked}`);
  assert.ok(stacked >= 65, `expected substantial protection, got ${stacked}`);
});

test('calculateTrackerStats computes exposure reduction, CO2 savings, and preserves low/zero PM2.5 baselines', () => {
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

  const noneDone = calculateTrackerStats(actions, [], 200);
  assert.equal(noneDone.completedCount, 0);
  assert.equal(noneDone.exposureReducedPct, 0);
  assert.equal(noneDone.currentPm25Exposure, 200);
  assert.equal(noneDone.co2AvoidedKg, 0);

  const bothDone = calculateTrackerStats(actions, ['a1', 'a2'], 200);
  assert.equal(bothDone.completedCount, 2);
  assert.equal(bothDone.co2AvoidedKg, 1.4);
  assert.ok(bothDone.exposureReducedPct > 0);
  assert.ok(bothDone.currentPm25Exposure < bothDone.baselinePm25Exposure);

  // Clean-air days (PM2.5 = 0 or 6) should not be inflated to an artificial floor
  const zeroAir = calculateTrackerStats(actions, ['a1'], 0);
  assert.equal(zeroAir.baselinePm25Exposure, 0);
  assert.equal(zeroAir.currentPm25Exposure, 0);

  const cleanAir = calculateTrackerStats(actions, ['a1'], 6);
  assert.equal(cleanAir.baselinePm25Exposure, 6);
  assert.ok(cleanAir.currentPm25Exposure <= 6);
});

test('calculateStreak counts consecutive active days including yesterday grace period', () => {
  const history: Record<string, string[]> = {
    '2026-11-25': ['a1'],
    '2026-11-26': ['a1', 'a2'],
    '2026-11-27': ['a1'],
  };
  assert.equal(calculateStreak(history, '2026-11-27'), 3);

  const withoutToday: Record<string, string[]> = {
    '2026-11-25': ['a1'],
    '2026-11-26': ['a2'],
  };
  assert.equal(calculateStreak(withoutToday, '2026-11-27'), 2);

  const broken: Record<string, string[]> = {
    '2026-11-24': ['a1'],
  };
  assert.equal(calculateStreak(broken, '2026-11-27'), 0);
});

test('findBestAndWorstWindows selects lowest rolling 3-hour window and highest AQI window', () => {
  const hourly: HourlyForecastPoint[] = [
    { time: '2026-11-27T06:00', hourLabel: '06:00', usAqi: 340, pm25: 250, pm10: 360 },
    { time: '2026-11-27T07:00', hourLabel: '07:00', usAqi: 360, pm25: 270, pm10: 390 },
    { time: '2026-11-27T08:00', hourLabel: '08:00', usAqi: 310, pm25: 220, pm10: 320 },
    { time: '2026-11-27T14:00', hourLabel: '14:00', usAqi: 180, pm25: 105, pm10: 170 },
    { time: '2026-11-27T15:00', hourLabel: '15:00', usAqi: 195, pm25: 115, pm10: 185 },
    { time: '2026-11-27T16:00', hourLabel: '16:00', usAqi: 210, pm25: 130, pm10: 200 },
  ];

  const windows = findBestAndWorstWindows(hourly);
  assert.equal(windows.minAqi, 180);
  assert.equal(windows.maxAqi, 360);
  assert.equal(windows.bestStartIdx, 3);
  assert.equal(windows.bestEndIdx, 5);
  assert.ok(windows.bestWindow.startsWith('14:00'));
  assert.ok(windows.worstWindow.startsWith('06:00'));
});

test('getLast7Days returns localized English and Hindi weekday labels', () => {
  const enDays = getLast7Days('2026-11-28', {}, 'en');
  const hiDays = getLast7Days('2026-11-28', {}, 'hi');
  assert.equal(enDays.length, 7);
  assert.equal(hiDays.length, 7);
  assert.equal(enDays[6].dayShort, 'Sat');
  assert.equal(hiDays[6].dayShort, 'शनि');
});
