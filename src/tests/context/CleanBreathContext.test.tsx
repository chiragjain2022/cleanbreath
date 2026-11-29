import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CleanBreathProvider, useCleanBreath } from '@/context';

function ContextConsumerProbe() {
  const {
    language,
    setLanguage,
    theme,
    toggleTheme,
    largeText,
    setLargeText,
    highContrast,
    setHighContrast,
    isOnline,
  } = useCleanBreath();

  return (
    <div>
      <span data-testid="lang">{language}</span>
      <span data-testid="theme">{theme}</span>
      <span data-testid="large">{String(largeText)}</span>
      <span data-testid="contrast">{String(highContrast)}</span>
      <span data-testid="online">{String(isOnline)}</span>
      <button type="button" onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}>
        Switch language
      </button>
      <button type="button" onClick={toggleTheme}>
        Toggle theme
      </button>
      <button type="button" onClick={() => setLargeText((prev) => !prev)}>
        Toggle large
      </button>
      <button type="button" onClick={() => setHighContrast((prev) => !prev)}>
        Toggle contrast
      </button>
    </div>
  );
}

describe('CleanBreathContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
    document.documentElement.className = '';
  });

  it('syncs <html lang>, dark class, and WCAG preferences across updates', async () => {
    const user = userEvent.setup();
    render(
      <CleanBreathProvider>
        <ContextConsumerProbe />
      </CleanBreathProvider>
    );

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Switch language' }));
    expect(screen.getByTestId('lang')).toHaveTextContent('hi');
    expect(document.documentElement.lang).toBe('hi');

    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Toggle large' }));
    await user.click(screen.getByRole('button', { name: 'Toggle contrast' }));
    expect(document.documentElement.classList.contains('large-text')).toBe(true);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
  });

  it('throws a clear error when useCleanBreath is called outside CleanBreathProvider', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<ContextConsumerProbe />)).toThrow(
      /useCleanBreath must be used within a CleanBreathProvider/i
    );
    errorSpy.mockRestore();
  });
});
