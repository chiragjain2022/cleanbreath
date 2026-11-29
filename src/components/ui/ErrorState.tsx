/**
 * @fileoverview Reusable accessible error-state banner/card with localized retry trigger.
 */

import { AlertTriangle, RefreshCw } from 'lucide-react';
import React from 'react';

import { cn } from '@/utils/cn';

/** Props accepted by `ErrorState`. */
export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
  readonly secondaryAction?: React.ReactNode;
  readonly className?: string;
}

/**
 * Announces an error state via `role="alert"` and provides a clear recovery button.
 *
 * @param props - Error heading, user-friendly explanation, optional retry handler, and secondary slot.
 * @returns Accessible error card.
 */
export function ErrorState({
  title,
  message,
  retryLabel = 'Retry',
  onRetry,
  secondaryAction,
  className,
}: ErrorStateProps): React.ReactElement {
  return (
    <section
      role="alert"
      aria-live="assertive"
      className={cn(
        'cb-card border-rose-500/35 bg-rose-500/5 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300"
        >
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div className="space-y-1 min-w-0">
          {title ? (
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
          ) : null}
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{message}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm hover:brightness-110 transition-all"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{retryLabel}</span>
          </button>
        ) : null}
        {secondaryAction}
      </div>
    </section>
  );
}
