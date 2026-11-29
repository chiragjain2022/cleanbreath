/**
 * @fileoverview Sticky glass application header with location badge, bilingual switcher,
 * circular-reveal theme toggle, mobile profile button, and AQI refresh action.
 */

import { MapPin, Moon, RefreshCw, SlidersHorizontal, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import React, { type MouseEvent } from 'react';

import { CleanBreathLogoMark } from '@/components/ui';
import { getCopy } from '@/i18n';
import type { AirQualityData, Language, UserProfile } from '@/types';
import { getAqiSeverity } from '@/utils/airQuality';
import { cn } from '@/utils/cn';

/** Props accepted by `AppHeader`. */
export interface AppHeaderProps {
  readonly profile: UserProfile;
  readonly airQuality: AirQualityData | null;
  readonly language: Language;
  readonly isDarkMode: boolean;
  readonly isAqiLoading: boolean;
  readonly onLanguageChange: (language: Language) => void;
  readonly onToggleDarkMode: (event?: MouseEvent<HTMLButtonElement>) => void;
  readonly onEditProfile: () => void;
  readonly onRefreshAqi: () => void;
}

/**
 * Persistent top application bar displaying location provenance and global actions.
 */
export function AppHeader({
  profile,
  airQuality,
  language,
  isDarkMode,
  isAqiLoading,
  onLanguageChange,
  onToggleDarkMode,
  onEditProfile,
  onRefreshAqi,
}: AppHeaderProps): React.ReactElement {
  const copy = getCopy(language);
  const severity = getAqiSeverity(airQuality?.usAqi ?? 80);

  return (
    <header className="no-print sticky top-0 z-30 h-14 lg:h-16 px-3 sm:px-6 lg:px-8 cb-glass-strong border-b cb-divider flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="lg:hidden flex items-center gap-2 shrink-0">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-sm">
            <CleanBreathLogoMark className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </div>
          <span className="font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            {copy.brand}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 min-w-0">
          <span
            className="lg:hidden text-slate-300 dark:text-white/20 shrink-0"
            aria-hidden="true"
          >
            /
          </span>
          <MapPin
            className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
            {profile.location.name}
          </span>
          {airQuality && (
            <span
              className={cn(
                'hidden lg:inline-flex items-center gap-1.5 rounded-full bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 text-xs font-semibold font-mono-tabular whitespace-nowrap',
                severity.textClass
              )}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: severity.accentHex }}
                aria-hidden="true"
              />
              <span>
                AQI {Math.round(airQuality.usAqi)} ·{' '}
                {language === 'hi' ? severity.labelHi : severity.labelEn}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div
          role="group"
          aria-label={copy.a11y.languageSwitcher}
          className="cb-glass-subtle inline-flex rounded-full p-0.5"
        >
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            aria-pressed={language === 'en'}
            className={cn(
              'min-h-[36px] min-w-[34px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-bold transition-all',
              language === 'en'
                ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('hi')}
            aria-pressed={language === 'hi'}
            className={cn(
              'min-h-[36px] min-w-[34px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-full text-[11px] sm:text-xs font-bold transition-all',
              language === 'hi'
                ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            हिं
          </button>
        </div>

        <motion.button
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={onToggleDarkMode}
          aria-pressed={isDarkMode}
          aria-label={isDarkMode ? copy.a11y.switchToLight : copy.a11y.switchToDark}
          className="cb-glass-subtle min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-amber-300 hover:bg-white/80 dark:hover:bg-white/15 transition-colors"
        >
          {isDarkMode ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </motion.button>

        <button
          type="button"
          onClick={onEditProfile}
          aria-label={copy.controls.editProfile}
          className="lg:hidden cb-glass-subtle min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={onRefreshAqi}
          disabled={isAqiLoading}
          aria-label={copy.controls.refreshAqi}
          className="min-h-[40px] min-w-[40px] sm:min-h-[44px] px-2.5 sm:px-4 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_-6px_rgba(52,211,153,0.55)] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5 shrink-0', isAqiLoading && 'animate-spin')}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{copy.controls.refreshAqi}</span>
        </motion.button>
      </div>
    </header>
  );
}
