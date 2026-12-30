import { useEffect, useId, useRef, useState } from 'react';
import { PhotoLibrary } from '../gallery/PhotoLibrary';
import type { LibraryPhoto } from '../gallery/photos';
import { IMAGE_TYPES, imageFileError } from '../utils/image';
import { Button } from './Button';

/** undefined = keep the saved picture, null = remove it, File = replace it when the form is saved. */
export type ImageChange = File | null | undefined;

interface Props {
  label: string;
  hint?: string;
  savedUrl: string | null;
  change: ImageChange;
  onChange: (change: ImageChange) => void;
  shape?: 'square' | 'wide';
  /** Photos of ours to choose from instead of uploading. Nothing is offered when there are none. */
  library?: { photos: readonly LibraryPhoto[]; dishNames: readonly string[] };
}

export function ImagePicker({ label, hint, savedUrl, change, onChange, shape = 'square', library }: Props) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const beforeLast = useRef<ImageChange>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [browsing, setBrowsing] = useState(false);
  const [example, setExample] = useState<{ file: File; name: string } | null>(null);

  useEffect(() => {
    if (!change) return setPreview(null);
    const url = URL.createObjectURL(change);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [change]);

  const shown = change === undefined ? savedUrl : preview;
  return (
    <div className="field">
      <span className="field-label" id={id}>{label}<span className="field-optional"> (optional)</span></span>
      {hint && <div className="field-hint" id={`${id}-hint`}>{hint}</div>}
      <div className="image-picker">
        <div className={`image-frame image-${shape}`}>{shown ? <img src={shown} alt="" onError={() => {
          // An empty or damaged file: say so now, not after saving.
          if (!change) return;
          setError('This file could not be read as a picture. Try another one.');
          onChange(beforeLast.current);
        }} /> : <span aria-hidden="true">No picture</span>}</div>
        <div className="image-actions">
          <label className="btn btn-secondary">
            {shown ? 'Change picture' : 'Choose picture'}
            <input
              type="file" className="sr-only" accept={IMAGE_TYPES.join(',')}
              aria-labelledby={id} aria-describedby={`${hint ? `${id}-hint ` : ''}${error ? `${id}-error` : ''}`.trim() || undefined}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                const problem = imageFileError(file);
                setError(problem);
                if (problem) return;
                beforeLast.current = change;
                onChange(file);
              }}
            />
          </label>
          {library && library.photos.length > 0 && <Button aria-haspopup="dialog" onClick={() => setBrowsing(true)}>Choose from our photos</Button>}
          {shown && <Button variant="quiet" onClick={() => { setError(null); onChange(savedUrl ? null : undefined); }}>Remove</Button>}
        </div>
      </div>
      {library && <div className="field-hint" role="status">{example && example.file === change && `Example photo of ${example.name} chosen. A photo of your own dish is best.`}</div>}
      {error && <div className="field-error" id={`${id}-error`} role="alert">{error}</div>}
      {browsing && library && (
        <PhotoLibrary
          photos={library.photos} dishNames={library.dishNames} onClose={() => setBrowsing(false)}
          onChoose={(file, photo) => {
            setError(null);
            setExample({ file, name: photo.nameEn });
            beforeLast.current = change;
            onChange(file);
          }}
        />
      )}
    </div>
  );
}
