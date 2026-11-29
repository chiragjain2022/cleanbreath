/**
 * @fileoverview Shared application preferences context (language, theme, accessibility
 * preferences, and online connectivity) with automatic `<html lang>` and theme syncing.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';

import { STORAGE_KEYS } from '@/constants';
import { useAccessibilityPrefs, useLocalStorage, useOnlineStatus } from '@/hooks';
import type { Language } from '@/types';

/** Theme palette modes supported across all CleanBreath views. */
export type ThemeMode = 'light' | 'dark';

/** Shared application preferences exposed through `CleanBreathContext`. */
export interface CleanBreathContextValue {
  readonly language: Language;
  readonly setLanguage: (language: Language) => void;
  readonly theme: ThemeMode;
  readonly setTheme: (theme: ThemeMode) => void;
  readonly toggleTheme: () => void;
  readonly largeText: boolean;
  readonly setLargeText: (next: boolean | ((previous: boolean) => boolean)) => void;
  readonly highContrast: boolean;
  readonly setHighContrast: (next: boolean | ((previous: boolean) => boolean)) => void;
  readonly isOnline: boolean;
}

const CleanBreathContext = createContext<CleanBreathContextValue | null>(null);

/** Props accepted by `CleanBreathProvider`. */
export interface CleanBreathProviderProps {
  readonly children: React.ReactNode;
  readonly initialLanguage?: Language;
  readonly initialTheme?: ThemeMode;
}

/**
 * Provides global UI language, dark/light theme, WCAG readability preferences,
 * and network connectivity state, while synchronizing `<html lang>` and `.dark`.
 *
 * @param props - Children and optional initial overrides for tests.
 * @returns Context provider wrapping the CleanBreath application tree.
 */
export function CleanBreathProvider({
  children,
  initialLanguage = 'en',
  initialTheme = 'light',
}: CleanBreathProviderProps): React.ReactElement {
  const [language, setLanguage] = useLocalStorage<Language>(STORAGE_KEYS.lang, initialLanguage);
  const [theme, setTheme] = useLocalStorage<ThemeMode>(STORAGE_KEYS.theme, initialTheme);
  const { largeText, setLargeText, highContrast, setHighContrast } = useAccessibilityPrefs();
  const isOnline = useOnlineStatus();

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback((): void => {
    setTheme((previous) => (previous === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  const contextValue = useMemo<CleanBreathContextValue>(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme,
      largeText,
      setLargeText,
      highContrast,
      setHighContrast,
      isOnline,
    }),
    [
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme,
      largeText,
      setLargeText,
      highContrast,
      setHighContrast,
      isOnline,
    ]
  );

  return (
    <CleanBreathContext.Provider value={contextValue}>{children}</CleanBreathContext.Provider>
  );
}

/**
 * Safe consumer hook for `CleanBreathContext`.
 * Throws an explicit error when invoked outside a `<CleanBreathProvider>`.
 *
 * @returns Strongly typed shared CleanBreath UI preferences.
 */
export function useCleanBreath(): CleanBreathContextValue {
  const context = useContext(CleanBreathContext);
  if (context === null) {
    throw new Error('useCleanBreath must be used within a CleanBreathProvider');
  }
  return context;
}
