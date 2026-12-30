import { useCallback } from 'react';
import { useLoad } from '../hooks/useLoad';
import { useApi } from '../services/ApiProvider';
import { ApiError } from '../services/api';
import type { PublicMenu } from '../types';

const PATIENCE_MS = 20_000;

/** A request on a dying connection can hang for minutes; better to offer "try again". */
function withTimeout<T>(request: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new ApiError('network', 'The menu took too long to load.')), PATIENCE_MS);
    request.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

export function usePublicMenu(slug: string) {
  const api = useApi();
  const fetchMenu = useCallback((): Promise<PublicMenu | null> => withTimeout(api.publicMenu.get(slug)), [api, slug]);
  return { ...useLoad(fetchMenu), fetchMenu };
}
