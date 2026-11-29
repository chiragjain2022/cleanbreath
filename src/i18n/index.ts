/**
 * @fileoverview Internationalisation barrel exporting English and Hindi catalogs,
 * strongly typed `getCopy`, and a nested dot-path `translate` helper with English fallback.
 */

import type { Language } from '../types/index.ts';
import en from './en.json';
import hi from './hi.json';

/** Strongly typed structure of the localized CleanBreath UI copy catalog. */
export type UiCopy = typeof en;

/** Bilingual dictionary bundle keyed by supported `Language`. */
export const UI_COPY: Record<Language, UiCopy> = {
  en,
  hi,
};

/**
 * Returns the localized UI copy dictionary for the active language, defaulting to English.
 *
 * @param language - Requested UI language (`'en'` or `'hi'`).
 * @returns Typed dictionary for the active language.
 */
export function getCopy(language: Language): UiCopy {
  return UI_COPY[language] ?? UI_COPY.en;
}

function resolveNestedPath(dictionary: unknown, dotPath: string): string | undefined {
  const segments = dotPath.split('.');
  let current: unknown = dictionary;

  for (const segment of segments) {
    if (typeof current !== 'object' || current === null || !(segment in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }

  return typeof current === 'string' && current.length > 0 ? current : undefined;
}

/**
 * Resolves a dot-delimited catalog key (e.g. `'a11y.errorBoundaryTitle'`) in the
 * requested language, automatically falling back to English and then to `fallbackText` or `key`.
 *
 * @param key - Dot-delimited catalog key.
 * @param language - Requested UI language.
 * @param fallbackText - Optional custom fallback when the key is missing from all catalogs.
 * @returns Localized string.
 */
export function translate(key: string, language: Language, fallbackText?: string): string {
  const localized = resolveNestedPath(UI_COPY[language], key);
  if (localized) {
    return localized;
  }
  const englishFallback = resolveNestedPath(UI_COPY.en, key);
  if (englishFallback) {
    return englishFallback;
  }
  return fallbackText ?? key;
}

export { en, hi };
