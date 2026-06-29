import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Radius } from '@/constants/design';

const { width } = Dimensions.get('window');

interface SkeletonProps {
  style?: any;
}

export function Skeleton({ style }: SkeletonProps) {
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.75, { duration: 1000 }),
        withTiming(0.4, { duration: 1000 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  return <Animated.View style={[styles.skeleton, animatedStyle, style]} />;
}

// Workout Detail Screen Skeleton layout
export function WorkoutDetailSkeleton() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Skeleton style={styles.backBtn} />
        <Skeleton style={styles.headerTitle} />
        <Skeleton style={styles.deleteBtn} />
      </View>
      
      {/* Hero Card */}
      <Skeleton style={styles.heroCard} />
      
      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <Skeleton style={styles.statCard} />
        <Skeleton style={styles.statCard} />
        <Skeleton style={styles.statCard} />
        <Skeleton style={styles.statCard} />
      </View>

      {/* Title */}
      <Skeleton style={styles.sectionTitle} />

      {/* Exercise Rows */}
      <View style={styles.list}>
        <Skeleton style={styles.rowCard} />
        <Skeleton style={styles.rowCard} />
        <Skeleton style={styles.rowCard} />
      </View>
    </View>
  );
}

// Exercise Detail Screen Skeleton layout
export function ExerciseDetailSkeleton() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Skeleton style={styles.backBtn} />
        <Skeleton style={styles.headerTitleShort} />
        <View style={{ width: 40 }} />
      </View>
      
      {/* Exercise Name */}
      <Skeleton style={styles.exerciseName} />
      
      {/* Categories chips */}
      <View style={styles.chipsRow}>
        <Skeleton style={styles.chip} />
        <Skeleton style={styles.chip} />
      </View>
      
      {/* Image Placeholder */}
      <Skeleton style={styles.exerciseImage} />

      {/* Difficulty Row */}
      <Skeleton style={styles.difficultyRow} />

      {/* Personal Best Card */}
      <Skeleton style={styles.prCard} />

      {/* Accordions */}
      <Skeleton style={styles.accordionHeader} />
      <Skeleton style={styles.accordionHeader} />
    </View>
  );
}

// Add Routine / Exercise Search Screen Skeleton layout
export function AddRoutineSkeleton() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Skeleton style={styles.backBtn} />
        <Skeleton style={styles.headerTitle} />
        <View style={{ width: 40 }} />
      </View>

      {/* Input Placeholder */}
      <Skeleton style={styles.inputBar} />
      <Skeleton style={styles.inputBar} />

      {/* Scroll list header */}
      <Skeleton style={styles.sectionTitleShort} />

      {/* Exercise Rows */}
      <View style={styles.list}>
        <Skeleton style={styles.exRow} />
        <Skeleton style={styles.exRow} />
        <Skeleton style={styles.exRow} />
        <Skeleton style={styles.exRow} />
      </View>
    </View>
  );
}

// Active Workout Screen Skeleton layout
export function ActiveWorkoutSkeleton() {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Skeleton style={styles.backBtn} />
        <Skeleton style={styles.headerTitle} />
        <Skeleton style={styles.backBtn} />
      </View>

      {/* Progress Track */}
      <Skeleton style={styles.progressTrack} />

      {/* Active Exercise Card */}
      <View style={styles.activeWorkoutContent}>
        <Skeleton style={styles.exerciseImage} />
        <View style={styles.chipsRow}>
          <Skeleton style={styles.exerciseName} />
        </View>
        <Skeleton style={styles.rowCard} />
        <Skeleton style={styles.rowCard} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: '#151515',
    borderRadius: Radius.badge,
  },
  container: {
    flex: 1,
    backgroundColor: '#050505',
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 54,
    marginBottom: 20,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#111111',
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#111111',
  },
  headerTitle: {
    width: 140,
    height: 22,
    backgroundColor: '#111111',
  },
  headerTitleShort: {
    width: 80,
    height: 22,
    backgroundColor: '#111111',
  },
  heroCard: {
    width: '100%',
    height: 120,
    borderRadius: Radius.xl,
    marginBottom: 20,
    backgroundColor: '#111111',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  statCard: {
    width: '22%',
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: '#111111',
  },
  sectionTitle: {
    width: 120,
    height: 18,
    marginBottom: 16,
    backgroundColor: '#111111',
  },
  sectionTitleShort: {
    width: 150,
    height: 18,
    marginTop: 20,
    marginBottom: 16,
    backgroundColor: '#111111',
  },
  list: {
    gap: 12,
  },
  rowCard: {
    width: '100%',
    height: 72,
    borderRadius: Radius.row,
    backgroundColor: '#111111',
  },
  exRow: {
    width: '100%',
    height: 64,
    borderRadius: Radius.row,
    backgroundColor: '#111111',
  },
  exerciseName: {
    width: '60%',
    height: 28,
    borderRadius: Radius.badge,
    marginBottom: 12,
    backgroundColor: '#111111',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    width: 70,
    height: 24,
    borderRadius: Radius.chip,
    backgroundColor: '#111111',
  },
  exerciseImage: {
    width: '100%',
    height: 180,
    borderRadius: Radius.xl,
    marginBottom: 20,
    backgroundColor: '#111111',
  },
  difficultyRow: {
    width: '45%',
    height: 20,
    marginBottom: 20,
    backgroundColor: '#111111',
  },
  prCard: {
    width: '100%',
    height: 90,
    borderRadius: Radius.lg,
    marginBottom: 20,
    backgroundColor: '#111111',
  },
  accordionHeader: {
    width: '100%',
    height: 48,
    borderRadius: Radius.row,
    marginBottom: 10,
    backgroundColor: '#111111',
  },
  inputBar: {
    width: '100%',
    height: 44,
    borderRadius: Radius.input,
    marginBottom: 12,
    backgroundColor: '#111111',
  },
  progressTrack: {
    width: '100%',
    height: 4,
    marginBottom: 20,
    backgroundColor: '#111111',
  },
  activeWorkoutContent: {
    flex: 1,
  },
});
