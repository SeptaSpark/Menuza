import { useCallback } from 'react';
import { useLoad } from '../hooks/useLoad';
import { useApi } from '../services/ApiProvider';
import type { PublicMenu } from '../types';
import { withTimeout } from '../utils/patience';

export function usePublicMenu(slug: string) {
  const api = useApi();
  const fetchMenu = useCallback((): Promise<PublicMenu | null> => withTimeout(api.publicMenu.get(slug)), [api, slug]);
  return { ...useLoad(fetchMenu), fetchMenu };
}
