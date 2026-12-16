import React from 'react';
import { StyleSheet, Pressable, View, ViewStyle, StyleProp, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { playPrimaryTap } from '@/utils/audio';

interface CoreCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
  variant?: 'hero' | 'main' | 'standard' | 'inner';
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS_EASE = Easing.bezier(0.23, 1, 0.32, 1);

const CARD_RADIUS_MAP = {
  hero: 28,
  main: 22,
  standard: 18,
  inner: 14,
} as const;

function CoreCard({ children, onPress, style, variant = 'main' }: CoreCardProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handlePressIn = () => {
    if (!onPress) return;
    playPrimaryTap().catch(() => {});
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (!reducedMotion) {
      scale.value = withTiming(0.975, { duration: 100, easing: PRESS_EASE });
    }
    opacity.value = withTiming(0.92, { duration: 100 });
  };

  const handlePressOut = () => {
    if (!onPress) return;
    if (!reducedMotion) {
      scale.value = withSpring(1, { duration: 280, dampingRatio: 0.9 });
    }
    opacity.value = withTiming(1, { duration: 140 });
  };

  const cardStyle = [
    styles.card,
    { borderRadius: CARD_RADIUS_MAP[variant] },
    style,
  ];

  if (!onPress) {
    return <View style={cardStyle}>{children}</View>;
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      pressRetentionOffset={12}
      style={[cardStyle, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

export default React.memo(CoreCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderCurve: 'continuous',
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
  },
});
