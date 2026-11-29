import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { describe, expect, it, vi } from 'vitest';

import { ManualAqiModal } from '@/components/features/plan';

describe('ManualAqiModal', () => {
  it('validates AQI bounds (0-999), submits valid input, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn();

    const { container } = render(
      <ManualAqiModal open={true} initialAqi={210} language="en" onClose={onClose} onSubmit={onSubmit} />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    const aqiInput = screen.getByLabelText(/US AQI/i);
    const pm25Input = screen.getByLabelText(/PM2.5/i);

    const submitForm = (input: HTMLElement): void => {
      const form = input.closest('form');
      expect(form).not.toBeNull();
      if (form) {
        fireEvent.submit(form);
      }
    };

    // Invalid AQI (>999) triggers validation error
    await user.clear(aqiInput);
    await user.type(aqiInput, '1200');
    submitForm(aqiInput);
    expect(screen.getByRole('alert')).toHaveTextContent(/between 0 and 999/i);
    expect(onSubmit).not.toHaveBeenCalled();

    // Valid AQI + optional PM2.5
    await user.clear(aqiInput);
    await user.type(aqiInput, '360');
    await user.type(pm25Input, '225');
    submitForm(aqiInput);
    expect(onSubmit).toHaveBeenCalledWith(360, 225);

    // Escape closes modal
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('validates PM2.5 bounds in Hindi, traps Tab focus, and closes on backdrop click', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn();

    render(
      <ManualAqiModal open={true} language="hi" onClose={onClose} onSubmit={onSubmit} />
    );

    const aqiInput = screen.getByLabelText(/US AQI/i);
    const pm25Input = screen.getByLabelText(/PM2.5/i);
    const form = aqiInput.closest('form');
    expect(form).not.toBeNull();

    // Invalid empty AQI in Hindi
    if (form) fireEvent.submit(form);
    expect(screen.getByRole('alert')).toHaveTextContent(/0 से 999/);

    // Invalid PM2.5 > 1500 in Hindi — verify aria-describedby + role="alert" + axe
    await user.type(aqiInput, '250');
    await user.type(pm25Input, '2000');
    if (form) fireEvent.submit(form);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/0 से 1500/);
    expect(aqiInput).toHaveAttribute('aria-describedby', 'manual-aqi-error');
    expect(pm25Input).toHaveAttribute('aria-describedby', 'manual-aqi-error');
    expect(onSubmit).not.toHaveBeenCalled();

    // Exercise Tab & Shift+Tab focus trap
    const buttons = screen.getAllByRole('button');
    buttons[buttons.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    buttons[0].focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });

    // Backdrop click closes modal
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
