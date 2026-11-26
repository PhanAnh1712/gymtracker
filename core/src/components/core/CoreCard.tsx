import React from 'react';
import { StyleSheet, Pressable, View, ViewStyle, StyleProp, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { Radius, Spacing } from '@/constants/design';

interface CoreCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
  variant?: 'hero' | 'main' | 'standard' | 'inner';
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function CoreCard({ children, onPress, style, variant = 'main' }: CoreCardProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
      opacity: opacity.value,
    };
  });

  const handlePressIn = () => {
    if (onPress) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      // [Animation Polish] scale: 1 -> 0.97 in 100ms
      scale.value = withTiming(0.97, {
        duration: 100,
        easing: Easing.out(Easing.quad),
      });
      opacity.value = withTiming(0.92, { duration: 100 });
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      // [Animation Polish] Spring back to 1 (damping: 25, stiffness: 400)
      scale.value = withSpring(1, {
        damping: 25,
        stiffness: 400,
      });
      opacity.value = withTiming(1, { duration: 150 });
    }
  };

  const cardRadiusMap = {
    hero: 28,
    main: 22,
    standard: 18,
    inner: 14,
  };

  const cardStyle = [
    styles.card,
    { borderRadius: cardRadiusMap[variant] },
    style,
  ];

  if (!onPress) {
    return (
      <View style={cardStyle}>
        {children}
      </View>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[cardStyle, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
  },
});

