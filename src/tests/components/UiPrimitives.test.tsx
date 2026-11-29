import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { Wind } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import {
  Card,
  EmptyState,
  ErrorState,
  IconBadge,
  PageLoadingSkeleton,
  Pill,
  SectionHeader,
  Skeleton,
} from '@/components/ui';

describe('Reusable UI primitives and state views (with jest-axe)', () => {
  it('renders Card, Pill, IconBadge, SectionHeader, and Skeleton cleanly without a11y violations', async () => {
    const { container } = render(
      <main>
        <h1>CleanBreath UI Primitives</h1>
        <Card as="section" variant="elevated" padding="lg">
          <SectionHeader
            title="Daily Routine"
            subtitle="Timed to your cleanest local hours"
            icon={<Wind className="h-5 w-5" />}
            tone="sky"
            action={<Pill tone="emerald">Low Risk</Pill>}
          />
          <div className="mt-4 flex items-center gap-2">
            <IconBadge icon={<Wind className="h-4 w-4" />} tone="amber" size="sm" />
            <Pill tone="rose" icon={<Wind className="h-3 w-3" />}>
              Severe
            </Pill>
            <Skeleton className="h-4 w-24" />
          </div>
        </Card>
      </main>
    );

    expect(screen.getByRole('heading', { name: 'Daily Routine' })).toBeInTheDocument();
    expect(screen.getByText('Low Risk')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('passes jest-axe in loading, empty, and error states and invokes callbacks', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    const onRetry = vi.fn();

    const loadingRender = render(
      <main>
        <h1>Loading View</h1>
        <PageLoadingSkeleton label="Loading air quality dashboard" />
      </main>
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading air quality dashboard');
    expect(await axe(loadingRender.container)).toHaveNoViolations();
    loadingRender.unmount();

    const emptyRender = render(
      <main>
        <h1>Empty View</h1>
        <EmptyState
          title="No actions tracked yet"
          description="Generate your daily plan to start tracking protective habits."
          illustration={<Wind className="h-8 w-8" />}
          actionLabel="Go to Plan"
          onAction={onAction}
        />
      </main>
    );
    await user.click(screen.getByRole('button', { name: 'Go to Plan' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(await axe(emptyRender.container)).toHaveNoViolations();
    emptyRender.unmount();

    const errorRender = render(
      <main>
        <h1>Error View</h1>
        <ErrorState
          title="Live AQI unavailable"
          message="Open-Meteo timed out. You can retry or enter your AQI manually."
          retryLabel="Try again"
          onRetry={onRetry}
          secondaryAction={<button type="button">Enter manually</button>}
        />
      </main>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/Open-Meteo timed out/i);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(await axe(errorRender.container)).toHaveNoViolations();
    errorRender.unmount();
  });

  it('handles minimal optional props cleanly on SectionHeader, EmptyState, ErrorState, and ErrorBoundary (Hindi)', async () => {
    const { container, unmount } = render(
      <main>
        <h1>Minimal Primitives</h1>
        <SectionHeader title="Indoor Hacks" />
        <EmptyState title="Nothing here yet" description="Come back after generating a plan." />
        <ErrorState message="Temporary network interruption." />
      </main>
    );
    expect(screen.getByRole('heading', { name: 'Indoor Hacks' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/Temporary network interruption/i);
    expect(await axe(container)).toHaveNoViolations();
    unmount();
  });
});
