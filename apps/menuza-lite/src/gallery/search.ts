import type { LibraryPhoto, PhotoKind } from './photos';

export interface PhotoFilter { search: string; kind: PhotoKind | '' }

const BEST_MATCHES = 6;
const names = (photo: LibraryPhoto) => [photo.nameEn, photo.nameTa, ...photo.otherNames];
const words = (text: string): string[] => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** Tamil words are spelt in many ways in English: idly and idli, vadai and vada, poori and puri. */
const simplify = (word: string) => word
  .replace(/([tdb])h/g, '$1').replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/ai$/, 'a').replace(/y$/, 'i').replace(/(\p{L})\1/gu, '$1');

/** Every word must be found, in any order. Half-typed words count. */
export function findPhotos({ search, kind }: PhotoFilter, among: readonly LibraryPhoto[]): LibraryPhoto[] {
  const wanted = words(search);
  return among.filter((photo) => {
    if (kind && photo.kind !== kind) return false;
    const known = names(photo).flatMap(words);
    return wanted.every((word) => known.some((name) => name.includes(word) || simplify(name).includes(simplify(word))));
  });
}

/** 1 when one of the photo's names is the dish name, 0 when they share no word. */
export function matchScore(photo: LibraryPhoto, dishName: string): number {
  const dish = new Set(words(dishName).map(simplify));
  if (!dish.size) return 0;
  return Math.max(...names(photo).map((name) => {
    const own = new Set(words(name).map(simplify));
    return [...own].filter((word) => dish.has(word)).length / Math.max(own.size, dish.size);
  }));
}

/** Splits the photos into those that fit the dish, best first, and the others in their usual order. */
export function splitByDish(photos: readonly LibraryPhoto[], dishNames: readonly string[]): { best: LibraryPhoto[]; others: LibraryPhoto[] } {
  const best = photos
    .map((photo) => ({ photo, score: Math.max(0, ...dishNames.map((name) => matchScore(photo, name))) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, BEST_MATCHES)
    .map(({ photo }) => photo);
  return { best, others: photos.filter((photo) => !best.includes(photo)) };
}
