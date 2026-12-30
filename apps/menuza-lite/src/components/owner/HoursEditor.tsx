import { useState } from 'react';
import type { OpeningHours, TimeRange } from '../../types';
import { DAY_NAMES, formatRanges, formatTime } from '../../utils/hours';
import { hoursError } from '../../validation';
import { Button } from '../Button';
import { Switch } from '../Field';

const MAX_RANGES = 3;
/** Shown Monday first; stored Sunday first. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const FULL_DAY: TimeRange = { open: '08:00', close: '22:00' };

interface Props { value: OpeningHours; onChange: (hours: OpeningHours) => void; showErrors: boolean }

export function HoursEditor({ value, onChange, showErrors }: Props) {
  const [opened, setOpened] = useState<number | null>(null);
  const setDay = (day: number, ranges: TimeRange[]) => onChange(value.map((old, index) => (index === day ? ranges : old)));

  return (
    <fieldset className="plain-fieldset">
      <legend className="field-label">Opening hours</legend>
      <p className="field-hint">Tap a day to change it. If you close in the afternoon, add a second set of times.</p>
      <div className="hours">
        {WEEK.map((day) => {
          const ranges = value[day] ?? [];
          const name = DAY_NAMES.en[day] ?? '';
          const problem = hoursError([ranges]);
          return (
            <details
              key={day} open={opened === day || (showErrors && problem !== null)}
              onToggle={(event) => {
                const { open } = event.currentTarget;
                setOpened((old) => (open ? day : old === day ? null : old));
              }}
            >
              <summary>
                <strong>{name}</strong>
                <span className={problem ? 'field-error' : 'muted'}>{problem ? 'Check the times' : ranges.length ? formatRanges(ranges) : 'Closed'}</span>
              </summary>
              <DayEditor
                name={name} ranges={ranges} problem={showErrors ? problem : null} onChange={(next) => setDay(day, next)}
                onCopy={() => onChange(value.map(() => ranges.map((range) => ({ ...range }))))}
              />
            </details>
          );
        })}
      </div>
    </fieldset>
  );
}

interface DayProps { name: string; ranges: TimeRange[]; problem: string | null; onChange: (ranges: TimeRange[]) => void; onCopy: () => void }

function DayEditor({ name, ranges, problem, onChange, onCopy }: DayProps) {
  const [copied, setCopied] = useState(false);
  const change = (next: TimeRange[]) => {
    setCopied(false);
    onChange(next);
  };
  const setTime = (index: number, patch: Partial<TimeRange>) => change(ranges.map((range, i) => (i === index ? { ...range, ...patch } : range)));

  return (
    <div className="hours-day">
      <Switch label={`Open on ${name}`} checked={ranges.length > 0} onChange={(open) => change(open ? [{ ...FULL_DAY }] : [])} />
      {ranges.map((range, index) => {
        const invalid = problem && hoursError([[range]]) ? true : undefined;
        const which = ranges.length > 1 ? ` ${index + 1}` : '';
        return (
          <div key={index}>
            <div className="hours-range">
              <input className="input" type="time" aria-label={`${name} opening time${which}`} aria-invalid={invalid} value={range.open} onChange={(event) => setTime(index, { open: event.target.value })} />
              <span aria-hidden="true">to</span>
              <input className="input" type="time" aria-label={`${name} closing time${which}`} aria-invalid={invalid} value={range.close} onChange={(event) => setTime(index, { close: event.target.value })} />
              {ranges.length > 1 && <button type="button" className="icon-btn" aria-label={`Remove ${name} times${which}`} onClick={() => change(ranges.filter((_, i) => i !== index))}>✕</button>}
            </div>
            {range.open && range.close && range.close < range.open && <p className="field-hint">Closes at {formatTime(range.close)} the next day.</p>}
          </div>
        );
      })}
      {problem && <p className="field-error">{problem}</p>}
      <div className="row">
        {ranges.length > 0 && ranges.length < MAX_RANGES && <Button variant="quiet" onClick={() => change([...ranges, { open: '', close: '' }])}>Add more times</Button>}
        <Button variant="quiet" onClick={() => { onCopy(); setCopied(true); }}>Copy to all days</Button>
        <span role="status" className="muted">{copied ? 'Copied to all days.' : ''}</span>
      </div>
    </div>
  );
}
