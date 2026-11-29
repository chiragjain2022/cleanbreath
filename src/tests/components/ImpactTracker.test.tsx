import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ImpactTracker } from '@/components/features/impact';
import type { ActionItem, TrackerState } from '@/types';
import { calculateTrackerStats, getTodayDateKey } from '@/utils/airQuality';

const SAMPLE_ACTIONS: ActionItem[] = [
  {
    id: 't1',
    title: 'Wear fitted N95 outdoors',
    action: 'Wear an N95 mask during morning commute.',
    why: 'Filters over 90% of PM2.5 particles.',
    impact: 'Estimated ~35% lower outdoor exposure.',
    impactType: 'health',
    estimatedExposureReductionPct: 35,
    estimatedCo2SavedKg: 0,
    category: 'routine',
  },
  {
    id: 't2',
    title: 'Take metro instead of two-wheeler',
    action: 'Switch one trip to metro.',
    why: 'Cuts roadside exhaust exposure and tailpipe CO2.',
    impact: 'Saves ~1.5 kg CO2 per trip.',
    impactType: 'both',
    estimatedExposureReductionPct: 20,
    estimatedCo2SavedKg: 1.5,
    category: 'swap',
  },
];

function StatefulTrackerHarness() {
  const todayKey = getTodayDateKey();
  const [trackerState, setTrackerState] = useState<TrackerState>({
    history: {},
    dailyScores: {},
  });

  const completedToday = trackerState.history[todayKey] ?? [];
  const stats = calculateTrackerStats(SAMPLE_ACTIONS, completedToday, 180);

  const handleToggle = (id: string) => {
    setTrackerState((prev) => {
      const curr = prev.history[todayKey] ?? [];
      const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
      return { ...prev, history: { ...prev.history, [todayKey]: next } };
    });
  };

  return (
    <ImpactTracker
      actions={SAMPLE_ACTIONS}
      trackerState={trackerState}
      stats={stats}
      language="en"
      onToggleAction={handleToggle}
      onGoToPlan={() => {}}
    />
  );
}

describe('ImpactTracker', () => {
  it('updates score and CO2 savings when actions are ticked and unticked, and supports filters', async () => {
    const user = userEvent.setup();
    const { container } = render(<StatefulTrackerHarness />);

    expect(screen.getByText(/0 of 2 actions done/i)).toBeInTheDocument();

    // Tick both actions
    const markButtons = screen.getAllByRole('button', { name: /Mark completed:/i });
    await user.click(markButtons[0]);
    expect(screen.getByText(/1 of 2 actions done/i)).toBeInTheDocument();

    await user.click(markButtons[1]);
    expect(screen.getByText(/2 of 2 actions done/i)).toBeInTheDocument();
    expect(screen.getAllByText(/1\.5 kg CO₂/i).length).toBeGreaterThan(0);

    // Switch filter to To do -> shows all-done empty state
    await user.click(screen.getByRole('tab', { name: /To do/i }));
    expect(screen.getByText(/Every habit ticked off for today/i)).toBeInTheDocument();

    // Switch back to All and untick first action
    await user.click(screen.getByRole('tab', { name: /^All$/i }));
    const undoBtn = screen.getByRole('button', { name: /Completed: Wear fitted N95 outdoors/i });
    await user.click(undoBtn);
    expect(screen.getByText(/1 of 2 actions done/i)).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders friendly empty state when no actions exist yet', async () => {
    const user = userEvent.setup();
    const onGoToPlan = vi.fn();
    render(
      <ImpactTracker
        actions={[]}
        trackerState={{ history: {} }}
        stats={calculateTrackerStats([], [], 100)}
        language="en"
        onToggleAction={() => {}}
        onGoToPlan={onGoToPlan}
      />
    );
    await user.click(screen.getByRole('button', { name: /Go to My Plan/i }));
    expect(onGoToPlan).toHaveBeenCalledTimes(1);
  });

  it('covers Done filter empty state CTA and Hindi localisation cleanly', async () => {
    const user = userEvent.setup();
    render(
      <ImpactTracker
        actions={SAMPLE_ACTIONS}
        trackerState={{ history: {} }}
        stats={calculateTrackerStats(SAMPLE_ACTIONS, [], 220)}
        language="hi"
        onToggleAction={() => {}}
        onGoToPlan={() => {}}
      />
    );

    // Switch to Done tab when nothing is completed yet
    await user.click(screen.getByRole('tab', { name: /पूर्ण/i }));
    expect(screen.getByText(/अभी तक कोई कार्य पूरा नहीं हुआ/)).toBeInTheDocument();

    // Click CTA to switch back to Remaining
    await user.click(screen.getByRole('button', { name: /बाकी उपाय देखें/ }));
    expect(screen.getByText(SAMPLE_ACTIONS[0].title)).toBeInTheDocument();
  });
});
