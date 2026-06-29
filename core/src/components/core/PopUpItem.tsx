import React, { useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

interface PopUpItemProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  style?: ViewStyle | ViewStyle[];
}

export default function PopUpItem({
  children,
  delay = 0,
  duration = 120,
  style,
}: PopUpItemProps) {
  const isFocused = useIsFocused();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(8);
  const scale = useSharedValue(0.985);

  useEffect(() => {
    if (isFocused) {
      opacity.value = 0;
      translateY.value = 8;
      scale.value = 0.985;

      opacity.value = withDelay(
        delay,
        withTiming(1, { duration: duration - 10, easing: Easing.bezier(0.25, 1, 0.5, 1) })
      );
      translateY.value = withDelay(
        delay,
        withTiming(0, { duration, easing: Easing.bezier(0.16, 1, 0.3, 1) })
      );
      scale.value = withDelay(
        delay,
        withTiming(1, { duration, easing: Easing.bezier(0.16, 1, 0.3, 1) })
      );
    } else {
      opacity.value = 0;
      translateY.value = 8;
      scale.value = 0.985;
    }
  }, [isFocused, delay, duration]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
