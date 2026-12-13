import React from 'react';
import { StyleSheet, Text, ActivityIndicator, Pressable, Platform } from 'react-native';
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

function SecondaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  textStyle,
}: SecondaryButtonProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!disabled && !loading) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      if (!reducedMotion) {
        scale.value = withTiming(0.97, {
          duration: 100,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
        });
      }
    }
  };

  const handlePressOut = () => {
    if (!reducedMotion) {
      scale.value = withSpring(1, {
        duration: 280,
        dampingRatio: 0.9,
      });
    }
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
      pressRetentionOffset={12}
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

export default React.memo(SecondaryButton);

const styles = StyleSheet.create({
  button: {
    height: ButtonHeight.secondary,
    backgroundColor: Colors.elevatedControl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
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
