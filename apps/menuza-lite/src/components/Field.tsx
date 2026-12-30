import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface FieldProps { label: ReactNode; hint?: ReactNode; error?: string | null; optional?: boolean }

function useField({ hint, error }: FieldProps) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return { id, control: { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy } };
}

function Frame({ id, label, hint, error, optional, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <label htmlFor={id}>{label}{optional && <span className="field-optional"> (optional)</span>}</label>
      {hint && <div className="field-hint" id={`${id}-hint`}>{hint}</div>}
      {children}
      {error && <div className="field-error" id={`${id}-error`}>{error}</div>}
    </div>
  );
}

type Own = 'label' | 'hint' | 'error' | 'optional';

export function TextField({ label, hint, error, optional, prefix, ...input }: FieldProps & { prefix?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, Own | 'prefix' | 'id'>) {
  const { id, control } = useField({ label, hint, error });
  return (
    <Frame {...{ id, label, hint, error, optional }}>
      {prefix ? <div className="input-prefixed"><span aria-hidden="true">{prefix}</span><input {...input} {...control} /></div> : <input {...input} {...control} />}
    </Frame>
  );
}

export function TextArea({ label, hint, error, optional, ...input }: FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, Own | 'id'>) {
  const { id, control } = useField({ label, hint, error });
  return <Frame {...{ id, label, hint, error, optional }}><textarea rows={3} {...input} {...control} /></Frame>;
}

export function SelectField({ label, hint, error, optional, children, ...select }: FieldProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, Own | 'id'>) {
  const { id, control } = useField({ label, hint, error });
  return <Frame {...{ id, label, hint, error, optional }}><select {...select} {...control}>{children}</select></Frame>;
}

/** An on/off setting that applies immediately. The label says what "on" means. */
/** `disabled` ignores changes but keeps the keyboard focus, which a truly disabled box would lose. */
export function Switch({ label, checked, onChange, disabled, hideLabel }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hideLabel?: boolean }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} aria-disabled={disabled || undefined} onChange={(event) => { if (!disabled) onChange(event.target.checked); }} />
      <span className="switch-track" aria-hidden="true" />
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
    </label>
  );
}
