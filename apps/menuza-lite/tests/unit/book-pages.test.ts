import { describe, expect, it } from 'vitest';
import { splitIntoPages } from '../../src/publicMenu/useBookPages';

describe('splitIntoPages', () => {
  it('fills a page before it starts the next one', () => {
    expect(splitIntoPages([100, 100, 100, 100, 100], 250)).toEqual([0, 2, 4]);
    expect(splitIntoPages([100, 100], 200)).toEqual([0]);
  });

  it('gives a dish that is taller than a page one of its own', () => {
    expect(splitIntoPages([100, 400, 100], 250)).toEqual([0, 1, 2]);
    expect(splitIntoPages([400], 250)).toEqual([0]);
  });

  it('keeps one page for a category without dishes', () => {
    expect(splitIntoPages([], 250)).toEqual([0]);
  });
});
