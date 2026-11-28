import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useOnlineStatus } from './useOnlineStatus';
import {
  safeReadLocalStorage,
  safeWriteLocalStorage,
  useLocalStorage,
} from './useLocalStorage';
import { useAccessibilityPrefs } from './useAccessibilityPrefs';

describe('custom hooks', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('large-text', 'high-contrast');
  });

  it('useOnlineStatus reflects offline and online window events', () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(false);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current).toBe(false);
  });

  it('safeReadLocalStorage and safeWriteLocalStorage handle normal values, corrupt JSON, and quota failures', () => {
    expect(safeWriteLocalStorage('test_key', { count: 3 })).toBe(true);
    expect(safeReadLocalStorage('test_key', { count: 0 })).toEqual({ count: 3 });

    window.localStorage.setItem('bad_json', '{invalid');
    expect(safeReadLocalStorage('bad_json', 'fallback')).toBe('fallback');

    const throwingStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(safeReadLocalStorage('x', 42, throwingStore)).toBe(42);
    expect(safeWriteLocalStorage('x', 42, throwingStore)).toBe(false);
  });

  it('useLocalStorage persists updates and functional updaters', () => {
    const { result } = renderHook(() => useLocalStorage<number>('cb_counter', 1));
    expect(result.current[0]).toBe(1);

    act(() => {
      result.current[1]((prev) => prev + 4);
    });
    expect(result.current[0]).toBe(5);
    expect(window.localStorage.getItem('cb_counter')).toBe('5');
  });

  it('useAccessibilityPrefs toggles large-text and high-contrast classes and persists them', () => {
    const { result } = renderHook(() => useAccessibilityPrefs());
    expect(result.current.largeText).toBe(false);
    expect(result.current.highContrast).toBe(false);

    act(() => {
      result.current.setLargeText(true);
      result.current.setHighContrast(true);
    });

    expect(document.documentElement.classList.contains('large-text')).toBe(true);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);

    // Gracefully handles localStorage throwing
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    act(() => {
      result.current.setHighContrast(false);
    });
    expect(document.documentElement.classList.contains('high-contrast')).toBe(false);
    spy.mockRestore();
  });
});
