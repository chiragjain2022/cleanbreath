/**
 * @fileoverview Subscribes to browser `online` and `offline` events with proper cleanup.
 */

import { useEffect, useState } from 'react';

/**
 * Tracks browser network connectivity status in real time.
 *
 * @returns `true` when the browser reports an active network connection.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = (): void => setIsOnline(true);
    const handleOffline = (): void => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
