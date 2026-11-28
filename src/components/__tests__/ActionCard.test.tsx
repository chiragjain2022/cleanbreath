import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { ActionCard } from '../ActionCard';
import type { ActionItem } from '../../types';

const SAMPLE_ACTION: ActionItem = {
  id: 'act-1',
  title: 'Wet-mop floors instead of dry sweeping',
  action: 'Use a damp cloth mop each morning before children wake up.',
  why: 'Traps settled PM2.5 dust instead of kicking it back into indoor air.',
  impact: 'Estimated ~22% lower indoor dust exposure.',
  impactType: 'health',
  estimatedExposureReductionPct: 22,
  estimatedCo2SavedKg: 0,
  category: 'indoor',
};

describe('ActionCard', () => {
  it('renders title, action, "Why this works", and "Your impact" labels and toggles completion', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    const { container, rerender } = render(
      <ActionCard item={SAMPLE_ACTION} completed={false} language="en" onToggle={onToggle} />
    );

    expect(screen.getByText(SAMPLE_ACTION.title)).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_ACTION.action)).toBeInTheDocument();
    expect(screen.getByText(/Why this works:/i)).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_ACTION.why)).toBeInTheDocument();
    expect(screen.getByText(/Your impact:/i)).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_ACTION.impact)).toBeInTheDocument();

    const button = screen.getByRole('button', { name: /Mark completed/i });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(onToggle).toHaveBeenCalledWith('act-1');

    rerender(
      <ActionCard item={SAMPLE_ACTION} completed={true} language="hi" onToggle={onToggle} />
    );
    expect(screen.getByText(/यह क्यों काम करता है:/i)).toBeInTheDocument();
    expect(screen.getByText(/आपका प्रभाव:/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /पूर्ण/i })).toHaveAttribute('aria-pressed', 'true');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders emissions and combined health+emissions impact badges cleanly', () => {
    const { rerender } = render(
      <ActionCard
        item={{ ...SAMPLE_ACTION, id: 'act-2', impactType: 'emissions', category: 'swap' }}
        completed={false}
        language="en"
        onToggle={() => {}}
      />
    );
    expect(screen.getByText(/Your impact:/i)).toBeInTheDocument();

    rerender(
      <ActionCard
        item={{ ...SAMPLE_ACTION, id: 'act-3', impactType: 'both', category: 'member' }}
        completed={false}
        language="en"
        onToggle={() => {}}
      />
    );
    expect(screen.getByText(SAMPLE_ACTION.impact)).toBeInTheDocument();
  });
});
