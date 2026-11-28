import { describe, expect, it } from 'vitest';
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

describe('cache helpers', () => {
  it('honors 10-minute TTL and allowStale fallback', () => {
    const storage = createMemoryStorage();
    const t0 = 1_700_000_000_000;
    writeCache('aqi_cache', '28.61,77.21', { usAqi: 250 }, t0, storage);

    const fresh = readCache<{ usAqi: number }>(
      'aqi_cache',
      '28.61,77.21',
      { now: t0 + CACHE_TTL_MS - 1000 },
      storage
    );
    expect(fresh).not.toBeNull();
    expect(fresh?.data.usAqi).toBe(250);
    expect(fresh?.isStale).toBe(false);

    const mismatch = readCache<{ usAqi: number }>(
      'aqi_cache',
      '19.08,72.88',
      { now: t0 + 1000 },
      storage
    );
    expect(mismatch).toBeNull();

    const expired = readCache<{ usAqi: number }>(
      'aqi_cache',
      '28.61,77.21',
      { now: t0 + CACHE_TTL_MS + 1000 },
      storage
    );
    expect(expired).toBeNull();

    const stale = readCache<{ usAqi: number }>(
      'aqi_cache',
      '28.61,77.21',
      { now: t0 + CACHE_TTL_MS + 1000, allowStale: true },
      storage
    );
    expect(stale?.data.usAqi).toBe(250);
    expect(stale?.isStale).toBe(true);

    const latest = readLatestCachedValue<{ usAqi: number }>('aqi_cache', storage);
    expect(latest?.data.usAqi).toBe(250);
  });

  it('handles QuotaExceededError, restricted storage, and corrupted JSON without throwing', () => {
    const failingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(() => writeCache('k', 'v', { ok: true }, Date.now(), failingStorage)).not.toThrow();
    expect(readCache('k', 'v', {}, failingStorage)).toBeNull();
    expect(readLatestCachedValue('k', failingStorage)).toBeNull();

    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem('corrupt', '{not-valid-json');
    expect(readCache('corrupt', 'k', {}, corruptStorage)).toBeNull();
    expect(readLatestCachedValue('corrupt', corruptStorage)).toBeNull();
  });

  it('rounds slight GPS drift and differentiates language & profile in cache keys', () => {
    expect(buildAqiCacheKey(28.6139, 77.209)).toBe('28.61,77.21');
    expect(buildAqiCacheKey(28.6141, 77.2091)).toBe('28.61,77.21');

    const keyEn = buildPlanCacheKey(DEMO_PROFILE, SAMPLE_AQI, 'en');
    const keyHi = buildPlanCacheKey(DEMO_PROFILE, SAMPLE_AQI, 'hi');
    expect(keyEn).not.toBe(keyHi);

    const modifiedProfile = {
      ...DEMO_PROFILE,
      household: {
        ...DEMO_PROFILE.household,
        hasAsthmaOrLungHeart: !DEMO_PROFILE.household.hasAsthmaOrLungHeart,
      },
    };
    expect(keyEn).not.toBe(buildPlanCacheKey(modifiedProfile, SAMPLE_AQI, 'en'));
  });
});
