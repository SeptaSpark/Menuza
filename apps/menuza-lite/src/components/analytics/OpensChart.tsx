import { useState } from 'react';
import type { AnalyticsSummary } from '../../types';
import { formatTime } from '../../utils/hours';

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });
const dayLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A round number at or above the highest bar, so the scale reads easily. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 4, 6, 8, 10].find((step) => step * power >= value) ?? 10) * power;
}

export function OpensChart({ series, hourly }: { series: AnalyticsSummary['series']; hourly: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const label = (bucket: string) => (hourly ? formatTime(bucket) : dayLabel.format(new Date(`${bucket}T00:00:00Z`)));
  // Short names fit under a week of bars on a phone; the exact date is in the readout.
  const axis = (bucket: string) => (!hourly && series.length <= 7 ? weekday.format(new Date(`${bucket}T00:00:00Z`)) : label(bucket));
  const max = niceMax(Math.max(0, ...series.map((point) => point.opens)));
  const every = series.length <= 7 ? 1 : Math.ceil(series.length / 6);
  const shown = active === null ? undefined : series[active];

  return (
    <div className="chart">
      <p className="chart-readout" aria-hidden="true">{shown ? `${label(shown.bucket)}: ${shown.opens} ${shown.opens === 1 ? 'open' : 'opens'}` : 'Tap a bar for the exact number'}</p>
      <div className="chart-plot" aria-hidden="true" onPointerLeave={() => setActive(null)}>
        {[max, max / 2, 0].map((tick) => <span key={tick} className="chart-tick" style={{ bottom: `${(tick / max) * 100}%` }}>{tick}</span>)}
        <div className="chart-bars">
          {series.map((point, index) => (
            <div key={point.bucket} className={`chart-slot ${index === active ? 'is-active' : ''}`} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
              <span className="chart-bar" style={{ height: `${(point.opens / max) * 100}%` }} />
              {index % every === 0 && <span className="chart-x">{axis(point.bucket)}</span>}
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Menu opens</caption>
        <thead><tr><th scope="col">{hourly ? 'Hour' : 'Day'}</th><th scope="col">Opens</th></tr></thead>
        <tbody>{series.map((point) => <tr key={point.bucket}><th scope="row">{label(point.bucket)}</th><td>{point.opens}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
