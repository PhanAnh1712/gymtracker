import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  InteractionManager,
  TouchableOpacity,
  Pressable,
  Dimensions,
  Platform,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Award, Calendar, Clock, Weight, Flame, TrendingUp, Plus, Trash2, X } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, FontSize, FontWeight, Radius } from '@/constants/design';
import { getDatabase, type PersonalRecord, getWeightLogs, logWeight, deleteWeightLog, type WeightLog } from '@/database/db';
import { PRCard, CoreCard, ScreenTransition, PopUpItem, Skeleton } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import * as Haptics from 'expo-haptics';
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

// 3. Animating Bar Chart Column Component
const ChartBar = ({
  percent,
  isToday,
  isBest,
  delay,
  activeMetric,
  hasGlow,
}: {
  percent: number;
  isToday: boolean;
  isBest: boolean;
  delay: number;
  activeMetric: string;
  hasGlow?: boolean;
}) => {
  const heightPercent = useSharedValue(0);

  useEffect(() => {
    heightPercent.value = withDelay(
      delay,
      withTiming(Math.max(percent, 4), {
        duration: 350,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
      })
    );
  }, [percent, delay, activeMetric]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: `${heightPercent.value}%`,
  }));

  // Gradient configurations mimicking the reference image
  const gradientColors = (isBest
    ? ['#F5D166', '#D4AF37'] // Premium Gold gradient matching the theme accent
    : ['rgba(255, 255, 255, 0.22)', 'rgba(255, 255, 255, 0.02)']) as [string, string];

  return (
    <View style={[
      styles.barTrack,
      hasGlow && {
        shadowColor: '#D4AF37',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 8,
        elevation: 8,
        borderColor: 'rgba(212, 175, 55, 0.6)',
        borderWidth: 1.5,
      }
    ]}>
      <Animated.View style={[styles.barFill, animatedStyle]}>
        <LinearGradient
          colors={gradientColors}
          style={StyleSheet.absoluteFillObject}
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
    outerRingColor = 'rgba(212, 175, 55, 0.22)';
    innerDotColor = '#D4AF37';
    glowColor = 'rgba(212, 175, 55, 0.3)';
  } else if (isToday) {
    outerRingColor = 'rgba(255, 255, 255, 0.18)';
    innerDotColor = '#FFFFFF';
    glowColor = 'rgba(255, 255, 255, 0.2)';
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(320).delay(idx * 50)}
      style={styles.timelineRow}
    >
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
                  <Award size={10} color="#D4AF37" style={{ marginRight: 3 }} />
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
    </Animated.View>
  );
};

export default function Progress() {
  const { t, language } = useLanguage();
  const [dataReady, setDataReady] = useState(false);
  const [activeMetric, setActiveMetric] = useState<'volume' | 'sessions' | 'prs' | 'time'>('volume');
  const [selectedColIndex, setSelectedColIndex] = useState<number | null>(null);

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
  
  // Weekly data structures
  const [weeklyVolume, setWeeklyVolume] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [weeklySessions, setWeeklySessions] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [weeklyPRs, setWeeklyPRs] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
  const [weeklyTime, setWeeklyTime] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);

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

  // Extra metric box queries
  const [bestPRName, setBestPRName] = useState('');
  const [bestPRWeight, setBestPRWeight] = useState(0);
  const [recentPRName, setRecentPRName] = useState('');

  // Lists below the main card
  const [prRecords, setPrRecords] = useState<PersonalRecord[]>([]);
  const [history, setHistory] = useState<WorkoutHistory[]>([]);

  // Reanimated shared values for main card slide-up after data loads
  const cardOpacity = useSharedValue(0);
  const cardTranslateY = useSharedValue(18);

  const animatedCardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardTranslateY.value }],
  }));

  // Shared value for the entire scrollable content fade-in
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(10);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const triggerCardAnimation = () => {
    cardOpacity.value = withTiming(1, { duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1) });
    cardTranslateY.value = withTiming(0, { duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1) });
    contentOpacity.value = withTiming(1, { duration: 380, easing: Easing.bezier(0.25, 1, 0.5, 1) });
    contentTranslateY.value = withTiming(0, { duration: 400, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  };

  const loadProgressData = async () => {
    try {
      const db = await getDatabase();

      // Fetch weight logs
      const wLogs = await getWeightLogs();
      setWeightLogs(wLogs);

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

      // Calculate start of current week (ISO Monday) & previous week
      const now = new Date();
      const currentDay = now.getDay();
      const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
      
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
      startOfWeek.setHours(0, 0, 0, 0);

      const startOfPrevWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);

      const startOfWeekStr = startOfWeek.toISOString();
      const startOfPrevWeekStr = startOfPrevWeek.toISOString();

      // Fetch user profile streak
      const profile = await db.getFirstAsync<{ streak: number }>(
        "SELECT streak FROM user_profile WHERE id = 1"
      );
      setStreak(profile?.streak || 0);

      // Fetch current week workouts
      const currentWeekSessions = await db.getAllAsync<any>(
        "SELECT start_time, end_time, total_volume, total_sets, total_reps FROM workout_sessions WHERE status = 'completed' AND start_time >= ?",
        [startOfWeekStr]
      );

      // Fetch current week PRs
      const currentPRs = await db.getAllAsync<any>(
        "SELECT date, exercise_name, weight FROM personal_records WHERE date >= ?",
        [startOfWeekStr]
      );

      // Initialize structures
      let totalVolume = 0;
      let totalSets = 0;
      let totalReps = 0;
      let totalDuration = 0;

      const dailyVol = [0, 0, 0, 0, 0, 0, 0];
      const dailySess = [0, 0, 0, 0, 0, 0, 0];
      const dailyP = [0, 0, 0, 0, 0, 0, 0];
      const dailyT = [0, 0, 0, 0, 0, 0, 0];

      currentWeekSessions.forEach((s) => {
        const dayIdx = getDayIndex(s.start_time);
        if (dayIdx >= 0 && dayIdx <= 6) {
          dailyVol[dayIdx] += s.total_volume;
          dailySess[dayIdx] += 1;
          totalVolume += s.total_volume;
          totalSets += s.total_sets;
          totalReps += s.total_reps;

          const start = new Date(s.start_time);
          const end = s.end_time ? new Date(s.end_time) : start;
          const diff = Math.max(Math.round((end.getTime() - start.getTime()) / 60000), 1);
          dailyT[dayIdx] += diff;
          totalDuration += diff;
        }
      });

      currentPRs.forEach((pr) => {
        const dayIdx = getDayIndex(pr.date);
        if (dayIdx >= 0 && dayIdx <= 6) {
          dailyP[dayIdx] += 1;
        }
      });

      setWeeklyVolume(dailyVol);
      setWeeklySessions(dailySess);
      setWeeklyPRs(dailyP);
      setWeeklyTime(dailyT);

      // Fetch previous week workouts for trend calculations
      const prevWeekSessions = await db.getAllAsync<any>(
        "SELECT start_time, end_time, total_volume FROM workout_sessions WHERE status = 'completed' AND start_time >= ? AND start_time < ?",
        [startOfPrevWeekStr, startOfWeekStr]
      );

      // Fetch previous week PRs
      const prevPRsCount = await db.getAllAsync<any>(
        "SELECT date FROM personal_records WHERE date >= ? AND date < ?",
        [startOfPrevWeekStr, startOfWeekStr]
      );

      let prevVolume = 0;
      let prevDuration = 0;

      prevWeekSessions.forEach((s) => {
        prevVolume += s.total_volume;
        const start = new Date(s.start_time);
        const end = s.end_time ? new Date(s.end_time) : start;
        prevDuration += Math.max(Math.round((end.getTime() - start.getTime()) / 60000), 1);
      });

      setTotals({
        volume: Math.round(totalVolume),
        sessions: currentWeekSessions.length,
        prs: currentPRs.length,
        time: totalDuration,
        sets: totalSets,
      });

      setPrevTotals({
        volume: Math.round(prevVolume),
        sessions: prevWeekSessions.length,
        prs: prevPRsCount.length,
        time: prevDuration,
      });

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

  useFocusEffect(
    React.useCallback(() => {
      // Defer DB fetch until after the tab transition animation finishes
      const task = InteractionManager.runAfterInteractions(() => {
        loadProgressData();
      });
      return () => task.cancel();
    }, [])
  );

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  // Helper to determine maximum value for chart heights scaling
  const getActiveChartData = () => {
    if (activeMetric === 'volume') return weeklyVolume;
    if (activeMetric === 'sessions') return weeklySessions;
    if (activeMetric === 'prs') return weeklyPRs;
    return weeklyTime;
  };

  const activeChartData = getActiveChartData();
  const maxVal = Math.max(...activeChartData);
  const chartMax = maxVal === 0 ? 100 : maxVal;
  const bestDayIndex = maxVal === 0 ? -1 : activeChartData.indexOf(maxVal);

  // Helper to get active metric totals, trend text and sub metrics
  const getMetricDetails = () => {
    let value = 0;
    let trendPercent = 0;
    let trendLabel = '';

    if (activeMetric === 'volume') {
      value = totals.volume;
      const prev = prevTotals.volume;
      trendPercent = prev > 0 ? Math.round(((value - prev) / prev) * 100) : 0;
      trendLabel = language === 'vi' ? 'So với tuần trước' : 'vs last week';

      return {
        mainValue: value,
        suffix: ' kg',
        trendPercent,
        trendLabel,
        metrics: [
          { label: language === 'vi' ? 'Trung bình / Ngày' : 'Avg / Day', value: `${Math.round(value / 7).toLocaleString()} kg` },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Day', value: `${maxVal.toLocaleString()} kg` },
          { label: language === 'vi' ? 'Tổng hiệp' : 'Total Sets', value: language === 'vi' ? `${totals.sets} hiệp` : `${totals.sets} sets` },
        ],
      };
    }

    if (activeMetric === 'sessions') {
      value = totals.sessions;
      const prev = prevTotals.sessions;
      trendPercent = prev > 0 ? Math.round(((value - prev) / prev) * 100) : 0;
      trendLabel = language === 'vi' ? 'So với tuần trước' : 'vs last week';

      return {
        mainValue: value,
        suffix: language === 'vi' ? ' buổi' : ' sessions',
        trendPercent,
        trendLabel,
        metrics: [
          { label: language === 'vi' ? 'Hoàn thành' : 'Completed', value: language === 'vi' ? `${value} buổi` : `${value} sessions` },
          { label: language === 'vi' ? 'Chuỗi tập' : 'Streak', value: language === 'vi' ? `${streak} ngày` : `${streak} days` },
          { label: language === 'vi' ? 'Ngày nghỉ' : 'Rest Days', value: language === 'vi' ? `${7 - activeChartData.filter(d => d > 0).length} ngày` : `${7 - activeChartData.filter(d => d > 0).length} days` },
        ],
      };
    }

    if (activeMetric === 'prs') {
      value = totals.prs;
      const prev = prevTotals.prs;
      trendPercent = prev > 0 ? Math.round(((value - prev) / prev) * 100) : 0;
      trendLabel = language === 'vi' ? 'So với tuần trước' : 'vs last week';

      return {
        mainValue: value,
        suffix: ' PR',
        trendPercent,
        trendLabel,
        metrics: [
          { label: language === 'vi' ? 'Kỷ lục mới' : 'New PRs', value: `${value} PR` },
          { label: language === 'vi' ? 'Tốt nhất' : 'Best Lift', value: bestPRName ? `${bestPRName} (${bestPRWeight}kg)` : '-' },
          { label: language === 'vi' ? 'Gần nhất' : 'Recent PR', value: recentPRName || '-' },
        ],
      };
    }

    // Time metric
    value = totals.time;
    const prev = prevTotals.time;
    trendPercent = prev > 0 ? Math.round(((value - prev) / prev) * 100) : 0;
    trendLabel = language === 'vi' ? 'So với tuần trước' : 'vs last week';

    return {
      mainValue: value >= 60 ? Math.round(value / 60) : value,
      suffix: value >= 60 ? (language === 'vi' ? ' giờ' : ' hrs') : (language === 'vi' ? ' phút' : ' mins'),
      trendPercent,
      trendLabel,
      metrics: [
        { label: language === 'vi' ? 'Trung bình' : 'Avg Session', value: language === 'vi' ? `${totals.sessions > 0 ? Math.round(value / totals.sessions) : 0} phút` : `${totals.sessions > 0 ? Math.round(value / totals.sessions) : 0} mins` },
        { label: language === 'vi' ? 'Dài nhất' : 'Longest', value: language === 'vi' ? `${Math.max(...weeklyTime)} phút` : `${Math.max(...weeklyTime)} mins` },
        { label: language === 'vi' ? 'Tổng tuần' : 'Total time', value: language === 'vi' ? `${value} phút` : `${value} mins` },
      ],
    };
  };

  const details = getMetricDetails();
  const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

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
        <Weight size={size} color={'#D4AF37'} />,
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

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header is always visible immediately - no animation reset */}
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
              {/* Premium Gradient Background for Card */}
              <LinearGradient
                colors={['#141416', '#09090A']}
                style={[StyleSheet.absoluteFillObject, { borderRadius: 30 }]}
              />
              
              <Text style={styles.cardHeaderTitle}>
                {language === 'vi' ? 'Phân tích tập luyện' : 'Weekly Training Analytics'}
              </Text>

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
                // Empty state inside the card - Editorial Look
                <View style={styles.editorialEmptyState}>
                  <Text style={styles.editorialQuote}>
                    {language === 'vi' 
                      ? '“Tảng đá nguyên khối chỉ trở thành kiệt tác sau những nhát đục đầu tiên. Hãy bắt đầu buổi tập hôm nay để lưu lại dấu vết của kỷ luật.”'
                      : '“The monolithic block only becomes a masterpiece after the first chisel strokes. Begin today’s protocol to leave the mark of discipline.”'}
                  </Text>
                </View>
              ) : (
                // Core Analytics Content
                <>
                  {/* Premium Typography Stack for Value & Trend */}
                  <View style={styles.mainNumberContainer}>
                    <Text style={styles.metricSubLabel}>
                      {activeMetric === 'volume' ? (language === 'vi' ? 'Tổng khối lượng tuần' : 'Total weekly volume')
                       : activeMetric === 'sessions' ? (language === 'vi' ? 'Tổng số buổi tập' : 'Total sessions')
                       : activeMetric === 'prs' ? (language === 'vi' ? 'Kỷ lục cá nhân mới' : 'New personal records')
                       : (language === 'vi' ? 'Tổng thời gian tập' : 'Total training time')}
                    </Text>
                    <CountUpText
                      value={details.mainValue}
                      suffix={details.suffix}
                      style={[
                        styles.mainNumberText,
                        { fontWeight: getDynamicFontWeight(details.trendPercent) }
                      ]}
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

                  {/* Bar Chart */}
                  <View style={styles.chartWrapper}>
                    {/* Gridlines backdrop */}
                    <View style={styles.chartGrid}>
                      <View style={styles.gridline} />
                      <View style={styles.gridline} />
                      <View style={styles.gridline} />
                    </View>

                    <View style={styles.barsContainer}>
                      {activeChartData.map((val, idx) => {
                        const percent = (val / chartMax) * 100;
                        const isToday = getTodayIndex() === idx;
                        const isBest = bestDayIndex === idx;
                        const isSelected = selectedColIndex === idx;

                        return (
                          <Pressable
                            key={idx}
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
                                  {val.toLocaleString()}{activeMetric === 'volume' ? ' kg' : activeMetric === 'prs' ? ' PR' : activeMetric === 'sessions' ? ' b' : 'm'}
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
                            />
                            <Text style={[styles.dayLabel, isBest && styles.dayLabelActive]}>
                              {dayLabels[idx]}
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
                          style={[
                            styles.metricBoxValue,
                            activeMetric === 'prs' && idx === 1 && { color: '#D4AF37' }
                          ]} 
                        >
                          {m.value}
                        </Text>
                      </View>
                    ))}
                  </MetricBoxesContainer>
                </>
              )}
          </Animated.View>

          {/* Theo dõi cân nặng */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{language === 'vi' ? 'Theo dõi cân nặng' : 'Body Weight Progress'}</Text>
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
              <Animated.View entering={FadeInDown.duration(300)} style={styles.emptyHistoryCard}>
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
          <View style={styles.modalOverlay}>
            <Animated.View 
              entering={SlideInDown.springify().damping(28).stiffness(300).mass(0.4)}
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
    paddingHorizontal: Spacing.lg,
    paddingBottom: 150, // margin space for floating nav
  },
  analyticsCard: {
    borderRadius: 30, // Hero/analytics card radius 30-32
    padding: 24,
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
    color: '#736F66', // Muted text
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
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
    paddingVertical: 6,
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
    color: '#8C877D', // warm gray
  },
  tabUnderlineIndicator: {
    position: 'absolute',
    bottom: -1, // sits exactly on the bottom border line
    height: 2.5,
    width: 16,
    borderRadius: 99,
    backgroundColor: '#D4AF37', // signature Gold accent
  },
  mainNumberContainer: {
    marginBottom: Spacing.lg,
    zIndex: 1,
  },
  metricSubLabel: {
    color: '#8C877D', // warm gray
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  mainNumberText: {
    color: '#FFFFFF',
    fontSize: 52,
    fontWeight: '300',
    letterSpacing: -1,
    lineHeight: 60,
  },
  trendText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
  },
  trendTextUp: {
    color: '#D4AF37', // signature gold accent for growth
  },
  trendTextDown: {
    color: '#8C877D', // clean warm gray for decline
  },
  trendTextNeutral: {
    color: '#736F66', // muted gray for flat trend
  },
  trendTextLabel: {
    color: '#736F66', // muted gray description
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
    color: '#D4AF37', // active/best day value gold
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
    shadowColor: '#D4AF37',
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
    marginTop: 32, // clear spacing
    marginBottom: 14,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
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
    color: '#D4AF37',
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
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.2)',
  },
  badgeUnlockTagText: {
    color: '#D4AF37',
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
    top: -24,
    backgroundColor: '#D4AF37',
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
    zIndex: 99,
  },
  tooltipText: {
    color: '#050505',
    fontSize: 9,
    fontWeight: '700',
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
