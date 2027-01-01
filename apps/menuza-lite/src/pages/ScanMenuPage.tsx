import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useBusiness } from '../auth/BusinessProvider';
import { Button, LinkButton } from '../components/Button';
import { AFTER_SAVE, LeaveGuard } from '../components/owner/LeaveGuard';
import { MenuTabs } from '../components/owner/MenuTabs';
import { ScanCheck } from '../components/owner/ScanCheck';
import { PageHeader } from '../components/PageHeader';
import { ErrorState, ListLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { NO_DRAFT, withScan, type Draft } from '../menuScan/draft';
import { CARD_TYPES, findPhotoProblems } from '../menuScan/pages';
import type { PhotoProblem } from '../menuScan/quality';
import { scanCard, type ScanStep } from '../menuScan/scan';
import { addDishes, fetchNames, type NewSection } from '../services/addDishes';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/menu-scan.css';
import '../styles/owner-pages.css';

const NOTHING_FOUND = 'No dishes with prices were found. Hold the card upright, fill the picture with it and use good light. Photograph a large card one part at a time.';

/** Turns a photo or PDF of a printed menu into dishes. The owner checks every line before anything is added. */
export default function ScanMenuPage() {
  usePageTitle('Scan your menu card');
  const api = useApi();
  const notify = useToast();
  const navigate = useNavigate();
  const { business } = useBusiness();
  const names = useLoad(useCallback(() => fetchNames(api, business.id), [api, business.id]));
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [choosing, setChoosing] = useState(true);
  const [step, setStep] = useState<ScanStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doubt, setDoubt] = useState<{ files: File[]; problems: Set<PhotoProblem> } | null>(null);
  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), []);

  const scan = async (files: File[], anyway = false) => {
    if (!files.length || step) return;
    const control = new AbortController();
    reading.current = control;
    setError(null);
    setDoubt(null);
    setStep({ step: 'loading', share: 0, page: 1, pages: 1 });
    try {
      const problems = anyway ? null : await findPhotoProblems(files);
      if (control.signal.aborted) return;
      if (problems?.size) {
        setDoubt({ files, problems });
        return;
      }
      const found = await scanCard(files, (next) => { if (!control.signal.aborted) setStep(next); }, control.signal);
      if (control.signal.aborted) return;
      if (found.length) {
        setDraft((old) => withScan(old, found));
        setChoosing(false);
      } else setError(NOTHING_FOUND);
    } catch (cause) {
      if (!control.signal.aborted) setError(errorMessage(cause));
    } finally {
      if (reading.current === control) setStep(null);
    }
  };
  const cancel = () => {
    reading.current?.abort();
    reading.current = null;
    setStep(null);
  };

  const add = async (sections: NewSection[], onAdded: (count: number) => void) => {
    try {
      notify(await addDishes(api, business.id, sections, onAdded));
    } catch (cause) {
      names.reload();
      throw cause;
    }
    void navigate('/dashboard/menu', { state: AFTER_SAVE });
  };

  return (
    <>
      <MenuTabs />
      <PageHeader title="Scan your menu card">SeptaMenu reads the dishes and prices from your printed menu. You check them, then add them.</PageHeader>
      <LeaveGuard when={draft.dishes.length > 0} />
      {names.error && !names.data && <ErrorState message={names.error} onRetry={names.reload} />}
      {!names.data && !names.error && <ListLoader rows={3} />}
      {names.data && (step ? <Reading step={step} onCancel={cancel} />
        : doubt ? <Doubt problems={doubt.problems} many={doubt.files.length > 1} onFiles={(files) => void scan(files)} onUse={() => void scan(doubt.files, true)} />
        : choosing ? <Choose error={error} onFiles={(files) => void scan(files)} onBack={draft.dishes.length ? () => { setError(null); setChoosing(false); } : undefined} />
          : <ScanCheck draft={draft} onChange={setDraft} categories={[...names.data.categories.values()]} onMenu={names.data.dishes} onAdd={add} onScanMore={() => setChoosing(true)} />)}
    </>
  );
}

function Choose({ error, onFiles, onBack }: { error: string | null; onFiles: (files: File[]) => void; onBack?: () => void }) {
  const pick = (input: HTMLInputElement) => {
    const files = [...input.files ?? []];
    // So that choosing the same file again counts as a change.
    input.value = '';
    onFiles(files);
  };
  return (
    <section className="card stack scan-choose" aria-labelledby="scan-choose">
      <h2 id="scan-choose">{onBack ? 'Add another page' : 'Start with a picture of your menu'}</h2>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <label className="btn btn-primary scan-camera">Take a photo<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => pick(event.target)} /></label>
        <label className="btn btn-secondary">Choose photos or a PDF<input className="sr-only" type="file" accept={CARD_TYPES} multiple onChange={(event) => pick(event.target)} /></label>
        {onBack && <Button variant="quiet" onClick={onBack}>Back to the dishes</Button>}
      </div>
      <ul className="scan-tips">
        <li>Lay the card flat and take the photo from straight above, in good light.</li>
        <li>Printed English and Tamil can be read. Handwriting cannot.</li>
        <li>Your picture stays on this device. It is not sent to SeptaMenu or anyone else.</li>
        <li>The first time, about 8 MB is downloaded for reading. Use Wi-Fi if your data is limited.</li>
      </ul>
      {!onBack && <p className="muted">No printed menu? <LinkButton variant="quiet" to="/dashboard/menu?add=1">Add dishes yourself</LinkButton></p>}
    </section>
  );
}

function Doubt({ problems, many, onFiles, onUse }: { problems: Set<PhotoProblem>; many: boolean; onFiles: (files: File[]) => void; onUse: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const how = [problems.has('dark') && 'too dark', problems.has('blurred') && 'blurred'].filter(Boolean).join(' or ');
  return (
    <section className="card stack" aria-labelledby="scan-doubt">
      <h2 id="scan-doubt" ref={title} tabIndex={-1}>{many ? `Some photos look ${how}` : `This photo looks ${how}`}</h2>
      <p>More names and prices may be read wrongly. {problems.has('dark') ? 'Move to a brighter place or switch on a light.' : 'Hold the phone still and tap the card on the screen to focus.'}</p>
      <div className="row">
        <label className="btn btn-primary">Take another<input className="sr-only" type="file" accept={CARD_TYPES} multiple={many} capture={many ? undefined : 'environment'} onChange={(event) => { const files = [...event.target.files ?? []]; event.target.value = ''; onFiles(files); }} /></label>
        <Button onClick={onUse}>Use it anyway</Button>
      </div>
    </section>
  );
}

function Reading({ step: { step, share, page, pages }, onCancel }: { step: ScanStep; onCancel: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const what = step === 'loading' ? 'Getting the text reader ready' : pages > 1 ? `Reading page ${page} of ${pages}` : 'Reading your menu';
  return (
    <section className="card stack scan-reading" aria-labelledby="scan-reading">
      <h2 id="scan-reading" ref={title} tabIndex={-1}>One moment</h2>
      <p role="status">{what}…</p>
      <progress aria-label={what} max={100} value={Math.round(share * 100)} />
      <p className="muted">A page can take up to a minute on an older phone. Keep this page open.</p>
      <div><Button onClick={onCancel}>Cancel</Button></div>
    </section>
  );
}
