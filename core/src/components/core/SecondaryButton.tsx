import React from 'react';
import { StyleSheet, Text, ActivityIndicator, Pressable, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { ButtonHeight, Radius, FontSize, FontWeight, MotionTokens } from '@/constants/design';
import { playPrimaryTap } from '@/utils/audio';

interface SecondaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: any;
  textStyle?: any;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function SecondaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  textStyle,
}: SecondaryButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const handlePressIn = () => {
    if (!disabled && !loading) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      // [Animation Polish] scale: 1 -> 0.97 in 100ms
      scale.value = withTiming(0.97, {
        duration: 100,
        easing: Easing.out(Easing.quad),
      });
    }
  };

  const handlePressOut = () => {
    // [Animation Polish] Spring back to 1 (damping: 25, stiffness: 400)
    scale.value = withSpring(1, {
      damping: 25,
      stiffness: 400,
    });
  };

  const handlePress = () => {
    if (!disabled && !loading) {
      playPrimaryTap();
      onPress();
    }
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      style={[
        styles.button,
        disabled && styles.disabled,
        style,
        animatedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={Colors.text} />
      ) : (
        <Text style={[styles.text, textStyle]}>{title}</Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: ButtonHeight.secondary,
    backgroundColor: Colors.elevatedControl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radius.button,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
});
