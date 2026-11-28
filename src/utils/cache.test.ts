import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAqiCacheKey,
  buildPlanCacheKey,
  CACHE_TTL_MS,
  readCache,
  readLatestCachedValue,
  writeCache,
} from './cache';
import { DEMO_PROFILE } from './airQuality';
import type { AirQualityData } from '../types';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const SAMPLE_AQI: AirQualityData = {
  usAqi: 243,
  pm25: 140,
  pm10: 190,
  hourly: [],
  source: 'Open-Meteo Air Quality API',
  fetchedAt: '2026-11-28T06:00:00.000Z',
};

test('writeCache and readCache honor 10-minute TTL and allowStale fallback', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;
  writeCache('aqi_cache', '28.61,77.21', { usAqi: 250 }, t0, storage);

  // Within 10 minutes -> fresh hit
  const fresh = readCache<{ usAqi: number }>(
    'aqi_cache',
    '28.61,77.21',
    { now: t0 + CACHE_TTL_MS - 1000 },
    storage
  );
  assert.ok(fresh);
  assert.equal(fresh.data.usAqi, 250);
  assert.equal(fresh.isStale, false);

  // Key mismatch -> miss
  const mismatch = readCache<{ usAqi: number }>(
    'aqi_cache',
    '19.08,72.88',
    { now: t0 + 1000 },
    storage
  );
  assert.equal(mismatch, null);

  // Past 10 minutes -> expired unless allowStale is true
  const expired = readCache<{ usAqi: number }>(
    'aqi_cache',
    '28.61,77.21',
    { now: t0 + CACHE_TTL_MS + 1000 },
    storage
  );
  assert.equal(expired, null);

  const stale = readCache<{ usAqi: number }>(
    'aqi_cache',
    '28.61,77.21',
    { now: t0 + CACHE_TTL_MS + 1000, allowStale: true },
    storage
  );
  assert.ok(stale);
  assert.equal(stale.data.usAqi, 250);
  assert.equal(stale.isStale, true);

  // readLatestCachedValue ignores key for offline recovery
  const latest = readLatestCachedValue<{ usAqi: number }>('aqi_cache', storage);
  assert.ok(latest);
  assert.equal(latest.data.usAqi, 250);
});

test('buildAqiCacheKey rounds slight GPS drift and buildPlanCacheKey differentiates language & profile', () => {
  assert.equal(buildAqiCacheKey(28.6139, 77.209), '28.61,77.21');
  assert.equal(buildAqiCacheKey(28.6141, 77.2091), '28.61,77.21');

  const keyEn = buildPlanCacheKey(DEMO_PROFILE, SAMPLE_AQI, 'en');
  const keyHi = buildPlanCacheKey(DEMO_PROFILE, SAMPLE_AQI, 'hi');
  assert.notEqual(keyEn, keyHi);

  const modifiedProfile = {
    ...DEMO_PROFILE,
    household: { ...DEMO_PROFILE.household, hasAsthmaOrLungHeart: !DEMO_PROFILE.household.hasAsthmaOrLungHeart },
  };
  assert.notEqual(keyEn, buildPlanCacheKey(modifiedProfile, SAMPLE_AQI, 'en'));
});
