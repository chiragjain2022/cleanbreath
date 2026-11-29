/**
 * @fileoverview Client-side TTL cache utilities for live AQI and AI plan responses,
 * backed by browser storage with graceful structured logging on storage errors.
 */

import { CACHE_TTL_MS, STORAGE_KEYS } from '../constants/index.ts';
import type { AirQualityData, Language, UserProfile } from '../types/index.ts';
import { logger } from './logger.ts';

export { CACHE_TTL_MS, STORAGE_KEYS };

/** Serialised envelope written into browser storage for TTL cache entries. */
export interface CacheEnvelope<T> {
  key: string;
  cachedAt: number;
  data: T;
}

/**
 * Builds a ~1 km precision cache key so minor GPS jitter reuses the 10-minute AQI cache.
 *
 * @param latitude - WGS84 latitude.
 * @param longitude - WGS84 longitude.
 * @returns Rounded coordinate cache key.
 */
export function buildAqiCacheKey(latitude: number, longitude: number): string {
  return `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
}

/**
 * Builds a deterministic cache key incorporating household traits, AQI bucket, and language.
 *
 * @param profile - Saved household profile.
 * @param airQuality - Active air quality reading.
 * @param language - Requested plan language.
 * @returns Pipe-delimited cache identifier.
 */
export function buildPlanCacheKey(
  profile: UserProfile,
  airQuality: AirQualityData,
  language: Language
): string {
  const aqiBucket = Math.round((airQuality.usAqi ?? 0) / 5) * 5;
  const household = profile.household;
  const lifestyle = profile.lifestyle;
  return [
    language,
    profile.location.name.trim().toLowerCase(),
    profile.location.latitude.toFixed(2),
    profile.location.longitude.toFixed(2),
    airQuality.source,
    aqiBucket,
    household.adults,
    household.infantsToddlers,
    household.children,
    household.teens,
    household.elderly,
    household.hasAsthmaOrLungHeart ? 1 : 0,
    household.hasPregnancy ? 1 : 0,
    household.hasPets ? 1 : 0,
    lifestyle.commuteMode,
    lifestyle.cookingFuel,
    lifestyle.heatingMethod,
    lifestyle.homeType,
    lifestyle.hasPurifier ? 1 : 0,
  ].join('|');
}

/**
 * Reads a cached entry when its key matches and its age is within `CACHE_TTL_MS`
 * (or regardless of age when `allowStale` is enabled for offline fallback).
 *
 * @param storageKey - Top-level storage slot name.
 * @param expectedKey - Logical cache key to verify against.
 * @param options - Optional stale allowance and injected clock timestamp.
 * @param storage - Optional `Storage` adapter for deterministic testing.
 * @returns Cached data, timestamp, and staleness flag, or `null`.
 */
export function readCache<T>(
  storageKey: string,
  expectedKey: string,
  options: { allowStale?: boolean; now?: number } = {},
  storage?: Pick<Storage, 'getItem'> | null
): { data: T; cachedAt: number; isStale: boolean } | null {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) {
    return null;
  }

  try {
    const rawValue = store.getItem(storageKey);
    if (!rawValue) {
      return null;
    }
    const parsed = JSON.parse(rawValue) as CacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || parsed.key !== expectedKey || !parsed.data) {
      return null;
    }
    const currentTime = options.now ?? Date.now();
    const ageMs = currentTime - Number(parsed.cachedAt || 0);
    const isStale = !Number.isFinite(ageMs) || ageMs < 0 || ageMs > CACHE_TTL_MS;
    if (isStale && !options.allowStale) {
      return null;
    }
    return {
      data: parsed.data,
      cachedAt: parsed.cachedAt,
      isStale,
    };
  } catch (readError: unknown) {
    logger.warn('cache', 'Failed to read TTL cache entry', {
      storageKey,
      reason: readError instanceof Error ? readError.message : String(readError),
    });
    return null;
  }
}

/**
 * Reads the most recent cached payload in a slot regardless of logical key or TTL,
 * used as an offline fallback when live fetches fail.
 *
 * @param storageKey - Top-level storage slot name.
 * @param storage - Optional `Storage` adapter.
 * @returns Latest cached envelope or `null`.
 */
export function readLatestCachedValue<T>(
  storageKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): { data: T; cachedAt: number; key: string } | null {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) {
    return null;
  }

  try {
    const rawValue = store.getItem(storageKey);
    if (!rawValue) {
      return null;
    }
    const parsed = JSON.parse(rawValue) as CacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data) {
      return null;
    }
    return {
      data: parsed.data,
      cachedAt: parsed.cachedAt,
      key: parsed.key,
    };
  } catch (readError: unknown) {
    logger.warn('cache', 'Failed to read latest cached value', {
      storageKey,
      reason: readError instanceof Error ? readError.message : String(readError),
    });
    return null;
  }
}

/**
 * Writes a timestamped cache envelope into browser storage.
 *
 * @param storageKey - Top-level storage slot name.
 * @param cacheKey - Logical cache key.
 * @param data - Serializable payload to cache.
 * @param now - Optional timestamp override.
 * @param storage - Optional `Storage` adapter.
 */
export function writeCache<T>(
  storageKey: string,
  cacheKey: string,
  data: T,
  now: number = Date.now(),
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) {
    return;
  }

  try {
    const payload: CacheEnvelope<T> = {
      key: cacheKey,
      cachedAt: now,
      data,
    };
    store.setItem(storageKey, JSON.stringify(payload));
  } catch (writeError: unknown) {
    logger.warn('cache', 'Failed to persist cache entry', {
      storageKey,
      reason: writeError instanceof Error ? writeError.message : String(writeError),
    });
  }
}

/**
 * Removes all CleanBreath keys from both `localStorage` and `sessionStorage`.
 */
export function clearAllCleanBreathStorage(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch (clearError: unknown) {
    logger.warn('cache', 'Failed to clear CleanBreath browser storage', {
      reason: clearError instanceof Error ? clearError.message : String(clearError),
    });
  }
}
