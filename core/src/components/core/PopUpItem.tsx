import React, { useCallback } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { ViewStyle } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MotionTokens } from '@/constants/design';

interface PopUpItemProps {
  children: React.ReactNode;
  index?: number;
  delay?: number;
  duration?: number;
  style?: ViewStyle | ViewStyle[];
}

// [Animation Polish] Steep ease-out cubic-bezier strictly 300ms (0.16, 1, 0.3, 1)
const STAGGER_EASING = Easing.bezier(0.16, 1, 0.3, 1);

export default function PopUpItem({
  children,
  index,
  delay,
  duration = MotionTokens.staggerDuration,
  style,
}: PopUpItemProps) {
  // [Animation Polish] Sequential staggered delay: index * 40ms
  const computedDelay = delay !== undefined 
    ? delay 
    : (index !== undefined ? Math.min(index, MotionTokens.staggerMaxItems - 1) * MotionTokens.staggerInterval : 0);

  const opacity = useSharedValue<number>(0);
  const translateY = useSharedValue<number>(MotionTokens.staggerLift);

  useFocusEffect(
    useCallback(() => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);

      opacity.value = 0;
      translateY.value = MotionTokens.staggerLift;

      // [Animation Polish] Combine opacity: 0 -> 1 and translateY: 8 -> 0 over 300ms
      opacity.value = withDelay(
        computedDelay,
        withTiming(1, { duration, easing: STAGGER_EASING })
      );
      translateY.value = withDelay(
        computedDelay,
        withTiming(0, { duration, easing: STAGGER_EASING })
      );

      return () => {
        cancelAnimation(opacity);
        cancelAnimation(translateY);
        opacity.value = 0;
        translateY.value = MotionTokens.staggerLift;
      };
    }, [computedDelay, duration])
  );

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
      transform: [
        { translateY: translateY.value },
      ],
    };
  });

  return (
    <Animated.View style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
