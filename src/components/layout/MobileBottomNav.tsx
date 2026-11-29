/**
 * @fileoverview Floating mobile bottom tab bar with animated active pill indicator.
 */

import { motion } from 'motion/react';
import React from 'react';

import { getCopy } from '@/i18n';
import type { Language, TabId } from '@/types';
import { cn } from '@/utils/cn';

import type { NavItemDescriptor } from './navItems';

/** Props accepted by `MobileBottomNav`. */
export interface MobileBottomNavProps {
  readonly language: Language;
  readonly activeTab: TabId;
  readonly navItems: readonly NavItemDescriptor[];
  readonly onSelectTab: (tab: TabId) => void;
}

/**
 * Fixed mobile navigation bar providing >=44px touch targets for all five core tabs.
 */
export function MobileBottomNav({
  language,
  activeTab,
  navItems,
  onSelectTab,
}: MobileBottomNavProps): React.ReactElement {
  const copy = getCopy(language);

  return (
    <nav
      aria-label={copy.a11y.mobileNav}
      className="no-print lg:hidden fixed bottom-3 left-3 right-3 z-40 h-[58px] rounded-full cb-glass-strong grid grid-cols-5 items-center p-1 shadow-[0_14px_40px_-10px_rgba(2,6,23,0.45)]"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors px-0.5',
              isActive
                ? 'text-white font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            {isActive && (
              <motion.span
                layoutId="mobile-nav-pill"
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                className="absolute inset-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 shadow-[0_6px_18px_-4px_rgba(52,211,153,0.6)]"
              />
            )}
            <Icon className="relative z-10 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span className="relative z-10 text-[10px] leading-tight whitespace-nowrap truncate max-w-full">
              {item.mobileLabel}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
