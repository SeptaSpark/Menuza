import { Link } from 'react-router';

export interface SetupStep { label: string; detail: string; to: string; done: boolean }

export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((step) => step.done).length;
  return (
    <section className="card" aria-labelledby="setup-title">
      <h2 id="setup-title">Get your menu ready <span className="muted">{done} of {steps.length} done</span></h2>
      <ol className="setup-steps">
        {steps.map((step) => (
          <li key={step.to} className={step.done ? 'setup-done' : undefined}>
            <span className="setup-mark" aria-hidden="true">{step.done ? '✓' : ''}</span>
            <div>
              {step.done ? <span>{step.label}</span> : <Link to={step.to}>{step.label}</Link>}
              {step.done ? <span className="sr-only"> (done)</span> : <p className="muted">{step.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
