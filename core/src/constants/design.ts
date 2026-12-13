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
  button: 9999,
  md: 20,
  card: 22,
  lg: 24,
  mainCard: 26,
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
  primary: 56,
  secondary: 46,
  small: 36,
} as const;

/**
 * [Animation Polish] Precision UI Motion Tokens (Linear & iOS Physics)
 */
export const MotionTokens = {
  // 1. Core Physics & Easing Curves (Apple HIG + Reanimated 4)
  easeOutBezier: [0.23, 1, 0.32, 1] as const,
  sheetBezier: [0.32, 0.72, 0, 1] as const,
  springSettle: {
    duration: 350,
    dampingRatio: 1,
  },
  springSheet: {
    duration: 300,
    dampingRatio: 0.85,
  },
  // Interactive & Modal Springs: critically damped (high initial velocity, rapid exponential deceleration, zero overshoot)
  modalSpring: {
    damping: 32,
    stiffness: 350,
    mass: 0.8,
  },
  // Non-Spring Timing Transitions: steep ease-out cubic-bezier bounded between 250ms and 350ms
  timingBezier: [0.16, 1, 0.3, 1] as const,
  timingDuration: 280,

  // Micro-interactions & Buttons (scale: 1 -> 0.97 in 100ms, spring back to 1 with damping: 25, stiffness: 400)
  pressDuration: 100,
  pressScale: 0.97,
  pressSpring: {
    damping: 25,
    stiffness: 400,
  },
  releaseDuration: 260,
  releaseBezier: [0.16, 1, 0.3, 1] as const,

  // Tab Transitions & Content Crossfade
  tabDuration: 250,
  tabBezier: [0.16, 1, 0.3, 1] as const,
  tabLift: 8,
  tabScaleStart: 0.99,

  // Staggered Entrance & Content Reveal (index * 40ms, 300ms, opacity: 0 -> 1, translateY: 8 -> 0)
  staggerInterval: 40,
  staggerDuration: 300,
  staggerLift: 8,
  staggerBezier: [0.16, 1, 0.3, 1] as const,
  staggerMaxItems: 10,

  // Active Tab Indicator & Nav Spring (damping: 32, stiffness: 350, mass: 0.8)
  navSpring: {
    damping: 32,
    stiffness: 350,
    mass: 0.8,
  },
} as const;
