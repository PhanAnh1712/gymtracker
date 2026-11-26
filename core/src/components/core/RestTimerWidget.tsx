import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Platform } from 'react-native';
import { Moon, ChevronsRight } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useRestTimer } from '@/context/RestTimerContext';
import { useLanguage } from '@/context/LanguageContext';
import { Colors } from '@/constants/theme';
import { Radius, FontSize, FontWeight, Spacing } from '@/constants/design';
import { playSFX } from '@/utils/audio';

export default function RestTimerWidget() {
  const { language } = useLanguage();
  const { isActive, timeLeft, stopTimer, addTime } = useRestTimer();

  if (!isActive || timeLeft <= 0) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Animated.View 
      entering={FadeInDown.duration(300)} 
      exiting={FadeOutDown.duration(200)}
      style={styles.floatingContainer}
    >
      <BlurView intensity={Platform.OS === 'ios' ? 45 : 20} tint="dark" style={styles.blurBackdrop}>
        {/* Left section: Icon + Label + Timer */}
        <View style={styles.timerSection}>
          <View style={styles.labelRow}>
            <Moon size={14} color="#E2E8F0" style={{ marginRight: 6 }} />
            <Text style={styles.label}>{language === 'vi' ? 'Nghỉ ngơi' : 'Rest'}</Text>
          </View>
          <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>
        </View>

        {/* Right section: Control buttons */}
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={() => {
              playSFX('bop_high').catch(() => {});
              addTime(-15);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.adjustBtnText}>-15s</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={() => {
              playSFX('bop_high').catch(() => {});
              addTime(15);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.adjustBtnText}>+15s</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => {
              playSFX('dingdoo_skip').catch(() => {});
              stopTimer();
            }}
            activeOpacity={0.7}
          >
            <ChevronsRight size={18} color="#050506" strokeWidth={2.8} />
          </TouchableOpacity>
        </View>
      </BlurView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    bottom: 24,
    left: '5%',
    right: '5%',
    width: '90%',
    height: 72,
    borderRadius: 36, // Capsule shape
    overflow: 'hidden',
    backgroundColor: 'rgba(18, 20, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.65,
    shadowRadius: 32,
    elevation: 16,
    zIndex: 999,
  },
  blurBackdrop: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  timerSection: {
    flexDirection: 'column',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  label: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: FontWeight.semibold,
    letterSpacing: 0.3,
  },
  timerText: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: FontWeight.heavy,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  adjustBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: FontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  skipBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
});
