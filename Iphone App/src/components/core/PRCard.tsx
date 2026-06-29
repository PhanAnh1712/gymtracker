import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { TrendingUp } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { FontSize, FontWeight, Spacing, Radius } from '@/constants/design';
import CoreCard from './CoreCard';

interface PRCardProps {
  exerciseName: string;
  weight: number;
  reps: number;
  previousWeight?: number | null;
  previousReps?: number | null;
  style?: any;
}

export default function PRCard({
  exerciseName,
  weight,
  reps,
  previousWeight,
  previousReps,
  style,
}: PRCardProps) {
  // Check if there's improvement
  const hasPrevious = previousWeight !== undefined && previousWeight !== null;
  const isImproved = hasPrevious && (weight > (previousWeight || 0));

  return (
    <CoreCard variant="standard" style={[styles.card, style]}>
      <View style={styles.container}>
        <View style={styles.left}>
          <Text style={styles.exerciseName} numberOfLines={1}>
            {exerciseName}
          </Text>
          <Text style={styles.recordVal}>
            {weight} kg <Text style={styles.repsLabel}>×</Text> {reps}
          </Text>
        </View>

        <View style={styles.right}>
          {isImproved && (
            <View style={styles.badge}>
              <TrendingUp size={14} color="#050505" strokeWidth={3} />
              <Text style={styles.badgeText}>PR</Text>
            </View>
          )}

          {hasPrevious ? (
            <Text style={styles.prevText}>
              Prev: {previousWeight} kg × {previousReps}
            </Text>
          ) : (
            <Text style={styles.prevText}>First PR</Text>
          )}
        </View>
      </View>
    </CoreCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: Spacing.xs,
    padding: Spacing.md,
  },
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  left: {
    flex: 1.5,
  },
  exerciseName: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  recordVal: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: FontWeight.heavy,
    marginTop: 2,
  },
  repsLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.md,
  },
  right: {
    flex: 1,
    alignItems: 'flex-end',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.badge,
    marginBottom: 6,
  },
  badgeText: {
    color: '#050505',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    marginLeft: 2,
  },
  prevText: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
  },
});
