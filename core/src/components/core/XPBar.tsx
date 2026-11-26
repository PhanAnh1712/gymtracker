import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getRankTitle } from '@/utils/levelSystem';

interface XPBarProps {
  level: number;
  currentXP: number;
  requiredXP: number;
  language?: string;
  showRankTitle?: boolean;
}

export default function XPBar({ level, currentXP, requiredXP, language = 'vi', showRankTitle = true }: XPBarProps) {
  const percentage = Math.min(Math.max(requiredXP > 0 ? currentXP / requiredXP : 0, 0), 1);
  const widthVal = useSharedValue(0);

  useEffect(() => {
    widthVal.value = withTiming(percentage * 100, { duration: 600 });
  }, [percentage]);

  const fillStyle = useAnimatedStyle(() => {
    return {
      width: `${widthVal.value}%`,
    };
  });

  const rankTitle = getRankTitle(level, language);

  return (
    <View style={styles.container}>
      {/* Top Header: Rank Title + Level Badge */}
      <View style={styles.headerRow}>
        <View style={styles.rankBadge}>
          <Text style={styles.rankTitleText}>{rankTitle}</Text>
        </View>
        <Text style={styles.levelNumberText}>LVL {level}</Text>
      </View>

      {/* Progress Track */}
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]}>
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.35)', '#FFFFFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>

      {/* Sub Label: XP progress */}
      <View style={styles.footerRow}>
        <Text style={styles.xpLabelText}>
          {language === 'vi' ? 'Tiến độ thăng hạng' : 'Rank progress'}
        </Text>
        <Text style={styles.xpNumbersText}>
          {currentXP.toLocaleString()} / {requiredXP.toLocaleString()} XP
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#16171B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  rankBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  rankTitleText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  levelNumberText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
    marginBottom: 8,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 2,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  xpLabelText: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '600',
  },
  xpNumbersText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});

