import React from 'react';
import { StyleSheet, Text, ActivityIndicator, Pressable, View, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { ButtonHeight, Radius, FontSize, FontWeight, MotionTokens } from '@/constants/design';
import { playPrimaryTap } from '@/utils/audio';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: any;
  textStyle?: any;
  variant?: 'white' | 'gold' | 'glass';
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  textStyle,
  variant = 'white',
}: PrimaryButtonProps) {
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
      playPrimaryTap().catch(() => {});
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
        styles.buttonContainer,
        variant === 'gold' && styles.buttonGold,
        variant === 'glass' && styles.buttonGlass,
        disabled && styles.disabled,
        style,
        animatedStyle,
      ]}
    >
      {/* Top Inner Shimmer Highlight */}
      <LinearGradient
        colors={
          variant === 'gold'
            ? ['rgba(255, 255, 255, 0.4)', 'rgba(212, 175, 55, 0.1)', 'transparent']
            : ['rgba(255, 255, 255, 0.85)', 'rgba(240, 240, 240, 0.2)', 'transparent']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.8 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={variant === 'glass' ? '#FFFFFF' : '#050505'} size="small" />
        ) : (
          <Text
            style={[
              styles.text,
              variant === 'glass' && { color: '#FFFFFF' },
              textStyle,
            ]}
          >
            {title}
          </Text>
        )}
      </View>
    </AnimatedPressable>
  );
}

export default React.memo(PrimaryButton);

const styles = StyleSheet.create({
  buttonContainer: {
    height: ButtonHeight.primary,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 6,
  },
  buttonGold: {
    backgroundColor: '#F1F5F9',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.18,
  },
  buttonGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    color: '#050505',
    fontSize: FontSize.md,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
