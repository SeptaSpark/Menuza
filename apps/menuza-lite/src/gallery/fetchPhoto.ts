import { imageFileError } from '../utils/image';
import { photoUrl, type LibraryPhoto } from './photos';

const TIMEOUT_MS = 20_000;

/** Turns a library photo into a file, so that it is saved exactly like an upload. */
export async function fetchPhoto(photo: LibraryPhoto, signal: AbortSignal): Promise<File> {
  const url = photoUrl(photo);
  if (!url) throw new Error(`The library has no file for ${photo.id}.`);
  const request = new AbortController();
  const stop = () => request.abort();
  signal.addEventListener('abort', stop);
  const timer = setTimeout(stop, TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error(`The photo answered ${response.status}.`);
    const blob = await response.blob();
    const file = new File([blob], photo.file, { type: blob.type });
    // For a missing file the site answers with its start page, which is no picture.
    const problem = imageFileError(file);
    if (problem) throw new Error(problem);
    return file;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
