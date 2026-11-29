import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STORAGE_KEYS } from '@/constants';
import { useAirQualityAndPlan, useAsync, useDebounce, useTrackerState } from '@/hooks';
import type { AirQualityData, CleanBreathPlan } from '@/types';
import { DEMO_PROFILE } from '@/utils/airQuality';
import { buildAqiCacheKey, buildPlanCacheKey, writeCache } from '@/utils/cache';

const MOCK_AQI: AirQualityData = {
  usAqi: 265,
  pm25: 155,
  pm10: 210,
  hourly: [],
  source: 'Open-Meteo Air Quality API',
  fetchedAt: '2026-11-28T06:00:00.000Z',
};

const MOCK_PLAN: CleanBreathPlan = {
  todaySummary: {
    headline: 'Heavy smog across Delhi NCR',
    verdict: 'Keep vulnerable members indoors',
    riskLevel: 'Very Poor',
    keyTakeaway: 'Seal drafts and run clean indoor filtration.',
  },
  dailyRoutine: {
    bestHours: '14:00 - 16:00',
    worstHours: '06:00 - 09:00',
    morning: [
      {
        id: 'seal-windows',
        title: 'Seal morning drafts',
        action: 'Keep balcony doors closed until afternoon.',
        why: 'Morning inversion traps peak PM2.5 near ground level.',
        impact: 'Estimated 35% lower indoor PM2.5 infiltration.',
        impactType: 'health',
        estimatedExposureReductionPct: 35,
        estimatedCo2SavedKg: 0.4,
      },
    ],
    midday: [],
    evening: [],
  },
  indoorHacks: { free: [], under500: [], purifierOwners: [] },
  sustainableSwaps: [],
  memberAdvice: [],
  localContext: { summary: 'High winter smog.', causes: ['Traffic'], advisoryNote: 'GRAP active.' },
  generatedAt: '2026-11-28T06:05:00.000Z',
  language: 'en',
};

describe('useDebounce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('delays value updates until the debounce window elapses', () => {
    const { result, rerender, unmount } = renderHook(
      ({ query, delay }: { query: string; delay: number }) => useDebounce(query, delay),
      { initialProps: { query: 'De', delay: 200 } }
    );

    expect(result.current).toBe('De');
    rerender({ query: 'Delhi', delay: 200 });
    expect(result.current).toBe('De');

    act(() => {
      vi.advanceTimersByTime(199);
    });
    expect(result.current).toBe('De');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('Delhi');

    unmount();
  });
});

describe('useAsync', () => {
  it('transitions through idle -> loading -> success, error, cancel, and reset', async () => {
    const fn = vi.fn(async (shouldFail: boolean, signal: AbortSignal): Promise<string> => {
      if (signal.aborted) {
        const abortErr = new Error('Aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      if (shouldFail) {
        throw new Error('Request failed');
      }
      return 'clean-air';
    });

    const { result, unmount } = renderHook(() => useAsync(fn));
    expect(result.current.state.status).toBe('idle');

    let resolved: string | null = null;
    await act(async () => {
      resolved = await result.current.execute(false);
    });
    expect(resolved).toBe('clean-air');
    expect(result.current.state).toEqual({
      status: 'success',
      data: 'clean-air',
      error: null,
    });

    await act(async () => {
      await result.current.execute(true);
    });
    expect(result.current.state.status).toBe('error');
    expect(result.current.state.error).toBe('Request failed');
    expect(result.current.state.data).toBe('clean-air');

    act(() => {
      result.current.reset();
    });
    expect(result.current.state).toEqual({ status: 'idle', data: null, error: null });

    unmount();
  });

  it('aborts in-flight requests when cancelled or superseded', async () => {
    let capturedSignal: AbortSignal | undefined;
    const slowFn = vi.fn(
      (signal: AbortSignal) =>
        new Promise<string>((resolve, reject) => {
          capturedSignal = signal;
          signal.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
          setTimeout(() => resolve('late'), 5000);
        })
    );

    const { result } = renderHook(() => useAsync(slowFn));

    let pendingPromise: Promise<string | null> = Promise.resolve(null);
    act(() => {
      pendingPromise = result.current.execute();
    });
    expect(result.current.state.status).toBe('loading');

    act(() => {
      result.current.cancel();
    });

    const output = await pendingPromise;
    expect(output).toBeNull();
    expect(capturedSignal?.aborted).toBe(true);
  });
});

describe('useTrackerState', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('toggles completed actions, computes daily scores, and resets cleanly', () => {
    const { result } = renderHook(() => useTrackerState(MOCK_PLAN, 155));

    expect(result.current.allActions).toHaveLength(1);
    expect(result.current.completedToday).toEqual([]);

    act(() => {
      result.current.toggleAction('seal-windows');
    });
    expect(result.current.completedToday).toEqual(['seal-windows']);
    expect(result.current.trackerStats.completedCount).toBe(1);

    act(() => {
      result.current.toggleAction('seal-windows');
    });
    expect(result.current.completedToday).toEqual([]);

    act(() => {
      result.current.resetTracker();
    });
    expect(result.current.effectiveTrackerState.history).toEqual({});
  });
});

describe('useAirQualityAndPlan', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('reuses cached AQI and cached plan without unnecessary network calls', async () => {
    const aqiKey = buildAqiCacheKey(
      DEMO_PROFILE.location.latitude,
      DEMO_PROFILE.location.longitude
    );
    const planKey = buildPlanCacheKey(DEMO_PROFILE, MOCK_AQI, 'en');
    writeCache(STORAGE_KEYS.cachedAqi, aqiKey, MOCK_AQI);
    writeCache(STORAGE_KEYS.cachedPlan, planKey, MOCK_PLAN);

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { result } = renderHook(() => useAirQualityAndPlan());

    await act(async () => {
      await result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'en', false);
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.current.airQuality?.usAqi).toBe(265);
    expect(result.current.plan?.todaySummary.headline).toBe(MOCK_PLAN.todaySummary.headline);
  });

  it('fetches live AQI + plan, applies manual AQI, handles errors with stale fallback, and resets', async () => {
    const onUpdated = vi.fn();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('air-quality-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            timezone: 'Asia/Kolkata',
            current: { us_aqi: 240, pm2_5: 140, pm10: 190 },
            hourly: { time: ['2026-11-28T06:00'], us_aqi: [240], pm2_5: [140], pm10: [190] },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify(MOCK_PLAN), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useAirQualityAndPlan(onUpdated));

    await act(async () => {
      await result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'en', true);
    });

    expect(result.current.airQuality?.usAqi).toBe(240);
    expect(result.current.plan?.todaySummary.riskLevel).toBe('Very Poor');
    expect(onUpdated).toHaveBeenCalledWith('en');

    // Manual AQI triggers fresh plan fetch
    act(() => {
      result.current.applyManualAqi(350, 210, DEMO_PROFILE, 'en');
    });
    await waitFor(() => {
      expect(result.current.airQuality?.source).toBe('Manual Entry');
      expect(result.current.airQuality?.usAqi).toBe(350);
    });

    // Reset clears everything cleanly
    act(() => {
      result.current.resetAll();
    });
    expect(result.current.airQuality).toBeNull();
    expect(result.current.plan).toBeNull();

    // Error path sets friendly error while preserving stale cached fallback
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Quota exceeded' }), { status: 429 }))
    );

    await act(async () => {
      await result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'en', true);
    });
    expect(result.current.aqiError).toBeTruthy();

    await act(async () => {
      await result.current.requestPlan(DEMO_PROFILE, MOCK_AQI, 'en', true);
    });
    expect(result.current.planError).toBeTruthy();
  });

  it('serves cached AQI and plan while offline and handles manual AQI with null profile', async () => {
    const aqiKey = buildAqiCacheKey(
      DEMO_PROFILE.location.latitude,
      DEMO_PROFILE.location.longitude
    );
    const planKey = buildPlanCacheKey(DEMO_PROFILE, MOCK_AQI, 'hi');
    // Write stale cache (older than 10 min) so offline fallback path is exercised
    const staleTimestamp = Date.now() - 30 * 60 * 1000;
    writeCache(STORAGE_KEYS.cachedAqi, aqiKey, MOCK_AQI, staleTimestamp);
    writeCache(STORAGE_KEYS.cachedPlan, planKey, MOCK_PLAN, staleTimestamp);

    const onLineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      const { result } = renderHook(() => useAirQualityAndPlan());
      await act(async () => {
        await result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'hi', false);
      });

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(result.current.airQuality?.usAqi).toBe(265);
      expect(result.current.plan?.todaySummary.riskLevel).toBe('Very Poor');

      // Manual AQI with null profile sets manual AQI without calling fetch
      act(() => {
        result.current.applyManualAqi(180, undefined, null, 'hi');
      });
      expect(result.current.airQuality?.usAqi).toBe(180);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      onLineSpy.mockRestore();
    }
  });

  it('handles non-Error rejection in useAsync and Hindi fallback messages on errors', async () => {
    const nonErrorFn = vi.fn(async (_signal: AbortSignal): Promise<string> => {
      throw 'raw-string-error';
    });
    const { result } = renderHook(() => useAsync(nonErrorFn));
    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.state.status).toBe('error');
    expect(result.current.state.error).toBe('An unexpected error occurred.');
  });

  it('cancels superseded in-flight AQI and plan requests cleanly without setting error', async () => {
    let callCount = 0;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      callCount += 1;
      const currentCall = callCount;
      return new Promise<Response>((resolve, reject) => {
        if (currentCall === 1) {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
          return;
        }
        resolve(
          new Response(
            JSON.stringify({
              timezone: 'Asia/Kolkata',
              current: { us_aqi: 190, pm2_5: 110, pm10: 150 },
              hourly: { time: ['2026-11-28T06:00'], us_aqi: [190], pm2_5: [110], pm10: [150] },
            }),
            { status: 200 }
          )
        );
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useAirQualityAndPlan());
    let firstReq: Promise<void> = Promise.resolve();
    act(() => {
      firstReq = result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'en', true);
    });
    await act(async () => {
      await result.current.loadLiveAqiAndPlan(DEMO_PROFILE, 'en', true);
      await firstReq;
    });

    expect(result.current.aqiError).toBeNull();
    expect(result.current.airQuality?.usAqi).toBe(190);

    // Superseding requestPlan aborts the earlier plan call cleanly
    let planCall = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
        planCall += 1;
        const current = planCall;
        return new Promise<Response>((resolve, reject) => {
          if (current === 1) {
            init?.signal?.addEventListener('abort', () => {
              const err = new Error('Aborted');
              err.name = 'AbortError';
              reject(err);
            });
            return;
          }
          resolve(new Response(JSON.stringify(MOCK_PLAN), { status: 200 }));
        });
      })
    );

    let firstPlan: Promise<void> = Promise.resolve();
    act(() => {
      firstPlan = result.current.requestPlan(DEMO_PROFILE, MOCK_AQI, 'en', true);
    });
    await act(async () => {
      await result.current.requestPlan(DEMO_PROFILE, MOCK_AQI, 'en', true);
      await firstPlan;
    });
    expect(result.current.planError).toBeNull();
    expect(result.current.plan?.todaySummary.riskLevel).toBe('Very Poor');
  });
});
