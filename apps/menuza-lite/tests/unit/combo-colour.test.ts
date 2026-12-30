import { describe, expect, it } from 'vitest';
import { contrast, menuColours } from '../../src/utils/colour';
import { comboFoodType, comboText, regularPrice } from '../../src/utils/combo';
import { normalizeReviewLink } from '../../src/utils/reviewLink';

describe('menu colours', () => {
  it.each(['#ffffff', '#ffd400', '#ff0000', '#00ff00', '#0c8a78', '#7a1f5c', '#000000', '#888888', '#6fe0c9'])('keep text readable for %s', (picked) => {
    const { theme, deep, wash } = menuColours(picked);
    for (const [text, behind] of [['#ffffff', theme], ['#ffffff', deep], [theme, '#fbf6e9'], [theme, wash], [deep, wash]] as const) {
      expect(contrast(text, behind)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('leave a dark enough colour as it was chosen', () => {
    expect(menuColours('#7a1f5c').theme).toBe('#7a1f5c');
  });
});

describe('combos', () => {
  it('count repeated dishes, add up to the paisa and take the strictest food mark', () => {
    const idli = { id: 'a', name: 'Idli', price: 40.1, foodType: 'veg' } as const;
    const curry = { id: 'b', name: 'Egg curry', price: 80.2, foodType: 'egg' } as const;
    expect(comboText([idli, curry, idli], (dish) => dish.name)).toBe('2 x Idli + Egg curry');
    expect(regularPrice([idli, curry, idli])).toBe(160.4);
    expect([comboFoodType([idli]), comboFoodType([idli, curry]), comboFoodType([curry, { foodType: 'non_veg' }])]).toEqual(['veg', 'egg', 'non_veg']);
  });
});

it('review links are Google’s only', () => {
  expect(normalizeReviewLink(' g.page/r/abc/review ')).toBe('https://g.page/r/abc/review');
  expect(normalizeReviewLink('http://maps.app.goo.gl/abc')).toBe('https://maps.app.goo.gl/abc');
  expect(normalizeReviewLink('https://maps.google.com/?cid=123')).toBe('https://maps.google.com/?cid=123');
  expect(normalizeReviewLink('')).toBe('');
  for (const bad of ['https://example.com', 'https://www.google.com/url?q=https://example.com', 'https://g.page@example.com/', 'https://www.google.com/maps/../url?q=https://evil.example', 'https://www.google.com/maps/%2e%2E/url?q=x', 'https://www.google.com/maps/..\\url', 'https://maps.google.com/url?q=https://evil.example', 'https://share.google/abc', 'javascript:alert(1)']) expect(normalizeReviewLink(bad)).toBeNull();
});
