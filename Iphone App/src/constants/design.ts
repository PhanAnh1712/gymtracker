/**
 * Core Design Tokens
 */

import { Platform } from 'react-native';

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Radius = {
  badge: 10,
  sm: 10,
  chip: 14,
  smallButton: 14,
  input: 16,
  row: 16,
  segmented: 16,
  tab: 16,
  button: 16,
  md: 20,
  card: 20,
  lg: 24,
  mainCard: 24,
  xl: 28,
  largeContainer: 28,
  hero: 28,
  nav: 32,
  pill: 9999,
} as const;

export const FontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 21,
  xxl: 30,
  hero: 36,
  stat: 48,
} as const;

export const FontWeight = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  heavy: '800' as const,
  black: '900' as const,
};

export const Timing = {
  fast: 150,
  normal: 250,
  slow: 350,
} as const;

export const BottomNav = {
  height: 72,
  bottomOffset: Platform.OS === 'ios' ? 24 : 16,
  widthPercent: 0.86,
  blur: 24,
} as const;

export const ButtonHeight = {
  primary: 52,
  secondary: 44,
  small: 36,
} as const;
