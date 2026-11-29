import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach,beforeEach, describe, expect, it, vi } from 'vitest';

import { OnboardingWizard } from '@/components/features/onboarding';
import { DEMO_PROFILE } from '@/utils/airQuality';

describe('OnboardingWizard', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('navigates Back and Next across all 6 steps, preserves selections, enforces >=1 member, and completes', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const onLanguageChange = vi.fn();

    const { container } = render(
      <OnboardingWizard
        initialProfile={{
          ...DEMO_PROFILE,
          household: {
            adults: 1,
            infantsToddlers: 0,
            children: 0,
            teens: 0,
            elderly: 1,
            hasAsthmaOrLungHeart: false,
            hasPregnancy: false,
            hasPets: false,
          },
        }}
        language="en"
        onLanguageChange={onLanguageChange}
        onComplete={onComplete}
      />
    );

    // Step 1: pick Mumbai quick city
    await user.click(screen.getByRole('button', { name: /Mumbai/i }));
    expect(await axe(container)).toHaveNoViolations();

    // Advance to Step 2 (Family)
    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByText(/Step 2 \/ 6/i)).toBeInTheDocument();

    // Decrease adults from 1 -> 0 (allowed because 1 elderly remains)
    const decreaseAdults = await screen.findByRole('button', { name: /Decrease Adults/i });
    await user.click(decreaseAdults);

    // Now elderly is the last member -> Decrease Elderly must be disabled
    const decreaseElderly = screen.getByRole('button', { name: /Decrease Elderly/i });
    expect(decreaseElderly).toBeDisabled();

    // Navigate Back to Step 1 and verify Mumbai selection persisted
    await user.click(screen.getByRole('button', { name: /Back/i }));
    expect(await screen.findByText(/Mumbai, Maharashtra/i)).toBeInTheDocument();

    // Walk forward through steps 2 -> 6
    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: /Continue/i }));
    }
    expect(screen.getByText(/Step 6 \/ 6/i)).toBeInTheDocument();

    // Finish onboarding
    await user.click(screen.getByRole('button', { name: /Build My CleanBreath Plan/i }));

    await waitFor(
      () => {
        expect(onComplete).toHaveBeenCalledTimes(1);
      },
      { timeout: 2500 }
    );

    const submitted = onComplete.mock.calls[0][0];
    expect(submitted.location.name).toBe('Mumbai');
    expect(submitted.household.adults).toBe(0);
    expect(submitted.household.elderly).toBe(1);
  }, 15000);
});
