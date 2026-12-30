import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KINDS, PHOTOS, type LibraryPhoto } from '../../src/gallery/photos';
import { findPhotos, matchScore, splitByDish } from '../../src/gallery/search';

const photo = (id: string, nameEn: string, nameTa: string, kind: LibraryPhoto['kind'], ...otherNames: string[]): LibraryPhoto => ({
  id, nameEn, nameTa, kind, otherNames, file: `${id}.webp`, author: 'Test', licence: 'CC0', licenceUrl: 'https://example.com/licence', sourceUrl: 'https://example.com/source',
});
const SAMPLE = [
  photo('idli', 'Idli', 'இட்லி', 'tiffin'),
  photo('vada', 'Medu Vada', 'மெது வடை', 'tiffin', 'ulundu vadai'),
  photo('rava-dosa', 'Rava Dosa', 'ரவா தோசை', 'tiffin', 'onion rava dosa'),
  photo('plain-dosa', 'Plain Dosa', 'சாதா தோசை', 'tiffin'),
  photo('chicken-biryani', 'Chicken Biryani', 'சிக்கன் பிரியாணி', 'rice', 'briyani'),
  photo('coffee', 'Filter Coffee', 'ஃபில்டர் காபி', 'drinks', 'kaapi'),
];
const ids = (photos: readonly LibraryPhoto[]) => photos.map(({ id }) => id);
const search = (text: string, kind: LibraryPhoto['kind'] | '' = '') => ids(findPhotos({ search: text, kind }, SAMPLE));

describe('searching the photo library', () => {
  it('finds dishes in English and Tamil, in any word order', () => {
    expect(search('')).toHaveLength(SAMPLE.length);
    expect(search('dosa')).toEqual(['rava-dosa', 'plain-dosa']);
    expect(search('  DOSA rava ')).toEqual(['rava-dosa']);
    expect(search('தோசை')).toEqual(['rava-dosa', 'plain-dosa']);
    expect(search('இட்லி')).toEqual(['idli']);
    expect(search('pizza')).toEqual([]);
  });

  it('understands other spellings, and words still being typed', () => {
    expect(search('idly')).toEqual(['idli']);
    expect(search('dosai')).toEqual(['rava-dosa', 'plain-dosa']);
    expect(search('vadai')).toEqual(['vada']);
    expect(search('briyani')).toEqual(['chicken-biryani']);
    expect(search('coffe')).toEqual(['coffee']);
  });

  it('keeps to the chosen kind', () => {
    expect(search('', 'drinks')).toEqual(['coffee']);
    expect(search('idli', 'drinks')).toEqual([]);
  });
});

describe('photos that fit the dish', () => {
  it('scores an exact name highest and an unrelated one zero', () => {
    const [idli, , rava, plain] = SAMPLE as [LibraryPhoto, LibraryPhoto, LibraryPhoto, LibraryPhoto];
    expect(matchScore(idli, 'Idly')).toBe(1);
    expect(matchScore(idli, 'இட்லி')).toBe(1);
    expect(matchScore(rava, 'Onion Rava Dosa')).toBe(1);
    expect(matchScore(plain, 'Onion Rava Dosa')).toBeCloseTo(1 / 3);
    expect(matchScore(idli, 'Onion Rava Dosa')).toBe(0);
    expect(matchScore(idli, ' - ')).toBe(0);
  });

  it('puts them first, best first, and loses no photo', () => {
    const { best, others } = splitByDish(SAMPLE, ['Plain dosai', '']);
    expect(ids(best)).toEqual(['plain-dosa', 'rava-dosa']);
    expect(best.length + others.length).toBe(SAMPLE.length);
    expect(ids(splitByDish(SAMPLE, ['', 'ரவா தோசை']).best)[0]).toBe('rava-dosa');
    expect(splitByDish(SAMPLE, ['', ''])).toEqual({ best: [], others: SAMPLE });
  });
});

describe('the library itself', () => {
  it('has a file and full credits for every photo, and no file without credits', () => {
    const files = readdirSync('src/gallery/photos');
    expect(files.length).toBeGreaterThan(0);
    expect(files.sort()).toEqual(PHOTOS.map(({ file }) => file).sort());
    expect(new Set(ids(PHOTOS)).size).toBe(PHOTOS.length);
    for (const entry of PHOTOS) {
      expect(entry.kind in KINDS, entry.id).toBe(true);
      expect(entry.nameEn.trim() && entry.nameTa.trim(), entry.id).toBeTruthy();
      if (entry.illustration) continue;
      expect(entry.author.trim(), entry.id).toBeTruthy();
      expect([entry.licenceUrl, entry.sourceUrl].every((url) => url.startsWith('https://')), entry.id).toBe(true);
    }
  });
});
