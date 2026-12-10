import { useCallback, useEffect, useRef, useState } from 'react';

export type WakeLockToggleResult =
  | 'activated'
  | 'deactivated'
  | 'unsupported'
  | 'failed';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

export function useWakeLock() {
  const isSupported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (
      navigator as unknown as { wakeLock?: { request?: unknown } }
    ).wakeLock?.request === 'function';

  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const releaseListenerRef = useRef<(() => void) | null>(null);
  const desiredRef = useRef(false);
  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const detachSentinel = useCallback(() => {
    const sentinel = sentinelRef.current;
    const listener = releaseListenerRef.current;
    if (sentinel && listener) {
      sentinel.removeEventListener?.('release', listener);
    }
    sentinelRef.current = null;
    releaseListenerRef.current = null;
  }, []);

  const releaseLock = useCallback(async () => {
    desiredRef.current = false;
    requestSeqRef.current += 1;

    const sentinel = sentinelRef.current;
    detachSentinel();

    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors
      }
    }

    if (mountedRef.current) {
      setIsActive(false);
    }
  }, [detachSentinel]);

  const acquireLock = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;

    const existing = sentinelRef.current;
    if (existing && !existing.released) {
      if (mountedRef.current) {
        setIsActive(true);
        setError(null);
      }
      return true;
    }

    const seq = ++requestSeqRef.current;

    try {
      const nav = navigator as unknown as {
        wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      const sentinel = await nav.wakeLock.request('screen');

      if (!mountedRef.current || !desiredRef.current || seq !== requestSeqRef.current) {
        if (!sentinel.released) {
          try {
            await sentinel.release();
          } catch {
            // Ignore release errors for stale lock
          }
        }
        return false;
      }

      detachSentinel();
      const handleRelease = () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
          releaseListenerRef.current = null;
        }
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          desiredRef.current = false;
        }
        if (mountedRef.current) {
          setIsActive(false);
        }
      };

      sentinel.addEventListener?.('release', handleRelease);
      sentinelRef.current = sentinel;
      releaseListenerRef.current = handleRelease;

      setIsActive(true);
      setError(null);
      return true;
    } catch (err) {
      if (mountedRef.current && seq === requestSeqRef.current) {
        setIsActive(false);
        setError(err instanceof Error ? err.message : 'Wake Lock request failed');
      }
      return false;
    }
  }, [detachSentinel, isSupported]);

  const toggle = useCallback(async (): Promise<WakeLockToggleResult> => {
    if (!isSupported) {
      setError('Wake Lock not supported');
      return 'unsupported';
    }

    if (desiredRef.current) {
      await releaseLock();
      return 'deactivated';
    }

    desiredRef.current = true;
    const ok = await acquireLock();
    if (!ok) {
      desiredRef.current = false;
      return 'failed';
    }
    return 'activated';
  }, [acquireLock, isSupported, releaseLock]);

  useEffect(() => {
    mountedRef.current = true;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && desiredRef.current) {
        void acquireLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseLock();
    };
  }, [acquireLock, releaseLock]);

  return { isSupported, isActive, error, toggle };
}
