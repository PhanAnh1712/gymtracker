import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Moon, ChevronsRight } from 'lucide-react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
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
      {/* Left section: Icon + Label + Timer */}
      <View style={styles.timerSection}>
        <View style={styles.labelRow}>
          <Moon size={14} color="#3B82F6" style={{ marginRight: 6 }} />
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
          <ChevronsRight size={22} color="#050505" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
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
    height: 78,
    borderRadius: 39, // Capsule shape
    backgroundColor: 'rgba(11, 11, 11, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
    zIndex: 999, // Ensure it floats on top of everything
  },
  timerSection: {
    flexDirection: 'column',
    justifyContent: 'center',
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
    fontSize: 26,
    fontWeight: FontWeight.heavy,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  adjustBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: FontWeight.bold,
  },
  skipBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
});
