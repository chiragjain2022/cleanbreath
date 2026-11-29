/**
 * @fileoverview Collapsible desktop glass sidebar housing primary navigation,
 * active household summary, and WCAG readability controls.
 */

import {
  BookOpen,
  Contrast,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Type as TypeIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import React from 'react';

import { CleanBreathLogoMark } from '@/components/ui';
import { getCopy } from '@/i18n';
import type { Language, TabId, UserProfile } from '@/types';
import { cn } from '@/utils/cn';
import { formatHouseholdSummary } from '@/utils/profileValidation';

import type { NavItemDescriptor } from './navItems';

/** Props accepted by `AppSidebar`. */
export interface AppSidebarProps {
  readonly profile: UserProfile;
  readonly language: Language;
  readonly activeTab: TabId;
  readonly navItems: readonly NavItemDescriptor[];
  readonly isCollapsed: boolean;
  readonly isLargeText: boolean;
  readonly isHighContrast: boolean;
  readonly onToggleCollapse: () => void;
  readonly onSelectTab: (tab: TabId) => void;
  readonly onEditProfile: () => void;
  readonly onToggleLargeText: () => void;
  readonly onToggleHighContrast: () => void;
}

/**
 * Desktop navigation rail with animated active tab pill, saved household card,
 * and persistent Large Text / High Contrast toggles.
 */
export function AppSidebar({
  profile,
  language,
  activeTab,
  navItems,
  isCollapsed,
  isLargeText,
  isHighContrast,
  onToggleCollapse,
  onSelectTab,
  onEditProfile,
  onToggleLargeText,
  onToggleHighContrast,
}: AppSidebarProps): React.ReactElement {
  const copy = getCopy(language);

  return (
    <aside
      className={cn(
        'no-print hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen cb-glass-strong border-r cb-divider transition-[width] duration-300 ease-out justify-between',
        isCollapsed ? 'lg:w-[82px] px-3 py-5' : 'lg:w-[256px] px-4 py-5'
      )}
    >
      <div className="space-y-6">
        <div
          className={cn(
            'flex items-center',
            isCollapsed ? 'flex-col gap-3' : 'justify-between px-1'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]">
              <CleanBreathLogoMark className="h-5 w-5" />
            </div>
            {!isCollapsed && (
              <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
                {copy.brand}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? copy.a11y.expandSidebar : copy.a11y.collapseSidebar}
            title={isCollapsed ? copy.a11y.expandSidebar : copy.a11y.collapseSidebar}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label={copy.a11y.primaryNav} className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  'relative w-full min-h-[44px] rounded-2xl flex items-center text-sm font-semibold transition-colors whitespace-nowrap',
                  isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5',
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]"
                  />
                )}
                <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                {!isCollapsed && <span className="relative z-10">{item.label}</span>}
              </button>
            );
          })}

          <div className="pt-2.5 mt-2.5 border-t cb-divider">
            <button
              type="button"
              onClick={() => onSelectTab('about')}
              aria-current={activeTab === 'about' ? 'page' : undefined}
              title={isCollapsed ? copy.nav.about : undefined}
              className={cn(
                'relative w-full min-h-[44px] rounded-2xl flex items-center text-xs font-semibold transition-colors whitespace-nowrap',
                isCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5',
                activeTab === 'about'
                  ? 'text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5'
              )}
            >
              {activeTab === 'about' && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_8px_22px_-6px_rgba(52,211,153,0.55)]"
                />
              )}
              <BookOpen className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCollapsed && <span className="relative z-10 truncate">{copy.nav.about}</span>}
            </button>
          </div>
        </nav>

        {!isCollapsed ? (
          <div className="cb-card-sub p-3.5 space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {language === 'hi' ? 'सक्रिय घर प्रोफ़ाइल' : 'Saved Household'}
            </p>
            <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
              {profile.location.name}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {formatHouseholdSummary(profile.household, language)}
            </p>
            <button
              type="button"
              onClick={onEditProfile}
              className="w-full min-h-[44px] px-3 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.controls.editProfile}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onEditProfile}
            aria-label={copy.controls.editProfile}
            title={copy.controls.editProfile}
            className="w-full min-h-[44px] rounded-2xl cb-glass-subtle flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="pt-4 border-t cb-divider space-y-2">
        <button
          type="button"
          onClick={onToggleLargeText}
          aria-pressed={isLargeText}
          aria-label={copy.controls.largeText}
          title={copy.controls.largeText}
          className={cn(
            'w-full min-h-[44px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all',
            isLargeText
              ? 'bg-emerald-500 border-emerald-400 text-white shadow-sm'
              : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/10'
          )}
        >
          <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span>{copy.controls.largeText} (A+)</span>}
        </button>
        <button
          type="button"
          onClick={onToggleHighContrast}
          aria-pressed={isHighContrast}
          aria-label={copy.controls.highContrast}
          title={copy.controls.highContrast}
          className={cn(
            'w-full min-h-[44px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all',
            isHighContrast
              ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-950 shadow-sm'
              : 'border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/10'
          )}
        >
          <Contrast className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span>{copy.controls.highContrast}</span>}
        </button>
      </div>
    </aside>
  );
}
