import { publicOrigin } from '../../config';
import { TextField } from '../Field';
import type { SlugStatus } from './useSlugCheck';

const STATUS_TEXT: Record<SlugStatus, string> = {
  idle: '',
  checking: 'Checking…',
  available: 'This address is free to use.',
  taken: 'This address is already taken. Try another one.',
  unknown: 'Could not check this address now. It will be checked when you save.',
};

interface Props { value: string; status: SlugStatus; unchanged: boolean; error?: string; onChange: (slug: string) => void }

export function SlugField({ value, status, unchanged, error, onChange }: Props) {
  return (
    <div className="slug-field">
      <TextField
        label="Menu web address" hint="Your QR codes open this address. Use small letters, numbers and hyphens."
        prefix={`${publicOrigin()}/m/`} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        value={value} error={error} onChange={(event) => onChange(event.target.value.toLowerCase().replace(/\s+/g, '-'))}
      />
      <p role="status" className={`slug-status slug-${status}`}>{error || unchanged ? '' : STATUS_TEXT[status]}</p>
    </div>
  );
}
