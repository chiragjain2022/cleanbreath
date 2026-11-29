/**
 * @fileoverview React ErrorBoundary isolating rendering faults per page or major feature section
 * and logging structured diagnostics via the central logger utility.
 */

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { getCopy } from '@/i18n';
import type { Language } from '@/types';
import { logger } from '@/utils/logger';

/** Props accepted by `ErrorBoundary`. */
export interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly language?: Language;
  readonly scopeName?: string;
  readonly onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches unexpected rendering errors in child subtrees so CleanBreath never
 * crashes to a blank screen and always offers a safe recovery action.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error(this.props.scopeName ?? 'ErrorBoundary', 'Unhandled component render error', {
      name: error.name,
      message: error.message,
      hasComponentStack: Boolean(info.componentStack),
    });
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = getCopy(this.props.language ?? 'en');

    return (
      <section
        role="alert"
        aria-live="assertive"
        className="cb-card p-6 sm:p-8 max-w-xl mx-auto my-8 text-center space-y-4"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          {copy.a11y.errorBoundaryTitle}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {copy.a11y.errorBoundaryDesc}
        </p>
        <button
          type="button"
          onClick={this.handleReset}
          className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-sm font-bold inline-flex items-center gap-2 shadow-md hover:brightness-110 transition-all"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>{copy.a11y.errorBoundaryReset}</span>
        </button>
      </section>
    );
  }
}
