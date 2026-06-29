import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { FontSize, FontWeight, Spacing } from '@/constants/design';
import { LinearGradient } from 'expo-linear-gradient';

interface XPBarProps {
  level: number;
  currentXP: number;
  requiredXP: number;
}

export default function XPBar({ level, currentXP, requiredXP }: XPBarProps) {
  const percentage = Math.min(Math.max(currentXP / requiredXP, 0), 1);
  const widthVal = useSharedValue(0);

  useEffect(() => {
    widthVal.value = withTiming(percentage * 100, { duration: 600 });
  }, [percentage]);

  const fillStyle = useAnimatedStyle(() => {
    return {
      width: `${widthVal.value}%`,
    };
  });

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.levelText}>Level {level}</Text>
        <Text style={styles.xpText}>
          {currentXP} / {requiredXP} XP
        </Text>
      </View>

      <View style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]}>
          <LinearGradient
            colors={['#F6D36B', '#D4AF37', '#8A681D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: Spacing.xs,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.xs - 2,
  },
  levelText: {
    color: '#8E8E93',
    fontSize: FontSize.xs,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
  xpText: {
    color: '#636366',
    fontSize: FontSize.xs - 2,
    fontWeight: '400',
  },
  track: {
    height: 4,
    backgroundColor: '#1C1C1E',
    borderRadius: 2,
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    overflow: 'hidden',
    position: 'relative',
  },
});

