/**
 * @fileoverview Manages persisted WCAG readability preferences (Large Text and High-Contrast Mode)
 * and synchronises them onto the root `<html>` element's class list.
 */

import { useEffect } from 'react';

import { STORAGE_KEYS } from '@/constants';

import { useLocalStorage } from './useLocalStorage';

/** Contract returned by `useAccessibilityPrefs`. */
export interface AccessibilityPrefsState {
  readonly largeText: boolean;
  readonly setLargeText: (next: boolean | ((previous: boolean) => boolean)) => void;
  readonly highContrast: boolean;
  readonly setHighContrast: (next: boolean | ((previous: boolean) => boolean)) => void;
}

/**
 * Persists and applies Large Text (`large-text`) and High Contrast (`high-contrast`)
 * document preferences for WCAG 2.2 AA accessibility support.
 *
 * @returns Readability preference flags and their state setters.
 */
export function useAccessibilityPrefs(): AccessibilityPrefsState {
  const [largeText, setLargeText] = useLocalStorage<boolean>(STORAGE_KEYS.largeText, false);
  const [highContrast, setHighContrast] = useLocalStorage<boolean>(
    STORAGE_KEYS.highContrast,
    false
  );

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
  }, [largeText]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  return {
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
  };
}
