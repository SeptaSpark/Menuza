import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import '../styles/gallery.css';
import { fetchPhoto } from './fetchPhoto';
import { KINDS, photoUrl, type LibraryPhoto, type PhotoKind } from './photos';
import { findPhotos, splitByDish, type PhotoFilter } from './search';

const ALL: PhotoFilter = { search: '', kind: '' };

interface Props {
  photos: readonly LibraryPhoto[];
  /** What the dish is called in the form, in each language. Fitting photos come first. */
  dishNames: readonly string[];
  onChoose: (file: File, photo: LibraryPhoto) => void;
  onClose: () => void;
}

export function PhotoLibrary({ photos, dishNames, onChoose, onClose }: Props) {
  const [filter, setFilter] = useState(ALL);
  const [loading, setLoading] = useState<LibraryPhoto | null>(null);
  const [failed, setFailed] = useState<LibraryPhoto | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const choose = async (photo: LibraryPhoto) => {
    if (loading) return;
    const current = new AbortController();
    request.current = current;
    setLoading(photo);
    setFailed(null);
    try {
      const file = await fetchPhoto(photo, current.signal);
      if (current.signal.aborted) return;
      onChoose(file, photo);
      onClose();
    } catch {
      if (current.signal.aborted) return;
      setFailed(photo);
      setLoading(null);
    }
  };

  const found = findPhotos(filter, photos);
  const { best, others } = splitByDish(found, dishNames);
  const kinds = (Object.keys(KINDS) as PhotoKind[]).filter((kind) => photos.some((photo) => photo.kind === kind));
  const tiles = { loading, onChoose: (photo: LibraryPhoto) => void choose(photo) };

  // Outside the dish form, so that Enter in the search box does not save the dish.
  return createPortal(
    <Dialog title="Choose a photo" onClose={onClose} className="gallery-dialog">
      <div className="stack">
        <p className="gallery-note">These are example photos. A photo of your own dish is best, because customers may expect the dish to look like the picture.</p>
        <div className="gallery-filters" role="search">
          <input ref={search} className="input" type="search" aria-label="Search photos" placeholder="Dish, in English or Tamil" value={filter.search} onChange={(event) => setFilter({ ...filter, search: event.target.value })} />
          <select className="input" aria-label="Kind of dish" value={filter.kind} onChange={(event) => setFilter({ ...filter, kind: kinds.find((kind) => kind === event.target.value) ?? '' })}>
            <option value="">All kinds</option>
            {kinds.map((kind) => <option key={kind} value={kind}>{KINDS[kind]}</option>)}
          </select>
        </div>
        <p className="sr-only" role="status">{found.length === 1 ? '1 photo' : `${found.length} photos`}</p>
        {best.length > 0 && <PhotoGrid title="Best matches for your dish" photos={best} {...tiles} />}
        {others.length > 0 && <PhotoGrid title={best.length > 0 ? 'Other photos' : 'Photos'} photos={others} {...tiles} />}
        {found.length === 0 && (
          <div className="empty-state">
            <p>No photo found. Try another word, or upload your own picture.</p>
            <Button onClick={() => { setFilter(ALL); search.current?.focus(); }}>Show all photos</Button>
          </div>
        )}
        <Credits photos={photos} />
      </div>
      {failed && (
        <div className="gallery-failed">
          <p className="form-error" role="alert">The photo of {failed.nameEn} could not be loaded. Check your internet connection and try again.</p>
          <Button onClick={() => void choose(failed)}>Try again</Button>
        </div>
      )}
    </Dialog>,
    document.body,
  );
}

interface GridProps { title: string; photos: readonly LibraryPhoto[]; loading: LibraryPhoto | null; onChoose: (photo: LibraryPhoto) => void }

function PhotoGrid({ title, photos, loading, onChoose }: GridProps) {
  const id = useId();
  return (
    <section className="gallery-section" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <ul className="gallery-grid">
        {photos.map((photo) => (
          <li key={photo.id}>
            <button type="button" className="gallery-photo" aria-labelledby={`${id}-${photo.id}`} aria-busy={loading === photo || undefined} aria-disabled={loading !== null || undefined} onClick={() => onChoose(photo)}>
              <span className="gallery-picture">
                <img src={photoUrl(photo)} alt={`Photo of ${photo.nameEn}`} width={400} height={300} loading="lazy" decoding="async" />
                {loading === photo && <span className="gallery-loading"><span className="spinner spinner-large" aria-hidden="true" /></span>}
              </span>
              <span className="gallery-name" id={`${id}-${photo.id}`}><span>{photo.nameEn}</span> <span lang="ta">{photo.nameTa}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Credits({ photos }: { photos: readonly LibraryPhoto[] }) {
  const made = photos.filter((photo) => photo.illustration);
  return (
    <details className="extra-details gallery-credits">
      <summary>Photo credits</summary>
      <p className="field-hint">Thank you to the photographers. We cropped the photos and made them smaller.</p>
      {made.length > 0 && <p className="field-hint">These show how the dish usually looks. They are not photos of real food: {made.map(({ nameEn }) => nameEn).join(', ')}.</p>}
      <ul>
        {photos.map((photo) => !photo.illustration && (
          <li key={photo.id}>
            {photo.nameEn}: {photo.author}. <a href={photo.licenceUrl} target="_blank" rel="noopener noreferrer">{photo.licence}<span className="sr-only"> licence of the {photo.nameEn} photo</span></a>, <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">source<span className="sr-only"> of the {photo.nameEn} photo</span></a>
          </li>
        ))}
      </ul>
    </details>
  );
}
