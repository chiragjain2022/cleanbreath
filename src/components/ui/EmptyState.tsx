/**
 * @fileoverview Reusable accessible empty-state card with illustration and optional action button.
 */

import React from 'react';

import { cn } from '@/utils/cn';

/** Props accepted by `EmptyState`. */
export interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
  readonly illustration?: React.ReactNode;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly className?: string;
}

/**
 * Standardised empty state view informing users when a list or section has no items yet.
 *
 * @param props - Heading, description, optional artwork, and optional primary action.
 * @returns Accessible empty-state container.
 */
export function EmptyState({
  title,
  description,
  illustration,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps): React.ReactElement {
  return (
    <section
      aria-live="polite"
      className={cn(
        'cb-card p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-4',
        className
      )}
    >
      {illustration ? <div aria-hidden="true">{illustration}</div> : null}
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-sm font-semibold shadow-md hover:brightness-110 transition-all"
        >
          {actionLabel}
        </button>
      ) : null}
    </section>
  );
}
