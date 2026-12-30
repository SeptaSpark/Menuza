import { Link } from 'react-router';

const count = new Intl.NumberFormat('en-IN');

/** One number on a card, inside a <dl className="figures">. With `to`, the whole card opens that page. `attention` marks a number to act on. */
export function Figure({ label, value, to, attention = false }: { label: string; value: number; to?: string; attention?: boolean }) {
  return (
    <div className={attention ? 'figure-attention' : undefined}>
      <dt>{to ? <Link to={to}>{label}</Link> : label}</dt>
      <dd>{count.format(value)}</dd>
    </div>
  );
}
