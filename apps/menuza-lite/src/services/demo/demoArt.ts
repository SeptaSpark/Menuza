/** Files, not data in the script, because the page may only fetch from its own address. */
const PHOTOS = import.meta.glob<string>('../../gallery/photos/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
const FOLDER = 'demo/';

/** The address of a sample dish's library photo, or null for any other picture. */
export const samplePhotoUrl = (path: string): string | null =>
  path.startsWith(FOLDER) ? (PHOTOS[`../../gallery/photos/${path.slice(FOLDER.length)}`] ?? null) : null;
