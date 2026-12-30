import { useEffect, useState } from 'react';
import { useApi } from '../../services/ApiProvider';
import { slugError } from '../../utils/slug';

export type SlugStatus = 'idle' | 'checking' | 'available' | 'taken' | 'unknown';

/** Asks whether the address is free, shortly after typing stops. Saving checks again, so this is only early advice. */
export function useSlugCheck(slug: string): SlugStatus {
  const api = useApi();
  const [answer, setAnswer] = useState<{ slug: string; status: SlugStatus } | null>(null);
  const checkable = slugError(slug) === null;

  useEffect(() => {
    if (!checkable) return;
    let current = true;
    const settle = (status: SlugStatus) => {
      if (current) setAnswer({ slug, status });
    };
    const timer = window.setTimeout(() => {
      api.business.isSlugAvailable(slug).then((free) => settle(free ? 'available' : 'taken'), () => settle('unknown'));
    }, 400);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [api, slug, checkable]);

  if (!checkable) return 'idle';
  return answer?.slug === slug ? answer.status : 'checking';
}
