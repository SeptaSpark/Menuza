import { useCallback, useEffect, useRef, useState } from 'react';

export type CheckStatus = 'checking' | 'ready' | 'failed';
const RECHECK_MS = 60_000;

/**
 * Fetches the latest menu when the order opens, whenever the page is looked at again and every minute
 * meanwhile. Sending is allowed only while the status is "ready".
 */
export function useFreshOrder<T>(fetchLatest: () => Promise<T>, onLatest: (latest: T) => void) {
  const [status, setStatus] = useState<CheckStatus>('checking');
  const latestRun = useRef(0);
  const report = useRef(onLatest);
  useEffect(() => {
    report.current = onLatest;
  }, [onLatest]);

  const check = useCallback(() => {
    const run = ++latestRun.current;
    setStatus('checking');
    fetchLatest().then(
      (latest) => {
        if (run !== latestRun.current) return;
        report.current(latest);
        setStatus('ready');
      },
      () => {
        if (run === latestRun.current) setStatus('failed');
      },
    );
  }, [fetchLatest]);

  useEffect(() => {
    const checkIfVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    const timer = window.setInterval(checkIfVisible, RECHECK_MS);
    document.addEventListener('visibilitychange', checkIfVisible);
    return () => {
      latestRun.current++;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIfVisible);
    };
  }, [check]);

  return { status, check };
}
