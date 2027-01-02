import type { BrandKit, StudioDesign } from './types';

const DESIGNS_KEY = (scope: string) => `septaspark_studio_designs_${scope}`;
const BRAND_KEY = (scope: string) => `septaspark_studio_brand_${scope}`;

export function loadSavedDesigns(scope: string): StudioDesign[] {
  try {
    const raw = localStorage.getItem(DESIGNS_KEY(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedDesigns(scope: string, designs: StudioDesign[]): void {
  try {
    localStorage.setItem(DESIGNS_KEY(scope), JSON.stringify(designs.slice(0, 30)));
  } catch {
    // Quota full or storage blocked — silently skip so the UI never crashes.
  }
}

export function loadBrandKit(scope: string): BrandKit | null {
  try {
    const raw = localStorage.getItem(BRAND_KEY(scope));
    return raw ? (JSON.parse(raw) as BrandKit) : null;
  } catch {
    return null;
  }
}

export function persistBrandKit(scope: string, kit: BrandKit): void {
  try {
    localStorage.setItem(BRAND_KEY(scope), JSON.stringify(kit));
  } catch {
    // Storage blocked.
  }
}
