/**
 * @fileoverview Reusable gradient icon badge used for dashboard section headers and cards.
 */

import React from 'react';

import { cn } from '@/utils/cn';

/** Supported accent gradient tones for `IconBadge`. */
export type IconBadgeTone = 'emerald' | 'sky' | 'amber' | 'rose' | 'violet';

/** Supported badge sizes for `IconBadge`. */
export type IconBadgeSize = 'sm' | 'md' | 'lg';

const BADGE_TONE_CLASSES: Record<IconBadgeTone, string> = {
  emerald: 'from-emerald-400/20 to-teal-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
  sky: 'from-sky-400/20 to-cyan-500/20 text-sky-600 dark:text-sky-300 border-sky-500/25',
  amber: 'from-amber-400/20 to-orange-500/20 text-amber-700 dark:text-amber-300 border-amber-500/25',
  rose: 'from-rose-400/20 to-pink-500/20 text-rose-600 dark:text-rose-300 border-rose-500/25',
  violet: 'from-violet-400/20 to-indigo-500/20 text-violet-600 dark:text-violet-300 border-violet-500/25',
};

const BADGE_SIZE_CLASSES: Record<IconBadgeSize, string> = {
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-11 w-11 rounded-2xl',
  lg: 'h-12 w-12 rounded-2xl',
};

/** Props accepted by `IconBadge`. */
export interface IconBadgeProps {
  readonly icon: React.ReactNode;
  readonly tone?: IconBadgeTone;
  readonly size?: IconBadgeSize;
  readonly className?: string;
}

/**
 * Decorative gradient container framing a section or card icon.
 *
 * @param props - Icon element, colour tone, size, and optional extra class names.
 * @returns Styled icon badge container.
 */
export function IconBadge({
  icon,
  tone = 'emerald',
  size = 'md',
  className,
}: IconBadgeProps): React.ReactElement {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center border bg-gradient-to-br',
        BADGE_TONE_CLASSES[tone],
        BADGE_SIZE_CLASSES[size],
        className
      )}
    >
      {icon}
    </span>
  );
}
