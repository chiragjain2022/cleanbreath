import type { AirQualityData, Language, UserProfile } from '../types';

export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const STORAGE_KEYS = {
  profile: 'cleanbreath_profile_v1',
  tracker: 'cleanbreath_tracker_v1',
  lang: 'cleanbreath_lang_v1',
  theme: 'cleanbreath_theme_v1',
  largeText: 'cleanbreath_large_text_v1',
  cachedAqi: 'cleanbreath_aqi_cache_v1',
  cachedPlan: 'cleanbreath_plan_cache_v1',
  cachedChat: 'cleanbreath_chat_v1',
  cachedCommunity: 'cleanbreath_community_v1',
  onboardingDraft: 'cleanbreath_onboarding_draft_v1',
} as const;

export interface CacheEnvelope<T> {
  key: string;
  cachedAt: number;
  data: T;
}

export function buildAqiCacheKey(latitude: number, longitude: number): string {
  // Round to ~1km precision so slight GPS drift reuses the 10-minute cache
  return `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
}

export function buildPlanCacheKey(
  profile: UserProfile,
  airQuality: AirQualityData,
  language: Language
): string {
  const aqiBucket = Math.round((airQuality.usAqi ?? 0) / 5) * 5;
  const h = profile.household;
  const l = profile.lifestyle;
  return [
    language,
    profile.location.name.trim().toLowerCase(),
    profile.location.latitude.toFixed(2),
    profile.location.longitude.toFixed(2),
    airQuality.source,
    aqiBucket,
    h.adults,
    h.infantsToddlers,
    h.children,
    h.teens,
    h.elderly,
    h.hasAsthmaOrLungHeart ? 1 : 0,
    h.hasPregnancy ? 1 : 0,
    h.hasPets ? 1 : 0,
    l.commuteMode,
    l.cookingFuel,
    l.heatingMethod,
    l.homeType,
    l.hasPurifier ? 1 : 0,
  ].join('|');
}

export function readCache<T>(
  storageKey: string,
  expectedKey: string,
  options: { allowStale?: boolean; now?: number } = {},
  storage?: Pick<Storage, 'getItem'> | null
): { data: T; cachedAt: number; isStale: boolean } | null {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return null;

  try {
    const raw = store.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || parsed.key !== expectedKey || !parsed.data) {
      return null;
    }
    const now = options.now ?? Date.now();
    const age = now - Number(parsed.cachedAt || 0);
    const isStale = !Number.isFinite(age) || age < 0 || age > CACHE_TTL_MS;
    if (isStale && !options.allowStale) {
      return null;
    }
    return {
      data: parsed.data,
      cachedAt: parsed.cachedAt,
      isStale,
    };
  } catch {
    return null;
  }
}

export function readLatestCachedValue<T>(
  storageKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): { data: T; cachedAt: number; key: string } | null {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return null;

  try {
    const raw = store.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
    return {
      data: parsed.data,
      cachedAt: parsed.cachedAt,
      key: parsed.key,
    };
  } catch {
    return null;
  }
}

export function writeCache<T>(
  storageKey: string,
  cacheKey: string,
  data: T,
  now = Date.now(),
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;

  try {
    const payload: CacheEnvelope<T> = {
      key: cacheKey,
      cachedAt: now,
      data,
    };
    store.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function clearAllCleanBreathStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore restricted storage exceptions
  }
}
