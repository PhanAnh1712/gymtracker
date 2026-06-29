import React from 'react';
import { StyleSheet, Pressable, View, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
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
      scale.value = withTiming(0.985, { duration: 100 });
      opacity.value = withTiming(0.95, { duration: 100 });
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, { damping: 15, stiffness: 260 });
      opacity.value = withTiming(1, { duration: 150 });
    }
  };

  const cardRadiusMap = {
    hero: 30,
    main: 26,
    standard: 22,
    inner: 18,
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
    backgroundColor: '#111111', // Deep charcoal/warm black
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 22, // Padding main card 22-26
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 8,
  },
});

