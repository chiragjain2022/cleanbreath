import en from '../i18n/en.json';
import hi from '../i18n/hi.json';
import type { Language } from '../types';

export type UiCopy = typeof en;

export const UI_COPY: Record<Language, UiCopy> = {
  en,
  hi,
};

/**
 * Returns the localized UI copy dictionary for the active language, defaulting to English.
 */
export function getCopy(lang: Language): UiCopy {
  return UI_COPY[lang] ?? UI_COPY.en;
}
