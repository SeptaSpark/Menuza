import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { errorMessage } from '../services/api';

export interface Loaded<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
  /** For showing a saved change without fetching everything again. */
  setData: Dispatch<SetStateAction<T | undefined>>;
}

/** Runs `load` on mount and whenever it changes (wrap it in useCallback). Late answers to old requests are ignored. */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(() => {
    const run = ++latest.current;
    setLoading(true);
    setError(null);
    load().then(
      (result) => {
        if (run !== latest.current) return;
        setData(result);
        setLoading(false);
      },
      (cause: unknown) => {
        if (run !== latest.current) return;
        setError(errorMessage(cause));
        setLoading(false);
      },
    );
  }, [load]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return { data, error, loading, reload, setData };
}
