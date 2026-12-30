import type { Theme } from '../types';

/** The same colours as the themes in public-menu.css. */
export const THEME_COLOURS: Record<Theme, string> = { burgundy: '#6b182a', coffee: '#6b3f22', leaf: '#2f6b2f', chilli: '#a32a1c' };

type Rgb = [number, number, number];

/** The menu's page colour. Text in the restaurant's colour is drawn on it, and white text on the colour. */
const PAPER: Rgb = [251, 246, 233];
/** Above the 4.5 that WCAG asks for, because the same text is also drawn on the pale wash. */
const CONTRAST = 5.4;

export const isColour = (text: string) => /^#[0-9a-f]{6}$/.test(text);

const parse = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;
const format = (rgb: Rgb) => `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
const mix = (from: Rgb, to: Rgb, share: number) => from.map((part, index) => part + ((to[index] ?? 0) - part) * share) as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((part) => {
    const value = part / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(parse(a)), luminance(parse(b))].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** The shades a menu needs, made from any colour. A pale one is darkened until text in it can be read. */
export function menuColours(hex: string): { theme: string; deep: string; wash: string } {
  let theme = parse(hex);
  while (contrast(format(theme), format(PAPER)) < CONTRAST) theme = mix(theme, [0, 0, 0], 0.04);
  return { theme: format(theme), deep: format(mix(theme, [0, 0, 0], 0.36)), wash: format(mix(theme, PAPER, 0.9)) };
}
