/** The SeptaMenu mark: the prototype's diamond, drawn as a folded menu. */
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand ${light ? 'brand-light' : ''}`}>
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#c9a35c" />
        <path d="M16 6 26 16 16 26 6 16Z" fill="#3a0b16" /><path d="M16 11.5 20.5 16 16 20.5 11.5 16Z" fill="#ecd39a" />
      </svg>
      <span>SeptaMenu</span>
    </span>
  );
}
