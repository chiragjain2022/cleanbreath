import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';

import { ErrorBoundary } from '@/components/ui';

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Synthetic render failure');
  }
  return <p>Healthy subtree</p>;
}

describe('ErrorBoundary', () => {
  it('catches rendering errors, shows localized fallback UI, and recovers on reset', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = vi.fn();

    const { rerender } = render(
      <ErrorBoundary language="en" onReset={onReset}>
        <Boom shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/i);

    rerender(
      <ErrorBoundary language="en" onReset={onReset}>
        <Boom shouldThrow={false} />
      </ErrorBoundary>
    );

    await user.click(screen.getByRole('button', { name: /Reload section/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Healthy subtree')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it('renders Hindi fallback message cleanly with no accessibility violations', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(
      <ErrorBoundary language="hi">
        <Boom shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/इस अनुभाग को दिखाने में समस्या आई/);
    expect(await axe(container)).toHaveNoViolations();
    consoleSpy.mockRestore();
  });
});
