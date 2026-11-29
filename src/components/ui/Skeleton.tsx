/**
 * @fileoverview Accessible loading skeleton primitives for pages, cards, and charts.
 */

import React from 'react';

import { cn } from '@/utils/cn';

/** Props accepted by `Skeleton`. */
export interface SkeletonProps {
  readonly className?: string;
}

/**
 * Single animated placeholder bar respecting `prefers-reduced-motion`.
 *
 * @param props - Optional Tailwind sizing and shape classes.
 * @returns Decorative skeleton block.
 */
export function Skeleton({ className }: SkeletonProps): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10 motion-reduce:animate-none',
        className
      )}
    />
  );
}

/** Props accepted by `PageLoadingSkeleton`. */
export interface PageLoadingSkeletonProps {
  readonly label?: string;
}

/**
 * Full-section loading skeleton used as the `React.Suspense` fallback for lazy-loaded pages.
 *
 * @param props - Screen-reader loading status label.
 * @returns Accessible loading region.
 */
export function PageLoadingSkeleton({
  label = 'Loading section…',
}: PageLoadingSkeletonProps): React.ReactElement {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="cb-card p-6 sm:p-8 space-y-5"
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 rounded-2xl shrink-0" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-5 w-48 max-w-full" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
