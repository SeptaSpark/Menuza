import type { FontPairing, StudioFormat, StudioPalette, TextureKind } from './types';

export interface FormatMeta {
  id: StudioFormat;
  label: string;
  size: string;
  width: number;
  height: number;
  hint: string;
}

export const FORMATS: FormatMeta[] = [
  { id: 'square', label: 'Post 1:1', size: '1080×1080', width: 480, height: 480, hint: 'Instagram feed & WhatsApp share' },
  { id: 'portrait', label: 'Portrait 4:5', size: '1080×1350', width: 440, height: 550, hint: 'Best-reach Instagram carousel' },
  { id: 'story', label: 'Status 9:16', size: '1080×1920', width: 340, height: 604, hint: 'WhatsApp Status & IG Stories' },
  { id: 'banner', label: 'Banner 16:9', size: '1920×1080', width: 560, height: 315, hint: 'YouTube, web header & TV screen' },
  { id: 'card', label: 'Visiting Card', size: 'Front+Back', width: 480, height: 560, hint: 'Print-ready card with QR code' },
  { id: 'brochure', label: 'Rate Card', size: 'A5 / A4', width: 480, height: 560, hint: '3-tier catering / package pamphlet' },
  { id: 'feast', label: 'Feast Menu', size: 'A5 Welcome', width: 440, height: 580, hint: 'Function & wedding welcome menu' },
  { id: 'tents', label: 'Buffet Tents', size: '4-Up A4', width: 520, height: 440, hint: 'Foldable EN / தமிழ் counter cards' },
];

export interface TemplatePreset {
  id: string;
  name: string;
  tag: string;
  palette: StudioPalette;
  texture: TextureKind;
  font: FontPairing;
}

export const TEMPLATES: TemplatePreset[] = [
  {
    id: 'warm-peach',
    name: 'Warm Peach',
    tag: 'Signature',
    texture: 'dots',
    font: 'bricolage',
    palette: {
      bg1: '#fff9f5', bg2: '#ffe1cc', angle: 155, surface: '#ffffff',
      ink: '#1f1d1b', muted: '#5a4d46', accent: '#ea580c', border: '#eed6c8',
      badgeBg: '#1f1d1b', badgeInk: '#fff9f5',
    },
  },
  {
    id: 'banana-leaf',
    name: 'Banana Leaf',
    tag: 'Catering',
    texture: 'corners',
    font: 'tamil-sans',
    palette: {
      bg1: '#15544b', bg2: '#09221e', angle: 155, surface: 'rgba(255,255,255,0.09)',
      ink: '#f2fbf8', muted: '#b7ddd4', accent: '#e0bd74', border: 'rgba(224,189,116,0.4)',
      badgeBg: '#e0bd74', badgeInk: '#09221e',
    },
  },
  {
    id: 'festive-pongal',
    name: 'Festive Gold',
    tag: 'Pongal / Diwali',
    texture: 'double',
    font: 'tamil-serif',
    palette: {
      bg1: '#fffaf0', bg2: '#f6dfa3', angle: 165, surface: '#ffffff',
      ink: '#2a1d0c', muted: '#6b532d', accent: '#b45309', border: '#dec071',
      badgeBg: '#8a4b08', badgeInk: '#fffaf0',
    },
  },
  {
    id: 'royal-wine',
    name: 'Royal Wine',
    tag: 'Wedding',
    texture: 'double',
    font: 'tamil-serif',
    palette: {
      bg1: '#4c1120', bg2: '#23060d', angle: 160, surface: 'rgba(255,255,255,0.08)',
      ink: '#fff5f7', muted: '#e2c5ce', accent: '#e0bd74', border: 'rgba(224,189,116,0.4)',
      badgeBg: '#e0bd74', badgeInk: '#23060d',
    },
  },
  {
    id: 'midnight-espresso',
    name: 'Midnight Gold',
    tag: 'Premium',
    texture: 'dots',
    font: 'bricolage',
    palette: {
      bg1: '#2b2320', bg2: '#13100e', angle: 155, surface: 'rgba(255,249,245,0.08)',
      ink: '#fff9f5', muted: '#c8b8ad', accent: '#fb9a5c', border: 'rgba(251,154,92,0.34)',
      badgeBg: '#ea580c', badgeInk: '#fff9f5',
    },
  },
  {
    id: 'fresh-cafe',
    name: 'Mint Café',
    tag: 'Modern',
    texture: 'grid',
    font: 'bricolage',
    palette: {
      bg1: '#f0fdf7', bg2: '#d2f5e6', angle: 150, surface: '#ffffff',
      ink: '#0f2f24', muted: '#3b6456', accent: '#047857', border: '#a7e4cb',
      badgeBg: '#0f2f24', badgeInk: '#f0fdf7',
    },
  },
  {
    id: 'marigold-muhurtham',
    name: 'Muhurtham',
    tag: 'Festive',
    texture: 'corners',
    font: 'tamil-serif',
    palette: {
      bg1: '#fff4e6', bg2: '#ffd4a3', angle: 150, surface: '#ffffff',
      ink: '#3a1a08', muted: '#7a4526', accent: '#c2410c', border: '#f4b97f',
      badgeBg: '#9a3412', badgeInk: '#fff7ed',
    },
  },
  {
    id: 'minimal-paper',
    name: 'Clean Print',
    tag: 'Low Ink',
    texture: 'none',
    font: 'classic',
    palette: {
      bg1: '#ffffff', bg2: '#f7f5f2', angle: 180, surface: '#ffffff',
      ink: '#18181b', muted: '#52525b', accent: '#18181b', border: '#d4d4d8',
      badgeBg: '#18181b', badgeInk: '#ffffff',
    },
  },
];

export function fontFamilyFor(font: FontPairing): { heading: string; body: string } {
  switch (font) {
    case 'tamil-sans':
      return {
        heading: "'Anek Tamil Variable', 'Noto Sans Tamil', 'Nirmala UI', system-ui, sans-serif",
        body: "'Anek Tamil Variable', 'Noto Sans Tamil', 'Nirmala UI', system-ui, sans-serif",
      };
    case 'tamil-serif':
      return {
        heading: "'Marcellus', 'Noto Serif Tamil', Georgia, serif",
        body: "'Anek Tamil Variable', 'Noto Sans Tamil', system-ui, sans-serif",
      };
    case 'classic':
      return {
        heading: "Georgia, 'Noto Serif Tamil', serif",
        body: "system-ui, 'Noto Sans Tamil', sans-serif",
      };
    case 'bricolage':
    default:
      return {
        heading: "'Anek Tamil Variable', 'Marcellus', system-ui, sans-serif",
        body: "'Anek Tamil Variable', 'Noto Sans Tamil', system-ui, sans-serif",
      };
  }
}
