import { useEffect, useState } from 'react';
import type { ImageChange } from '../ImagePicker';

/** What the picture will be once the form is saved. */
export function usePictureUrl(change: ImageChange, savedUrl: string | null): string | null {
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    if (!change) return setChosen(null);
    const url = URL.createObjectURL(change);
    setChosen(url);
    return () => URL.revokeObjectURL(url);
  }, [change]);
  return change === undefined ? savedUrl : chosen;
}
