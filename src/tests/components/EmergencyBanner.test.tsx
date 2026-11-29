import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';

import { EmergencyBanner } from '@/components/features/plan';

describe('EmergencyBanner', () => {
  it('renders nothing when AQI is <= 300 and no symptoms are reported', () => {
    const { container } = render(
      <EmergencyBanner aqiEmergency={false} symptomEmergency={false} aqiValue={250} language="en" />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders assertive alert with helpline 112 when AQI > 300', async () => {
    const { container } = render(
      <EmergencyBanner aqiEmergency={true} symptomEmergency={false} aqiValue={345} language="en" />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/AQI 345/);
    expect(alert).toHaveTextContent(/112/);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('allows dismissing symptom-only alerts and localizes to Hindi', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(
      <EmergencyBanner
        aqiEmergency={false}
        symptomEmergency={true}
        language="hi"
        onDismissSymptom={onDismiss}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/112/);
    await user.click(screen.getByRole('button', { name: /चेतावनी पढ़ ली है/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
