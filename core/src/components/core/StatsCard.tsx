import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { Colors } from '@/constants/theme';
import { FontSize, FontWeight, Spacing, Radius } from '@/constants/design';
import CoreCard from './CoreCard';

interface StatsCardProps {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
  style?: any;
  animate?: boolean;
  suffix?: string;
  decimalPlaces?: number;
}

const CountUpText = ({
  value,
  suffix = '',
  decimalPlaces = 0,
  style,
}: {
  value: number;
  suffix?: string;
  decimalPlaces?: number;
  style?: any;
}) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    if (end === 0) {
      setDisplayValue(0);
      return;
    }
    const duration = 650; // ms
    const startTime = performance.now();

    let animationFrameId: number;

    const updateNumber = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Easing out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * easeProgress;

      setDisplayValue(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(updateNumber);
      }
    };

    animationFrameId = requestAnimationFrame(updateNumber);
    return () => cancelAnimationFrame(animationFrameId);
  }, [value]);

  return (
    <Text style={style}>
      {displayValue.toFixed(decimalPlaces)}
      {suffix}
    </Text>
  );
};

export default function StatsCard({
  value,
  label,
  icon,
  style,
  animate = false,
  suffix = '',
  decimalPlaces = 0,
}: StatsCardProps) {
  const isNumeric = typeof value === 'number';

  return (
    <CoreCard variant="standard" style={[styles.card, style]}>
      <View style={styles.container}>
        <View style={styles.textGroup}>
          {animate && isNumeric ? (
            <CountUpText
              value={value as number}
              suffix={suffix}
              decimalPlaces={decimalPlaces}
              style={styles.value}
            />
          ) : (
            <Text style={styles.value} numberOfLines={1}>
              {value}
            </Text>
          )}
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>
        {icon && <View style={styles.iconContainer}>{icon}</View>}
      </View>
    </CoreCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginHorizontal: 4,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textGroup: {
    flex: 1,
  },
  value: {
    color: '#FFFFFF',
    fontSize: 32, // Large metric
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  label: {
    color: '#A3A3A3', // Secondary text
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
    letterSpacing: 0.3,
    lineHeight: 13,
    textTransform: 'uppercase',
  },
  iconContainer: {
    marginLeft: 6,
    opacity: 0.7,
  },
});

