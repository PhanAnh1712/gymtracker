import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  Alert,
  Image,
  Platform,
  Dimensions,
  InteractionManager,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Flame, Moon, Trophy, ArrowRight, Dumbbell, Play, Trash2, X, Activity, ChevronLeft, ChevronRight, ArrowLeft, HelpCircle, Check, Heart, TrendingUp } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import LottieView from 'lottie-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getUserProfile,
  getTodayRoutine,
  getRoutineExercises,
  getDatabase,
  getActiveWorkoutSession,
  getCompletedWorkouts,
  getRollingConsistencyScore,
  getStrengthProgress,
  type UserProfile,
  type Routine,
  type WorkoutSession,
  type CompletedWorkout,
  type StrengthProgressEntry,
} from '@/database/db';
import { CoreCard, StatsCard, PrimaryButton, ScreenTransition, RoutineSelectModal, AlternativeWorkoutSheet } from '@/components/core';
import { Skeleton } from '@/components/core/Skeleton';
import { useLanguage } from '@/context/LanguageContext';

const translateExerciseName = (name: string, lang: string) => {
  return name || '';
};

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const getLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseSafeDate = (dateStr: string | null | undefined): Date | null => {
  if (!dateStr) return null;
  let formatted = dateStr;
  if (typeof dateStr === 'string' && dateStr.includes(' ') && !dateStr.includes('T')) {
    formatted = dateStr.replace(' ', 'T');
  }
  const parsed = new Date(formatted);
  if (isNaN(parsed.getTime())) {
    const parts = dateStr.split(/[- :]/);
    if (parts.length >= 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const hour = parts[3] ? parseInt(parts[3], 10) : 0;
      const minute = parts[4] ? parseInt(parts[4], 10) : 0;
      const second = parts[5] ? parseInt(parts[5], 10) : 0;
      const d = new Date(year, month, day, hour, minute, second);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  }
  return parsed;
};

const translateRoutineName = (name: string, lang: string) => {
  if (!name) return '';
  if (lang !== 'vi') return name;
  const lower = name.toLowerCase();
  if (lower === 'rest day') return 'Ngày nghỉ ngơi';
  if (lower === 'push') return 'Push';
  if (lower === 'pull') return 'Pull';
  if (lower === 'legs') return 'Legs';
  if (lower === 'upper body') return 'Upper Body';
  if (lower === 'lower body') return 'Lower Body';
  if (lower.startsWith('full body')) {
    const suffix = name.substring(9).trim(); // A, B, C...
    return `Full Body ${suffix}`.trim();
  }
  
  if (lower === 'monday') return 'Thứ Hai';
  if (lower === 'tuesday') return 'Thứ Ba';
  if (lower === 'wednesday') return 'Thứ Tư';
  if (lower === 'thursday') return 'Thứ Năm';
  if (lower === 'friday') return 'Thứ Sáu';
  if (lower === 'saturday') return 'Thứ Bảy';
  if (lower === 'sunday') return 'Chủ Nhật';
  return name;
};

const translateRoutineDesc = (desc: string, lang: string) => {
  if (!desc) return '';
  if (lang !== 'vi') return desc;
  
  const lower = desc.toLowerCase();
  if (lower === 'rest day') return 'Nghỉ ngơi phục hồi cơ bắp';
  if (lower === 'workout day') return 'Buổi tập luyện thể lực';
  
  let translated = desc;
  const muscleMap: Record<string, string> = {
    'chest': 'Ngực',
    'back': 'Lưng',
    'shoulders': 'Vai',
    'triceps': 'Tay sau',
    'biceps': 'Tay trước',
    'quads': 'Đùi trước',
    'hamstrings': 'Đùi sau',
    'glutes': 'Mông',
    'calves': 'Bắp chân',
    'core': 'Bụng',
    'arms': 'Tay',
    'focus': 'Trọng tâm',
  };
  
  Object.keys(muscleMap).forEach(key => {
    const regex = new RegExp(key, 'gi');
    translated = translated.replace(regex, muscleMap[key]);
  });
  
  return translated;
};

const DEFAULT_PROFILE: UserProfile = {
  name: 'Athlete',
  goal: 'Build Muscle',
  experience_level: 'beginner',
  height: 170,
  weight: 70,
  age: 25,
  gender: 'other',
  training_days_per_week: 3,
  training_environment: 'gym',
  equipment: 'gym',
  preferred_duration: 45,
  priority_muscles: '',
  onboarding_completed: 1,
  level: 1,
  xp: 0,
  streak: 0,
  last_workout_date: null,
  created_at: '',
  avatar_uri: null,
  language: 'vi',
};

const CountUpText = ({
  value,
  suffix = '',
  style,
}: {
  value: number;
  suffix?: string;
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
      {displayValue.toLocaleString()}
      {suffix}
    </Text>
  );
};

export default function Home() {
  const { t, language } = useLanguage();
  const [dataReady, setDataReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [todayRoutine, setTodayRoutine] = useState<Routine | null>(null);
  const [exercisesCount, setExercisesCount] = useState(0);
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [isResumeModalVisible, setIsResumeModalVisible] = useState(false);
  const [routineModalVisible, setRoutineModalVisible] = useState(false);
  const [isAltWorkoutSheetVisible, setIsAltWorkoutSheetVisible] = useState(false);
  
  // Weekly stats
  const [weeklyWorkouts, setWeeklyWorkouts] = useState(0);
  const [weeklyVolume, setWeeklyVolume] = useState(0);

  // Weekly tracker & muscles
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [weeklyRoutines, setWeeklyRoutines] = useState<Routine[]>([]);
  const [targetMuscles, setTargetMuscles] = useState<string[]>([]);

  // Gamification redesign states
  const [consistencyScore, setConsistencyScore] = useState(100);
  const [strengthProgress, setStrengthProgressList] = useState<StrengthProgressEntry[]>([]);
  
  // Streak details states
  const [allCompletedWorkouts, setAllCompletedWorkouts] = useState<CompletedWorkout[]>([]);
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState<Date>(new Date());
  const [activeSheetWorkout, setActiveSheetWorkout] = useState<CompletedWorkout | null>(null);

  // Bottom Sheet Slide-Up Animation
  const sheetTranslateY = useSharedValue(SCREEN_HEIGHT);
  const backdropOpacity = useSharedValue(0);

  const animatedSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const animatedBackdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const openWorkoutSheet = (workout: CompletedWorkout) => {
    setActiveSheetWorkout(workout);
    sheetTranslateY.value = SCREEN_HEIGHT;
    backdropOpacity.value = 0;
    sheetTranslateY.value = withSpring(0, {
      damping: 28,
      stiffness: 300,
      mass: 0.4,
    });
    backdropOpacity.value = withTiming(1, { duration: 200 });
  };

  const closeWorkoutSheet = () => {
    sheetTranslateY.value = withTiming(SCREEN_HEIGHT, {
      duration: 200,
      easing: Easing.bezier(0.25, 1, 0.5, 1),
    });
    backdropOpacity.value = withTiming(0, { duration: 200 });
    setTimeout(() => {
      setActiveSheetWorkout(null);
    }, 200);
  };

  const handleDayPress = (dayStr: string) => {
    const workout = allCompletedWorkouts.find(
      w => w.local_date === dayStr || (w.start_time && w.start_time.substring(0, 10) === dayStr)
    );
    if (workout) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      openWorkoutSheet(workout);
    }
  };

  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(12);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const [showStreakModal, setShowStreakModal] = useState(false);
  const streakScale = useSharedValue(1);
  const flameRotate = useSharedValue(0);
  const flameScale = useSharedValue(1);

  // Big Animated Flame in Streak Modal (using GIF)
  const flameContainerScale = useSharedValue(1);
  const flameContainerTranslateY = useSharedValue(0);

  const animatedFlameContainerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: flameContainerTranslateY.value },
      { scale: flameContainerScale.value }
    ],
  }));

  useEffect(() => {
    flameContainerScale.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.97, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    flameContainerTranslateY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(4, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const streakAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: streakScale.value }],
  }));

  const flameAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: flameScale.value },
      { rotate: `${flameRotate.value}deg` }
    ],
  }));

  const handleStreakPress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    flameScale.value = withSequence(
      withTiming(1.3, { duration: 80 }),
      withTiming(0.95, { duration: 80 }),
      withTiming(1.1, { duration: 80 }),
      withTiming(1.0, { duration: 80 })
    );

    flameRotate.value = withSequence(
      withTiming(-12, { duration: 60 }),
      withTiming(12, { duration: 60 }),
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(0, { duration: 80 })
    );

    setShowStreakModal(true);
  };

  const triggerContentAnimation = () => {
    contentOpacity.value = withTiming(1, { duration: 450, easing: Easing.bezier(0.25, 1, 0.5, 1) });
    contentTranslateY.value = withTiming(0, { duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  };

  const loadData = async () => {
    try {
      const db = await getDatabase();

      // Check onboarding
      const userProfile = await getUserProfile();
      setProfile(userProfile);
      
      if (userProfile.onboarding_completed === 0) {
        router.replace('/onboarding');
        return;
      }

      // Load all completed workouts
      const completed = await getCompletedWorkouts();
      setAllCompletedWorkouts(completed);

      // Check for active session
      const active = await getActiveWorkoutSession();
      if (active) {
        setActiveSession(active);
        setIsResumeModalVisible(true);
      } else {
        setActiveSession(null);
        setIsResumeModalVisible(false);
      }

      // Load routine
      const routine = await getTodayRoutine();
      setTodayRoutine(routine);

      if (routine) {
        const exercises = await getRoutineExercises(routine.id!);
        setExercisesCount(exercises.length);
        const muscles = Array.from(new Set(exercises.map(e => e.primary_muscle)));
        setTargetMuscles(muscles);
      } else {
        setExercisesCount(0);
        setTargetMuscles([]);
      }

      // Check completed workouts this week
      const recentCompleted = await db.getAllAsync<{ start_time: string }>(
        "SELECT start_time FROM workout_sessions WHERE status = 'completed' AND start_time >= datetime('now', '-7 days')"
      );

      const compDays = recentCompleted.map(session => {
        const date = new Date(session.start_time);
        const day = date.getDay(); // 0=Sun, 1=Mon...
        return day === 0 ? 6 : day - 1; // map to 0=Mon, 6=Sun
      });
      setCompletedDays(compDays);

      // Load weekly routines
      const allRoutines = await db.getAllAsync<Routine>('SELECT * FROM routines ORDER BY day_of_week ASC');
      setWeeklyRoutines(allRoutines);

      // Load weekly stats (workouts count and total volume)
      const weekStats = await db.getFirstAsync<{ count: number; vol: number }>(
        `SELECT COUNT(*) as count, COALESCE(SUM(total_volume), 0) as vol 
         FROM workout_sessions 
         WHERE status = 'completed' AND start_time >= datetime('now', '-7 days')`
      );
      setWeeklyWorkouts(weekStats?.count || 0);
      setWeeklyVolume(Math.round(weekStats?.vol || 0));

      // Fetch gamification metrics
      const consistencyRes = await getRollingConsistencyScore();
      setConsistencyScore(consistencyRes.score);

      const strengthRes = await getStrengthProgress();
      setStrengthProgressList(strengthRes);

    } catch (e) {
      console.error(e);
    } finally {
      setDataReady(true);
      triggerContentAnimation();
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      contentOpacity.value = 0;
      contentTranslateY.value = 15;
      const task = InteractionManager.runAfterInteractions(() => {
        loadData();
      });
      return () => task.cancel();
    }, [])
  );

  if (!profile) {
    return (
      <ScreenTransition style={styles.container}>
        <SafeAreaView style={styles.container}>
          <View style={{ padding: Spacing.lg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.lg }}>
              <Skeleton style={{ width: 140, height: 40, borderRadius: 8 }} />
              <Skeleton style={{ width: 80, height: 32, borderRadius: 16 }} />
            </View>
            <Skeleton style={{ width: '100%', height: 200, borderRadius: 24, marginBottom: Spacing.xl }} />
            <Skeleton style={{ width: 160, height: 20, borderRadius: 8, marginBottom: Spacing.md }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.xl }}>
              {[1, 2, 3, 4, 5, 6, 7].map(i => (
                <Skeleton key={i} style={{ width: '12%', height: 60, borderRadius: 30 }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Skeleton style={{ width: '31%', height: 80, borderRadius: 16 }} />
              <Skeleton style={{ width: '31%', height: 80, borderRadius: 16 }} />
              <Skeleton style={{ width: '31%', height: 80, borderRadius: 16 }} />
            </View>
          </View>
        </SafeAreaView>
      </ScreenTransition>
    );
  }

  const getCurrentWeekDays = () => {
    const today = new Date();
    const currentDay = today.getDay(); // 0 = Sun, 1 = Mon...
    const mondayDiff = currentDay === 0 ? -6 : 1 - currentDay;
    
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + mondayDiff + i);
      weekDays.push(d);
    }
    return weekDays;
  };

  const getNextMilestone = (currentStreak: number) => {
    const milestones = [
      { days: 3, name: language === 'vi' ? 'Consistency Rookie' : 'Consistency Rookie' },
      { days: 7, name: language === 'vi' ? 'Weekly Warrior' : 'Weekly Warrior' },
      { days: 14, name: language === 'vi' ? 'Fortnight Titan' : 'Fortnight Titan' },
      { days: 30, name: language === 'vi' ? 'Consistency King' : 'Consistency King' },
      { days: 45, name: language === 'vi' ? 'Unstoppable' : 'Unstoppable' },
      { days: 60, name: language === 'vi' ? 'Unbreakable Spirit' : 'Unbreakable Spirit' },
      { days: 90, name: language === 'vi' ? 'Olympian Devotion' : 'Olympian Devotion' }
    ];
    const next = milestones.find(m => m.days > currentStreak);
    return next || null;
  };

  const getDaysRestedThisWeek = () => {
    const weekDays = getCurrentWeekDays();
    let count = 0;
    for (const d of weekDays) {
      if (d.getTime() > new Date().getTime()) continue;
      const dayStr = getLocalDateString(d);
      const isCompleted = allCompletedWorkouts.some(
        w => w.local_date === dayStr || (w.start_time && w.start_time.substring(0, 10) === dayStr)
      );
      const weekday = (d.getDay() + 6) % 7;
      const routine = weeklyRoutines.find(r => r.day_of_week === weekday);
      const isRest = !routine || routine.is_rest === 1;
      if (!isCompleted && isRest) {
        count++;
      }
    }
    return count;
  };

  const calculateBestStreak = (completedWorkouts: CompletedWorkout[]) => {
    if (completedWorkouts.length === 0) return 0;
    const dates = Array.from(new Set(completedWorkouts.map(w => w.local_date || (w.start_time ? w.start_time.substring(0, 10) : '')).filter(Boolean))) as string[];
    dates.sort();
    if (dates.length === 0) return 0;
    
    let maxStreak = 1;
    let currentStrk = 1;
    
    for (let i = 1; i < dates.length; i++) {
      const prevDate = new Date(dates[i - 1]);
      const currDate = new Date(dates[i]);
      const diffTime = Math.abs(currDate.getTime() - prevDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        currentStrk++;
        maxStreak = Math.max(maxStreak, currentStrk);
      } else if (diffDays > 1) {
        currentStrk = 1;
      }
    }
    return maxStreak;
  };

  const bestStreakVal = Math.max(profile.streak, calculateBestStreak(allCompletedWorkouts));

  const getCalendarDays = () => {
    const year = currentCalendarMonth.getFullYear();
    const month = currentCalendarMonth.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const startDayIndex = (firstDay.getDay() + 6) % 7; // 0=Mon, 6=Sun
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    
    // Trailing placeholders
    for (let i = 0; i < startDayIndex; i++) {
      days.push({
        dayNumber: 0,
        isCurrentMonth: false,
        date: new Date(),
      });
    }
    
    // Current month
    for (let i = 1; i <= totalDays; i++) {
      days.push({
        dayNumber: i,
        isCurrentMonth: true,
        date: new Date(year, month, i),
      });
    }
    
    // Padding
    while (days.length % 7 !== 0) {
      days.push({
        dayNumber: 0,
        isCurrentMonth: false,
        date: new Date(),
      });
    }
    
    return days;
  };

  const formatMonthYear = (date: Date) => {
    const monthNamesVi = [
      'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
      'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'
    ];
    const monthNamesEn = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const month = date.getMonth();
    const year = date.getFullYear();
    return language === 'vi' ? `${monthNamesVi[month]} ${year}` : `${monthNamesEn[month]} ${year}`;
  };

  const handlePrevMonth = () => {
    setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };
  
  const handleNextMonth = () => {
    setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const getFormattedDate = () => {
    const options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'short', day: 'numeric' };
    return new Date().toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', options);
  };

  const isRestDay = !todayRoutine || todayRoutine.is_rest === 1;

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        <Animated.View style={[styles.container, animatedContentStyle]}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            
            {/* Header Section */}
            <View style={styles.header}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: Spacing.md }}>
                <Image 
                  source={require('../../../assets/images/logo-symbol.png')} 
                  style={{ width: 36, height: 36 }} 
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.todayLabel}>{t('today', { default: 'TODAY' }).toUpperCase()}</Text>
                  <Text style={styles.dateText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{getFormattedDate()}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={[styles.streakBadge, { backgroundColor: 'rgba(94, 146, 243, 0.12)', borderColor: 'rgba(94, 146, 243, 0.2)' }]}>
                  <Activity size={12} color="#5E92F3" style={{ marginRight: 4 }} />
                  <Text style={[styles.streakText, { color: '#5E92F3' }]}>{consistencyScore}%</Text>
                </View>
                {profile.streak > 0 && (
                  <TouchableOpacity
                    onPress={handleStreakPress}
                    activeOpacity={0.8}
                  >
                    <Animated.View style={styles.streakBadge}>
                      <Animated.View style={flameAnimatedStyle}>
                        <LottieView
                          source={require('../../../assets/images/fire.json')}
                          style={{ width: 18, height: 18 }}
                          autoPlay
                          loop
                        />
                      </Animated.View>
                      <Text style={[styles.streakText, { color: Colors.gold }]}>{profile.streak} {t('days', { default: 'days' })}</Text>
                    </Animated.View>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Streak Modal */}
            <Modal
              visible={showStreakModal}
              animationType="slide"
              presentationStyle="fullScreen"
              onRequestClose={() => setShowStreakModal(false)}
            >
              <SafeAreaView style={styles.streakModalContainer}>
                {/* Header */}
                <View style={styles.streakModalHeader}>
                  <TouchableOpacity onPress={() => setShowStreakModal(false)} style={styles.streakModalHeaderBtn}>
                    <ArrowLeft size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                  <Text style={styles.streakModalHeaderTitle}>
                    {language === 'vi' ? 'Hành Trình Chuỗi' : 'Streak Journey'}
                  </Text>
                  <View style={{ width: 40 }} />
                </View>

                <ScrollView contentContainerStyle={styles.streakModalScroll} showsVerticalScrollIndicator={false}>
                  {/* Combined Hero & Next Milestone Card */}
                  <LinearGradient
                    colors={['#1C120B', '#0A0705']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.streakModalHeroCard}
                  >
                    <View style={styles.streakHeroTopRow}>
                      <View style={{ flex: 1, paddingRight: Spacing.xs }}>
                        <Text style={styles.streakModalLabelAbove}>
                          {language === 'vi' ? 'CHUỖI HIỆN TẠI' : 'CURRENT STREAK'}
                        </Text>
                        <Text style={styles.streakModalBigNumber}>
                          {profile.streak}
                          <Text style={styles.streakModalBigNumberSuffix}>
                            {language === 'vi' ? ' NGÀY' : ' DAYS'}
                          </Text>
                        </Text>
                        <Text style={styles.streakModalSubLabel}>
                          {language === 'vi' 
                            ? 'Bạn đang giữ ngọn lửa kỷ luật rất tốt!' 
                            : "You're keeping the fire burning strong!"}
                        </Text>
                      </View>
                      <Animated.View style={[styles.streakModalBigFlameContainer, animatedFlameContainerStyle]}>
                        <View style={styles.flameGlowCircle} />
                        <LottieView
                          source={require('../../../assets/images/fire.json')}
                          style={styles.streakModalBigFlameLottie}
                          autoPlay
                          loop
                        />
                      </Animated.View>
                    </View>

                    {/* Bottom Section: Progress to next milestone integrated in Hero */}
                    {(() => {
                      const next = getNextMilestone(profile.streak);
                      if (!next) return null;
                      const diff = next.days - profile.streak;
                      const prevMilestoneDays = profile.streak < 3 ? 0 : profile.streak < 7 ? 3 : profile.streak < 14 ? 7 : profile.streak < 30 ? 14 : profile.streak < 45 ? 30 : profile.streak < 60 ? 45 : 60;
                      const progressPercent = Math.min(1, (profile.streak - prevMilestoneDays) / (next.days - prevMilestoneDays));
                      return (
                        <View style={styles.streakHeroProgressSection}>
                          <View style={styles.streakHeroProgressDivider} />
                          <View style={styles.streakHeroMilestoneHeader}>
                            <Text style={styles.streakHeroMilestoneText}>
                              {language === 'vi' ? `Mốc tiếp theo: ${next.name}` : `Next: ${next.name}`}
                            </Text>
                            <Text style={styles.streakHeroMilestoneDays}>
                              {language === 'vi' ? `Còn ${diff} ngày` : `${diff} days left`}
                            </Text>
                          </View>
                          <View style={styles.progressBarContainer}>
                            <LinearGradient 
                              colors={['#FF9500', '#FFCC00']}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={[styles.progressBarActive, { width: `${progressPercent * 100}%` }]} 
                            />
                          </View>
                          <View style={styles.progressLabels}>
                            <Text style={styles.progressLabelText}>
                              {language === 'vi' ? 'Tiến trình' : 'Progress'}
                            </Text>
                            <Text style={styles.progressLabelTextActive}>
                              {profile.streak} / {next.days} {language === 'vi' ? 'ngày' : 'days'} ({Math.round(progressPercent * 100)}%)
                            </Text>
                          </View>
                        </View>
                      );
                    })()}
                  </LinearGradient>

                  {/* 2-Column Stats Grid Row */}
                  <View style={styles.streakStatsGridRow}>
                    {/* Column 1: Consistency */}
                    <LinearGradient
                      colors={['#101318', '#090B0F']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.streakStatGridCol}
                    >
                      <View style={styles.streakStatHeader}>
                        <Activity size={15} color="#5E92F3" />
                        <Text style={[styles.streakStatLabel, { color: '#5E92F3' }]}>
                          {language === 'vi' ? 'ĐỘ ỔN ĐỊNH' : 'CONSISTENCY'}
                        </Text>
                      </View>
                      <Text style={styles.streakStatValue}>
                        {consistencyScore}%
                      </Text>
                      <Text style={styles.streakStatSub}>
                        {language === 'vi' ? 'Tỉ lệ hoàn thành 30 ngày' : '30-day completion rate'}
                      </Text>
                    </LinearGradient>

                    {/* Column 2: Freeze Days */}
                    <LinearGradient
                      colors={['#0F1511', '#080C09']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.streakStatGridCol}
                    >
                      <View style={styles.streakStatHeader}>
                        <Moon size={15} color="#34C759" />
                        <Text style={[styles.streakStatLabel, { color: '#34C759' }]}>
                          {language === 'vi' ? 'NGÀY BĂNG GIÁ' : 'FREEZE DAYS'}
                        </Text>
                      </View>
                      <Text style={styles.streakStatValue}>
                        {profile.freeze_days_available !== undefined ? profile.freeze_days_available : 2}
                      </Text>
                      <Text style={styles.streakStatSub}>
                        {language === 'vi' ? 'Số thẻ hỗ trợ còn lại' : 'Freeze cards available'}
                      </Text>
                    </LinearGradient>
                  </View>

                  {/* Week tracker labels */}
                  <View style={styles.weekLabelsRow}>
                    {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((lbl, idx) => (
                      <Text key={idx} style={styles.weekLabelText}>
                        {lbl}
                      </Text>
                    ))}
                  </View>

                  {/* Week tracker circles with connecting lines */}
                  <View style={styles.weekCirclesContainer}>
                    <View style={styles.weekLineBackground} />
                    
                    {(() => {
                      const weekDays = getCurrentWeekDays();
                      return [0, 1, 2, 3, 4, 5].map(i => {
                        const d1 = weekDays[i];
                        const d2 = weekDays[i + 1];
                        const d1Str = getLocalDateString(d1);
                        const d2Str = getLocalDateString(d2);
                        const isComp1 = allCompletedWorkouts.some(w => w.local_date === d1Str || (w.start_time && w.start_time.substring(0, 10) === d1Str));
                        const isComp2 = allCompletedWorkouts.some(w => w.local_date === d2Str || (w.start_time && w.start_time.substring(0, 10) === d2Str));
                        if (isComp1 && isComp2) {
                          return (
                            <View 
                              key={i} 
                              style={[
                                styles.weekLineActiveSegment,
                                { left: `${(i * 14.28) + 7.14}%` }
                              ]} 
                            />
                          );
                        }
                        return null;
                      });
                    })()}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', zIndex: 2 }}>
                      {getCurrentWeekDays().map((d, idx) => {
                        const dayStr = getLocalDateString(d);
                        const isFuture = d.getTime() > new Date().setHours(23, 59, 59, 999);
                        const isCompleted = allCompletedWorkouts.some(w => w.local_date === dayStr || (w.start_time && w.start_time.substring(0, 10) === dayStr));
                        const weekday = (d.getDay() + 6) % 7;
                        const routine = weeklyRoutines.find(r => r.day_of_week === weekday);
                        const isRest = !routine || routine.is_rest === 1;

                        if (isCompleted) {
                          return (
                            <TouchableOpacity 
                              key={idx} 
                              activeOpacity={0.7} 
                              onPress={() => handleDayPress(dayStr)}
                              style={styles.weekCircleCompleted}
                            >
                              <Check size={18} color="#000000" strokeWidth={3} />
                            </TouchableOpacity>
                          );
                        } else if (isRest && !isFuture) {
                          return (
                            <View key={idx} style={styles.weekCircleRest}>
                              <Moon size={16} color="rgba(255,255,255,0.7)" fill="rgba(255,255,255,0.7)" />
                            </View>
                          );
                        } else if (isFuture) {
                          return (
                            <View key={idx} style={styles.weekCircleFuture}>
                              <Dumbbell size={16} color="rgba(255,255,255,0.15)" />
                            </View>
                          );
                        } else {
                          return (
                            <View key={idx} style={styles.weekCircleSkipped}>
                              <Dumbbell size={16} color="rgba(255,255,255,0.25)" />
                            </View>
                          );
                        }
                      })}
                    </View>
                  </View>

                  {/* Metrics cards row */}
                  <View style={styles.metricsRow}>
                    <View style={[styles.metricCard, { marginRight: 8 }]}>
                      <View style={styles.metricCardIconContainer}>
                        <Moon size={18} color="#5E92F3" fill="#5E92F3" />
                      </View>
                      <Text style={styles.metricCardText}>
                        <Text style={styles.metricCardValue}>{getDaysRestedThisWeek()}</Text>
                        <Text style={styles.metricCardLabel}> {language === 'vi' ? 'Ngày nghỉ' : 'Days rested'}</Text>
                      </Text>
                    </View>
                    <View style={[styles.metricCard, { marginLeft: 8 }]}>
                      <View style={styles.metricCardIconContainer}>
                        <LottieView
                          source={require('../../../assets/images/fire.json')}
                          style={{ width: 22, height: 22 }}
                          autoPlay
                          loop
                        />
                      </View>
                      <Text style={styles.metricCardText}>
                        <Text style={styles.metricCardValue}>{bestStreakVal}</Text>
                        <Text style={styles.metricCardLabel}> {language === 'vi' ? 'Kỷ lục chuỗi' : 'Best streak'}</Text>
                      </Text>
                    </View>
                  </View>

                  {/* Calendar container */}
                  <View style={styles.calendarCard}>
                    <View style={styles.calendarHeader}>
                      <Text style={styles.calendarMonthText}>
                        {formatMonthYear(currentCalendarMonth)}
                      </Text>
                      <View style={styles.calendarNavRow}>
                        <TouchableOpacity onPress={handlePrevMonth} style={styles.calendarNavBtn}>
                          <ChevronLeft size={20} color="#FFFFFF" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleNextMonth} style={styles.calendarNavBtn}>
                          <ChevronRight size={20} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.calendarWeekdaysRow}>
                      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => (
                        <Text key={idx} style={styles.calendarWeekdayText}>
                          {day}
                        </Text>
                      ))}
                    </View>

                    {/* Calendar grid */}
                    {(() => {
                      const calendarDays = getCalendarDays();
                      const rows = [];
                      for (let i = 0; i < calendarDays.length; i += 7) {
                        rows.push(calendarDays.slice(i, i + 7));
                      }
                      return rows.map((row, rowIdx) => (
                        <View key={rowIdx} style={styles.calendarGridRow}>
                          {row.map((day, dayIdx) => {
                            if (!day.isCurrentMonth) {
                              return <View key={dayIdx} style={styles.calendarDayEmpty} />;
                            }

                            const dayStr = getLocalDateString(day.date);
                            const isFuture = day.date.getTime() > new Date().setHours(23, 59, 59, 999);
                            const isCompleted = allCompletedWorkouts.some(w => w.local_date === dayStr || (w.start_time && w.start_time.substring(0, 10) === dayStr));
                            const weekday = (day.date.getDay() + 6) % 7;
                            const routine = weeklyRoutines.find(r => r.day_of_week === weekday);
                            const isRest = !routine || routine.is_rest === 1;

                            if (isCompleted) {
                              return (
                                <TouchableOpacity 
                                  key={dayIdx} 
                                  activeOpacity={0.7} 
                                  onPress={() => handleDayPress(dayStr)}
                                  style={styles.calendarDayCompleted}
                                >
                                  <Check size={16} color="#000000" strokeWidth={3} />
                                </TouchableOpacity>
                              );
                            } else if (isRest && !isFuture) {
                              return (
                                <View key={dayIdx} style={styles.calendarDayRest}>
                                  <Moon size={16} color="rgba(255,255,255,0.7)" fill="rgba(255,255,255,0.7)" />
                                </View>
                              );
                            } else if (isFuture) {
                              return (
                                <View key={dayIdx} style={styles.calendarDayFuture}>
                                  <Text style={styles.calendarDayFutureText}>{day.dayNumber}</Text>
                                </View>
                              );
                            } else {
                              return (
                                <View key={dayIdx} style={styles.calendarDaySkipped}>
                                  <Dumbbell size={15} color="rgba(255,255,255,0.25)" />
                                </View>
                              );
                            }
                          })}
                        </View>
                      ));
                    })()}
                  </View>
                </ScrollView>

                {/* Workout Details Bottom Sheet Overlay */}
                {activeSheetWorkout && (
                  <View style={StyleSheet.absoluteFillObject}>
                    <Animated.View style={[styles.sheetBackdrop, animatedBackdropStyle]}>
                      <TouchableOpacity 
                        style={{ flex: 1 }} 
                        activeOpacity={1} 
                        onPress={closeWorkoutSheet}
                      />
                    </Animated.View>
                    <Animated.View style={[styles.workoutSheetContainer, animatedSheetStyle]}>
                      <View style={styles.workoutSheet}>
                        <View style={styles.sheetHeader}>
                          <Text style={styles.sheetTitle}>
                            {translateRoutineName(activeSheetWorkout.name, language)}
                          </Text>
                          <TouchableOpacity onPress={closeWorkoutSheet} style={styles.sheetCloseBtn}>
                            <X size={18} color="rgba(255,255,255,0.4)" />
                          </TouchableOpacity>
                        </View>
                        
                        <Text style={styles.sheetDateText}>
                          {(() => {
                            const parsedDate = parseSafeDate(activeSheetWorkout.start_time);
                            return parsedDate ? parsedDate.toLocaleDateString(
                              language === 'vi' ? 'vi-VN' : 'en-US', 
                              { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
                            ) : '';
                          })()}
                        </Text>

                        <View style={styles.sheetStatsRow}>
                          <View style={styles.sheetStatCol}>
                            <Text style={styles.sheetStatVal}>
                              {(() => {
                                const start = parseSafeDate(activeSheetWorkout.start_time);
                                const end = parseSafeDate(activeSheetWorkout.end_time);
                                return start && end 
                                  ? `${Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000))}m`
                                  : '--';
                              })()}
                            </Text>
                            <Text style={styles.sheetStatLabel}>
                              {language === 'vi' ? 'Thời gian' : 'Duration'}
                            </Text>
                          </View>
                          <View style={styles.sheetStatCol}>
                            <Text style={styles.sheetStatVal}>
                              {activeSheetWorkout.total_volume ? `${activeSheetWorkout.total_volume} kg` : '--'}
                            </Text>
                            <Text style={styles.sheetStatLabel}>
                              {language === 'vi' ? 'Sản lượng' : 'Volume'}
                            </Text>
                          </View>
                          <View style={styles.sheetStatCol}>
                            <Text style={styles.sheetStatVal}>
                              {`+${activeSheetWorkout.xp_earned || 100} XP`}
                            </Text>
                            <Text style={styles.sheetStatLabel}>
                              {language === 'vi' ? 'XP nhận được' : 'XP Earned'}
                            </Text>
                          </View>
                        </View>

                        {activeSheetWorkout.notes ? (
                          <View style={styles.sheetNotesBox}>
                            <Text style={styles.sheetNotesTitle}>
                              {language === 'vi' ? 'Ghi chú buổi tập' : 'Workout Notes'}
                            </Text>
                            <Text style={styles.sheetNotesText}>{activeSheetWorkout.notes}</Text>
                          </View>
                        ) : null}
                      </View>
                    </Animated.View>
                  </View>
                )}
              </SafeAreaView>
            </Modal>

            {/* Active Workout Quick Resume Banner */}
            {activeSession && (
              <TouchableOpacity
                style={styles.resumeBanner}
                activeOpacity={0.8}
                onPress={() => {
                  router.push({
                    pathname: '/active-workout',
                    params: { sessionId: activeSession.id },
                  });
                }}
              >
                <LinearGradient
                  colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
                  style={StyleSheet.absoluteFillObject}
                />
                <View style={styles.resumeBannerContent}>
                  <View style={styles.resumeLeft}>
                    <View style={styles.resumeDot} />
                    <Text style={styles.resumeText} numberOfLines={1}>
                      {language === 'vi' ? 'Tiếp tục buổi tập: ' : 'Resume Session: '}
                      <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>{translateExerciseName(activeSession.name, language)}</Text>
                    </Text>
                  </View>
                  <View style={styles.resumeActionBtn}>
                    <Text style={styles.resumeActionBtnText}>
                      {language === 'vi' ? 'TẬP TIẾP' : 'RESUME'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )}

            {/* Choose Routine Button */}
            <TouchableOpacity 
              style={styles.selectRoutineMainBtn} 
              onPress={() => setRoutineModalVisible(true)}
              activeOpacity={0.8}
            >
              <Dumbbell size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.selectRoutineMainBtnText}>
                {language === 'vi' ? 'Chọn Lịch Tập Luyện' : 'Choose Workout Routine'}
              </Text>
            </TouchableOpacity>

            {/* Hero Workout Card */}
            {isRestDay ? (
               <CoreCard style={styles.heroCardRest}>
                 <View style={styles.restContainer}>
                   <View style={styles.restHeaderRow}>
                     <Moon size={28} color="#FFFFFF" />
                     <Text style={styles.restTitleText}>
                       {language === 'vi' ? 'NGÀY PHỤC HỒI' : 'RECOVERY DAY'}
                     </Text>
                   </View>
                   <Text style={styles.restDescText}>
                     {language === 'vi'
                       ? 'Cơ bắp phát triển trong lúc nghỉ ngơi. Hãy tập trung phục hồi thể trạng hôm nay.'
                       : 'Your muscles grow while you rest. Focus on physical recovery today.'}
                   </Text>
                   
                   {/* Recovery Tips list */}
                   <View style={styles.tipsList}>
                     <View style={styles.tipRow}>
                       <MaterialCommunityIcons name="yoga" size={14} color={Colors.textSecondary} style={{ marginRight: 8 }} />
                       <Text style={styles.tipText}>
                         {t('progress.recovery_tip_stretching')}
                       </Text>
                     </View>
                     <View style={styles.tipRow}>
                       <MaterialCommunityIcons name="silverware-fork-knife" size={14} color={Colors.textSecondary} style={{ marginRight: 8 }} />
                       <Text style={styles.tipText}>
                         {t('progress.recovery_tip_nutrition')}
                       </Text>
                     </View>
                     <View style={styles.tipRow}>
                       <MaterialCommunityIcons name="sleep" size={14} color={Colors.textSecondary} style={{ marginRight: 8 }} />
                       <Text style={styles.tipText}>
                         {t('progress.recovery_tip_sleep')}
                       </Text>
                     </View>
                   </View>

                   <TouchableOpacity 
                     style={[styles.restWorkoutBtn, { marginTop: Spacing.md }]}
                     onPress={() => setRoutineModalVisible(true)}
                     activeOpacity={0.75}
                   >
                     <Play size={12} color="#FFFFFF" fill="#FFFFFF" style={{ marginRight: 6 }} />
                     <Text style={styles.restWorkoutBtnText}>
                       {language === 'vi' ? 'Vẫn muốn tập luyện hôm nay?' : 'Still want to train today?'}
                     </Text>
                   </TouchableOpacity>
                 </View>
               </CoreCard>
            ) : (
               <TouchableOpacity
                 activeOpacity={0.9}
                 onPress={async () => {
                   const active = await getActiveWorkoutSession();
                   if (active) {
                     setActiveSession(active);
                     setIsResumeModalVisible(true);
                   } else {
                     router.push({ pathname: '/active-workout', params: { routineId: todayRoutine?.id } });
                   }
                 }}
                 style={styles.heroGradientWrapper}
               >
                 <LinearGradient
                   colors={['#202020', '#0A0A0A']}
                   start={{ x: 0, y: 0 }}
                   end={{ x: 0, y: 1 }}
                   style={styles.workoutGradient}
                 >
                   <View style={styles.workoutContainer}>
                     <View style={styles.workoutHeader}>
                       <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                         <View style={styles.workoutIconWrapper}>
                           <Dumbbell size={18} color="#FFFFFF" strokeWidth={2.5} />
                         </View>
                         <TouchableOpacity
                           onPress={(e) => {
                             e.stopPropagation();
                             setRoutineModalVisible(true);
                           }}
                           style={styles.changeRoutineTextBtn}
                           activeOpacity={0.7}
                         >
                           <Text style={styles.changeRoutineText}>
                             {language === 'vi' ? 'Thay đổi' : 'Change'}
                           </Text>
                         </TouchableOpacity>
                       </View>
                       <Text style={styles.workoutDuration}>
                         ~{profile.preferred_duration} {t('mins', { default: 'mins' })}
                       </Text>
                     </View>
                     
                     <Text style={styles.routineName} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                       {translateRoutineName(todayRoutine?.name || '', language)}
                     </Text>
 
                     {/* Muscle targeted chips */}
                     <View style={styles.muscleTagsRow}>
                       {targetMuscles.map((muscle) => (
                         <View key={muscle} style={styles.muscleTag}>
                           <Text style={styles.muscleTagText}>{t(muscle)}</Text>
                         </View>
                       ))}
                       {targetMuscles.length === 0 && (
                         <View style={styles.muscleTag}>
                           <Text style={styles.muscleTagText}>
                             {language === 'vi' ? 'Toàn thân' : 'Full Body'}
                           </Text>
                         </View>
                       )}
                     </View>
 
                     <Text style={styles.workoutSubtitle} numberOfLines={2}>
                       {exercisesCount} {t('exercises')} • {translateRoutineDesc(todayRoutine?.description || '', language) || (language === 'vi' ? 'Giáo án cá nhân hóa' : 'Personalized Plan')}
                     </Text>
                     
                     <View style={styles.startWorkoutButtonContainer}>
                       <View style={[styles.startWorkoutPremiumBtn, { flex: 1, justifyContent: 'center' }]}>
                         <Play size={12} color="#050505" fill="#050505" style={{ marginRight: 6 }} />
                         <Text style={styles.startWorkoutPremiumBtnText}>
                           {t('start_workout', { default: 'Start Workout' }).toUpperCase()}
                         </Text>
                       </View>
                     </View>
                   </View>
                 </LinearGradient>
               </TouchableOpacity>
            )}

            {/* Quick Action Card: Active Recovery & Cardio Alternatives */}
            <CoreCard style={styles.altWorkoutQuickCard} onPress={() => setIsAltWorkoutSheetVisible(true)}>
              <View style={styles.altWorkoutQuickLeft}>
                <View style={styles.altWorkoutQuickIconContainer}>
                  <Activity size={20} color={Colors.gold} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.altWorkoutQuickTitle}>{language === 'vi' ? 'Hồi Phục & Thể Thao Khác' : 'Active Recovery & Cardio'}</Text>
                  <Text style={styles.altWorkoutQuickDesc}>{language === 'vi' ? 'Ghi nhận chạy bộ, bơi lội, đạp xe... giữ Streak!' : 'Log outdoor cardio to keep your streak active!'}</Text>
                </View>
              </View>
              <View style={styles.altWorkoutQuickBtn}>
                <Text style={styles.altWorkoutQuickBtnText}>{language === 'vi' ? 'GHI NHẬN' : 'LOG'}</Text>
                <ArrowRight size={12} color="#050505" style={{ marginLeft: 2 }} />
              </View>
            </CoreCard>

            {/* Weekly Progress Tracker */}
            <View style={{ marginTop: Spacing.xs }}>
              <Text style={styles.sectionTitle}>{language === 'vi' ? 'TIẾN TRÌNH TUẦN NÀY' : 'WEEKLY PROGRESS'}</Text>
              <View style={styles.weeklyTrackerCard}>
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dayName, idx) => {
                  const isCompleted = completedDays.includes(idx);
                  const routine = weeklyRoutines.find(r => r.day_of_week === idx);
                  const isRest = routine?.is_rest === 1;
                  const today = new Date().getDay();
                  const todayIndex = today === 0 ? 6 : today - 1;
                  const isToday = todayIndex === idx;

                  return (
                    <View key={dayName} style={[styles.trackerDayCol, isToday && styles.trackerDayColToday]}>
                      <Text style={[styles.trackerDayLabel, isToday && styles.trackerDayLabelToday]}>
                        {dayName}
                      </Text>
                      <View style={[
                        styles.trackerDayCircle, 
                        isToday && styles.trackerDayCircleToday
                      ]}>
                        {isCompleted ? (
                          <View style={styles.trackerGoldDot} />
                        ) : isRest ? (
                          <View style={styles.trackerRestDot} />
                        ) : (
                          <View style={styles.trackerUpcomingDot} />
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Weekly Stats Section */}
            <View style={{ marginTop: Spacing.xs }}>
              <Text style={styles.sectionTitle}>{t('weekly_overview', { default: 'WEEKLY OVERVIEW' })}</Text>
              <CoreCard variant="main" style={styles.weeklyOverviewCard}>
                <View style={styles.weeklyOverviewRow}>
                  {/* Buổi tập */}
                  <View style={styles.weeklyOverviewCol}>
                    <View style={styles.weeklyOverviewIconWrapper}>
                      <Dumbbell size={16} color={Colors.gold} strokeWidth={2} />
                    </View>
                    {dataReady ? (
                      <CountUpText
                        value={weeklyWorkouts}
                        style={styles.weeklyOverviewVal}
                      />
                    ) : (
                      <Text style={styles.weeklyOverviewVal}>0</Text>
                    )}
                    <Text style={styles.weeklyOverviewLabel}>
                      {language === 'vi' ? 'Buổi tập' : 'Workouts'}
                    </Text>
                  </View>

                  <View style={styles.weeklyOverviewDivider} />

                  {/* Khối lượng */}
                  <View style={[styles.weeklyOverviewCol, { flex: 1.4 }]}>
                    <View style={styles.weeklyOverviewIconWrapper}>
                      <TrendingUp size={16} color={Colors.gold} strokeWidth={2} />
                    </View>
                    {dataReady ? (
                      <CountUpText
                        value={weeklyVolume}
                        suffix=" kg"
                        style={styles.weeklyOverviewVal}
                      />
                    ) : (
                      <Text style={styles.weeklyOverviewVal}>0 kg</Text>
                    )}
                    <Text style={styles.weeklyOverviewLabel}>
                      {language === 'vi' ? 'Khối lượng' : 'Volume'}
                    </Text>
                  </View>

                  <View style={styles.weeklyOverviewDivider} />

                  {/* Chuỗi tập */}
                  <View style={styles.weeklyOverviewCol}>
                    <View style={styles.weeklyOverviewIconWrapper}>
                      <Flame size={16} color={Colors.gold} strokeWidth={2} />
                    </View>
                    {dataReady ? (
                      <CountUpText
                        value={profile.streak}
                        style={styles.weeklyOverviewVal}
                      />
                    ) : (
                      <Text style={styles.weeklyOverviewVal}>0</Text>
                    )}
                    <Text style={styles.weeklyOverviewLabel}>
                      {language === 'vi' ? 'Chuỗi tập' : 'Streak'}
                    </Text>
                  </View>
                </View>
              </CoreCard>
            </View>

            {/* Strength Progress Insights Card */}
            <View style={{ marginTop: Spacing.md, marginBottom: Spacing.xl }}>
              <Text style={styles.sectionTitle}>
                {language === 'vi' ? 'TIẾN TRÌNH SỨC MẠNH (1RM)' : 'STRENGTH INSIGHTS (1RM)'}
              </Text>
              
              {strengthProgress.length > 0 ? (
                <CoreCard style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', borderColor: 'rgba(255, 255, 255, 0.05)', padding: Spacing.md }}>
                  {strengthProgress.map((item, idx) => (
                    <View 
                      key={item.exercise_name} 
                      style={[
                        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: Spacing.sm },
                        idx !== strengthProgress.length - 1 && { borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.05)', marginBottom: Spacing.xs }
                      ]}
                    >
                      <View style={{ flex: 1, marginRight: Spacing.sm }}>
                        <Text style={{ color: '#FFFFFF', fontSize: FontSize.md, fontWeight: '600' }}>
                          {translateExerciseName(item.exercise_name, language)}
                        </Text>
                        <Text style={{ color: '#A3A3A3', fontSize: FontSize.xs, marginTop: 2 }}>
                          {language === 'vi' 
                            ? `Kỷ lục: ${item.current_weight}kg x ${item.current_reps} reps`
                            : `Record: ${item.current_weight}kg x ${item.current_reps} reps`}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ color: Colors.gold, fontSize: FontSize.lg, fontWeight: '700' }}>
                          {item.current_1rm} kg
                        </Text>
                        {item.percent_improvement > 0 ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(52, 199, 89, 0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 4 }}>
                            <Text style={{ color: '#34C759', fontSize: 10, fontWeight: '700' }}>
                              ▲ +{item.percent_improvement}%
                            </Text>
                          </View>
                        ) : (
                          <Text style={{ color: '#6B6B6B', fontSize: FontSize.xs, marginTop: 4 }}>
                            {language === 'vi' ? 'Ổn định' : 'Stable'}
                          </Text>
                        )}
                      </View>
                    </View>
                  ))}
                </CoreCard>
              ) : (
                <CoreCard style={{ backgroundColor: '#0B0B0B', borderColor: 'rgba(255, 255, 255, 0.04)', borderRadius: 24, paddingVertical: Spacing.xl, paddingHorizontal: Spacing.lg, alignItems: 'center' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(214, 175, 55, 0.06)', borderWidth: 1, borderColor: 'rgba(214, 175, 55, 0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.sm }}>
                    <Dumbbell size={18} color={Colors.gold} />
                  </View>
                  <Text style={{ color: Colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 20, maxWidth: '85%' }}>
                    {language === 'vi'
                      ? 'Thiết lập kỷ lục cá nhân (PR) đầu tiên trong buổi tập để theo dõi chỉ số sức mạnh ước tính!'
                      : 'Set your first Personal Record (PR) in a workout to track estimated strength progress!'}
                  </Text>
                </CoreCard>
              )}
            </View>

          </ScrollView>
        </Animated.View>
      </SafeAreaView>

      <RoutineSelectModal
        visible={routineModalVisible}
        onClose={() => setRoutineModalVisible(false)}
        language={language}
      />

      <AlternativeWorkoutSheet
        visible={isAltWorkoutSheetVisible}
        onClose={() => setIsAltWorkoutSheetVisible(false)}
        onLogSuccess={loadData}
        language={language}
      />

      {/* Resume Workout Premium Modal */}
      <Modal
        visible={isResumeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsResumeModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {language === 'vi' ? 'Khôi phục buổi tập?' : 'Resume workout?'}
              </Text>
              <TouchableOpacity
                onPress={() => setIsResumeModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalRoutineName}>
                {activeSession?.name || t('workout', { default: 'Tập Luyện Tự Do' })}
              </Text>
              <Text style={styles.modalSubtitle}>
                {language === 'vi' 
                  ? `Bắt đầu từ ${activeSession ? Math.max(1, Math.round((Date.now() - new Date(activeSession.start_time).getTime()) / 60000)) : 0} phút trước.`
                  : `Started ${activeSession ? Math.max(1, Math.round((Date.now() - new Date(activeSession.start_time).getTime()) / 60000)) : 0} minutes ago.`}
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={() => {
                  setIsResumeModalVisible(false);
                  router.push({
                    pathname: '/active-workout',
                    params: { sessionId: activeSession?.id },
                  });
                }}
                activeOpacity={0.8}
              >
                <Play size={16} color="#050505" style={{ marginRight: 6 }} />
                <Text style={styles.modalBtnTextPrimary}>
                  {language === 'vi' ? 'Tiếp tục' : 'Resume'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => {
                  Alert.alert(
                    language === 'vi' ? 'Xác nhận xóa' : 'Discard session',
                    language === 'vi' ? 'Bạn có chắc chắn muốn hủy bỏ buổi tập này?' : 'Are you sure you want to discard this workout session? All unsaved logs will be lost.',
                    [
                      { text: t('cancel'), style: 'cancel' },
                      {
                        text: language === 'vi' ? 'Xóa bỏ' : 'Discard',
                        style: 'destructive',
                        onPress: async () => {
                          if (activeSession) {
                            const db = await getDatabase();
                            await db.runAsync(
                              "UPDATE workout_sessions SET status = 'cancelled', end_time = ? WHERE id = ?",
                              [new Date().toISOString(), activeSession.id!]
                            );
                          }
                          setIsResumeModalVisible(false);
                          setActiveSession(null);
                        }
                      }
                    ]
                  );
                }}
                activeOpacity={0.8}
              >
                <Trash2 size={16} color="#FF6B6B" style={{ marginRight: 6 }} />
                <Text style={styles.modalBtnTextSecondary}>
                  {language === 'vi' ? 'Hủy bỏ' : 'Discard'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 130, // room for floating bottom nav
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xl,
    paddingVertical: Spacing.xs,
  },
  todayLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
  },
  dateText: {
    color: Colors.text,
    fontSize: FontSize.xxl - 2,
    fontWeight: FontWeight.heavy,
    textTransform: 'capitalize',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 175, 55, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.20)',
  },
  streakText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    marginLeft: 4,
  },
  streakModalContainer: {
    flex: 1,
    backgroundColor: '#060608',
  },
  streakModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  streakModalHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#121214',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  streakModalHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  streakModalScroll: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: 40,
  },
  streakModalHeroCard: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 149, 0, 0.15)',
    marginTop: 15,
    marginBottom: 12,
    overflow: 'hidden',
  },
  streakHeroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  streakHeroProgressSection: {
    marginTop: 15,
  },
  streakHeroProgressDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
  },
  streakHeroMilestoneHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  streakHeroMilestoneText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  streakHeroMilestoneDays: {
    color: '#FF9500',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 0,
  },
  streakStatsGridRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  streakStatGridCol: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  streakStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  streakStatLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  streakStatValue: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  streakStatSub: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 10,
    fontWeight: '500',
    marginTop: 4,
  },
  streakModalHero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 24,
  },
  streakModalLabelAbove: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  streakModalBigNumber: {
    fontSize: 64,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 64,
    letterSpacing: -1,
  },
  streakModalBigNumberSuffix: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FF9500',
    letterSpacing: 0.5,
  },
  streakModalSubLabel: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    lineHeight: 16,
  },
  streakModalBigFlameContainer: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  streakModalBigFlameLottie: {
    width: 100,
    height: 100,
    zIndex: 2,
  },
  flameGlowCircle: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 104, 32, 0.06)',
    shadowColor: '#FF6820',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 20,
    elevation: 4,
    zIndex: 1,
  },
  milestoneCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 149, 0, 0.15)',
    padding: 18,
    marginBottom: 12,
    overflow: 'hidden',
  },
  milestoneRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
  },
  milestoneIconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.25)',
  },
  milestoneIconGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  milestoneContent: {
    flex: 1,
  },
  milestoneLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  milestoneTargetName: {
    color: '#FF9500',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  milestoneDesc: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 12,
  },
  milestoneProgressSection: {
    marginTop: 4,
  },
  progressBarContainer: {
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  progressBarActive: {
    height: 5,
    borderRadius: 2.5,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  progressLabelText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 10,
    fontWeight: '600',
  },
  progressLabelTextActive: {
    color: '#FF9500',
    fontSize: 10,
    fontWeight: '800',
  },
  weekLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  weekLabelText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 13,
    fontWeight: '600',
    width: 38,
    textAlign: 'center',
  },
  weekCirclesContainer: {
    position: 'relative',
    width: '100%',
    height: 44,
    justifyContent: 'center',
    marginBottom: 30,
  },
  weekLineBackground: {
    position: 'absolute',
    left: 19,
    right: 19,
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 2.5,
    top: 19.5,
  },
  weekLineActiveSegment: {
    position: 'absolute',
    width: '14.28%',
    height: 5,
    backgroundColor: '#FF9500',
    top: 19.5,
    zIndex: 1,
  },
  weekCircleCompleted: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF9500',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 4,
  },
  weekCircleRest: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weekCircleFuture: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121214',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weekCircleSkipped: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121214',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#121214',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  metricCardIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  metricCardText: {
    marginTop: 4,
  },
  metricCardValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  metricCardLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    fontWeight: '600',
  },
  calendarCard: {
    backgroundColor: '#121214',
    borderRadius: 24,
    padding: 18,
    marginTop: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  calendarMonthText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  calendarNavRow: {
    flexDirection: 'row',
    gap: 8,
  },
  calendarNavBtn: {
    padding: 6,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  calendarWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calendarWeekdayText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 12,
    fontWeight: '700',
    width: 38,
    textAlign: 'center',
  },
  calendarGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calendarDayEmpty: {
    width: 38,
    height: 38,
  },
  calendarDayCompleted: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF9500',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 4,
  },
  calendarDayRest: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E1E22',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  calendarDayFuture: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121214',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  calendarDayFutureText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 14,
    fontWeight: '600',
  },
  calendarDaySkipped: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121214',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    zIndex: 10,
  },
  workoutSheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 11,
  },
  workoutSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 24,
    paddingBottom: 40,
    overflow: 'hidden',
    backgroundColor: '#0F0F12',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  sheetCloseBtn: {
    padding: 4,
  },
  sheetDateText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 20,
    textTransform: 'capitalize',
  },
  sheetStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 16,
  },
  sheetStatCol: {
    alignItems: 'center',
    flex: 1,
  },
  sheetStatVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  sheetStatLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  sheetNotesBox: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  sheetNotesTitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  sheetNotesText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
  },
  tooltipContainer: {
    position: 'absolute',
    top: 75,
    right: Spacing.lg,
    backgroundColor: 'rgba(20, 20, 20, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    zIndex: 100,
  },
  tooltipText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs + 1,
    fontWeight: '600',
  },
  resumeBanner: {
    borderRadius: Radius.card - 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    marginBottom: Spacing.lg,
  },
  resumeBannerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  resumeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: Spacing.sm,
  },
  resumeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    marginRight: 10,
  },
  resumeText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm - 1,
  },
  resumeActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
  },
  resumeActionBtnText: {
    color: '#050505',
    fontSize: 13,
    fontWeight: '800',
  },
  heroCardRest: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#111111',
    padding: Spacing.xl,
    borderRadius: 30, // hero radius 30
    marginBottom: Spacing.lg,
  },
  workoutGradient: {
    borderRadius: 30, // hero radius 30
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroGradientWrapper: {
    marginBottom: Spacing.lg,
    padding: 0,
  },
  workoutContainer: {
    padding: Spacing.xl,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  workoutIconWrapper: {
    backgroundColor: '#181818',
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  workoutDuration: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  routineName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.heavy,
  },
  workoutSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  muscleTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  muscleTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  muscleTagText: {
    color: '#A3A3A3',
    fontSize: FontSize.xs - 1,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  startWorkoutButtonContainer: {
    marginTop: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  startWorkoutPremiumBtn: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: Radius.button,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  startWorkoutPremiumBtnText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  altWorkoutQuickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  altWorkoutQuickLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  altWorkoutQuickIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(212, 175, 55, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.2)',
  },
  altWorkoutQuickTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  altWorkoutQuickDesc: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs + 1,
    marginTop: 2,
    lineHeight: 16,
  },
  altWorkoutQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  altWorkoutQuickBtnText: {
    color: '#050505',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.heavy,
  },
  weeklyTrackerCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 26, // main card radius
    padding: 18,
    marginBottom: Spacing.lg,
  },
  trackerDayCol: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 6,
  },
  trackerDayColToday: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
  },
  trackerDayLabel: {
    color: Colors.textTertiary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  trackerDayLabelToday: {
    color: '#FFFFFF',
  },
  trackerDayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  trackerDayCircleToday: {
    borderColor: 'rgba(255, 255, 255, 0.35)', // Today border highlight
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  trackerGoldDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D4AF37', // Gold main
  },
  trackerRestDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)', // Very soft gray
  },
  trackerUpcomingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6B6B6B', // Soft gray dot
  },
  restHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: 8,
  },
  restTitleText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '800',
    letterSpacing: 1,
  },
  restDescText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm - 1,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  tipsList: {
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: Spacing.md,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs + 1,
    fontWeight: FontWeight.medium,
  },
  tipBullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textSecondary,
    marginRight: 14,
    marginLeft: 6,
  },
  selectRoutineMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22, // standard card radius
    paddingVertical: 14,
    marginBottom: Spacing.md,
  },
  selectRoutineMainBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.md - 1,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  changeRoutineTextBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    marginLeft: 10,
  },
  changeRoutineText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  restWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radius.button,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignSelf: 'stretch',
  },
  restWorkoutBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
    marginBottom: Spacing.sm,
  },
  weeklyOverviewCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: Spacing.md,
  },
  weeklyOverviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weeklyOverviewCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weeklyOverviewIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(214, 175, 55, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(214, 175, 55, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  weeklyOverviewVal: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  weeklyOverviewLabel: {
    color: '#8C877D', // warm gray
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  weeklyOverviewDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignSelf: 'center',
  },
  restContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#111111',
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    padding: Spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalBody: {
    marginBottom: Spacing.lg,
  },
  modalRoutineName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.heavy,
  },
  modalSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    marginTop: Spacing.xs,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radius.button,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnPrimary: {
    backgroundColor: '#FFFFFF',
  },
  modalBtnSecondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalBtnTextPrimary: {
    color: '#050505',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  modalBtnTextSecondary: {
    color: '#FF6B6B',
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
});
