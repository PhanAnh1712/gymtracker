import React, { useEffect, useRef } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { StyleProp, ViewStyle } from 'react-native';
import { MotionTokens } from '@/constants/design';

interface PopUpItemProps {
  children: React.ReactNode;
  index?: number;
  delay?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

const STAGGER_EASING = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * Subtle one-time entrance reveal on initial mount.
 * Per Apple HIG / expo-animation: never re-animate on tab switches (high-frequency action).
 */
function PopUpItem({
  children,
  index,
  delay,
  duration = 260,
  style,
}: PopUpItemProps) {
  const reducedMotion = useReducedMotion();
  const hasAnimatedRef = useRef(false);

  const computedDelay =
    delay !== undefined
      ? delay
      : index !== undefined
      ? Math.min(index, MotionTokens.staggerMaxItems - 1) * 32
      : 0;

  const opacity = useSharedValue<number>(reducedMotion ? 1 : 0);
  const translateY = useSharedValue<number>(reducedMotion ? 0 : 6);

  useEffect(() => {
    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }

    opacity.value = withDelay(
      computedDelay,
      withTiming(1, { duration, easing: STAGGER_EASING })
    );
    translateY.value = withDelay(
      computedDelay,
      withTiming(0, { duration, easing: STAGGER_EASING })
    );
  }, [computedDelay, duration, opacity, translateY, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

export default React.memo(PopUpItem);
