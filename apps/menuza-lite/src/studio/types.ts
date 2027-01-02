export type StudioFormat =
  | 'square'
  | 'portrait'
  | 'story'
  | 'banner'
  | 'card'
  | 'brochure'
  | 'feast'
  | 'tents';

export type TextureKind = 'none' | 'dots' | 'grid' | 'double' | 'corners';
export type FontPairing = 'bricolage' | 'tamil-sans' | 'tamil-serif' | 'classic';
export type TextAlign = 'left' | 'center' | 'right';
export type LogoShape = 'rounded' | 'circle' | 'square';
export type QrStyle = 'card' | 'badge' | 'plain' | 'dark';
export type PriceStyle = 'text' | 'pill' | 'tag';
export type LayerId = 'header' | 'badge' | 'photo' | 'headline' | 'subtitle' | 'items' | 'price' | 'qr' | 'footer';
export type ElementKind = 'stamp' | 'trust' | 'coupon' | 'text' | 'divider';

export interface CustomElement {
  id: string;
  kind: ElementKind;
  text: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  bg: string;
  color: string;
  locked: boolean;
}

export interface LayerState {
  visible: boolean;
  locked: boolean;
  x: number;
  y: number;
  scale: number;
}

export interface StudioPalette {
  bg1: string;
  bg2: string;
  angle: number;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  border: string;
  badgeBg: string;
  badgeInk: string;
}

export interface StudioContent {
  businessName: string;
  badge: string;
  headline: string;
  subtitle: string;
  price: string;
  phone: string;
  location: string;
  handle: string;
  itemsText: string;
  qrUrl: string;
  photoUrl: string | null;
  logoUrl: string | null;
  tiers: { name: string; price: string; note: string }[];
}

export interface StudioStyle {
  palette: StudioPalette;
  texture: TextureKind;
  font: FontPairing;
  align: TextAlign;
  headlineSize: number;
  bodySize: number;
  letterSpacing: number;
  uppercase: boolean;
  radius: number;
  photoOpacity: number;
  photoOverlay: number;
  logoShape: LogoShape;
  logoSize: number;
  qrStyle: QrStyle;
  qrSize: number;
  priceStyle: PriceStyle;
  showVegDots: boolean;
  showBrandFooter: boolean;
  showCutMarks: boolean;
}

export interface StudioDesign {
  id: string;
  name: string;
  format: StudioFormat;
  templateId: string;
  content: StudioContent;
  style: StudioStyle;
  layers: Record<LayerId, LayerState>;
  elements: CustomElement[];
  updatedAt: number;
}

export interface BrandKit {
  businessName: string;
  phone: string;
  location: string;
  handle: string;
  logoUrl: string | null;
  accent: string;
  bg1: string;
  bg2: string;
  ink: string;
  font: FontPairing;
}

export const ALL_LAYERS: { id: LayerId; label: string }[] = [
  { id: 'header', label: 'Brand Header & Logo' },
  { id: 'badge', label: 'Top Badge / Tag' },
  { id: 'photo', label: 'Hero Photo' },
  { id: 'headline', label: 'Headline' },
  { id: 'subtitle', label: 'Description' },
  { id: 'items', label: 'Dishes / Highlights' },
  { id: 'price', label: 'Offer / Rate' },
  { id: 'qr', label: 'QR Code Block' },
  { id: 'footer', label: 'Contact Footer' },
];

export const DEFAULT_LAYER_STATE = (): Record<LayerId, LayerState> => ({
  header: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  badge: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  photo: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  headline: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  subtitle: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  items: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  price: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  qr: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
  footer: { visible: true, locked: false, x: 0, y: 0, scale: 1 },
});

/** Auto-pick crisp readable ink (#1f1d1b or #fff9f5) on any hex background color. */
export function readableOn(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1f1d1b';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.56 ? '#1f1d1b' : '#fff9f5';
}
