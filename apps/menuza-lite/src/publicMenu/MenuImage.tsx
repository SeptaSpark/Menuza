import { useState, type ReactNode } from 'react';
import { useApi } from '../services/ApiProvider';

interface Props { path: string | null; width: number; height: number; className: string; eager?: boolean; fallback?: ReactNode }

/** A picture beside its own name, so it needs no description. A missing or broken one leaves `fallback`. */
export function MenuImage({ path, width, height, className, eager = false, fallback = null }: Props) {
  const url = useApi().images.url(path);
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  if (!url || url === brokenUrl) return fallback;
  return (
    <img
      src={url} alt="" width={width} height={height} className={className} decoding="async"
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} onError={() => setBrokenUrl(url)}
    />
  );
}
