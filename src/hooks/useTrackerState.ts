/**
 * @fileoverview Custom hook managing daily habit check-ins, computed CleanBreath scores,
 * and safe `localStorage` persistence without cascading state effects.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import { STORAGE_KEYS } from '@/constants';
import type { ActionItem, CleanBreathPlan, TrackerState } from '@/types';
import {
  calculateTrackerStats,
  extractAllActions,
  getTodayDateKey,
  type TrackerStats,
} from '@/utils/airQuality';
import { computeDailyScore } from '@/utils/impactAnalytics';

import { safeReadLocalStorage, safeWriteLocalStorage } from './useLocalStorage';

/** Return contract exposed by `useTrackerState`. */
export interface UseTrackerStateResult {
  readonly allActions: ActionItem[];
  readonly completedToday: string[];
  readonly trackerStats: TrackerStats;
  readonly effectiveTrackerState: TrackerState;
  readonly toggleAction: (actionId: string) => void;
  readonly resetTracker: () => void;
}

/**
 * Manages persisted daily completed actions and derives today's exposure reduction,
 * CO₂ avoidance, and 0–100 CleanBreath daily score.
 *
 * @param plan - Active daily action plan (or `null` while loading).
 * @param currentPm25 - Current PM2.5 reading used for µg/m³ savings estimates.
 * @returns Derived stats, completed IDs, effective persisted tracker state, and toggle handler.
 */
export function useTrackerState(
  plan: CleanBreathPlan | null,
  currentPm25 = 90
): UseTrackerStateResult {
  const [trackerState, setTrackerState] = useState<TrackerState>(() => {
    const saved = safeReadLocalStorage<TrackerState | null>(STORAGE_KEYS.tracker, null);
    return saved && saved.history ? saved : { history: {} };
  });

  const allActions = useMemo(() => extractAllActions(plan), [plan]);
  const todayKey = getTodayDateKey();
  const completedToday = useMemo(
    () => trackerState.history[todayKey] ?? [],
    [trackerState.history, todayKey]
  );

  const trackerStats = useMemo(
    () => calculateTrackerStats(allActions, completedToday, currentPm25),
    [allActions, completedToday, currentPm25]
  );

  const effectiveTrackerState = useMemo<TrackerState>(() => {
    if (allActions.length === 0) {
      return trackerState;
    }
    const nextScore = computeDailyScore(
      trackerStats.exposureReducedPct,
      trackerStats.co2AvoidedKg
    );
    if ((trackerState.dailyScores?.[todayKey] ?? -1) === nextScore) {
      return trackerState;
    }
    return {
      ...trackerState,
      dailyScores: {
        ...(trackerState.dailyScores ?? {}),
        [todayKey]: nextScore,
      },
    };
  }, [
    allActions.length,
    todayKey,
    trackerState,
    trackerStats.exposureReducedPct,
    trackerStats.co2AvoidedKg,
  ]);

  useEffect(() => {
    safeWriteLocalStorage(STORAGE_KEYS.tracker, effectiveTrackerState);
  }, [effectiveTrackerState]);

  const toggleAction = useCallback((actionId: string): void => {
    const dateKey = getTodayDateKey();
    setTrackerState((previous) => {
      const currentList = previous.history[dateKey] ?? [];
      const isCompleted = currentList.includes(actionId);
      const nextList = isCompleted
        ? currentList.filter((id) => id !== actionId)
        : [...currentList, actionId];
      return {
        ...previous,
        history: {
          ...previous.history,
          [dateKey]: nextList,
        },
      };
    });
  }, []);

  const resetTracker = useCallback((): void => {
    setTrackerState({ history: {} });
  }, []);

  return {
    allActions,
    completedToday,
    trackerStats,
    effectiveTrackerState,
    toggleAction,
    resetTracker,
  };
}
