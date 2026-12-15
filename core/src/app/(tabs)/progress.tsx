import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Dimensions,
  Platform,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { InteractionManager } from '@/utils/interaction';
import { Award, Calendar, Clock, Weight, Flame, TrendingUp, Plus, Trash2, X, Scale } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { Spacing, FontSize, FontWeight, Radius } from '@/constants/design';
import { getDatabase, type PersonalRecord, getWeightLogs, logWeight, deleteWeightLog, type WeightLog } from '@/database/db';
import { PRCard, CoreCard, ScreenTransition, PopUpItem, Skeleton, SegmentedControl } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import * as Haptics from 'expo-haptics';
import { type MuscleSetCount, type MuscleExerciseMap } from '@/components/muscle/MuscleMap';
import { type Slug } from '@/components/muscle/types';
import { Svg, Path, Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';

import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  withDelay,
  withSpring,
  FadeInDown,
  SlideInDown,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type MetricKey = 'volume' | 'sessions' | 'prs' | 'time';

const MetricTabBar = ({
  activeMetric,
  onSelect,
  labels,
}: {
  activeMetric: MetricKey;
  onSelect: (m: MetricKey) => void;
  labels: Record<MetricKey, string>;
}) => {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = ['volume', 'sessions', 'prs', 'time'].indexOf(activeMetric);
  
  const slideX = useSharedValue(0);
  
  useEffect(() => {
    if (containerWidth > 0 && activeIndex !== -1) {
      const tabWidth = containerWidth / 4;
      // Center the 16px wide indicator under the active tab item
      slideX.value = withTiming(activeIndex * tabWidth + (tabWidth - 16) / 2, {
        duration: 250,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
      });
    }
  }, [activeIndex, containerWidth]);

  const animatedSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value }],
  }));

  return (
    <View 
      style={styles.tabsRow}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      {(['volume', 'sessions', 'prs', 'time'] as MetricKey[]).map((key) => {
        const active = activeMetric === key;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            style={styles.tabItem}
          >
            <Text style={[styles.tabItemText, active ? styles.tabItemTextActive : styles.tabItemTextInactive]}>
              {labels[key]}
            </Text>
          </Pressable>
        );
      })}
      
      {containerWidth > 0 && (
        <Animated.View 
          style={[
            styles.tabUnderlineIndicator, 
            animatedSlideStyle
          ]}
        />
      )}
    </View>
  );
};

interface WorkoutHistory {
  id: number;
  name: string;
  start_time: string;
  total_volume: number;
  total_sets: number;
  total_reps: number;
  duration_minutes: number;
  local_date?: string;
  pr_count?: number;
  unlocks?: { unlock_type: string; unlock_id: string }[];
}

// 1. Helper to calculate Day Index (0 = Monday, ..., 6 = Sunday)
const getDayIndex = (dateStr: string) => {
  const d = new Date(dateStr);
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  return day === 0 ? 6 : day - 1; // Map to 0 = Mon, ..., 6 = Sun
};

// 2. CountUp Text Component for smooth metric transitions
const CountUpText = ({
  value,
  suffix = '',
  prefix = '',
  style,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  style?: any;
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const start = prevValueRef.current;
    const end = value;
    prevValueRef.current = value;

    if (start === end) {
      setDisplayValue(end);
      return;
    }
    if (end === 0) {
      setDisplayValue(0);
      return;
    }
    const duration = 380; // ms
    const startTime = performance.now();

    let animationFrameId: number;

    const updateNumber = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (end - start) * easeProgress);

      setDisplayValue(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(updateNumber);
      }
    };

    animationFrameId = requestAnimationFrame(updateNumber);
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [value]);

  return (
    <Text style={style}>
      {prefix}
      {displayValue.toLocaleString()}
      {suffix}
    </Text>
  );
};

// 3. Animating Capsule Bar Chart Column Component (Orbix Studio 3D Pill Style)
const ChartBar = ({
  percent,
  isToday,
  isBest,
  delay,
  activeMetric,
  hasGlow,
  barWidth = 22,
}: {
  percent: number;
  isToday: boolean;
  isBest: boolean;
  delay: number;
  activeMetric: string;
  hasGlow?: boolean;
  barWidth?: number;
}) => {
  const targetPercent = Math.max(percent, 5);
  const heightPercent = useSharedValue(targetPercent);
  const prevTargetRef = useRef(targetPercent);
  const prevMetricRef = useRef(activeMetric);

  useEffect(() => {
    const metricChanged = prevMetricRef.current !== activeMetric;
    const valueChanged = Math.abs(prevTargetRef.current - targetPercent) > 0.1;
    prevMetricRef.current = activeMetric;
    prevTargetRef.current = targetPercent;

    if (!metricChanged && !valueChanged) return;

    heightPercent.value = withDelay(
      metricChanged ? Math.min(delay, 160) : 0,
      withSpring(targetPercent, {
        duration: 340,
        dampingRatio: 0.88,
      })
    );
  }, [targetPercent, delay, activeMetric]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: `${heightPercent.value}%`,
  }));

  // Dynamic Cyber Gradient Palette
  const gradientColors = (hasGlow
    ? ['#FFFFFF', '#00F5D4', '#00A896'] // Glowing Neon Cyan upon touch scrubbing
    : isBest
    ? ['#FFFFFF', '#E2E8F0', '#94A3B8'] // Platinum Silver for peak record session
    : isToday
    ? ['rgba(255, 255, 255, 0.55)', 'rgba(255, 255, 255, 0.12)']
    : ['rgba(255, 255, 255, 0.32)', 'rgba(255, 255, 255, 0.04)']) as [string, string, ...string[]];

  const pillRadius = barWidth / 2;

  return (
    <View style={[
      styles.barTrack,
      { width: barWidth, borderRadius: pillRadius },
      hasGlow && {
        shadowColor: '#00F5D4',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: 10,
        elevation: 10,
        borderColor: '#00F5D4',
        borderWidth: 1.5,
      }
    ]}>
      <Animated.View style={[styles.barFill, { borderRadius: pillRadius }, animatedStyle]}>
        <LinearGradient
          colors={gradientColors}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />
      </Animated.View>
    </View>
  );
};

// 4. Premium Pill Button Component with spring scaling


// 4.5. Concentric Checkpoint Timeline Row
const TimelineRow = ({
  h,
  idx,
  isLast,
  language,
}: {
  h: WorkoutHistory;
  idx: number;
  isLast: boolean;
  language: string;
}) => {
  const isLatest = idx === 0;
  const isPR = (h.pr_count ?? 0) > 0;
  const isToday = new Date(h.start_time).toDateString() === new Date().toDateString();

  const pressScale = useSharedValue(1);
  const glowValue = useSharedValue(0);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
    borderColor: withTiming(
      glowValue.value > 0 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
      { duration: 150 }
    ),
    backgroundColor: withTiming(
      glowValue.value > 0 ? '#141417' : '#111111',
      { duration: 150 }
    ),
  }));

  const animatedNodeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + glowValue.value * 0.12 }],
    shadowOpacity: withTiming(isLatest ? 0.4 + glowValue.value * 0.3 : 0.1 + glowValue.value * 0.4, { duration: 150 }),
    shadowRadius: withTiming(isLatest ? 8 + glowValue.value * 6 : 4 + glowValue.value * 6, { duration: 150 }),
  }));

  const handlePressIn = () => {
    pressScale.value = withTiming(0.95, { duration: 80 });
    glowValue.value = withTiming(1, { duration: 100 });
  };

  const handlePressOut = () => {
    pressScale.value = withSpring(1, { damping: 20, stiffness: 350, mass: 0.4 });
    glowValue.value = withTiming(0, { duration: 150 });
  };

  let outerRingColor = 'rgba(255, 255, 255, 0.08)';
  let innerDotColor = 'rgba(255, 255, 255, 0.4)';
  let glowColor = 'rgba(255, 255, 255, 0.15)';

  if (isLatest) {
    outerRingColor = 'rgba(255, 255, 255, 0.22)';
    innerDotColor = '#FFFFFF';
    glowColor = 'rgba(255, 255, 255, 0.35)';
  } else if (isPR) {
    outerRingColor = 'rgba(56, 189, 248, 0.25)';
    innerDotColor = '#38BDF8';
    glowColor = 'rgba(56, 189, 248, 0.35)';
  } else if (isToday) {
    outerRingColor = 'rgba(255, 255, 255, 0.18)';
    innerDotColor = '#FFFFFF';
    glowColor = 'rgba(255, 255, 255, 0.2)';
  }

  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineLeftCol}>
        {!isLast && <View style={styles.timelineLine} />}
        <Animated.View
          style={[
            styles.concentricNodeOuter,
            { borderColor: outerRingColor, shadowColor: glowColor },
            animatedNodeStyle,
          ]}
        >
          <View style={[styles.concentricNodeInner, { backgroundColor: innerDotColor }]} />
        </Animated.View>
      </View>

      <View style={styles.timelineRightCol}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={() => {
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            }
            router.push({ pathname: '/workout-detail', params: { id: h.id } });
          }}
        >
          <Animated.View style={[styles.timelineCard, animatedCardStyle]}>
            <View style={styles.historyCardHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.historyWorkoutName} numberOfLines={1}>
                  {h.name}
                </Text>
                <Text style={styles.historyWorkoutDate}>
                  {new Date(h.start_time).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </Text>
              </View>
              {isPR && (
                <View style={styles.prBadgeMini}>
                  <Award size={10} color="#38BDF8" style={{ marginRight: 3 }} />
                  <Text style={styles.prBadgeTextMini}>PR</Text>
                </View>
              )}
            </View>

            <View style={styles.historyCardStats}>
              <View style={styles.statChip}>
                <Weight size={12} color="#A3A3A3" style={{ marginRight: 6 }} />
                <Text style={styles.statChipText}>
                  {h.total_volume >= 1000 ? `${(h.total_volume / 1000).toFixed(1)}k` : h.total_volume} kg
                </Text>
              </View>
              <View style={styles.statChip}>
                <Award size={12} color="#A3A3A3" style={{ marginRight: 6 }} />
                <Text style={styles.statChipText}>
                  {h.total_sets} {language === 'vi' ? 'hiệp' : 'sets'}
                </Text>
              </View>
              <View style={styles.statChip}>
                <Clock size={12} color="#A3A3A3" style={{ marginRight: 6 }} />
                <Text style={styles.statChipText}>{h.duration_minutes}m</Text>
              </View>
            </View>
          </Animated.View>
        </Pressable>
      </View>
    </View>
  );
};

const mapDbMuscleToSvgSlugs = (dbMuscle: string): Slug[] => {
  const m = dbMuscle.trim().toLowerCase();
  switch (m) {
    case 'chest':
      return ['chest'];
    case 'biceps':
    case 'brachialis':
      return ['biceps'];
    case 'triceps':
      return ['triceps'];
    case 'forearms':
      return ['forearm'];
    case 'shoulders':
    case 'rear delts':
    case 'rotator cuff':
      return ['deltoids'];
    case 'traps':
      return ['trapezius'];
    case 'back':
    case 'lats':
      return ['upper-back', 'lower-back'];
    case 'glutes':
      return ['gluteal'];
    case 'hamstrings':
      return ['hamstring'];
    case 'quads':
      return ['quadriceps'];
    case 'calves':
      return ['calves'];
    case 'inner thighs':
      return ['adductors'];
    case 'tibialis':
      return ['tibialis'];
    case 'neck':
      return ['neck'];
    case 'obliques':
      return ['obliques'];
    case 'core':
      return ['abs'];
    default:
      return [];
  }
};

export default function Progress() {
  const { t, language } = useLanguage();
  const [dataReady, setDataReady] = useState(false);
  const [activeMetric, setActiveMetric] = useState<'volume' | 'sessions' | 'prs' | 'time'>('volume');
  const [selectedColIndex, setSelectedColIndex] = useState<number | null>(null);
  const [activeTimeframe, setActiveTimeframe] = useState<'day' | 'week' | 'month'>('day');
  const [monthHalf, setMonthHalf] = useState<'h1' | 'h2'>(() => (new Date().getMonth() >= 6 ? 'h2' : 'h1'));

  const getDynamicFontWeight = (trend: number): "300" | "400" | "600" | "800" | "900" => {
    if (trend > 20) return '900';
    if (trend > 0) return '800';
    if (trend === 0) return '600';
    if (trend > -15) return '400';
    return '300';
  };

  // Database variables
  const [allTimeWorkouts, setAllTimeWorkouts] = useState(0);
  const [streak, setStreak] = useState(0);

  // Weight tracking states
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [weightInput, setWeightInput] = useState('');
  const [isWeightModalVisible, setIsWeightModalVisible] = useState(false);
  const [isWeightHistoryModalVisible, setIsWeightHistoryModalVisible] = useState(false);
  const [userProfile, setUserProfile] = useState<{ height: number; weight: number } | null>(null);
  
  // Workouts data structures for Day (current week, Mon-Sun)
  const [dayVolume, setDayVolume] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [daySessions, setDaySessions] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [dayPRs, setDayPRs] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [dayTime, setDayTime] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

  // Workouts data structures for Week (current month, Weeks 1-5)
  const [weekVolume, setWeekVolume] = useState<number[]>([0, 0, 0, 0, 0]);
  const [weekSessions, setWeekSessions] = useState<number[]>([0, 0, 0, 0, 0]);
  const [weekPRs, setWeekPRs] = useState<number[]>([0, 0, 0, 0, 0]);
  const [weekTime, setWeekTime] = useState<number[]>([0, 0, 0, 0, 0]);

  // Workouts data structures for Month (past 12 months)
  const [monthVolume, setMonthVolume] = useState<number[]>(Array(12).fill(0));
  const [monthSessions, setMonthSessions] = useState<number[]>(Array(12).fill(0));
  const [monthPRs, setMonthPRs] = useState<number[]>(Array(12).fill(0));
  const [monthTime, setMonthTime] = useState<number[]>(Array(12).fill(0));

  // Nutrient tracking states (Water & Calories)
  const [activeNutrient, setActiveNutrient] = useState<'water' | 'calorie'>('water');
  const [activeNutrientTimeframe, setActiveNutrientTimeframe] = useState<'day' | 'week' | 'month'>('day');
  const [selectedNutrientColIndex, setSelectedNutrientColIndex] = useState<number | null>(null);

  // Day data for Nutrients (Monday to Sunday)
  const [nutrientDayWater, setNutrientDayWater] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [nutrientDayCalorie, setNutrientDayCalorie] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

  // Week data for Nutrients (Weeks 1 to 5)
  const [nutrientWeekWater, setNutrientWeekWater] = useState<number[]>([0, 0, 0, 0, 0]);
  const [nutrientWeekCalorie, setNutrientWeekCalorie] = useState<number[]>([0, 0, 0, 0, 0]);

  // Month data for Nutrients (Past 12 months)
  const [nutrientMonthWater, setNutrientMonthWater] = useState<number[]>(Array(12).fill(0));
  const [nutrientMonthCalorie, setNutrientMonthCalorie] = useState<number[]>(Array(12).fill(0));

  // Current vs Previous Week comparison
  const [totals, setTotals] = useState({
    volume: 0,
    sessions: 0,
    prs: 0,
    time: 0,
    sets: 0,
  });

  const [prevTotals, setPrevTotals] = useState({
    volume: 0,
    sessions: 0,
    prs: 0,
    time: 0,
  });

  const [prevMonthTotals, setPrevMonthTotals] = useState({
    volume: 0,
    sessions: 0,
    prs: 0,
    time: 0,
  });

  // Muscle map states
  const [weekMuscleSets, setWeekMuscleSets] = useState<MuscleSetCount>({});
  const [monthMuscleSets, setMonthMuscleSets] = useState<MuscleSetCount>({});
  const [yearMuscleSets, setYearMuscleSets] = useState<MuscleSetCount>({});
  const [monthlyMuscleSetsList, setMonthlyMuscleSetsList] = useState<MuscleSetCount[]>(
    Array(12).fill(null).map(() => ({}))
  );

  // Muscle map exercise lists
  const [weekMuscleExercises, setWeekMuscleExercises] = useState<MuscleExerciseMap>({});
  const [monthMuscleExercises, setMonthMuscleExercises] = useState<MuscleExerciseMap>({});
  const [yearMuscleExercises, setYearMuscleExercises] = useState<MuscleExerciseMap>({});
  const [monthlyMuscleExercisesList, setMonthlyMuscleExercisesList] = useState<MuscleExerciseMap[]>(
    Array(12).fill(null).map(() => ({}))
  );

  const [userGender, setUserGender] = useState<'male' | 'female'>('male');

  // Extra metric box queries
  const [bestPRName, setBestPRName] = useState('');
  const [bestPRWeight, setBestPRWeight] = useState(0);
  const [recentPRName, setRecentPRName] = useState('');

  // Lists below the main card
  const [prRecords, setPrRecords] = useState<PersonalRecord[]>([]);
  const [history, setHistory] = useState<WorkoutHistory[]>([]);

  // Per expo-animation: tabs are peers (100+ switches/day) -> never blank or replay entrance on tab switch
  const cardOpacity = useSharedValue(1);
  const cardTranslateY = useSharedValue(0);

  const animatedCardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardTranslateY.value }],
  }));

  const contentOpacity = useSharedValue(1);
  const contentTranslateY = useSharedValue(0);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const triggerCardAnimation = () => {
    cardOpacity.value = 1;
    cardTranslateY.value = 0;
    contentOpacity.value = 1;
    contentTranslateY.value = 0;
  };

  const loadProgressData = async () => {
    try {
      const db = await getDatabase();

      // Fetch weight logs
      const wLogs = await getWeightLogs();
      setWeightLogs(wLogs);

      // Fetch user profile stats
      const profile = await db.getFirstAsync<{ streak: number; height: number; weight: number; gender: string }>(
        "SELECT streak, height, weight, gender FROM user_profile LIMIT 1"
      );
      setStreak(profile?.streak || 0);
      setUserProfile(profile ? { height: profile.height, weight: profile.weight } : null);
      if (profile?.gender) {
        setUserGender(profile.gender.toLowerCase() === 'female' ? 'female' : 'male');
      }

      // Check all time workouts count to see if the app is empty
      const allTimeRes = await db.getFirstAsync<{ total: number }>(
        "SELECT COUNT(*) as total FROM workout_sessions WHERE status = 'completed'"
      );
      const atw = allTimeRes?.total || 0;
      setAllTimeWorkouts(atw);

      if (atw === 0) {
        setDataReady(true);
        triggerCardAnimation();
        return;
      }

      // Timeframe calculations
      const now = new Date();
      const currentDay = now.getDay();
      const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;

      // Start of current week (ISO Monday)
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
      startOfWeek.setHours(0, 0, 0, 0);
      const startOfWeekStr = startOfWeek.toISOString();

      // Previous week
      const startOfPrevWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);
      const startOfPrevWeekStr = startOfPrevWeek.toISOString();

      // Current month
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      startOfMonth.setHours(0, 0, 0, 0);
      const startOfMonthStr = startOfMonth.toISOString();

      // Previous month
      const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      startOfPrevMonth.setHours(0, 0, 0, 0);
      const startOfPrevMonthStr = startOfPrevMonth.toISOString();

      // Start of current calendar year
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      startOfYear.setHours(0, 0, 0, 0);
      const startOfYearStr = startOfYear.toISOString();

      // Determine query start date (earliest of startOfYear and startOfPrevMonth to capture comparison values)
      const queryStartDate = startOfPrevMonth < startOfYear ? startOfPrevMonth : startOfYear;
      const queryStartDateStr = queryStartDate.toISOString();

      // Fetch workouts of current calendar year
      const workouts = await db.getAllAsync<any>(
        "SELECT start_time, end_time, total_volume, total_sets, total_reps FROM workout_sessions WHERE status = 'completed' AND start_time >= ?",
        [queryStartDateStr]
      );

      // Fetch PRs of current calendar year
      const prs = await db.getAllAsync<any>(
        "SELECT date FROM personal_records WHERE date >= ?",
        [queryStartDateStr]
      );

      // Fetch water logs of current calendar year
      const waterLogsData = await db.getAllAsync<any>(
        "SELECT amount, logged_at FROM water_logs WHERE logged_at >= ?",
        [queryStartDateStr]
      );

      // Fetch calorie logs of current calendar year
      const calorieLogsData = await db.getAllAsync<any>(
        "SELECT calories, logged_at FROM calorie_logs WHERE logged_at >= ?",
        [queryStartDateStr]
      );

      // Fetch set logs by muscle of current calendar year
      const setLogsByMuscle = await db.getAllAsync<any>(
        `SELECT 
           w.start_time,
           e.name as exercise_name,
           e.primary_muscle,
           e.secondary_muscles
         FROM set_logs s
         JOIN exercises e ON s.exercise_id = e.id
         JOIN workout_sessions w ON s.session_id = w.id
         WHERE w.status = 'completed' AND s.completed = 1 AND w.start_time >= ?`,
        [queryStartDateStr]
      );

      // Aggregate muscle sets
      const weekSets: MuscleSetCount = {};
      const monthSets: MuscleSetCount = {};
      const yearSets: MuscleSetCount = {};
      const monthlyMuscleSetsArray: MuscleSetCount[] = Array(12).fill(null).map(() => ({}));

      // Raw exercise logs accumulation (slug -> { exercise_name: sets })
      const weekExercisesRaw: { [key in Slug]?: { [exName: string]: number } } = {};
      const monthExercisesRaw: { [key in Slug]?: { [exName: string]: number } } = {};
      const yearExercisesRaw: { [key in Slug]?: { [exName: string]: number } } = {};
      const monthlyMuscleExercisesArrayRaw: { [key in Slug]?: { [exName: string]: number } }[] = Array(12).fill(null).map(() => ({}));

      const addSetsHelper = (map: MuscleSetCount, muscleName: string, amount: number) => {
        const slugs = mapDbMuscleToSvgSlugs(muscleName);
        slugs.forEach((slug) => {
          map[slug] = (map[slug] || 0) + amount;
        });
      };

      const addExercisesHelper = (
        map: { [key in Slug]?: { [exName: string]: number } },
        muscleName: string,
        exName: string,
        amount: number
      ) => {
        const slugs = mapDbMuscleToSvgSlugs(muscleName);
        slugs.forEach((slug) => {
          if (!map[slug]) {
            map[slug] = {};
          }
          map[slug]![exName] = (map[slug]![exName] || 0) + amount;
        });
      };

      setLogsByMuscle.forEach((log) => {
        const prim = log.primary_muscle;
        const secondaries = log.secondary_muscles ? log.secondary_muscles.split(',').map((s: string) => s.trim()) : [];
        const exName = log.exercise_name || '';

        // Current Week
        if (log.start_time >= startOfWeekStr) {
          addSetsHelper(weekSets, prim, 1);
          addExercisesHelper(weekExercisesRaw, prim, exName, 1);
          secondaries.forEach((sec: string) => {
            addSetsHelper(weekSets, sec, 0.5);
            addExercisesHelper(weekExercisesRaw, sec, exName, 0.5);
          });
        }

        // Current Month
        if (log.start_time >= startOfMonthStr) {
          addSetsHelper(monthSets, prim, 1);
          addExercisesHelper(monthExercisesRaw, prim, exName, 1);
          secondaries.forEach((sec: string) => {
            addSetsHelper(monthSets, sec, 0.5);
            addExercisesHelper(monthExercisesRaw, sec, exName, 0.5);
          });
        }

        // Current Year
        if (log.start_time >= startOfYearStr) {
          addSetsHelper(yearSets, prim, 1);
          addExercisesHelper(yearExercisesRaw, prim, exName, 1);
          secondaries.forEach((sec: string) => {
            addSetsHelper(yearSets, sec, 0.5);
            addExercisesHelper(yearExercisesRaw, sec, exName, 0.5);
          });
        }

        // Aggregate by month for the current calendar year
        try {
          const logDate = new Date(log.start_time);
          const logMonth = logDate.getMonth();
          const logYear = logDate.getFullYear();
          if (logYear === new Date().getFullYear() && logMonth >= 0 && logMonth < 12) {
            const targetMap = monthlyMuscleSetsArray[logMonth];
            const targetExMap = monthlyMuscleExercisesArrayRaw[logMonth];
            addSetsHelper(targetMap, prim, 1);
            addExercisesHelper(targetExMap, prim, exName, 1);
            secondaries.forEach((sec: string) => {
              addSetsHelper(targetMap, sec, 0.5);
              addExercisesHelper(targetExMap, sec, exName, 0.5);
            });
          }
        } catch (e) {
          console.error("Failed to parse log date for month aggregation:", e);
        }
      });

      const roundSets = (map: MuscleSetCount) => {
        const rounded: MuscleSetCount = {};
        (Object.keys(map) as Slug[]).forEach((key) => {
          rounded[key] = Math.round((map[key] || 0) * 10) / 10;
        });
        return rounded;
      };

      const convertRawToCleanExercisesMap = (rawMap: { [key in Slug]?: { [exName: string]: number } }): MuscleExerciseMap => {
        const cleanMap: MuscleExerciseMap = {};
        (Object.keys(rawMap) as Slug[]).forEach((slug) => {
          const exercisesObj = rawMap[slug] || {};
          cleanMap[slug] = Object.keys(exercisesObj).map((name) => ({
            name,
            sets: Math.round(exercisesObj[name] * 10) / 10,
          })).sort((a, b) => b.sets - a.sets);
        });
        return cleanMap;
      };

      setWeekMuscleSets(roundSets(weekSets));
      setMonthMuscleSets(roundSets(monthSets));
      setYearMuscleSets(roundSets(yearSets));
      setMonthlyMuscleSetsList(monthlyMuscleSetsArray.map(roundSets));

      setWeekMuscleExercises(convertRawToCleanExercisesMap(weekExercisesRaw));
      setMonthMuscleExercises(convertRawToCleanExercisesMap(monthExercisesRaw));
      setYearMuscleExercises(convertRawToCleanExercisesMap(yearExercisesRaw));
      setMonthlyMuscleExercisesList(monthlyMuscleExercisesArrayRaw.map(convertRawToCleanExercisesMap));

      // ==========================================
      // 1. WORKOUTS DATA AGGREGATION
      // ==========================================
      const dVol = [0, 0, 0, 0, 0, 0, 0];
      const dSess = [0, 0, 0, 0, 0, 0, 0];
      const dP = [0, 0, 0, 0, 0, 0, 0];
      const dT = [0, 0, 0, 0, 0, 0, 0];

      const wVol = [0, 0, 0, 0, 0];
      const wSess = [0, 0, 0, 0, 0];
      const wP = [0, 0, 0, 0, 0];
      const wT = [0, 0, 0, 0, 0];

      const mVol = Array(12).fill(0);
      const mSess = Array(12).fill(0);
      const mP = Array(12).fill(0);
      const mT = Array(12).fill(0);

      // Current vs Prev Week Totals
      let totalVolumeCurrWeek = 0;
      let totalSetsCurrWeek = 0;
      let totalDurationCurrWeek = 0;
      let totalSessCurrWeek = 0;

      let totalVolumePrevWeek = 0;
      let totalDurationPrevWeek = 0;
      let totalSessPrevWeek = 0;

      // Current vs Prev Month Totals
      let totalVolumeCurrMonth = 0;
      let totalDurationCurrMonth = 0;
      let totalSessCurrMonth = 0;

      let totalVolumePrevMonth = 0;
      let totalDurationPrevMonth = 0;
      let totalSessPrevMonth = 0;

      workouts.forEach((s) => {
        const start = new Date(s.start_time);
        const end = s.end_time ? new Date(s.end_time) : start;
        const diff = Math.max(Math.round((end.getTime() - start.getTime()) / 60000), 1);

        // Day view (current week only)
        if (s.start_time >= startOfWeekStr) {
          const dayIdx = getDayIndex(s.start_time);
          if (dayIdx >= 0 && dayIdx <= 6) {
            dVol[dayIdx] += s.total_volume;
            dSess[dayIdx] += 1;
            dT[dayIdx] += diff;

            totalVolumeCurrWeek += s.total_volume;
            totalSetsCurrWeek += s.total_sets;
            totalDurationCurrWeek += diff;
            totalSessCurrWeek += 1;
          }
        }

        // Previous week workouts
        if (s.start_time >= startOfPrevWeekStr && s.start_time < startOfWeekStr) {
          totalVolumePrevWeek += s.total_volume;
          totalDurationPrevWeek += diff;
          totalSessPrevWeek += 1;
        }

        // Week view (current month only)
        if (s.start_time >= startOfMonthStr) {
          const wIdx = getWeekIndexInMonth(s.start_time);
          if (wIdx >= 0 && wIdx <= 4) {
            wVol[wIdx] += s.total_volume;
            wSess[wIdx] += 1;
            wT[wIdx] += diff;

            totalVolumeCurrMonth += s.total_volume;
            totalDurationCurrMonth += diff;
            totalSessCurrMonth += 1;
          }
        }

        // Previous month workouts
        if (s.start_time >= startOfPrevMonthStr && s.start_time < startOfMonthStr) {
          totalVolumePrevMonth += s.total_volume;
          totalDurationPrevMonth += diff;
          totalSessPrevMonth += 1;
        }

        // Month view (current calendar year, Jan-Dec)
        if (s.start_time >= startOfYearStr) {
          const mIdx = new Date(s.start_time).getMonth();
          if (mIdx >= 0 && mIdx < 12) {
            mVol[mIdx] += s.total_volume;
            mSess[mIdx] += 1;
            mT[mIdx] += diff;
          }
        }
      });

      // PR Aggregation
      let prCountCurrWeek = 0;
      let prCountPrevWeek = 0;
      let prCountCurrMonth = 0;
      let prCountPrevMonth = 0;

      prs.forEach((pr) => {
        // Day view
        if (pr.date >= startOfWeekStr) {
          const dayIdx = getDayIndex(pr.date);
          if (dayIdx >= 0 && dayIdx <= 6) {
            dP[dayIdx] += 1;
            prCountCurrWeek += 1;
          }
        }

        // Prev week
        if (pr.date >= startOfPrevWeekStr && pr.date < startOfWeekStr) {
          prCountPrevWeek += 1;
        }

        // Week view
        if (pr.date >= startOfMonthStr) {
          const wIdx = getWeekIndexInMonth(pr.date);
          if (wIdx >= 0 && wIdx <= 4) {
            wP[wIdx] += 1;
            prCountCurrMonth += 1;
          }
        }

        // Prev month
        if (pr.date >= startOfPrevMonthStr && pr.date < startOfMonthStr) {
          prCountPrevMonth += 1;
        }

        // Month view (current calendar year, Jan-Dec)
        if (pr.date >= startOfYearStr) {
          const mIdx = new Date(pr.date).getMonth();
          if (mIdx >= 0 && mIdx < 12) {
            mP[mIdx] += 1;
          }
        }
      });

      // Update Workout States
      setDayVolume(dVol.map(Math.round));
      setDaySessions(dSess);
      setDayPRs(dP);
      setDayTime(dT);

      setWeekVolume(wVol.map(Math.round));
      setWeekSessions(wSess);
      setWeekPRs(wP);
      setWeekTime(wT);

      setMonthVolume(mVol.map(Math.round));
      setMonthSessions(mSess);
      setMonthPRs(mP);
      setMonthTime(mT);

      // Save comparison values
      setTotals({
        volume: Math.round(totalVolumeCurrWeek),
        sessions: totalSessCurrWeek,
        prs: prCountCurrWeek,
        time: totalDurationCurrWeek,
        sets: totalSetsCurrWeek,
      });

      setPrevTotals({
        volume: Math.round(totalVolumePrevWeek),
        sessions: totalSessPrevWeek,
        prs: prCountPrevWeek,
        time: totalDurationPrevWeek,
      });

      setPrevMonthTotals({
        volume: Math.round(totalVolumePrevMonth),
        sessions: totalSessPrevMonth,
        prs: prCountPrevMonth,
        time: totalDurationPrevMonth,
      });

      // ==========================================
      // 2. NUTRIENT DATA AGGREGATION
      // ==========================================
      const nwD = [0, 0, 0, 0, 0, 0, 0];
      const nwW = [0, 0, 0, 0, 0];
      const nwM = Array(12).fill(0);

      const ncD = [0, 0, 0, 0, 0, 0, 0];
      const ncW = [0, 0, 0, 0, 0];
      const ncM = Array(12).fill(0);

      // Aggregate Water Logs
      waterLogsData.forEach((l) => {
        if (l.logged_at >= startOfWeekStr) {
          const dIdx = getDayIndex(l.logged_at);
          if (dIdx >= 0 && dIdx <= 6) nwD[dIdx] += l.amount;
        }
        if (l.logged_at >= startOfMonthStr) {
          const wIdx = getWeekIndexInMonth(l.logged_at);
          if (wIdx >= 0 && wIdx <= 4) nwW[wIdx] += l.amount;
        }
        if (l.logged_at >= startOfYearStr) {
          const mIdx = new Date(l.logged_at).getMonth();
          if (mIdx >= 0 && mIdx < 12) nwM[mIdx] += l.amount;
        }
      });

      // Aggregate Calorie Logs
      calorieLogsData.forEach((l) => {
        if (l.logged_at >= startOfWeekStr) {
          const dIdx = getDayIndex(l.logged_at);
          if (dIdx >= 0 && dIdx <= 6) ncD[dIdx] += l.calories;
        }
        if (l.logged_at >= startOfMonthStr) {
          const wIdx = getWeekIndexInMonth(l.logged_at);
          if (wIdx >= 0 && wIdx <= 4) ncW[wIdx] += l.calories;
        }
        if (l.logged_at >= startOfYearStr) {
          const mIdx = new Date(l.logged_at).getMonth();
          if (mIdx >= 0 && mIdx < 12) ncM[mIdx] += l.calories;
        }
      });

      setNutrientDayWater(nwD);
      setNutrientWeekWater(nwW);
      setNutrientMonthWater(nwM);

      setNutrientDayCalorie(ncD);
      setNutrientWeekCalorie(ncW);
      setNutrientMonthCalorie(ncM);

      // Extra stats queries (Best PR / Recent PR)
      const bestPR = await db.getFirstAsync<{ exercise_name: string; weight: number }>(
        "SELECT exercise_name, weight FROM personal_records ORDER BY weight DESC LIMIT 1"
      );
      setBestPRName(bestPR?.exercise_name || '');
      setBestPRWeight(bestPR?.weight || 0);

      const recentPR = await db.getFirstAsync<{ exercise_name: string }>(
        "SELECT exercise_name FROM personal_records ORDER BY date DESC LIMIT 1"
      );
      setRecentPRName(recentPR?.exercise_name || '');

      // Load items for the lower lists
      const prsList = await db.getAllAsync<any>(
        `SELECT p.id, p.exercise_id, p.exercise_name, p.weight, p.reps, p.date, 
                p.previous_weight, p.previous_reps 
         FROM personal_records p
         ORDER BY p.date DESC LIMIT 4`
      );
      setPrRecords(prsList);

      const logs = await db.getAllAsync<any>(
        `SELECT ws.id, ws.name, ws.start_time, ws.end_time, ws.total_volume, ws.total_sets, ws.total_reps, ws.local_date,
                (SELECT COUNT(*) FROM personal_records pr WHERE pr.date = ws.local_date) as pr_count
         FROM workout_sessions ws
         WHERE ws.status = 'completed'
         ORDER BY ws.start_time DESC LIMIT 5`
      );

      const formattedHistory: WorkoutHistory[] = logs.map((log) => {
        const start = new Date(log.start_time);
        const end = log.end_time ? new Date(log.end_time) : start;
        const diffMs = end.getTime() - start.getTime();
        const duration_minutes = Math.max(Math.round(diffMs / 60000), 1);

        return {
          id: log.id,
          name: log.name,
          start_time: log.start_time,
          total_volume: Math.round(log.total_volume),
          total_sets: log.total_sets,
          total_reps: log.total_reps,
          duration_minutes,
          local_date: log.local_date,
          pr_count: log.pr_count,
          unlocks: [],
        };
      });
      setHistory(formattedHistory);

    } catch (e) {
      console.error(e);
    } finally {
      setDataReady(true);
      triggerCardAnimation();
    }
  };

  const lastFetchTimeRef = useRef(0);

  // Preload silently on mount (since Tabs uses lazy: false) to eliminate first-tap skeleton flash
  useEffect(() => {
    const timer = setTimeout(() => {
      if (lastFetchTimeRef.current === 0) {
        lastFetchTimeRef.current = Date.now();
        loadProgressData();
      }
    }, 180);
    return () => clearTimeout(timer);
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      const now = Date.now();
      const isInitial = lastFetchTimeRef.current === 0;
      if (!isInitial && now - lastFetchTimeRef.current < 3000) {
        return;
      }
      // Run immediately on first mount; on tab switches defer until after the 180ms GPU transition
      const delay = isInitial ? 0 : 220;
      const timer = setTimeout(() => {
        lastFetchTimeRef.current = Date.now();
        loadProgressData();
      }, delay);
      return () => clearTimeout(timer);
    }, [])
  );

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  const getWeekIndexInMonth = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDate();
    if (day <= 7) return 0;
    if (day <= 14) return 1;
    if (day <= 21) return 2;
    if (day <= 28) return 3;
    return 4;
  };

  const getMonthIndexInCurrentYear = (dateStr: string) => {
    return new Date(dateStr).getMonth(); // returns 0 for Jan, 11 for Dec
  };

  const getNutrientChartData = () => {
    if (activeNutrient === 'water') {
      if (activeNutrientTimeframe === 'day') return nutrientDayWater;
      if (activeNutrientTimeframe === 'week') return nutrientWeekWater;
      return nutrientMonthWater;
    } else {
      if (activeNutrientTimeframe === 'day') return nutrientDayCalorie;
      if (activeNutrientTimeframe === 'week') return nutrientWeekCalorie;
      return nutrientMonthCalorie;
    }
  };

  const getNutrientDetails = () => {
    const data = getNutrientChartData();
    const sumVal = sumArray(data);
    const count = data.filter(v => v > 0).length || 1;
    const avg = Math.round(sumVal / count);
    
    const targetVal = activeNutrient === 'water' ? 2000 : 2000;
    const unit = activeNutrient === 'water' ? 'ml' : 'kcal';
    
    let daysTargetMet = 0;
    if (activeNutrientTimeframe === 'day') {
      daysTargetMet = data.filter(v => v >= targetVal).length;
    } else if (activeNutrientTimeframe === 'week') {
      daysTargetMet = data.filter(v => v >= targetVal * 7).length;
    } else {
      daysTargetMet = data.filter(v => v >= targetVal * 30).length;
    }
    const targetMetPercent = Math.round((daysTargetMet / (activeNutrientTimeframe === 'day' ? 7 : activeNutrientTimeframe === 'week' ? 5 : 12)) * 100);

    const labels = getChartLabels();
    const bestNutIndex = Math.max(...data) === 0 ? -1 : data.indexOf(Math.max(...data));
    const bestTime = bestNutIndex !== -1 ? labels[bestNutIndex] : '-';

    return {
      sumVal,
      avg,
      unit,
      targetVal,
      targetMetPercent,
      bestTime,
      maxVal: Math.max(...data)
    };
  };

  // Helper to determine maximum value for chart heights scaling
  const getActiveChartData = () => {
    if (activeTimeframe === 'day') {
      if (activeMetric === 'volume') return dayVolume;
      if (activeMetric === 'sessions') return daySessions;
      if (activeMetric === 'prs') return dayPRs;
      return dayTime;
    } else if (activeTimeframe === 'week') {
      if (activeMetric === 'volume') return weekVolume;
      if (activeMetric === 'sessions') return weekSessions;
      if (activeMetric === 'prs') return weekPRs;
      return weekTime;
    } else {
      if (activeMetric === 'volume') return monthVolume;
      if (activeMetric === 'sessions') return monthSessions;
      if (activeMetric === 'prs') return monthPRs;
      return monthTime;
    }
  };

  const activeChartData = getActiveChartData();
  const maxVal = Math.max(...activeChartData);
  const chartMax = maxVal === 0 ? 100 : maxVal;
  const bestDayIndex = maxVal === 0 ? -1 : activeChartData.indexOf(maxVal);

  const sumArray = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  // Helper to get active metric totals, trend text and sub metrics
  const getMetricDetails = () => {
    let mainValue = 0;
    let trendPercent = 0;
    let trendLabel = '';
    let suffix = '';
    let metrics: { label: string; value: string }[] = [];

    // Calculate sum of active data
    const activeData = getActiveChartData();
    const sumVal = sumArray(activeData);
    
    // Extract monthly totals from states
    const totalVolumeCurrMonth = sumArray(weekVolume);
    const totalSessCurrMonth = sumArray(weekSessions);
    const prCountCurrMonth = sumArray(weekPRs);
    const totalDurationCurrMonth = sumArray(weekTime);

    // Estimate or extract monthly totals for previous month
    // These were computed inside loadProgressData and stored temporarily in totals
    // (Note: we saved totalVolumePrevMonth, totalSessPrevMonth, totalDurationPrevMonth in DB query)
    // We can infer or grab from prevTotals equivalents if we save them, but since we didn't store them in state,
    // let's grab them directly or use estimates. Let's make sure we have robust values.

    if (activeTimeframe === 'day') {
      trendLabel = language === 'vi' ? 'So với tuần trước' : 'vs last week';
      if (activeMetric === 'volume') {
        mainValue = totals.volume;
        const prev = prevTotals.volume;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = ' kg';
        metrics = [
          { label: language === 'vi' ? 'Trung bình / Ngày' : 'Avg / Day', value: `${Math.round(mainValue / 7).toLocaleString()} kg` },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Day', value: `${maxVal.toLocaleString()} kg` },
          { label: language === 'vi' ? 'Tổng hiệp' : 'Total Sets', value: language === 'vi' ? `${totals.sets} hiệp` : `${totals.sets} sets` },
        ];
      } else if (activeMetric === 'sessions') {
        mainValue = totals.sessions;
        const prev = prevTotals.sessions;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = language === 'vi' ? ' buổi' : ' sessions';
        metrics = [
          { label: language === 'vi' ? 'Hoàn thành' : 'Completed', value: language === 'vi' ? `${mainValue} buổi` : `${mainValue} sessions` },
          { label: language === 'vi' ? 'Chuỗi tập' : 'Streak', value: language === 'vi' ? `${streak} ngày` : `${streak} days` },
          { label: language === 'vi' ? 'Ngày nghỉ' : 'Rest Days', value: language === 'vi' ? `${7 - activeData.filter(d => d > 0).length} ngày` : `${7 - activeData.filter(d => d > 0).length} days` },
        ];
      } else if (activeMetric === 'prs') {
        mainValue = totals.prs;
        const prev = prevTotals.prs;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = ' PR';
        metrics = [
          { label: language === 'vi' ? 'Kỷ lục mới' : 'New PRs', value: `${mainValue} PR` },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Lift', value: bestPRName ? `${bestPRName} (${bestPRWeight}kg)` : '-' },
          { label: language === 'vi' ? 'Gần nhất' : 'Recent PR', value: recentPRName || '-' },
        ];
      } else {
        mainValue = totals.time;
        const prev = prevTotals.time;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = language === 'vi' ? ' phút' : ' mins';
        metrics = [
          { label: language === 'vi' ? 'Trung bình' : 'Avg Session', value: language === 'vi' ? `${totals.sessions > 0 ? Math.round(mainValue / totals.sessions) : 0} phút` : `${totals.sessions > 0 ? Math.round(mainValue / totals.sessions) : 0} mins` },
          { label: language === 'vi' ? 'Dài nhất' : 'Longest', value: language === 'vi' ? `${Math.max(...dayTime)} phút` : `${Math.max(...dayTime)} mins` },
          { label: language === 'vi' ? 'Tổng tuần' : 'Total time', value: language === 'vi' ? `${mainValue} phút` : `${mainValue} mins` },
        ];
      }
    } else if (activeTimeframe === 'week') {
      trendLabel = language === 'vi' ? 'So với tháng trước' : 'vs last month';
      if (activeMetric === 'volume') {
        mainValue = totalVolumeCurrMonth;
        const prev = prevMonthTotals.volume;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = ' kg';
        metrics = [
          { label: language === 'vi' ? 'Trung bình / Tuần' : 'Avg / Week', value: `${Math.round(mainValue / Math.max(1, weekVolume.filter(v => v > 0).length)).toLocaleString()} kg` },
          { label: language === 'vi' ? 'Tuần đỉnh nhất' : 'Peak Week', value: bestDayIndex !== -1 ? `${language === 'vi' ? 'Tuần' : 'W'}${bestDayIndex + 1} (${activeData[bestDayIndex].toLocaleString()} kg)` : '-' },
          { label: language === 'vi' ? 'Tổng tháng' : 'Monthly Total', value: `${mainValue.toLocaleString()} kg` },
        ];
      } else if (activeMetric === 'sessions') {
        mainValue = totalSessCurrMonth;
        const prev = prevMonthTotals.sessions;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = language === 'vi' ? ' buổi' : ' sessions';
        metrics = [
          { label: language === 'vi' ? 'Độ ổn định tuần' : 'Week Adherence', value: `${Math.round((weekSessions.filter(s => s >= 3).length / 5) * 100)}%` },
          { label: language === 'vi' ? 'Tuần đỉnh nhất' : 'Peak Week', value: bestDayIndex !== -1 ? `${language === 'vi' ? 'Tuần' : 'W'}${bestDayIndex + 1} (${activeData[bestDayIndex]} buổi)` : '-' },
          { label: language === 'vi' ? 'Tổng tháng' : 'Monthly Total', value: `${mainValue} buổi` },
        ];
      } else if (activeMetric === 'prs') {
        mainValue = prCountCurrMonth;
        const prev = prevMonthTotals.prs;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = ' PR';
        metrics = [
          { label: language === 'vi' ? 'Kỷ lục tháng' : 'Month PRs', value: `${mainValue} PR` },
          { label: language === 'vi' ? 'Tuần đỉnh nhất' : 'Peak Week', value: bestDayIndex !== -1 ? `${language === 'vi' ? 'Tuần' : 'W'}${bestDayIndex + 1} (${activeData[bestDayIndex]} PR)` : '-' },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Lift', value: bestPRName ? `${bestPRName} (${bestPRWeight}kg)` : '-' },
        ];
      } else {
        mainValue = totalDurationCurrMonth;
        const prev = prevMonthTotals.time;
        trendPercent = prev > 0 ? Math.round(((mainValue - prev) / prev) * 100) : 0;
        suffix = language === 'vi' ? ' phút' : ' mins';
        metrics = [
          { label: language === 'vi' ? 'Trung bình / Tuần' : 'Avg / Week', value: `${Math.round(mainValue / Math.max(1, weekTime.filter(t => t > 0).length))} phút` },
          { label: language === 'vi' ? 'Tuần đỉnh nhất' : 'Peak Week', value: bestDayIndex !== -1 ? `${language === 'vi' ? 'Tuần' : 'W'}${bestDayIndex + 1} (${activeData[bestDayIndex]} phút)` : '-' },
          { label: language === 'vi' ? 'Tổng tháng' : 'Monthly Total', value: `${mainValue} phút` },
        ];
      }
    } else {
      // Month view (last 12 months)
      trendLabel = language === 'vi' ? 'So với tháng trước' : 'vs last month';
      const currentMonthVal = activeData[11] || 0;
      const prevMonthVal = activeData[10] || 0;
      trendPercent = prevMonthVal > 0 ? Math.round(((currentMonthVal - prevMonthVal) / prevMonthVal) * 100) : 0;

      if (activeMetric === 'volume') {
        mainValue = sumVal;
        suffix = ' kg';
        metrics = [
          { label: language === 'vi' ? 'Tổng năm (Tấn)' : 'Total Year (Tons)', value: `${(mainValue / 1000).toFixed(1)} Tấn` },
          { label: language === 'vi' ? 'Tháng đỉnh nhất' : 'Peak Month', value: bestDayIndex !== -1 ? `${getChartLabels()[bestDayIndex]} (${activeData[bestDayIndex].toLocaleString()} kg)` : '-' },
          { label: language === 'vi' ? 'Trung bình / Tháng' : 'Avg / Month', value: `${Math.round(mainValue / 12).toLocaleString()} kg` },
        ];
      } else if (activeMetric === 'sessions') {
        mainValue = sumVal;
        suffix = language === 'vi' ? ' buổi' : ' sessions';
        metrics = [
          { label: language === 'vi' ? 'Tổng năm' : 'Total Year', value: `${mainValue} buổi` },
          { label: language === 'vi' ? 'Tháng đỉnh nhất' : 'Peak Month', value: bestDayIndex !== -1 ? `${getChartLabels()[bestDayIndex]} (${activeData[bestDayIndex]} buổi)` : '-' },
          { label: language === 'vi' ? 'Tần suất duy trì' : 'Adherence Rate', value: `${(mainValue / 12).toFixed(1)} buổi/tháng` },
        ];
      } else if (activeMetric === 'prs') {
        mainValue = sumVal;
        suffix = ' PR';
        metrics = [
          { label: language === 'vi' ? 'Tổng năm' : 'Total Year', value: `${mainValue} PR` },
          { label: language === 'vi' ? 'Tháng đỉnh nhất' : 'Peak Month', value: bestDayIndex !== -1 ? `${getChartLabels()[bestDayIndex]} (${activeData[bestDayIndex]} PR)` : '-' },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Lift', value: bestPRName ? `${bestPRName} (${bestPRWeight}kg)` : '-' },
        ];
      } else {
        mainValue = sumVal;
        suffix = language === 'vi' ? ' phút' : ' mins';
        metrics = [
          { label: language === 'vi' ? 'Tổng năm' : 'Total Year', value: `${Math.round(mainValue / 60)} giờ` },
          { label: language === 'vi' ? 'Tháng đỉnh nhất' : 'Peak Month', value: bestDayIndex !== -1 ? `${getChartLabels()[bestDayIndex]} (${activeData[bestDayIndex]} phút)` : '-' },
          { label: language === 'vi' ? 'Trung bình / Tháng' : 'Avg / Month', value: `${Math.round(mainValue / 12)} phút` },
        ];
      }
    }

    return {
      mainValue,
      suffix,
      trendPercent,
      trendLabel,
      metrics,
    };
  };

  const getChartLabels = () => {
    if (activeTimeframe === 'day') {
      return language === 'vi' ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
    } else if (activeTimeframe === 'week') {
      return language === 'vi' ? ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tuần 5'] : ['W1', 'W2', 'W3', 'W4', 'W5'];
    } else {
      return language === 'vi' 
        ? ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12']
        : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    }
  };

  const getInsightsList = () => {
    const list: string[] = [];
    const isVi = language === 'vi';

    // Get active totals depending on timeframe
    let curr = { volume: totals.volume, sessions: totals.sessions, prs: totals.prs, time: totals.time };
    let prev = { volume: prevTotals.volume, sessions: prevTotals.sessions, prs: prevTotals.prs, time: prevTotals.time };

    const totalVolumeCurrMonth = sumArray(weekVolume);
    const totalSessCurrMonth = sumArray(weekSessions);
    const prCountCurrMonth = sumArray(weekPRs);
    const totalDurationCurrMonth = sumArray(weekTime);

    if (activeTimeframe === 'week') {
      curr = { volume: totalVolumeCurrMonth, sessions: totalSessCurrMonth, prs: prCountCurrMonth, time: totalDurationCurrMonth };
      prev = { volume: prevMonthTotals.volume, sessions: prevMonthTotals.sessions, prs: prevMonthTotals.prs, time: prevMonthTotals.time };
    }

    if (activeTimeframe === 'day') {
      // Week view (Day metrics)
      const tons = (curr.volume / 1000).toFixed(1);
      if (curr.volume > 0) {
        list.push(
          isVi 
            ? `Tổng khối lượng tuần: **${tons} tấn** qua **${curr.sessions} buổi tập**.` 
            : `Total weekly volume: **${tons} tons** across **${curr.sessions} sessions**.`
        );
      } else {
        list.push(
          isVi 
            ? "Chưa ghi nhận dữ liệu buổi tập trong tuần này." 
            : "No workout data logged this week."
        );
      }

      if (prev.volume > 0 && curr.volume > 0) {
        const pct = Math.round(((curr.volume - prev.volume) / prev.volume) * 100);
        if (pct > 0) {
          list.push(
            isVi 
              ? `Khối lượng tải tăng **+${pct}%** so với tuần trước (Quá tải lũy tiến).` 
              : `Volume increased by **+${pct}%** vs last week (Progressive overload).`
          );
        } else if (pct < 0) {
          list.push(
            isVi 
              ? `Khối lượng tải giảm **-${Math.abs(pct)}%** so với tuần trước (Hồi phục / deload).` 
              : `Volume decreased by **-${Math.abs(pct)}%** vs last week (Recovery / deload).`
          );
        } else {
          list.push(
            isVi
              ? `Khối lượng tải duy trì ổn định tương đương tuần trước.`
              : `Volume remained stable compared to last week.`
          );
        }
      }

      // Muscle focus
      let maxMuscle: Slug | null = null;
      let maxSets = 0;
      Object.keys(weekMuscleSets).forEach((k) => {
        const s = weekMuscleSets[k as Slug] || 0;
        if (s > maxSets) {
          maxSets = s;
          maxMuscle = k as Slug;
        }
      });

      if (maxMuscle && maxSets > 0) {
        const muscleLabels: Record<string, string> = {
          abs: isVi ? "Cơ bụng" : "Abs",
          chest: isVi ? "Cơ ngực" : "Chest",
          deltoids: isVi ? "Cơ vai" : "Shoulders",
          biceps: isVi ? "Tay trước" : "Biceps",
          triceps: isVi ? "Tay sau" : "Triceps",
          quadriceps: isVi ? "Đùi trước" : "Quads",
          gluteal: isVi ? "Cơ mông" : "Glutes",
          hamstring: isVi ? "Đùi sau" : "Hamstrings",
          calves: isVi ? "Bắp chuối" : "Calves",
          trapezius: isVi ? "Cầu vai" : "Traps",
          "upper-back": isVi ? "Lưng trên & Xô" : "Upper Back",
          "lower-back": isVi ? "Lưng dưới" : "Lower Back",
        };
        const name = muscleLabels[maxMuscle] || maxMuscle;
        list.push(
          isVi 
            ? `Trọng tâm phát triển: **${name}** (**${maxSets} hiệp** hoàn thành).` 
            : `Primary focus: **${name}** (**${maxSets} sets** completed).`
        );
      }

      if (curr.prs > 0) {
        list.push(
          isVi
            ? `Thành tích mới: Thiết lập **${curr.prs} kỷ lục cá nhân (PR)**.`
            : `New records: Achieved **${curr.prs} personal records (PR)**.`
        );
      }
    } else if (activeTimeframe === 'week') {
      // Month view (Week metrics)
      const tons = (curr.volume / 1000).toFixed(1);
      if (curr.volume > 0) {
        list.push(
          isVi 
            ? `Tổng tải tháng: **${tons} tấn** qua **${curr.sessions} buổi tập**.` 
            : `Total monthly volume: **${tons} tons** across **${curr.sessions} sessions**.`
        );
      }

      if (prev.volume > 0 && curr.volume > 0) {
        const pct = Math.round(((curr.volume - prev.volume) / prev.volume) * 100);
        if (pct > 0) {
          list.push(
            isVi 
              ? `Hiệu suất tăng trưởng **+${pct}%** so với tháng trước.` 
              : `Monthly performance grew **+${pct}%** vs last month.`
          );
        } else if (pct < 0) {
          list.push(
            isVi 
              ? `Khối lượng tải **-${Math.abs(pct)}%** so với tháng trước.` 
              : `Monthly volume decreased **-${Math.abs(pct)}%** vs last month.`
          );
        }
      }

      if (curr.prs > 0) {
        list.push(
          isVi
            ? `Kỷ lục tháng: Đã phá vỡ **${curr.prs} kỷ lục cá nhân (PR)**.`
            : `Monthly PRs: Set **${curr.prs} personal records (PR)**.`
        );
      }
    } else {
      // Year view (Month metrics)
      const totalVolumeYear = sumArray(monthVolume);
      const totalSessYear = sumArray(monthSessions);
      const totalPrsYear = sumArray(monthPRs);
      const tons = (totalVolumeYear / 1000).toFixed(0);
      if (totalVolumeYear > 0) {
        list.push(
          isVi 
            ? `Tổng tải lũy kế năm: **${tons} tấn** qua **${totalSessYear} buổi tập**.` 
            : `Cumulative annual volume: **${tons} tons** across **${totalSessYear} sessions**.`
        );
      }

      if (totalPrsYear > 0) {
        list.push(
          isVi 
            ? `Thành tích năm: Đạt **${totalPrsYear} kỷ lục cá nhân (PR)**.` 
            : `Annual milestone: Achieved **${totalPrsYear} personal records (PR)**.`
        );
      }
    }

    return list;
  };

  const details = getMetricDetails();

  const getCurrentWeekLabel = () => {
    const now = new Date();
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
    const endOfWeek = new Date(startOfWeek.getTime() + 6 * 24 * 60 * 60 * 1000);
    const format = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;
    return language === 'vi' 
      ? `Tuần này (${format(startOfWeek)} - ${format(endOfWeek)})`
      : `This Week (${format(startOfWeek)} - ${format(endOfWeek)})`;
  };

  const getCurrentMonthYearLabel = () => {
    const now = new Date();
    const m = now.getMonth() + 1;
    const y = now.getFullYear();
    return language === 'vi' ? `Tháng ${m}/${y}` : `${now.toLocaleDateString('en-US', { month: 'long' })} ${y}`;
  };

  const getCurrentYearLabel = () => {
    return language === 'vi' ? `Năm ${new Date().getFullYear()}` : `Year ${new Date().getFullYear()}`;
  };

  const dayLabels = getChartLabels();

  // Icon mapping for each metric's sub-metrics
  const getMetricIcon = (metric: string, idx: number) => {
    const color = 'rgba(255,255,255,0.4)';
    const size = 14;
    const map: Record<string, React.ReactNode[]> = {
      volume: [
        <TrendingUp size={size} color={color} />,
        <Award size={size} color={color} />,
        <Weight size={size} color={color} />,
      ],
      sessions: [
        <Calendar size={size} color={color} />,
        <Flame size={size} color={color} />,
        <Clock size={size} color={color} />,
      ],
      prs: [
        <Award size={size} color={color} />,
        <Weight size={size} color={'#38BDF8'} />,
        <Clock size={size} color={color} />,
      ],
      time: [
        <Clock size={size} color={color} />,
        <TrendingUp size={size} color={color} />,
        <Calendar size={size} color={color} />,
      ],
    };
    return map[metric]?.[idx] ?? <TrendingUp size={size} color={color} />;
  };

  // Animating Container for Metric Rows
  const MetricBoxesContainer = ({ children, trigger }: { children: React.ReactNode; trigger: any }) => {
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(6);

    useEffect(() => {
      opacity.value = 0;
      translateY.value = 6;
      opacity.value = withTiming(1, { duration: 320 });
      translateY.value = withTiming(0, { duration: 320, easing: Easing.out(Easing.quad) });
    }, [trigger]);

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
      transform: [{ translateY: translateY.value }],
    }));

    return (
      <Animated.View style={[styles.metricBoxesContainer, animatedStyle]}>
        {children}
      </Animated.View>
    );
  };


  const isProgressEmpty = allTimeWorkouts === 0;

  if (!dataReady) {
    return (
      <ScreenTransition style={styles.container}>
        <SafeAreaView style={styles.container}>
          <LinearGradient
            colors={['#090A0D', '#050506']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.8, y: 0.65 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{language === 'vi' ? 'Tiến độ' : 'Progress'}</Text>
            <Text style={styles.headerSubtitle}>
              {language === 'vi' ? 'Phân tích & Lịch sử tập luyện' : 'Analytics & Training Logs'}
            </Text>
          </View>
          <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 10 }}>
            <Skeleton style={{ width: '100%', height: 260, borderRadius: 24, marginBottom: 20 }} />
            <Skeleton style={{ width: 120, height: 18, marginBottom: 16 }} />
            <Skeleton style={{ width: '100%', height: 72, borderRadius: 16, marginBottom: 12 }} />
            <Skeleton style={{ width: '100%', height: 72, borderRadius: 16, marginBottom: 12 }} />
          </View>
        </SafeAreaView>
      </ScreenTransition>
    );
  }

  const calculateBMI = () => {
    const w = weightLogs.length > 0 ? weightLogs[0].weight : (userProfile?.weight || 0);
    const h = userProfile?.height || 0;
    if (w <= 0 || h <= 0) return null;
    const hMeter = h / 100;
    const bmiVal = w / (hMeter * hMeter);
    return parseFloat(bmiVal.toFixed(1));
  };

  const getBMICategory = (val: number) => {
    if (val < 18.5) return { label: language === 'vi' ? 'Gầy' : 'Underweight', color: '#3A86FF', desc: language === 'vi' ? 'Chỉ số dưới mức chuẩn. Bạn cần bổ sung thêm calo và tăng cơ.' : 'Underweight. Try eating surplus calories and train.' };
    if (val < 25) return { label: language === 'vi' ? 'Bình thường' : 'Normal', color: '#00F5D4', desc: language === 'vi' ? 'Chỉ số lý tưởng! Cơ thể của bạn đang ở mức cân đối khỏe mạnh.' : 'Healthy weight! You are in great shape.' };
    if (val < 30) return { label: language === 'vi' ? 'Thừa cân' : 'Overweight', color: '#FFB703', desc: language === 'vi' ? 'Vượt chuẩn. Hãy kiểm soát chế độ dinh dưỡng và tăng cardio.' : 'Overweight. Watch your caloric intake and increase cardio.' };
    return { label: language === 'vi' ? 'Béo phì' : 'Obese', color: '#FF006E', desc: language === 'vi' ? 'Cảnh báo béo phì. Cần có chế độ giảm cân bài bản và nghiêm túc.' : 'Obese. Serious weight reduction protocol is advised.' };
  };

  const getGaugePosition = (val: number) => {
    const minBmi = 15;
    const maxBmi = 35;
    const pct = ((val - minBmi) / (maxBmi - minBmi)) * 100;
    return Math.max(2, Math.min(98, pct));
  };

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header is always visible immediately - unified Volcanic Obsidian #050506 canvas */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{language === 'vi' ? 'Tiến độ' : 'Progress'}</Text>
          <Text style={styles.headerSubtitle}>
            {language === 'vi' ? 'Phân tích & Lịch sử tập luyện' : 'Analytics & Training Logs'}
          </Text>
        </View>

        {/* Single unified fade-in for all data content */}
        <Animated.View style={[{ flex: 1 }, animatedContentStyle]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Main Analytics Card */}
          <Animated.View style={[styles.analyticsCard, animatedCardStyle]}>
              {/* Unified Volcanic Obsidian Card Surface */}
              <LinearGradient
                colors={['#15161B', '#111216']}
                style={[StyleSheet.absoluteFill, { borderRadius: 28 }]}
              />
              
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.cardHeaderTitle}>
                  {language === 'vi' ? 'Phân tích tập luyện' : 'Training Analytics'}
                </Text>
                {/* Timeframe Selector Pill Row */}
                <SegmentedControl
                  style={{ marginTop: 12 }}
                  value={activeTimeframe}
                  onChange={setActiveTimeframe}
                  options={[
                    { id: 'day', label: language === 'vi' ? 'Ngày' : 'Day' },
                    { id: 'week', label: language === 'vi' ? 'Tuần' : 'Week' },
                    { id: 'month', label: language === 'vi' ? 'Tháng' : 'Month' },
                  ]}
                />
              </View>

              {/* Metric Tab Bar */}
              <MetricTabBar
                activeMetric={activeMetric as MetricKey}
                onSelect={(m) => setActiveMetric(m)}
                labels={{
                  volume: language === 'vi' ? 'Tổng tạ' : 'Volume',
                  sessions: language === 'vi' ? 'Buổi tập' : 'Sessions',
                  prs: 'PR',
                  time: language === 'vi' ? 'Thời gian' : 'Time',
                }}
              />

              {isProgressEmpty ? (
                // Empty state inside the card
                <View style={styles.editorialEmptyState}>
                  <Text style={[styles.editorialQuote, { fontStyle: 'normal', color: '#8E8E93', fontSize: 13 }]}>
                    {language === 'vi' 
                      ? 'Chưa có dữ liệu bài tập trong khoảng thời gian này.' 
                      : 'No workout data recorded for this timeframe.'}
                  </Text>
                </View>
              ) : (
                // Core Analytics Content
                <>
                  {/* Premium Typography Stack for Value & Trend */}
                  <View style={styles.mainNumberContainer}>
                    <Text style={styles.metricSubLabel}>
                      {activeMetric === 'volume' 
                        ? (activeTimeframe === 'day' ? (language === 'vi' ? `Khối lượng · ${getCurrentWeekLabel()}` : `Volume · ${getCurrentWeekLabel()}`)
                           : activeTimeframe === 'week' ? (language === 'vi' ? `Khối lượng · ${getCurrentMonthYearLabel()}` : `Volume · ${getCurrentMonthYearLabel()}`)
                           : (language === 'vi' ? `Khối lượng · ${getCurrentYearLabel()}` : `Volume · ${getCurrentYearLabel()}`))
                        : activeMetric === 'sessions'
                        ? (activeTimeframe === 'day' ? (language === 'vi' ? `Buổi tập · ${getCurrentWeekLabel()}` : `Sessions · ${getCurrentWeekLabel()}`)
                           : activeTimeframe === 'week' ? (language === 'vi' ? `Buổi tập · ${getCurrentMonthYearLabel()}` : `Sessions · ${getCurrentMonthYearLabel()}`)
                           : (language === 'vi' ? `Buổi tập · ${getCurrentYearLabel()}` : `Sessions · ${getCurrentYearLabel()}`))
                        : activeMetric === 'prs'
                        ? (activeTimeframe === 'day' ? (language === 'vi' ? `Kỷ lục mới · ${getCurrentWeekLabel()}` : `New PRs · ${getCurrentWeekLabel()}`)
                           : activeTimeframe === 'week' ? (language === 'vi' ? `Kỷ lục mới · ${getCurrentMonthYearLabel()}` : `New PRs · ${getCurrentMonthYearLabel()}`)
                           : (language === 'vi' ? `Kỷ lục mới · ${getCurrentYearLabel()}` : `New PRs · ${getCurrentYearLabel()}`))
                        : (activeTimeframe === 'day' ? (language === 'vi' ? `Thời lượng · ${getCurrentWeekLabel()}` : `Duration · ${getCurrentWeekLabel()}`)
                           : activeTimeframe === 'week' ? (language === 'vi' ? `Thời lượng · ${getCurrentMonthYearLabel()}` : `Duration · ${getCurrentMonthYearLabel()}`)
                           : (language === 'vi' ? `Thời lượng · ${getCurrentYearLabel()}` : `Duration · ${getCurrentYearLabel()}`))
                      }
                    </Text>
                    <CountUpText
                      value={details.mainValue}
                      suffix={details.suffix}
                      style={styles.mainNumberText}
                    />
                    <Text style={[
                      styles.trendText,
                      details.trendPercent > 0 ? styles.trendTextUp : details.trendPercent < 0 ? styles.trendTextDown : styles.trendTextNeutral
                    ]}>
                      {details.trendPercent > 0 
                        ? `↑ +${details.trendPercent}%` 
                        : details.trendPercent < 0 
                        ? `↓ ${details.trendPercent}%` 
                        : '—'}{' '}
                      <Text style={styles.trendTextLabel}>{details.trendLabel}</Text>
                    </Text>
                  </View>

                  {/* Modern 6-Month Half-Year Switcher for Month Tab (avoids 12 cramped columns) */}
                  {activeTimeframe === 'month' && (
                    <View style={styles.monthHalfBar}>
                      <View style={styles.monthHalfTitleWrap}>
                        <View style={styles.monthHalfDot} />
                        <Text style={styles.monthHalfLabel}>
                          {monthHalf === 'h1'
                            ? (language === 'vi' ? '6 tháng đầu năm' : 'First Half (Jan–Jun)')
                            : (language === 'vi' ? '6 tháng cuối năm' : 'Second Half (Jul–Dec)')}
                        </Text>
                      </View>
                      <View style={styles.monthHalfToggle}>
                        {(['h1', 'h2'] as const).map((half) => {
                          const isActiveHalf = monthHalf === half;
                          return (
                            <Pressable
                              key={half}
                              onPress={() => {
                                if (monthHalf === half) return;
                                if (Platform.OS !== 'web') {
                                  Haptics.selectionAsync().catch(() => {});
                                }
                                setSelectedColIndex(null);
                                setMonthHalf(half);
                              }}
                              style={[
                                styles.monthHalfBtn,
                                isActiveHalf && styles.monthHalfBtnActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.monthHalfBtnText,
                                  isActiveHalf && styles.monthHalfBtnTextActive,
                                ]}
                              >
                                {half === 'h1'
                                  ? (language === 'vi' ? 'T1–T6' : 'H1')
                                  : (language === 'vi' ? 'T7–T12' : 'H2')}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Bar Chart with Ultra-Responsive Touch Scrubbing (Wagmi Style) */}
                  {(() => {
                    const monthSliceStart = activeTimeframe === 'month' ? (monthHalf === 'h1' ? 0 : 6) : 0;
                    const displayChartData =
                      activeTimeframe === 'month'
                        ? activeChartData.slice(monthSliceStart, monthSliceStart + 6)
                        : activeChartData;
                    const displayLabels =
                      activeTimeframe === 'month'
                        ? dayLabels.slice(monthSliceStart, monthSliceStart + 6)
                        : dayLabels;
                    const currentMonthIdx = new Date().getMonth();

                    return (
                  <View 
                    style={styles.chartWrapper}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(evt) => {
                      const containerWidth = SCREEN_WIDTH - 64;
                      const x = Math.max(0, Math.min(containerWidth, evt.nativeEvent.locationX));
                      const idx = Math.min(displayChartData.length - 1, Math.floor((x / containerWidth) * displayChartData.length));
                      if (idx >= 0 && idx < displayChartData.length && idx !== selectedColIndex) {
                        setSelectedColIndex(idx);
                        if (Platform.OS !== 'web') {
                          Haptics.selectionAsync().catch(() => {});
                        }
                      }
                    }}
                    onResponderMove={(evt) => {
                      const containerWidth = SCREEN_WIDTH - 64;
                      const x = Math.max(0, Math.min(containerWidth, evt.nativeEvent.locationX));
                      const idx = Math.min(displayChartData.length - 1, Math.floor((x / containerWidth) * displayChartData.length));
                      if (idx >= 0 && idx < displayChartData.length && idx !== selectedColIndex) {
                        setSelectedColIndex(idx);
                        if (Platform.OS !== 'web') {
                          Haptics.selectionAsync().catch(() => {});
                        }
                      }
                    }}
                    onResponderRelease={() => setSelectedColIndex(null)}
                    onResponderTerminate={() => setSelectedColIndex(null)}
                  >
                    {/* Gridlines backdrop */}
                    <View style={styles.chartGrid}>
                      <View style={styles.gridline} />
                      <View style={styles.gridline} />
                      <View style={styles.gridline} />
                    </View>

                    <View style={styles.barsContainer}>
                      {displayChartData.map((val, idx) => {
                        const actualIdx = monthSliceStart + idx;
                        const percent = (val / chartMax) * 100;
                        
                        // Compute standard isToday indicators depending on activeTimeframe
                        let isToday = false;
                        if (activeTimeframe === 'day') {
                          isToday = getTodayIndex() === idx;
                        } else if (activeTimeframe === 'week') {
                          isToday = getWeekIndexInMonth(new Date().toISOString()) === idx;
                        } else {
                          isToday = actualIdx === currentMonthIdx;
                        }

                        const isBest = bestDayIndex === actualIdx;
                        const isSelected = selectedColIndex === idx;
                        const barWidth = activeTimeframe === 'day' ? 22 : activeTimeframe === 'week' ? 28 : 26;

                        return (
                          <Pressable
                            key={`${activeTimeframe}-${actualIdx}`}
                            style={[
                              styles.chartCol,
                              selectedColIndex !== null && !isSelected && { opacity: 0.2 }
                            ]}
                            onPressIn={() => setSelectedColIndex(idx)}
                            onPressOut={() => setSelectedColIndex(null)}
                          >
                            {isSelected && (
                              <View style={styles.tooltipContainer}>
                                <Text style={styles.tooltipText}>
                                  {val.toLocaleString()}{activeMetric === 'volume' ? ' kg' : activeMetric === 'prs' ? ' PR' : activeMetric === 'sessions' ? (language === 'vi' ? ' buổi' : ' sess') : (language === 'vi' ? 'p' : 'm')}
                                </Text>
                              </View>
                            )}
                            {val > 0 && !isSelected && (
                              <Text style={[styles.barValueText, isBest && styles.barValueTextActive]}>
                                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                              </Text>
                            )}
                            <ChartBar
                              percent={percent}
                              isToday={isToday}
                              isBest={isBest}
                              delay={idx * 40}
                              activeMetric={activeMetric}
                              hasGlow={isSelected}
                              barWidth={barWidth}
                            />
                            <Text 
                              numberOfLines={1}
                              ellipsizeMode="clip"
                              style={[
                                styles.dayLabel,
                                (isBest || isToday) && styles.dayLabelActive,
                              ]}
                            >
                              {displayLabels[idx]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {/* Soft depth gradient overlay covering the bottom portion of the chart */}
                    <LinearGradient
                      colors={['transparent', 'rgba(12, 12, 14, 0.95)']}
                      style={styles.chartOverlay}
                      pointerEvents="none"
                    />
                  </View>
                    );
                  })()}

                  {/* 3 Metric Boxes */}
                  <MetricBoxesContainer trigger={activeMetric}>
                    {details.metrics.map((m, idx) => (
                      <View key={idx} style={styles.metricBox}>
                        <View style={styles.metricIconWrapper}>
                          {getMetricIcon(activeMetric, idx)}
                        </View>
                        <Text style={styles.metricBoxLabel}>
                          {m.label}
                        </Text>
                        <Text 
                          numberOfLines={2}
                          adjustsFontSizeToFit
                          minimumFontScale={0.82}
                          style={[
                            styles.metricBoxValue,
                            activeMetric === 'prs' && idx === 1 && { color: '#38BDF8' }
                          ]} 
                        >
                          {m.value}
                        </Text>
                      </View>
                    ))}
                  </MetricBoxesContainer>

                  {/* Training Insights Panel */}
                  {getActiveChartData().some(v => v > 0) && (
                    <View style={{
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.05)',
                      padding: 16,
                      marginTop: 16,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                        <MaterialCommunityIcons name="lightning-bolt" size={16} color={Colors.gold} />
                        <Text style={{ color: Colors.gold, fontSize: 11, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' }}>
                          {language === 'vi' ? 'Tổng quan hiệu suất' : 'Performance Insights'}
                        </Text>
                      </View>
                      <View style={{ gap: 8 }}>
                        {getInsightsList().map((insight, index) => {
                          const parts = insight.split('**');
                          return (
                            <View key={index} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                              <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 12, marginTop: 1 }}>•</Text>
                              <Text style={{ flex: 1, color: '#A3A3A3', fontSize: 13, lineHeight: 18 }}>
                                {parts.map((part, i) => (
                                  <Text key={i} style={i % 2 === 1 ? { color: '#FFFFFF', fontWeight: '800' } : {}}>
                                    {part}
                                  </Text>
                                ))}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </>
              )}
          </Animated.View>

          {/* Theo dõi cân nặng */}
          <View style={[styles.sectionHeader, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
            <Text style={styles.sectionTitle}>{language === 'vi' ? 'Theo dõi cân nặng' : 'Body Weight Progress'}</Text>
            <TouchableOpacity onPress={() => setIsWeightHistoryModalVisible(true)}>
              <Text style={{ color: Colors.gold, fontSize: 13, fontWeight: '600', marginRight: 4 }}>
                {language === 'vi' ? 'Xem lịch sử' : 'History'}
              </Text>
            </TouchableOpacity>
          </View>
          <CoreCard style={{ backgroundColor: '#111111', borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 24, padding: Spacing.lg, marginBottom: Spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '800' }}>
                    {weightLogs.length > 0 ? `${weightLogs[0].weight}` : '--'}
                  </Text>
                  <Text style={{ color: Colors.textSecondary, fontSize: 14, marginLeft: 2, fontWeight: '600' }}>kg</Text>
                </View>
                <Text style={{ color: Colors.textTertiary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 2 }}>
                  {language === 'vi' ? 'Cân nặng hiện tại' : 'Current Weight'}
                </Text>
              </View>

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(214, 175, 55, 0.06)',
                  borderWidth: 1,
                  borderColor: 'rgba(214, 175, 55, 0.22)',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 12,
                }}
                onPress={() => {
                  if (weightLogs.length > 0) {
                    setWeightInput(weightLogs[0].weight.toString());
                  } else {
                    setWeightInput('');
                  }
                  setIsWeightModalVisible(true);
                }}
              >
                <Plus size={14} color={Colors.gold} style={{ marginRight: 6 }} />
                <Text style={{ color: Colors.gold, fontSize: 13, fontWeight: '600' }}>
                  {language === 'vi' ? 'Ghi nhận' : 'Log Weight'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Custom SVG line chart */}
            {weightLogs.length > 0 ? (
              <TouchableOpacity activeOpacity={0.9} onPress={() => setIsWeightHistoryModalVisible(true)}>
                <View style={{ height: 135, width: '100%', justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.md }}>
                {(() => {
                  const svgWidth = SCREEN_WIDTH - 64;
                  const svgHeight = 120;
                  const paddingX = 24;
                  const paddingY = 22;
                  
                  const chartData = [...weightLogs].slice(0, 7).reverse();
                  const weights = chartData.map(d => d.weight);
                  const minW = Math.min(...weights) - 0.4;
                  const maxW = Math.max(...weights) + 0.4;
                  const rangeW = maxW - minW || 1;
                  
                  const points = chartData.map((d, i) => {
                    const x = chartData.length === 1 
                      ? svgWidth / 2 
                      : paddingX + (i / (chartData.length - 1)) * (svgWidth - paddingX * 2);
                    const y = svgHeight - paddingY - ((d.weight - minW) / rangeW) * (svgHeight - paddingY * 2);
                    return { x, y, weight: d.weight, date: d.logged_at };
                  });
                  
                  let pathD = '';
                  if (points.length > 0) {
                    pathD = `M ${points[0].x} ${points[0].y}`;
                    for (let i = 0; i < points.length - 1; i++) {
                      const p0 = points[i];
                      const p1 = points[i + 1];
                      const cpX1 = p0.x + (p1.x - p0.x) / 2;
                      const cpY1 = p0.y;
                      const cpX2 = p0.x + (p1.x - p0.x) / 2;
                      const cpY2 = p1.y;
                      pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
                    }
                  }
                  
                  const gradientPathD = points.length > 0 
                    ? `${pathD} L ${points[points.length - 1].x} ${svgHeight - 10} L ${points[0].x} ${svgHeight - 10} Z`
                    : '';

                  return (
                    <Svg width={svgWidth} height={svgHeight}>
                      <Defs>
                        <SvgLinearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor={Colors.gold} stopOpacity="0.15" />
                          <Stop offset="100%" stopColor={Colors.gold} stopOpacity="0.00" />
                        </SvgLinearGradient>
                      </Defs>
                      
                      {/* Horizontal Grid lines */}
                      <Path d={`M ${paddingX} ${svgHeight/2} L ${svgWidth - paddingX} ${svgHeight/2}`} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
                      <Path d={`M ${paddingX} ${svgHeight - paddingY} L ${svgWidth - paddingX} ${svgHeight - paddingY}`} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
                      
                      {/* Gradient Under Area */}
                      {gradientPathD ? <Path d={gradientPathD} fill="url(#weightGrad)" /> : null}
                      
                      {/* Bezier Path Line */}
                      {pathD ? <Path d={pathD} fill="none" stroke={Colors.gold} strokeWidth={2} /> : null}
                      
                      {/* Coordinate Nodes */}
                      {points.map((p, idx) => (
                        <React.Fragment key={idx}>
                          <Circle cx={p.x} cy={p.y} r={3.5} fill={Colors.gold} stroke="#111111" strokeWidth={1} />
                        </React.Fragment>
                      ))}
                    </Svg>
                  );
                })()}
                {/* Chart labels row */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', paddingHorizontal: 16, marginTop: 4 }}>
                  {[...weightLogs].slice(0, 7).reverse().map((log, idx) => (
                    <Text key={idx} style={{ color: Colors.textTertiary, fontSize: 9, fontWeight: '700' }}>
                      {new Date(log.logged_at).toLocaleDateString(language === 'vi' ? 'vi' : 'en', {
                        month: 'numeric',
                        day: 'numeric',
                      })}
                    </Text>
                  ))}
                </View>
              </View>
            </TouchableOpacity>
            ) : (
              <View style={{ paddingVertical: Spacing.xl, alignItems: 'center' }}>
                <Weight size={28} color="#444444" style={{ marginBottom: Spacing.sm }} />
                <Text style={{ color: Colors.textTertiary, fontSize: 13, textAlign: 'center' }}>
                  {language === 'vi' ? 'Chưa có dữ liệu cân nặng. Nhập ngày đầu tiên!' : 'No weight history found. Log weight to start!'}
                </Text>
              </View>
            )}

            {/* List of last 3 weight logs */}
            {weightLogs.length > 0 && (
              <View style={{ marginTop: Spacing.xs }}>
                {weightLogs.slice(0, 3).map((log) => (
                  <View key={log.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.03)', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, marginBottom: 6 }}>
                    <View>
                      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                        {log.weight} kg
                      </Text>
                      <Text style={{ color: Colors.textTertiary, fontSize: 11, marginTop: 2 }}>
                        {new Date(log.logged_at).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={{ padding: 6 }}
                      onPress={() => {
                        Alert.alert(
                          language === 'vi' ? 'Xác nhận xóa' : 'Confirm Delete',
                          language === 'vi' ? 'Bạn có chắc chắn muốn xóa bản ghi cân nặng này?' : 'Are you sure you want to delete this weight log?',
                          [
                            { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
                            { text: language === 'vi' ? 'Xóa' : 'Delete', style: 'destructive', onPress: async () => {
                                await deleteWeightLog(log.id);
                                loadProgressData();
                              }
                            }
                          ]
                        );
                      }}
                    >
                      <Trash2 size={14} color="#FF4D4D" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </CoreCard>

          {/* Personal Records Section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{language === 'vi' ? 'Kỷ lục cá nhân' : 'Personal Records'}</Text>
          </View>
            {prRecords.length > 0 ? (
              <View style={styles.listContainer}>
                {prRecords.map((pr) => (
                  <PRCard
                    key={pr.id}
                    exerciseName={pr.exercise_name}
                    weight={pr.weight}
                    reps={pr.reps}
                    previousWeight={pr.previous_weight}
                    previousReps={pr.previous_reps}
                  />
                ))}
              </View>
            ) : (
              <CoreCard style={styles.emptyListCard}>
                <Text style={styles.emptyListText}>
                  {language === 'vi' ? 'Chưa ghi nhận kỷ lục cá nhân nào.' : 'No personal records logged.'}
                </Text>
              </CoreCard>
            )}

          {/* Recent Workouts Section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{language === 'vi' ? 'Lịch sử tập gần đây' : 'Recent Workouts'}</Text>
          </View>
            {history.length > 0 ? (
              <View style={styles.timelineContainer}>
                {history.map((h, idx) => (
                  <TimelineRow
                    key={h.id}
                    h={h}
                    idx={idx}
                    isLast={idx === history.length - 1}
                    language={language}
                  />
                ))}
              </View>
            ) : (
              <Animated.View style={styles.emptyHistoryCard}>
                <Award size={36} color="#6B6B6B" style={{ marginBottom: 12 }} />
                <Text style={styles.emptyTitleText}>
                  {language === 'vi' ? 'Chưa có lịch sử tập' : 'No training history'}
                </Text>
                <Text style={styles.emptySubText}>
                  {language === 'vi' 
                    ? 'Hoàn thành một buổi tập để xây dựng hành trình tiến độ.' 
                    : 'Complete a workout session to build your progress journey.'}
                </Text>
              </Animated.View>
            )}
        </ScrollView>

        {/* Modal ghi nhận cân nặng */}
        <Modal
          visible={isWeightModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsWeightModalVisible(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalOverlay}
          >
            <Animated.View 
              entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)}
              style={styles.modalContent}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {language === 'vi' ? 'Ghi nhận cân nặng' : 'Log Body Weight'}
                </Text>
                <TouchableOpacity onPress={() => setIsWeightModalVisible(false)}>
                  <X size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={{ marginVertical: Spacing.md }}>
                <Text style={{ color: Colors.textSecondary, fontSize: 13, marginBottom: 8 }}>
                  {language === 'vi' ? 'Cân nặng hiện tại (kg)' : 'Current Weight (kg)'}
                </Text>
                <TextInput
                  style={{
                    backgroundColor: '#151515',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderRadius: 14,
                    padding: 16,
                    color: '#FFFFFF',
                    fontSize: 18,
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}
                  keyboardType="numeric"
                  value={weightInput}
                  onChangeText={setWeightInput}
                  placeholder="0.0"
                  placeholderTextColor={Colors.textTertiary}
                  autoFocus
                />
              </View>

              <TouchableOpacity
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: Spacing.sm,
                }}
                onPress={async () => {
                  const w = parseFloat(weightInput);
                  if (isNaN(w) || w <= 0) {
                    Alert.alert(
                      language === 'vi' ? 'Lỗi' : 'Error',
                      language === 'vi' ? 'Vui lòng nhập cân nặng hợp lệ!' : 'Please enter a valid weight!'
                    );
                    return;
                  }
                  const todayStr = new Date().toISOString().split('T')[0];
                  await logWeight(w, todayStr);
                  setIsWeightModalVisible(false);
                  setWeightInput('');
                  loadProgressData();
                }}
              >
                <Text style={{ color: '#000000', fontSize: 15, fontWeight: '700' }}>
                  {language === 'vi' ? 'Lưu cân nặng' : 'Save Weight'}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal Lịch sử cân nặng */}
        <Modal
          visible={isWeightHistoryModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsWeightHistoryModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <Animated.View 
              entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)}
              style={[styles.modalContent, { maxHeight: '75%' }]}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {language === 'vi' ? 'Lịch sử cân nặng' : 'Body Weight History'}
                </Text>
                <TouchableOpacity onPress={() => setIsWeightHistoryModalVisible(false)}>
                  <X size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView 
                showsVerticalScrollIndicator={false}
                style={{ marginVertical: Spacing.md }}
              >
                {weightLogs.length > 0 ? (
                  weightLogs.map((log) => (
                    <View 
                      key={log.id} 
                      style={{ 
                        flexDirection: 'row', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        backgroundColor: 'rgba(255, 255, 255, 0.02)', 
                        borderWidth: 1, 
                        borderColor: 'rgba(255, 255, 255, 0.03)', 
                        paddingHorizontal: 16, 
                        paddingVertical: 14, 
                        borderRadius: 14, 
                        marginBottom: 8 
                      }}
                    >
                      <View>
                        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>
                          {log.weight} kg
                        </Text>
                        <Text style={{ color: Colors.textTertiary, fontSize: 12, marginTop: 2 }}>
                          {new Date(log.logged_at).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={{ padding: 8 }}
                        onPress={() => {
                          Alert.alert(
                            language === 'vi' ? 'Xác nhận xóa' : 'Confirm Delete',
                            language === 'vi' ? 'Bạn có chắc chắn muốn xóa bản ghi cân nặng này?' : 'Are you sure you want to delete this weight log?',
                            [
                              { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
                              { text: language === 'vi' ? 'Xóa' : 'Delete', style: 'destructive', onPress: async () => {
                                  await deleteWeightLog(log.id);
                                  loadProgressData();
                                }
                              }
                            ]
                          );
                        }}
                      >
                        <Trash2 size={16} color="#FF4D4D" />
                      </TouchableOpacity>
                    </View>
                  ))
                ) : (
                  <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                    <Weight size={32} color="#444444" style={{ marginBottom: Spacing.sm }} />
                    <Text style={{ color: Colors.textTertiary, fontSize: 14, textAlign: 'center' }}>
                      {language === 'vi' ? 'Chưa có lịch sử cân nặng.' : 'No body weight history logged yet.'}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <TouchableOpacity
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  paddingVertical: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: Spacing.xs,
                }}
                onPress={() => {
                  setIsWeightHistoryModalVisible(false);
                  if (weightLogs.length > 0) {
                    setWeightInput(weightLogs[0].weight.toString());
                  } else {
                    setWeightInput('');
                  }
                  setIsWeightModalVisible(true);
                }}
              >
                <Text style={{ color: '#000000', fontSize: 15, fontWeight: '700' }}>
                  {language === 'vi' ? 'Ghi nhận cân nặng mới' : 'Log New Weight'}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>

        </Animated.View>
      </SafeAreaView>
    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.heavy,
  },
  headerSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 136, // margin space for floating nav
  },
  analyticsCard: {
    borderRadius: 28,
    borderCurve: 'continuous',
    padding: 22,
    backgroundColor: '#111216',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'visible',
    position: 'relative',
  },
  cardHeaderTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    marginBottom: Spacing.md,
    zIndex: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    position: 'relative',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: Spacing.lg,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabItemText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabItemTextInactive: {
    color: '#9E9E9E', // warmer, higher contrast gray
  },
  tabUnderlineIndicator: {
    position: 'absolute',
    bottom: -1, // sits exactly on the bottom border line
    height: 2.5,
    width: 16,
    borderRadius: 99,
    backgroundColor: '#FFFFFF', // signature White accent
  },
  mainNumberContainer: {
    marginBottom: Spacing.lg,
    zIndex: 1,
  },
  monthHalfBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthHalfTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  monthHalfDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  monthHalfLabel: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
  },
  monthHalfToggle: {
    flexDirection: 'row',
    backgroundColor: '#0E0F13',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 2,
    gap: 2,
  },
  monthHalfBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  monthHalfBtnActive: {
    backgroundColor: '#1E2028',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  monthHalfBtnText: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '600',
  },
  monthHalfBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  metricSubLabel: {
    color: Colors.textTertiary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  mainNumberText: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.2,
    lineHeight: 56,
  },
  trendText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
  },
  trendTextUp: {
    color: '#38BDF8', // signature ice blue accent for growth
  },
  trendTextDown: {
    color: '#8E8E93',
  },
  trendTextNeutral: {
    color: '#8E8E93',
  },
  trendTextLabel: {
    color: '#8E8E93',
    fontWeight: '500',
  },
  chartWrapper: {
    position: 'relative',
    height: 155,
    width: '100%',
    justifyContent: 'flex-end',
    marginBottom: Spacing.lg,
    zIndex: 1,
  },
  chartGrid: {
    position: 'absolute',
    top: 15,
    left: 0,
    right: 0,
    height: 105,
    justifyContent: 'space-between',
    zIndex: 0,
  },
  gridline: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    width: '100%',
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 145,
    alignItems: 'flex-end',
    zIndex: 1,
    paddingHorizontal: 4,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barValueText: {
    color: Colors.textSecondary,
    fontSize: 9,
    fontWeight: FontWeight.semibold,
    marginBottom: 4,
    textAlign: 'center',
  },
  barValueTextActive: {
    color: '#FFFFFF', // active/best day value white
    fontWeight: 'bold',
  },
  barTrack: {
    width: 22,
    height: 100,
    backgroundColor: 'transparent',
    borderRadius: 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  barFillBest: {
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  dayLabel: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: FontWeight.semibold,
    marginTop: 8,
  },
  dayLabelActive: {
    color: '#FF9F0A', // active day label glowing orange
    fontWeight: 'bold',
  },
  metricBoxesContainer: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    zIndex: 1,
    marginTop: Spacing.sm,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignSelf: 'center',
  },
  metricBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)', // Subtle premium glass card
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconWrapper: {
    marginBottom: 6,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metricLabelWrapper: {
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    width: '100%',
  },
  metricBoxLabel: {
    color: '#736F66', // Muted text
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    textAlign: 'center',
    lineHeight: 12,
    marginBottom: 2,
  },
  metricBoxValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700', // Bold value for high contrast/readability
    textAlign: 'center',
  },
  sectionHeader: {
    marginTop: 24, // unified 8pt grid section rhythm
    marginBottom: 10,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  listContainer: {
    gap: 12, // clear spacing card gap
  },
  emptyListCard: {
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  emptyListText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },
  timelineContainer: {
    width: '100%',
    marginTop: Spacing.sm,
  },
  timelineRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 16,
  },
  timelineLeftCol: {
    width: 36,
    alignItems: 'center',
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    top: 26,
    bottom: -26,
    width: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    zIndex: 1,
  },
  concentricNodeOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: '#050505',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
    zIndex: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  concentricNodeInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineRightCol: {
    flex: 1,
    paddingLeft: 12,
  },
  timelineCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 18,
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  historyWorkoutName: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  historyWorkoutDate: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  historyCardStats: {
    flexDirection: 'row',
    gap: 12,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#181818',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  statChipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: FontWeight.semibold,
  },
  prBadgeMini: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.15)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  prBadgeTextMini: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: FontWeight.bold,
  },
  emptyHistoryCard: {
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    marginTop: Spacing.sm,
  },
  emptyTitleText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    marginBottom: 6,
  },
  emptySubText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCardContent: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    zIndex: 1,
  },
  unlocksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  milestoneUnlockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  unlockTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  badgeUnlockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  badgeUnlockTagText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
  },
  editorialEmptyState: {
    paddingVertical: 50,
    paddingHorizontal: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 180,
  },
  editorialQuote: {
    color: '#6B6B6B',
    fontSize: 15,
    fontStyle: 'italic',
    fontWeight: '300',
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: 0.5,
  },
  tooltipContainer: {
    position: 'absolute',
    top: -34,
    backgroundColor: '#161A20',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#00F5D4',
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00F5D4',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 99,
    minWidth: 72,
    alignSelf: 'center',
  },
  tooltipText: {
    color: '#00F5D4',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  chartOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 20,
    height: 35,
    zIndex: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: '#0F0F10',
    width: '90%',
    borderRadius: 24,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
});
