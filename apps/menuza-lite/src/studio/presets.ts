import type { ElementKind, FontPairing, StudioFormat, StudioPalette, TextureKind } from './types';

export interface FormatMeta {
  id: StudioFormat;
  label: string;
  size: string;
  hint: string;
}

export const FORMATS: FormatMeta[] = [
  { id: 'square', label: 'Post 1:1', size: '1080×1080', hint: 'Instagram feed & WhatsApp share' },
  { id: 'portrait', label: 'Portrait 4:5', size: '1080×1350', hint: 'Best-reach Instagram carousel' },
  { id: 'story', label: 'Status 9:16', size: '1080×1920', hint: 'WhatsApp Status & IG Stories' },
  { id: 'banner', label: 'Banner 16:9', size: '1920×1080', hint: 'YouTube, web header & TV screen' },
  { id: 'card', label: 'Visiting Card', size: 'Front+Back', hint: 'Print-ready card with QR code' },
  { id: 'brochure', label: 'Rate Card', size: 'A5 / A4', hint: '3-tier catering / package pamphlet' },
  { id: 'feast', label: 'Feast Menu', size: 'A5 Welcome', hint: 'Function & wedding welcome menu' },
  { id: 'tents', label: 'Buffet Tents', size: '4-Up A4', hint: 'Foldable EN / தமிழ் counter cards' },
];

export type OccasionGroup = 'all' | 'festivals' | 'weddings' | 'offers' | 'catering' | 'business';
export type ToneFilter = 'all' | 'light' | 'dark' | 'festive' | 'minimal';

export interface TemplatePreset {
  id: string;
  name: string;
  tag: string;
  occasion: Exclude<OccasionGroup, 'all'>;
  tone: Exclude<ToneFilter, 'all'>;
  palette: StudioPalette;
  texture: TextureKind;
  font: FontPairing;
  sampleBadge?: string;
  sampleHeadline?: string;
  sampleSubtitle?: string;
}

export const OCCASION_GROUPS: { id: OccasionGroup; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'festivals', label: 'Festivals' },
  { id: 'weddings', label: 'Weddings' },
  { id: 'offers', label: 'Offers' },
  { id: 'catering', label: 'Catering' },
  { id: 'business', label: 'Business' },
];

export const TONE_FILTERS: { id: ToneFilter; label: string }[] = [
  { id: 'all', label: 'All Styles' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'festive', label: 'Festive' },
  { id: 'minimal', label: 'Minimal' },
];

const PEACH: StudioPalette = { bg1: '#fff9f5', bg2: '#ffe1cc', angle: 155, surface: '#ffffff', ink: '#1f1d1b', muted: '#5a4d46', accent: '#ea580c', border: '#eed6c8', badgeBg: '#1f1d1b', badgeInk: '#fff9f5' };
const LEAF: StudioPalette = { bg1: '#15544b', bg2: '#08201c', angle: 155, surface: 'rgba(255,255,255,0.09)', ink: '#f2fbf8', muted: '#b7ddd4', accent: '#e0bd74', border: 'rgba(224,189,116,0.4)', badgeBg: '#e0bd74', badgeInk: '#08201c' };
const GOLD: StudioPalette = { bg1: '#fffaf0', bg2: '#f6dfa3', angle: 165, surface: '#ffffff', ink: '#2a1d0c', muted: '#6b532d', accent: '#b45309', border: '#dec071', badgeBg: '#8a4b08', badgeInk: '#fffaf0' };
const WINE: StudioPalette = { bg1: '#4c1120', bg2: '#23060d', angle: 160, surface: 'rgba(255,255,255,0.08)', ink: '#fff5f7', muted: '#e2c5ce', accent: '#e0bd74', border: 'rgba(224,189,116,0.4)', badgeBg: '#e0bd74', badgeInk: '#23060d' };
const ESPRESSO: StudioPalette = { bg1: '#2b2320', bg2: '#13100e', angle: 155, surface: 'rgba(255,249,245,0.08)', ink: '#fff9f5', muted: '#c8b8ad', accent: '#fb9a5c', border: 'rgba(251,154,92,0.34)', badgeBg: '#ea580c', badgeInk: '#fff9f5' };
const MINT: StudioPalette = { bg1: '#f0fdf7', bg2: '#d2f5e6', angle: 150, surface: '#ffffff', ink: '#0f2f24', muted: '#3b6456', accent: '#047857', border: '#a7e4cb', badgeBg: '#0f2f24', badgeInk: '#f0fdf7' };
const MARIGOLD: StudioPalette = { bg1: '#fff4e6', bg2: '#ffd4a3', angle: 150, surface: '#ffffff', ink: '#3a1a08', muted: '#7a4526', accent: '#c2410c', border: '#f4b97f', badgeBg: '#9a3412', badgeInk: '#fff7ed' };
const CLEAN: StudioPalette = { bg1: '#ffffff', bg2: '#f7f5f2', angle: 180, surface: '#ffffff', ink: '#18181b', muted: '#52525b', accent: '#18181b', border: '#d4d4d8', badgeBg: '#18181b', badgeInk: '#ffffff' };
const ROYAL_BLUE: StudioPalette = { bg1: '#172554', bg2: '#0b122b', angle: 155, surface: 'rgba(255,255,255,0.08)', ink: '#eff6ff', muted: '#bfdbfe', accent: '#fbbf24', border: 'rgba(251,191,36,0.38)', badgeBg: '#fbbf24', badgeInk: '#0b122b' };
const ROSE: StudioPalette = { bg1: '#fff1f2', bg2: '#fecdd3', angle: 155, surface: '#ffffff', ink: '#4c0519', muted: '#881337', accent: '#be123c', border: '#fda4af', badgeBg: '#881337', badgeInk: '#fff1f2' };

export const TEMPLATES: TemplatePreset[] = [
  // Signature & Catering
  { id: 'warm-peach', name: 'Warm Peach', tag: 'Signature', occasion: 'offers', tone: 'light', texture: 'dots', font: 'bricolage', palette: PEACH },
  { id: 'banana-leaf', name: 'Banana Leaf', tag: 'Catering', occasion: 'catering', tone: 'dark', texture: 'corners', font: 'tamil-sans', palette: LEAF, sampleBadge: 'CATERING PACKAGE', sampleHeadline: 'Traditional Banana Leaf Feast' },
  { id: 'live-counter', name: 'Live Counter', tag: 'Catering', occasion: 'catering', tone: 'festive', texture: 'dots', font: 'tamil-sans', palette: MARIGOLD, sampleBadge: 'LIVE COUNTER', sampleHeadline: 'Dosa, Chaat & Live Counters' },
  { id: 'buffet-pro', name: 'Grand Buffet', tag: 'Catering', occasion: 'catering', tone: 'dark', texture: 'double', font: 'tamil-serif', palette: ESPRESSO, sampleBadge: 'GRAND BUFFET', sampleHeadline: 'Royal Buffet Spread' },
  // Festivals
  { id: 'pongal', name: 'Pongal Special', tag: 'Pongal', occasion: 'festivals', tone: 'festive', texture: 'double', font: 'tamil-serif', palette: GOLD, sampleBadge: 'HAPPY PONGAL', sampleHeadline: 'Pongal Special Feast', sampleSubtitle: 'பொங்கல் நல்வாழ்த்துக்கள் · Pre-order your festive banana leaf meal.' },
  { id: 'puthandu', name: 'Tamil New Year', tag: 'Puthandu', occasion: 'festivals', tone: 'festive', texture: 'corners', font: 'tamil-serif', palette: MARIGOLD, sampleBadge: 'PUTHANDU SPECIAL', sampleHeadline: 'Tamil New Year Menu', sampleSubtitle: 'இனிய தமிழ் புத்தாண்டு நல்வாழ்த்துக்கள்!' },
  { id: 'diwali', name: 'Diwali Sweets', tag: 'Diwali', occasion: 'festivals', tone: 'dark', texture: 'double', font: 'tamil-serif', palette: WINE, sampleBadge: 'DIWALI 2027', sampleHeadline: 'Festive Sweet & Feast Box', sampleSubtitle: 'Freshly made sweets, savouries & family catering combos.' },
  { id: 'ramzan', name: 'Ramzan Feast', tag: 'Ramzan / Eid', occasion: 'festivals', tone: 'dark', texture: 'corners', font: 'bricolage', palette: ROYAL_BLUE, sampleBadge: 'EID SPECIAL', sampleHeadline: 'Royal Biryani & Iftar Box', sampleSubtitle: 'Slow-cooked bucket biryani & festive platters for gatherings.' },
  { id: 'christmas', name: 'Christmas Feast', tag: 'Christmas', occasion: 'festivals', tone: 'festive', texture: 'dots', font: 'classic', palette: ROSE, sampleBadge: 'CHRISTMAS SPECIAL', sampleHeadline: 'Holiday Dinner Combo', sampleSubtitle: 'Celebrate with family platters, cakes & warm hospitality.' },
  { id: 'onam', name: 'Onam Sadya', tag: 'Onam', occasion: 'festivals', tone: 'light', texture: 'double', font: 'tamil-serif', palette: GOLD, sampleBadge: 'ONAM SADYA', sampleHeadline: 'Grand Onam Sadya Leaf', sampleSubtitle: '20+ authentic dishes served on fresh banana leaf.' },
  { id: 'navaratri', name: 'Navaratri / Pooja', tag: 'Navaratri', occasion: 'festivals', tone: 'festive', texture: 'corners', font: 'tamil-serif', palette: MARIGOLD, sampleBadge: 'FESTIVE BOOKINGS', sampleHeadline: 'Pooja & Sundal Catering', sampleSubtitle: 'Bulk prasadam, snacks & festive meal packs on time.' },
  { id: 'new-year', name: 'New Year Party', tag: 'New Year', occasion: 'festivals', tone: 'dark', texture: 'dots', font: 'bricolage', palette: ESPRESSO, sampleBadge: 'NEW YEAR 2027', sampleHeadline: 'New Year Family Feast', sampleSubtitle: 'Kickstart 2027 with our signature celebration combo.' },
  // Weddings & Family Ceremonies
  { id: 'muhurtham', name: 'Muhurtham', tag: 'Wedding', occasion: 'weddings', tone: 'festive', texture: 'double', font: 'tamil-serif', palette: MARIGOLD, sampleBadge: 'MUHURTHAM 2027', sampleHeadline: 'Subha Muhurtham Feast', sampleSubtitle: 'Complete wedding hospitality with authentic South Indian flavours.' },
  { id: 'reception', name: 'Reception Night', tag: 'Reception', occasion: 'weddings', tone: 'dark', texture: 'double', font: 'tamil-serif', palette: WINE, sampleBadge: 'RECEPTION', sampleHeadline: 'Grand Reception Package', sampleSubtitle: 'Curated dinner buffet, live counters & warm service.' },
  { id: 'engagement', name: 'Engagement', tag: 'Nichayathartham', occasion: 'weddings', tone: 'light', texture: 'corners', font: 'tamil-serif', palette: ROSE, sampleBadge: 'ENGAGEMENT', sampleHeadline: 'Nichayathartham Package', sampleSubtitle: 'Intimate elegance for your special family celebration.' },
  { id: 'haldi', name: 'Haldi / Nalangu', tag: 'Haldi', occasion: 'weddings', tone: 'festive', texture: 'dots', font: 'bricolage', palette: GOLD, sampleBadge: 'HALDI & NALANGU', sampleHeadline: 'Morning Celebration Setup', sampleSubtitle: 'Bright tiffin spreads, fresh juices & joyful vibes.' },
  { id: 'housewarming', name: 'Housewarming', tag: 'Gruhapravesham', occasion: 'weddings', tone: 'light', texture: 'double', font: 'tamil-sans', palette: PEACH, sampleBadge: 'HOUSEWARMING', sampleHeadline: 'Gruhapravesham Catering', sampleSubtitle: 'Early morning breakfast & auspicious banana leaf lunch.' },
  { id: 'seemantham', name: 'Baby Shower', tag: 'Seemantham', occasion: 'weddings', tone: 'light', texture: 'dots', font: 'tamil-serif', palette: ROSE, sampleBadge: 'SEEMANTHAM', sampleHeadline: 'Baby Shower Special Menu', sampleSubtitle: 'Traditional variety rice feast & sweet platters.' },
  { id: 'birthday', name: 'Birthday Party', tag: 'Birthday', occasion: 'weddings', tone: 'light', texture: 'grid', font: 'bricolage', palette: MINT, sampleBadge: 'BIRTHDAY BASH', sampleHeadline: 'Party Catering Pack', sampleSubtitle: 'Crowd-pleasing starters, snacks & dessert boxes.' },
  // Daily Offers
  { id: 'weekend-biryani', name: 'Weekend Biryani', tag: 'Bestseller', occasion: 'offers', tone: 'dark', texture: 'dots', font: 'bricolage', palette: ESPRESSO, sampleBadge: 'WEEKEND SPECIAL', sampleHeadline: 'Bucket Biryani Combo', sampleSubtitle: 'Serves 4–5 guests · Hot, fragrant & ready on WhatsApp.' },
  { id: 'lunch-combo', name: 'Lunch Combo', tag: 'Daily Deal', occasion: 'offers', tone: 'light', texture: 'grid', font: 'bricolage', palette: MINT, sampleBadge: 'LUNCH COMBO', sampleHeadline: 'Fresh Everyday Meals', sampleSubtitle: 'Order before 1 PM · Zero delivery commission.' },
  { id: 'coupon-drop', name: 'Discount Coupon', tag: 'Promo Code', occasion: 'offers', tone: 'light', texture: 'corners', font: 'bricolage', palette: PEACH, sampleBadge: 'LIMITED OFFER', sampleHeadline: 'Flat 20% Off Orders', sampleSubtitle: 'Show this poster or scan QR to claim your discount.' },
  // Business Milestones & Trust
  { id: 'grand-opening', name: 'Grand Opening', tag: 'Launch', occasion: 'business', tone: 'dark', texture: 'corners', font: 'bricolage', palette: ROYAL_BLUE, sampleBadge: 'GRAND OPENING', sampleHeadline: 'We Are Now Open!', sampleSubtitle: 'Visit us today for exclusive opening-week offers.' },
  { id: 'review-card', name: 'Google Review', tag: '5★ Trust', occasion: 'business', tone: 'light', texture: 'dots', font: 'bricolage', palette: GOLD, sampleBadge: 'LOVED OUR SERVICE?', sampleHeadline: 'Leave Us a 5-Star Review', sampleSubtitle: 'Scan the QR code below — takes just 15 seconds.' },
  { id: 'hiring', name: 'We Are Hiring', tag: 'Jobs', occasion: 'business', tone: 'dark', texture: 'grid', font: 'bricolage', palette: LEAF, sampleBadge: 'WE ARE HIRING', sampleHeadline: 'Join Our Growing Team', sampleSubtitle: 'Chefs, servers & event coordinators · Apply on WhatsApp.' },
  { id: 'clean-print', name: 'Clean Print', tag: 'Low Ink', occasion: 'business', tone: 'minimal', texture: 'none', font: 'classic', palette: CLEAN },
];

export interface ElementPreset {
  kind: ElementKind;
  label: string;
  text: string;
  bg: string;
  color: string;
  rotation: number;
}

export const ELEMENT_PRESETS: ElementPreset[] = [
  // Promo Stamps
  { kind: 'stamp', label: '20% OFF', text: '20% OFF', bg: '#ea580c', color: '#ffffff', rotation: -6 },
  { kind: 'stamp', label: 'COMBO DEAL', text: 'COMBO DEAL', bg: '#1f1d1b', color: '#fff9f5', rotation: -4 },
  { kind: 'stamp', label: 'BESTSELLER', text: 'BESTSELLER', bg: '#e0bd74', color: '#1f1d1b', rotation: 4 },
  { kind: 'stamp', label: 'LIMITED SLOTS', text: 'LIMITED SLOTS', bg: '#b91c1c', color: '#ffffff', rotation: -3 },
  { kind: 'stamp', label: 'PURE VEG', text: 'PURE VEG', bg: '#166534', color: '#ffffff', rotation: 0 },
  { kind: 'stamp', label: 'HALAL', text: 'HALAL', bg: '#0f766e', color: '#ffffff', rotation: 0 },
  { kind: 'stamp', label: 'FREE DELIVERY', text: 'FREE DELIVERY', bg: '#1d4ed8', color: '#ffffff', rotation: -2 },
  { kind: 'stamp', label: 'NEW LAUNCH', text: 'NEW LAUNCH', bg: '#7c2d12', color: '#fff7ed', rotation: 3 },
  { kind: 'stamp', label: 'EARLY BIRD', text: 'EARLY BIRD', bg: '#854d0e', color: '#fef9c3', rotation: -4 },
  // Trust Badges
  { kind: 'trust', label: '4.9★ Google', text: '4.9★ Google Rated', bg: '#ffffff', color: '#1f1d1b', rotation: 0 },
  { kind: 'trust', label: '500+ Events', text: '500+ Events Served', bg: '#faf3e1', color: '#78350f', rotation: 0 },
  { kind: 'trust', label: '10+ Years', text: '10+ Years Experience', bg: '#f0fdf4', color: '#166534', rotation: 0 },
  { kind: 'trust', label: 'Hygiene Certified', text: 'Hygiene Certified', bg: '#eff6ff', color: '#1e3a8a', rotation: 0 },
  // Special Blocks
  { kind: 'coupon', label: 'Coupon Box', text: 'USE CODE: SPARK10', bg: '#fffaf0', color: '#9a3412', rotation: 0 },
  { kind: 'text', label: 'Custom Text', text: 'Terms & conditions apply · Book early', bg: 'transparent', color: '#5a4d46', rotation: 0 },
  { kind: 'divider', label: 'Accent Divider', text: '', bg: '#e0bd74', color: '#e0bd74', rotation: 0 },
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
