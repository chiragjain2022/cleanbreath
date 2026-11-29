/**
 * @fileoverview Performs a View Transitions API circular reveal when toggling dark/light theme,
 * gracefully falling back to an instant switch when unsupported or when reduced motion is enabled.
 */

import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';

import { logger } from './logger';

/**
 * Toggles theme with a radial reveal animation originating at the clicked control.
 *
 * @param nextIsDark - Target dark-mode boolean.
 * @param applyTheme - State updater that commits the next theme.
 * @param event - Optional click event used to anchor the reveal origin.
 */
export function runCircularThemeTransition(
  nextIsDark: boolean,
  applyTheme: (isDark: boolean) => void,
  event?: MouseEvent<HTMLButtonElement>
): void {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const viewDoc = typeof document !== 'undefined' ? document : null;

  if (
    typeof window === 'undefined' ||
    !viewDoc ||
    prefersReduced ||
    typeof viewDoc.startViewTransition !== 'function'
  ) {
    applyTheme(nextIsDark);
    return;
  }

  const buttonRect = event?.currentTarget?.getBoundingClientRect();
  const originX =
    event && event.clientX > 0
      ? event.clientX
      : buttonRect
        ? buttonRect.left + buttonRect.width / 2
        : window.innerWidth - 40;
  const originY =
    event && event.clientY > 0
      ? event.clientY
      : buttonRect
        ? buttonRect.top + buttonRect.height / 2
        : 28;
  const maxRadius = Math.hypot(
    Math.max(originX, window.innerWidth - originX),
    Math.max(originY, window.innerHeight - originY)
  );

  const rootElement = document.documentElement;
  rootElement.style.setProperty('--cb-reveal-x', `${Math.round(originX)}px`);
  rootElement.style.setProperty('--cb-reveal-y', `${Math.round(originY)}px`);
  rootElement.style.setProperty('--cb-reveal-r', `${Math.ceil(maxRadius)}px`);

  try {
    const transition = viewDoc.startViewTransition(() => {
      flushSync(() => {
        applyTheme(nextIsDark);
      });
      rootElement.classList.toggle('dark', nextIsDark);
    });
    transition?.ready?.catch((transitionError: unknown) => {
      logger.warn('themeTransition', 'View transition ready promise rejected', {
        reason: transitionError instanceof Error ? transitionError.message : String(transitionError),
      });
    });
    transition?.finished?.catch((transitionError: unknown) => {
      logger.warn('themeTransition', 'View transition finished promise rejected', {
        reason: transitionError instanceof Error ? transitionError.message : String(transitionError),
      });
    });
  } catch (transitionError: unknown) {
    logger.warn('themeTransition', 'View transition threw synchronously; applying instant theme', {
      reason: transitionError instanceof Error ? transitionError.message : String(transitionError),
    });
    applyTheme(nextIsDark);
  }
}
