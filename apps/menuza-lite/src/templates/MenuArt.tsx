import { useId } from 'react';
import { Kolam } from '../components/Kolam';
import { lookOf } from './looks';

/** The pattern on a menu's cover: the template's own drawings, or the kolam without a template. */
export function MenuArt({ template }: { template: string | null }) {
  const id = useId();
  const look = lookOf(template);
  if (!look) return <Kolam />;
  const [first, second] = look.art;
  return (
    <svg className="kolam" aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id={id} width="104" height="104" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d={first} transform="translate(8 8) rotate(-12 18 18) scale(1.5)" />
            <path d={second} transform="translate(60 60) rotate(12 18 18) scale(1.5)" />
            <path d={second} transform="translate(66 14) rotate(10 12 12)" />
            <path d={first} transform="translate(14 66) rotate(-10 12 12)" />
          </g>
          <g fill="currentColor"><circle cx="52" cy="52" r="1.8" /><circle cx="0" cy="52" r="1.8" /><circle cx="104" cy="52" r="1.8" /><circle cx="52" cy="0" r="1.8" /><circle cx="52" cy="104" r="1.8" /></g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
