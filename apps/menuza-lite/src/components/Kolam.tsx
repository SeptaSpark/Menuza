import { useId } from 'react';

/** A pulli kolam: one looping line around a grid of dots. The default cover until a restaurant adds a photo. */
export function Kolam({ className = '' }: { className?: string }) {
  const id = useId();
  return (
    <svg className={`kolam ${className}`.trim()} aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M0 14C10 14 18 4 28 4S46 14 56 14M0 42C10 42 18 52 28 52S46 42 56 42" />
            <path d="M14 0C14 10 4 18 4 28S14 46 14 56M42 0C42 10 52 18 52 28S42 46 42 56" />
          </g>
          <g fill="currentColor"><circle cx="28" cy="28" r="2.2" /><circle cx="0" cy="0" r="2.2" /><circle cx="56" cy="0" r="2.2" /><circle cx="0" cy="56" r="2.2" /><circle cx="56" cy="56" r="2.2" /></g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
