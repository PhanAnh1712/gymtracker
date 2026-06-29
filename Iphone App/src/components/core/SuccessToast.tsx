import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { Check } from 'lucide-react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import * as Haptics from 'expo-haptics';

interface SuccessToastProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onHide: () => void;
  duration?: number;
}

export default function SuccessToast({ visible, title, subtitle, onHide, duration = 2000 }: SuccessToastProps) {
  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const timer = setTimeout(() => {
        onHide();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [visible, duration]);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeInUp.duration(280)}
      exiting={FadeOutUp.duration(220)}
      style={styles.container}
    >
      <View style={styles.blurContainer}>
        <View style={styles.iconCircle}>
          <Check size={14} color="#FFFFFF" strokeWidth={3} />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    zIndex: 9999,
    borderRadius: Radius.card || 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  blurContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(20, 20, 20, 0.96)',
  },
  iconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: FontSize.md || 15,
    fontWeight: FontWeight.semibold || '600',
  },
  subtitle: {
    color: Colors.textSecondary || '#A3A3A3',
    fontSize: FontSize.xs || 12,
    fontWeight: FontWeight.medium || '500',
    marginTop: 2,
  },
});
