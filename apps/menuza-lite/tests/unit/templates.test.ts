import { describe, expect, it } from 'vitest';
import { lookOf, TEMPLATE_IDS } from '../../src/templates/looks';
import { GROUPS, TEMPLATES } from '../../src/templates/starters';
import { menuColours } from '../../src/utils/colour';

describe('menu templates', () => {
  it('are 50, each with its own colour and a shop described in both languages', () => {
    expect(TEMPLATES.map(({ id }) => id).sort()).toEqual([...TEMPLATE_IDS].sort());
    expect(TEMPLATES).toHaveLength(50);
    expect(new Set(TEMPLATE_IDS.map((id) => lookOf(id)?.colour)).size).toBe(50);
    expect(new Set(TEMPLATES.map(({ nameEn }) => nameEn)).size).toBe(50);
    for (const { nameTa, group } of TEMPLATES) {
      expect(nameTa).toMatch(/[஀-௿]/);
      expect(GROUPS).toHaveProperty(group);
    }
  });

  it('name every category and dish in English and Tamil, once per shop, always with the same food mark', () => {
    const marks = new Map<string, string>();
    for (const { id, sections } of TEMPLATES) {
      expect(sections.length, id).toBeGreaterThanOrEqual(3);
      const dishes = sections.flatMap((section) => section.dishes);
      expect(dishes.length, id).toBeGreaterThanOrEqual(8);
      expect(new Set(dishes.map(({ nameEn }) => nameEn)).size, id).toBe(dishes.length);
      expect([...sections, ...dishes].filter(({ nameEn, nameTa }) => !/^[A-Z]/.test(nameEn) || !/[஀-௿]/.test(nameTa) || nameEn.length > 100).map(({ nameEn }) => nameEn), id).toEqual([]);
      for (const { nameEn, foodType } of dishes) {
        expect(marks.get(nameEn) ?? foodType, `${nameEn} in ${id}`).toBe(foodType);
        marks.set(nameEn, foodType);
      }
    }
  });

  it('use colours that need no darkening to be read', () => {
    expect(TEMPLATE_IDS.filter((id) => menuColours(lookOf(id)?.colour ?? '').theme !== lookOf(id)?.colour)).toEqual([]);
  });

  it('fall back to the plain design for an unknown name', () => {
    for (const name of [null, '', 'no-such-template', 'constructor']) expect(lookOf(name)).toBeNull();
  });
});
