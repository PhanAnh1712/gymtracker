/**
 * Core Design System — Premium Black & White Minimalist
 * Dark mode only. No bright colors. Grayscale accent.
 */

import '@/global.css';

export const Colors = {
  bg: '#050505',
  panel: '#0B0B0B',
  card: '#111111',
  innerCard: '#151515',
  surface: '#181818',
  surfaceGlass: 'rgba(11, 11, 11, 0.72)',
  elevatedControl: 'rgba(255, 255, 255, 0.04)',
  borderMuted: 'rgba(255, 255, 255, 0.06)',
  borderLight: 'rgba(255, 255, 255, 0.10)',
  text: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textTertiary: '#6B6B6B',
  accent: '#FFFFFF',
  accentMuted: '#D6D6D6',
  warning: '#BDBDBD',
  gold: '#D4AF37',
  goldMuted: 'rgba(212, 175, 55, 0.2)',
  glassBg: 'rgba(10, 10, 10, 0.88)',
  glassBorder: 'rgba(255, 255, 255, 0.06)',
  glassHighlight: 'rgba(255, 255, 255, 0.04)',
  shadow: 'rgba(0, 0, 0, 0.55)',
  transparent: 'transparent',
} as const;

export type ColorKey = keyof typeof Colors;
