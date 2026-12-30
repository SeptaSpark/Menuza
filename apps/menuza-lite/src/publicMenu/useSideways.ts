import { useSyncExternalStore } from 'react';

// Wide as well as low, so that an upright phone with its keyboard open does not count.
const SIDEWAYS = '(min-width: 560px) and (max-height: 500px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(SIDEWAYS);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Whether the phone is held sideways. The screen is then lower than a page of the menu book. */
export function useSideways(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(SIDEWAYS).matches);
}
