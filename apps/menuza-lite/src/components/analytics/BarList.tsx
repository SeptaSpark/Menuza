import { Thumb } from '../Thumb';

/** `picture`: null for a dish without one, left out where pictures make no sense. */
interface Row { key: string; label: string; value: number; picture?: string | null }

/** Ranked horizontal bars. The number is always written, so colour and length are never the only signal. */
export function BarList({ rows, unit }: { rows: Row[]; unit: string }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="bar-list">
      {rows.map((row) => (
        <li key={row.key} className={row.picture === undefined ? undefined : 'bar-pictured'}>
          {row.picture !== undefined && <Thumb name={row.label} pictures={[row.picture]} />}
          <span className="bar-label">{row.label}</span>
          <span className="bar-value">{row.value}<span className="sr-only"> {unit}</span></span>
          <span className="bar-track" aria-hidden="true"><span style={{ width: `${(row.value / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}
