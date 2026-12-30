import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage } from '../../services/api';
import { useApi } from '../../services/ApiProvider';
import type { Language } from '../../types';
import { formatWhatsApp, normalizeWhatsApp } from '../../utils/phone';
import { slugify } from '../../utils/slug';
import { validateBusiness, type BusinessDraft, type FieldErrors } from '../../validation';
import { Button } from '../Button';
import { TextArea, TextField } from '../Field';
import { ImagePicker, type ImageChange } from '../ImagePicker';
import { changedFields } from '../../utils/changes';
import { HoursEditor } from './HoursEditor';
import { LeaveGuard } from './LeaveGuard';
import { SlugField } from './SlugField';
import { ThemePicker } from './ThemePicker';
import { useFocusInvalid } from './useFocusInvalid';
import { useSlugCheck } from './useSlugCheck';

export interface BusinessImages { logo: ImageChange; cover: ImageChange }
const NO_IMAGE_CHANGES: BusinessImages = { logo: undefined, cover: undefined };

interface Props {
  initial: BusinessDraft;
  logoPath?: string | null;
  coverPath?: string | null;
  /** A new restaurant gets its web address suggested from its name. */
  isNew?: boolean;
  submitLabel: string;
  /** `changes` holds only what the owner edited. Resolves to false when they decided not to save after all. Errors are shown in the form. */
  onSubmit: (draft: BusinessDraft, images: BusinessImages, changes: Partial<BusinessDraft>) => Promise<boolean>;
}

const SECTIONS = [['settings-details', 'Details'], ['settings-hours', 'Opening hours'], ['settings-looks', 'Menu design']] as const;

function jumpTo(id: string) {
  const section = document.getElementById(id);
  section?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  section?.focus({ preventScroll: true });
}

export function BusinessForm({ initial, logoPath = null, coverPath = null, isNew = false, submitLabel, onSubmit }: Props) {
  const api = useApi();
  const { formRef, focusInvalid } = useFocusInvalid();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [images, setImages] = useState(NO_IMAGE_CHANGES);
  const [errors, setErrors] = useState<FieldErrors<BusinessDraft>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [suggestSlug, setSuggestSlug] = useState(isNew);
  const slugStatus = useSlugCheck(draft.slug);

  const dirty = images.logo !== undefined || images.cover !== undefined || JSON.stringify(draft) !== JSON.stringify(saved);

  const change = (patch: Partial<BusinessDraft>) => {
    setDraft((old) => ({ ...old, ...patch }));
    setErrors((old) => {
      const next = { ...old };
      for (const field of Object.keys(patch)) delete next[field as keyof BusinessDraft];
      return next;
    });
  };
  const showErrors = (next: FieldErrors<BusinessDraft>) => {
    setErrors(next);
    focusInvalid();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const checked = validateBusiness(draft);
    if (!checked.ok) return showErrors(checked.errors);
    if (slugStatus === 'taken') return showErrors({ slug: 'That web address is already taken. Try another one.' });
    setErrors({});
    setBusy(true);
    try {
      const before = { ...saved, whatsapp: normalizeWhatsApp(saved.whatsapp) ?? saved.whatsapp };
      if (await onSubmit(checked.value, images, changedFields(before, checked.value))) {
        const now = { ...checked.value, whatsapp: formatWhatsApp(checked.value.whatsapp) };
        setSaved(now);
        // Anything typed while saving stays, as an unsaved change.
        setDraft((current) => (current === draft ? now : current));
        setImages((current) => (current === images ? NO_IMAGE_CHANGES : current));
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'conflict') showErrors({ slug: cause.message });
      else setFormError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const orderNumber = normalizeWhatsApp(draft.whatsapp);
  const errorCount = Object.keys(errors).length;
  return (
    <form ref={formRef} className="business-form" noValidate onSubmit={(event) => void submit(event)}>
      {!isNew && (
        <nav className="page-jumps" aria-label="Sections of this page">
          {SECTIONS.map(([id, label]) => <button key={id} type="button" onClick={() => jumpTo(id)}>{label}</button>)}
        </nav>
      )}
      <section className="card stack" id="settings-details" tabIndex={-1}>
        <h2>{isNew ? 'The basics' : 'Restaurant details'}</h2>
        <TextField
          label="Restaurant name" autoComplete="organization" value={draft.name} error={errors.name}
          onChange={(event) => {
            const name = event.target.value;
            change(suggestSlug ? { name, slug: slugify(name) } : { name });
          }}
        />
        <SlugField value={draft.slug} status={slugStatus} unchanged={!isNew && draft.slug === saved.slug} error={errors.slug} onChange={(slug) => { setSuggestSlug(false); change({ slug }); }} />
        <TextArea label="Address" rows={2} autoComplete="street-address" value={draft.address} error={errors.address} onChange={(event) => change({ address: event.target.value })} />
        <div className="form-grid">
          <TextField label="Phone number" hint="Customers can call this number." type="tel" autoComplete="tel" value={draft.phone} error={errors.phone} onChange={(event) => change({ phone: event.target.value })} />
          <TextField
            label="WhatsApp number" type="tel" value={draft.whatsapp} error={errors.whatsapp}
            hint={orderNumber ? `Order requests will go to ${formatWhatsApp(orderNumber)}.` : 'Order requests from customers go to this number.'}
            onChange={(event) => change({ whatsapp: event.target.value })}
          />
        </div>
        <TextField
          label="Google review link" optional type="url" inputMode="url" value={draft.googleReviewUrl} error={errors.googleReviewUrl}
          hint="In your Google Business Profile, choose “Ask for reviews” and copy the link. Customers see it at the end of your menu."
          onChange={(event) => change({ googleReviewUrl: event.target.value })}
        />
      </section>

      <section className="card" id="settings-hours" tabIndex={-1}>
        <HoursEditor value={draft.openingHours} onChange={(openingHours) => change({ openingHours })} showErrors={Boolean(errors.openingHours)} />
      </section>

      <section className="card stack" id="settings-looks" tabIndex={-1}>
        <h2>How your menu looks</h2>
        {isNew && <p className="muted">You can leave these for later and change them in Settings.</p>}
        <LanguageChoice value={draft.defaultLanguage} onChange={(defaultLanguage) => change({ defaultLanguage })} />
        <ThemePicker theme={draft.theme} template={draft.template} brandColor={draft.brandColor} onChange={change} />
        <div className="form-grid">
          <TextArea label="About your restaurant, in English" optional value={draft.description} error={errors.description} onChange={(event) => change({ description: event.target.value })} />
          <TextArea label="About your restaurant, in Tamil" optional lang="ta" value={draft.descriptionTa} error={errors.descriptionTa} onChange={(event) => change({ descriptionTa: event.target.value })} />
        </div>
        <div className="form-grid">
          <ImagePicker label="Logo" hint="A square picture works best." savedUrl={api.images.url(logoPath)} change={images.logo} onChange={(logo) => setImages((old) => ({ ...old, logo }))} />
          <ImagePicker label="Cover photo" hint="A wide photo for the top of the menu." shape="wide" savedUrl={api.images.url(coverPath)} change={images.cover} onChange={(cover) => setImages((old) => ({ ...old, cover }))} />
        </div>
      </section>

      <div className="save-bar">
        <span role="status" className="muted">{errorCount ? `Check ${errorCount === 1 ? 'the marked field' : `the ${errorCount} marked fields`}.` : !isNew && dirty ? 'You have unsaved changes.' : ''}</span>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <Button type="submit" variant="primary" busy={busy}>{submitLabel}</Button>
      </div>
      <LeaveGuard when={dirty} />
    </form>
  );
}

const LANGUAGES: { value: Language; label: string }[] = [{ value: 'en', label: 'English' }, { value: 'ta', label: 'தமிழ் (Tamil)' }];

function LanguageChoice({ value, onChange }: { value: Language; onChange: (language: Language) => void }) {
  return (
    <fieldset className="plain-fieldset">
      <legend className="field-label">The menu opens in</legend>
      <p className="field-hint">Customers can switch language at any time.</p>
      <div className="choices">
        {LANGUAGES.map((language) => (
          <label key={language.value} className="choice">
            <input type="radio" name="language" checked={value === language.value} onChange={() => onChange(language.value)} />
            <span>{language.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
