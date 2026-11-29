/**
 * @fileoverview Custom hook coordinating live Open-Meteo AQI fetches, Gemini daily plan
 * generation, 10-minute client cache reuse, offline stale fallbacks, and AbortController cleanup.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { STORAGE_KEYS } from '@/constants';
import {
  createManualAirQuality,
  fetchLiveAirQuality,
  generateCleanBreathPlan,
  isRequestCancelled,
} from '@/services';
import type { AirQualityData, CleanBreathPlan, Language, UserProfile } from '@/types';
import {
  buildAqiCacheKey,
  buildPlanCacheKey,
  readCache,
  readLatestCachedValue,
  writeCache,
} from '@/utils/cache';

/** Return contract exposed by `useAirQualityAndPlan`. */
export interface UseAirQualityAndPlanResult {
  readonly airQuality: AirQualityData | null;
  readonly isAqiLoading: boolean;
  readonly aqiError: string | null;
  readonly plan: CleanBreathPlan | null;
  readonly isPlanLoading: boolean;
  readonly planError: string | null;
  readonly requestPlan: (
    targetProfile: UserProfile,
    targetAqi: AirQualityData,
    targetLang: Language,
    forceRefresh?: boolean
  ) => Promise<void>;
  readonly loadLiveAqiAndPlan: (
    targetProfile: UserProfile,
    targetLang: Language,
    forceRefresh?: boolean
  ) => Promise<void>;
  readonly applyManualAqi: (
    aqiValue: number,
    pm25Value: number | undefined,
    activeProfile: UserProfile | null,
    activeLanguage: Language
  ) => void;
  readonly resetAll: () => void;
}

function readOfflineFallbackPlan(cacheKey: string): CleanBreathPlan | undefined {
  return (
    readCache<CleanBreathPlan>(STORAGE_KEYS.cachedPlan, cacheKey, { allowStale: true })?.data ??
    readLatestCachedValue<CleanBreathPlan>(STORAGE_KEYS.cachedPlan)?.data
  );
}

function readOfflineFallbackAqi(cacheKey: string): AirQualityData | undefined {
  return (
    readCache<AirQualityData>(STORAGE_KEYS.cachedAqi, cacheKey, { allowStale: true })?.data ??
    readLatestCachedValue<AirQualityData>(STORAGE_KEYS.cachedAqi)?.data
  );
}

/**
 * Manages hyperlocal air quality and personalised AI action plan data lifecycles,
 * cancelling superseded requests cleanly on refresh or unmount.
 *
 * @param onPlanUpdated - Callback fired when a fresh AI plan succeeds (e.g. toast notification).
 * @returns Reactive AQI/plan state plus fetch, manual override, and reset handlers.
 */
export function useAirQualityAndPlan(
  onPlanUpdated?: (language: Language) => void
): UseAirQualityAndPlanResult {
  const [airQuality, setAirQuality] = useState<AirQualityData | null>(null);
  const [isAqiLoading, setIsAqiLoading] = useState(false);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [plan, setPlan] = useState<CleanBreathPlan | null>(null);
  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const aqiAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aqiAbortRef.current?.abort();
      planAbortRef.current?.abort();
    };
  }, []);

  const requestPlan = useCallback(
    async (
      targetProfile: UserProfile,
      targetAqi: AirQualityData,
      targetLang: Language,
      forceRefresh = false
    ): Promise<void> => {
      const cacheKey = buildPlanCacheKey(targetProfile, targetAqi, targetLang);

      if (!forceRefresh) {
        const cached = readCache<CleanBreathPlan>(STORAGE_KEYS.cachedPlan, cacheKey);
        if (cached) {
          setPlan(cached.data);
          setPlanError(null);
          setIsPlanLoading(false);
          return;
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const fallback = readOfflineFallbackPlan(cacheKey);
        if (fallback) {
          setPlan(fallback);
          setPlanError(null);
          setIsPlanLoading(false);
          return;
        }
      }

      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;

      setIsPlanLoading(true);
      setPlanError(null);
      try {
        const generated = await generateCleanBreathPlan(
          targetProfile,
          targetAqi,
          targetLang,
          controller.signal
        );
        if (controller.signal.aborted) {
          return;
        }
        setPlan(generated);
        writeCache(STORAGE_KEYS.cachedPlan, cacheKey, generated);
        onPlanUpdated?.(targetLang);
      } catch (caughtError: unknown) {
        if (isRequestCancelled(caughtError)) {
          return;
        }
        const staleFallback = readOfflineFallbackPlan(cacheKey);
        if (staleFallback) {
          setPlan((previous) => previous ?? staleFallback);
        }
        setPlanError(
          caughtError instanceof Error
            ? caughtError.message
            : targetLang === 'hi'
              ? 'अभी CleanBreath योजना तैयार नहीं हो सकी। कृपया फिर से कोशिश करें।'
              : 'Could not generate your CleanBreath plan right now.'
        );
      } finally {
        if (planAbortRef.current === controller) {
          setIsPlanLoading(false);
        }
      }
    },
    [onPlanUpdated]
  );

  const loadLiveAqiAndPlan = useCallback(
    async (targetProfile: UserProfile, targetLang: Language, forceRefresh = false): Promise<void> => {
      const aqiKey = buildAqiCacheKey(
        targetProfile.location.latitude,
        targetProfile.location.longitude
      );

      if (!forceRefresh) {
        const cachedAqi = readCache<AirQualityData>(STORAGE_KEYS.cachedAqi, aqiKey);
        if (cachedAqi) {
          setAirQuality(cachedAqi.data);
          setAqiError(null);
          setIsAqiLoading(false);
          await requestPlan(targetProfile, cachedAqi.data, targetLang, false);
          return;
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const offlineAqi = readOfflineFallbackAqi(aqiKey);
        if (offlineAqi) {
          setAirQuality(offlineAqi);
          setIsAqiLoading(false);
          setAqiError(null);
          await requestPlan(targetProfile, offlineAqi, targetLang, false);
          return;
        }
      }

      aqiAbortRef.current?.abort();
      const controller = new AbortController();
      aqiAbortRef.current = controller;

      setIsAqiLoading(true);
      setAqiError(null);
      try {
        const liveData = await fetchLiveAirQuality(
          targetProfile.location.latitude,
          targetProfile.location.longitude,
          targetLang,
          controller.signal
        );
        if (controller.signal.aborted) {
          return;
        }
        setAirQuality(liveData);
        writeCache(STORAGE_KEYS.cachedAqi, aqiKey, liveData);
        setIsAqiLoading(false);
        await requestPlan(targetProfile, liveData, targetLang, forceRefresh);
      } catch (caughtError: unknown) {
        if (isRequestCancelled(caughtError)) {
          return;
        }
        const staleAqi = readOfflineFallbackAqi(aqiKey);
        if (staleAqi) {
          setAirQuality((previous) => previous ?? staleAqi);
          const stalePlan = readLatestCachedValue<CleanBreathPlan>(STORAGE_KEYS.cachedPlan)?.data;
          if (stalePlan) {
            setPlan((previous) => previous ?? stalePlan);
          }
        }
        setIsAqiLoading(false);
        setAqiError(
          caughtError instanceof Error
            ? caughtError.message
            : targetLang === 'hi'
              ? 'Open-Meteo से लाइव वायु गुणवत्ता डेटा लोड नहीं हो सका।'
              : 'Failed to load live Open-Meteo air quality data.'
        );
      }
    },
    [requestPlan]
  );

  const applyManualAqi = useCallback(
    (
      aqiValue: number,
      pm25Value: number | undefined,
      activeProfile: UserProfile | null,
      activeLanguage: Language
    ): void => {
      const manual = createManualAirQuality(aqiValue, pm25Value);
      setAirQuality(manual);
      setAqiError(null);
      if (activeProfile) {
        const aqiKey = buildAqiCacheKey(
          activeProfile.location.latitude,
          activeProfile.location.longitude
        );
        writeCache(STORAGE_KEYS.cachedAqi, aqiKey, manual);
        void requestPlan(activeProfile, manual, activeLanguage, true);
      }
    },
    [requestPlan]
  );

  const resetAll = useCallback((): void => {
    aqiAbortRef.current?.abort();
    planAbortRef.current?.abort();
    setAirQuality(null);
    setAqiError(null);
    setPlan(null);
    setPlanError(null);
    setIsAqiLoading(false);
    setIsPlanLoading(false);
  }, []);

  return {
    airQuality,
    isAqiLoading,
    aqiError,
    plan,
    isPlanLoading,
    planError,
    requestPlan,
    loadLiveAqiAndPlan,
    applyManualAqi,
    resetAll,
  };
}
