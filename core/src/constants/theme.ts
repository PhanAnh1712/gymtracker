/**
 * Core Design System — Minimalist Performance
 * Pure matte dark surfaces: #09090B Obsidian Black, #121215 Matte Charcoal.
 * Clean, sharp, flat, with crisp 1px borders and Platinum White / Ice Blue accents.
 */

import '@/global.css';

export const Colors = {
  bg: '#09090B', // Obsidian Black
  panel: '#121215', // Matte Charcoal surface
  card: '#121215', // Matte Charcoal
  innerCard: '#18181B', // Slightly elevated surface
  surface: '#121215',
  surfaceElevated: '#1C1C21',
  surfaceGlass: '#121215',
  elevatedControl: 'rgba(255, 255, 255, 0.04)',
  borderMuted: 'rgba(255, 255, 255, 0.06)',
  borderLight: 'rgba(255, 255, 255, 0.08)',
  specularRim: 'rgba(255, 255, 255, 0.06)',
  text: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textTertiary: '#71717A',
  accent: '#FFFFFF', // Platinum White
  accentMuted: '#E4E4E7', // Silver
  accentIce: '#38BDF8', // Ice Blue
  accentCyan: '#38BDF8', // Harmonized to Ice Blue
  accentLime: '#10B981', // Clean Emerald
  accentLimeMuted: 'rgba(16, 185, 129, 0.12)',
  accentAmber: '#E4E4E7',
  accentAmberMuted: 'rgba(228, 228, 231, 0.12)',
  whiteButton: '#FFFFFF',
  whiteButtonText: '#09090B',
  warning: '#A1A1AA',
  gold: '#FFFFFF',
  goldMuted: 'rgba(255, 255, 255, 0.10)',
  glassBg: '#121215',
  glassBorder: 'rgba(255, 255, 255, 0.06)',
  glassHighlight: 'transparent',
  shadow: 'rgba(0, 0, 0, 0.50)',
  transparent: 'transparent',
} as const;

export type ColorKey = keyof typeof Colors;
