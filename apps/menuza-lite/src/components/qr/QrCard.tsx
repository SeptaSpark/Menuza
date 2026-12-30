import { useMemo } from 'react';
import { qrPath } from '../../utils/qr';

/** The code and its label, on screen and on paper. */
export function QrCard({ url, title, subtitle }: { url: string; title: string; subtitle: string }) {
  const { size, path } = useMemo(() => qrPath(url), [url]);
  return (
    <figure className="qr-card">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR code for ${title}, ${subtitle}`} shapeRendering="crispEdges">
        <rect width={size} height={size} fill="#fff" /><path d={path} fill="#24060d" />
      </svg>
      <figcaption><strong>{title}</strong><span>{subtitle}</span></figcaption>
    </figure>
  );
}
