/**
 * @fileoverview Reusable status and impact badge (`Pill`) with consistent colour variants.
 */

import React from 'react';

import { cn } from '@/utils/cn';

/** Semantic colour tones supported by `Pill`. */
export type PillTone = 'neutral' | 'emerald' | 'sky' | 'amber' | 'rose' | 'violet';

const PILL_TONE_CLASSES: Record<PillTone, string> = {
  neutral: 'bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-900/10 dark:border-white/10',
  emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  sky: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
  amber: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
  rose: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
  violet: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
};

/** Props accepted by `Pill`. */
export interface PillProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: PillTone;
  readonly icon?: React.ReactNode;
}

/**
 * Compact pill badge pairing a semantic colour tone with optional leading icon.
 *
 * @param props - Semantic tone, optional icon, and standard span attributes.
 * @returns Styled badge element.
 */
export function Pill({
  tone = 'neutral',
  icon,
  className,
  children,
  ...rest
}: PillProps): React.ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold leading-none',
        PILL_TONE_CLASSES[tone],
        className
      )}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
