/**
 * Core Design System — Minimalist Performance
 * Pure matte dark surfaces: #09090B Obsidian Black, #121215 Matte Charcoal.
 * Clean, sharp, flat, with crisp 1px borders and Platinum White / Ice Blue accents.
 */

import '@/global.css';

export const Colors = {
  bg: '#050506', // Volcanic Obsidian Black
  panel: '#111216', // Matte Obsidian surface
  card: '#111216', // Unified Card surface
  innerCard: '#18191F', // Slightly elevated surface
  surface: '#111216',
  surfaceElevated: '#18191F',
  surfaceGlass: '#111216',
  activePill: '#1E2028', // Unified SegmentedControl active pill
  trackBg: '#0E0F13', // Unified SegmentedControl outer track
  elevatedControl: 'rgba(255, 255, 255, 0.05)',
  borderMuted: 'rgba(255, 255, 255, 0.06)',
  borderLight: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',
  specularRim: 'rgba(255, 255, 255, 0.08)',
  text: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textTertiary: '#8E8E93', // WCAG AA >= 5.2:1 contrast on #111216 Obsidian
  accent: '#FFFFFF', // Platinum White
  accentMuted: '#E4E4E7', // Silver
  accentIce: '#38BDF8', // Ice Blue
  accentCyan: '#38BDF8', // Harmonized to Ice Blue
  accentFire: '#FF6820', // Streak / Burn Fire Orange
  accentAmber: '#FF9F0A', // Apple System Orange
  accentAmberMuted: 'rgba(255, 159, 10, 0.14)',
  accentLime: '#34C759', // Apple System Green
  accentLimeMuted: 'rgba(52, 199, 89, 0.14)',
  whiteButton: '#FFFFFF',
  whiteButtonText: '#050506',
  warning: '#FF9F0A',
  gold: '#FFFFFF',
  goldMuted: 'rgba(255, 255, 255, 0.10)',
  glassBg: '#111216',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
  glassHighlight: 'transparent',
  shadow: 'rgba(0, 0, 0, 0.50)',
  transparent: 'transparent',
} as const;

export type ColorKey = keyof typeof Colors;
