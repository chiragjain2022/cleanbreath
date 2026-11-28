import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../constants';

/**
 * Manages persisted WCAG readability preferences (Large Text and High-Contrast Mode)
 * and reflects them on the root documentElement classList.
 */
export function useAccessibilityPrefs() {
  const [largeText, setLargeText] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem(STORAGE_KEYS.largeText) === 'true'
        : false;
    } catch {
      return false;
    }
  });

  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem(STORAGE_KEYS.highContrast) === 'true'
        : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
    try {
      window.localStorage.setItem(STORAGE_KEYS.largeText, String(largeText));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [largeText]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    try {
      window.localStorage.setItem(STORAGE_KEYS.highContrast, String(highContrast));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [highContrast]);

  return {
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
  };
}
