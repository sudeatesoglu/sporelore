import type { Mood } from '../mood.ts';

/**
 * Colours of the controls and messages on top of the garden. Each text colour
 * is far enough from its background to read easily (WCAG AA), which a test
 * checks.
 */
export const PANEL: Readonly<Record<Mood, { readonly text: string; readonly background: string }>> =
  {
    day: { text: '#1d2f27', background: '#fafaf2' },
    night: { text: '#ecf3e4', background: '#12282a' },
  };

/** The page behind the garden, seen before it is drawn and when it cannot be. */
export const PAGE: Readonly<Record<Mood, { readonly text: string; readonly background: string }>> =
  {
    day: { text: '#1d2f27', background: '#b4cbbf' },
    night: { text: '#ecf3e4', background: '#08171b' },
  };

/** How different two colours look in brightness, from 1 (same) to 21. */
export function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const part = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
