import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Animate UI & Emil Kowalski Spring Tokens
 * Extracted and calibrated for React Native Reanimated (UI Thread Worklets)
 */
export const MotionTokens = {
  // Press feedback for buttons, chips, steppers (~120ms, crisp)
  press: {
    damping: 28,
    stiffness: 450,
    mass: 0.8,
  },

  // Card morphing, expanding/collapsing accordion (Critically damped, no overshoot)
  morph: {
    damping: 42,
    stiffness: 380,
    mass: 1,
  },

  // Lively bounce for checkmarks, badges, PR awards (overshoot ~12%)
  checkPop: {
    damping: 18,
    stiffness: 320,
    mass: 0.7,
  },

  // Smooth slide for tabs, segment controls, bottom sheets
  selection: {
    damping: 26,
    stiffness: 260,
    mass: 0.9,
  },

  // Rolling counter numbers (smooth deceleration without bounce)
  number: {
    damping: 38,
    stiffness: 120,
    mass: 1,
  },

  // Dismiss / close / swipe away (Fast and decisive)
  dismiss: {
    damping: 32,
    stiffness: 400,
    mass: 0.8,
  },
};

/**
 * High-precision Haptic Feedback Engine
 */
export const HapticFeedback = {
  // Light tick for steppers (+) / (-), minor sliders
  selection: () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  },

  // Light impact for button presses, card taps
  light: () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  },

  // Medium impact for toggling set complete, tab change
  medium: () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  },

  // Heavy impact for major workout actions
  heavy: () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    }
  },

  // Success celebration vibration for set complete / workout finished
  success: () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  },
};
