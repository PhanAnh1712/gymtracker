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
  TextInput,
  Pressable,
  KeyboardAvoidingView,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  Easing,
  SlideInDown,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Flame, Moon, Trophy, ArrowRight, Dumbbell, Play, Trash2, X, Activity, ChevronLeft, ChevronRight, ArrowLeft, HelpCircle, Check, Heart, TrendingUp, Droplet, Plus } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import LottieView from 'lottie-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { useSystemQuest } from '@/context/SystemQuestContext';
import { playSFX } from '@/utils/audio';
import {
  getUserProfile,
  getTodayRoutine,
  getRoutineExercises,
  getDatabase,
  getActiveWorkoutSession,
  getCompletedWorkouts,
  getRollingConsistencyScore,
  getStrengthProgress,
  getDailyWaterIntake,
  logWater,
  deleteWaterLog,
  getWaterLogsForDate,
  getDailyCalorieIntake,
  logCalories,
  deleteCalorieLog,
  getCalorieLogsForDate,
  type UserProfile,
  type Routine,
  type WorkoutSession,
  type CompletedWorkout,
  type StrengthProgressEntry,
} from '@/database/db';
import { CoreCard, StatsCard, PrimaryButton, ScreenTransition, RoutineSelectModal, AlternativeWorkoutSheet, CoreLogo } from '@/components/core';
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
  const { triggerDailyQuest, questItems, toggleQuestItem, isWorkoutDayQuest, currentWorkoutName } = useSystemQuest();
  const SCREEN_WIDTH = Dimensions.get('window').width;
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
  const [weeklyRoutinesWithStats, setWeeklyRoutinesWithStats] = useState<any[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);
  const [targetMuscles, setTargetMuscles] = useState<string[]>([]);

  const greetingIndex = useRef(Math.floor(Math.random() * 5)).current;
  const getGreetingText = () => {
    const name = profile?.name || (language === 'vi' ? 'bạn' : 'user');
    const viGreetings = [
      `Chào mừng trở lại, ${name}.`,
      `Sẵn sàng chưa, ${name}?`,
      `Bắt đầu tập thôi, ${name}.`,
      `Cùng chiến thôi, ${name}!`,
      `Vượt giới hạn nào, ${name}.`,
    ];
    const enGreetings = [
      `Welcome back, ${name}.`,
      `Are you ready, ${name}?`,
      `Let's start training, ${name}.`,
      `Let's crush it, ${name}!`,
      `Break your limits, ${name}.`,
    ];
    return language === 'vi' ? viGreetings[greetingIndex] : enGreetings[greetingIndex];
  };

  const calculateBMI = () => {
    const w = profile?.weight || 0;
    const h = profile?.height || 0;
    if (w <= 0 || h <= 0) return null;
    const hMeter = h / 100;
    const bmiVal = w / (hMeter * hMeter);
    return parseFloat(bmiVal.toFixed(1));
  };

  const getBMICategory = (val: number) => {
    if (val < 18.5) return { label: language === 'vi' ? 'Gầy' : 'Underweight', color: '#8E8E93', desc: language === 'vi' ? 'Chỉ số dưới mức chuẩn. Bạn cần bổ sung thêm dinh dưỡng và tập tăng cơ.' : 'Below standard. Try eating surplus calories and train.' };
    if (val < 25) return { label: language === 'vi' ? 'Bình thường' : 'Normal', color: '#D4AF37', desc: language === 'vi' ? 'Chỉ số lý tưởng! Cơ thể của bạn đang ở mức cân đối khỏe mạnh.' : 'Healthy weight! You are in great shape.' };
    if (val < 30) return { label: language === 'vi' ? 'Thừa cân' : 'Overweight', color: '#FF9500', desc: language === 'vi' ? 'Vượt chuẩn. Hãy kiểm soát chế độ dinh dưỡng và tăng tập luyện.' : 'Overweight. Watch your caloric intake and increase training.' };
    return { label: language === 'vi' ? 'Béo phì' : 'Obese', color: '#FF3B30', desc: language === 'vi' ? 'Cảnh báo béo phì. Cần điều chỉnh thực đơn ăn kiêng và tập cardio đều đặn.' : 'Obese. Clean up your nutrition and add consistent cardio.' };
  };

  const getGaugePosition = (val: number) => {
    const minBmi = 15;
    const maxBmi = 35;
    const pct = ((val - minBmi) / (maxBmi - minBmi)) * 100;
    return Math.max(2, Math.min(98, pct));
  };

  // Gamification redesign states
  const [consistencyScore, setConsistencyScore] = useState(100);
  const [strengthProgress, setStrengthProgressList] = useState<StrengthProgressEntry[]>([]);
  
  // Water and Calorie Tracking States
  const [dailyWater, setDailyWater] = useState(0);
  const [dailyCalories, setDailyCalories] = useState(0);
  const [targetWater] = useState(2000); // 2000ml goal
  const [targetCalories] = useState(2200); // 2200 kcal goal
  const [isLogCalorieSheetVisible, setIsLogCalorieSheetVisible] = useState(false);
  const [customCalorieInput, setCustomCalorieInput] = useState('');
  const [selectedCalorieCategory, setSelectedCalorieCategory] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack' | 'supplement'>('breakfast');
  const [isWaterDetailSheetVisible, setIsWaterDetailSheetVisible] = useState(false);
  const [isCalorieDetailSheetVisible, setIsCalorieDetailSheetVisible] = useState(false);
  const [waterLogs, setWaterLogs] = useState<any[]>([]);
  const [calorieLogs, setCalorieLogs] = useState<any[]>([]);
  const [customWaterInput, setCustomWaterInput] = useState('');
  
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

  useEffect(() => {
    if (weeklyRoutinesWithStats.length > 0) {
      const today = new Date().getDay();
      const todayIdx = today === 0 ? 6 : today - 1; // 0=Mon, 6=Sun
      const SCREEN_WIDTH = Dimensions.get('window').width;
      const CARD_WIDTH = SCREEN_WIDTH * 0.82;
      const CARD_GAP = 16;
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({
          x: todayIdx * (CARD_WIDTH + CARD_GAP),
          animated: false
        });
      }, 20);
    }
  }, [weeklyRoutinesWithStats]);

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

      // Load weekly routines & clean up duplicate day_of_week entries
      const routinesInDb = await db.getAllAsync<Routine>('SELECT * FROM routines WHERE day_of_week >= 0 AND day_of_week <= 6 ORDER BY day_of_week ASC, id DESC');
      const seenDays = new Set<number>();
      const idsToDelete: number[] = [];
      const allRoutines: Routine[] = [];

      for (const r of routinesInDb) {
        if (r.day_of_week !== undefined && r.day_of_week !== null && r.day_of_week !== -1) {
          if (seenDays.has(r.day_of_week)) {
            idsToDelete.push(r.id!);
          } else {
            seenDays.add(r.day_of_week);
            allRoutines.push(r);
          }
        } else {
          allRoutines.push(r);
        }
      }

      // Sort routines back to Monday-Sunday order
      allRoutines.sort((a, b) => (a.day_of_week || 0) - (b.day_of_week || 0));

      if (idsToDelete.length > 0) {
        for (const id of idsToDelete) {
          await db.runAsync('DELETE FROM routines WHERE id = ?', [id]);
        }
      }

      setWeeklyRoutines(allRoutines);

      const routinesWithStats = [];
      for (const r of allRoutines) {
        const exercises = await getRoutineExercises(r.id!);
        
        // Dynamic duration estimation: set active time (~45s) + rest_seconds between sets + transition time
        let totalSeconds = 0;
        exercises.forEach((ex, idx) => {
          const sets = ex.sets_target || 3;
          const rest = ex.rest_seconds || 90;
          totalSeconds += (sets * 45) + ((sets - 1) * rest);
          if (idx > 0) {
            totalSeconds += 120; // 2 minutes transition time between exercises
          }
        });
        const estimatedDuration = exercises.length > 0 ? Math.max(15, Math.round(totalSeconds / 60)) : 0;

        routinesWithStats.push({
          ...r,
          exercisesCount: exercises.length,
          targetMuscles: Array.from(new Set(exercises.map(e => e.primary_muscle))),
          estimatedDuration
        });
      }
      setWeeklyRoutinesWithStats(routinesWithStats);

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

      // Fetch water & calorie stats
      const todayStr = getLocalDateString(new Date());
      const waterIntake = await getDailyWaterIntake(todayStr);
      setDailyWater(waterIntake);

      const calorieIntake = await getDailyCalorieIntake(todayStr);
      setDailyCalories(calorieIntake);

      const waterList = await getWaterLogsForDate(todayStr);
      setWaterLogs(waterList);

      const calorieList = await getCalorieLogsForDate(todayStr);
      setCalorieLogs(calorieList);

      // Check if we should auto-trigger the Daily Quest today (only once per day)
      try {
        const lastShownDate = await AsyncStorage.getItem('last_daily_quest_shown_date');
        if (lastShownDate !== todayStr) {
          const today = new Date().getDay();
          const todayIdx = today === 0 ? 6 : today - 1; // 0=Mon, 6=Sun
          const todayRoutineObj = routinesWithStats.find(r => r.day_of_week === todayIdx);
          
          const isWorkout = todayRoutineObj && todayRoutineObj.is_rest !== 1 && todayRoutineObj.exercisesCount > 0;
          const workoutName = todayRoutineObj?.name || '';
          
          triggerDailyQuest(isWorkout, workoutName);
          await AsyncStorage.setItem('last_daily_quest_shown_date', todayStr);
        }
      } catch (err) {
        console.error("Failed to check daily quest status:", err);
      }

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
          <LinearGradient
            colors={['#242428', '#080808']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.8, y: 0.65 }}
            style={StyleSheet.absoluteFillObject}
          />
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

  const handleLogWater = async (amount: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try { playSFX('success'); } catch (e) {}
    const timestamp = new Date().toISOString();
    await logWater(amount, timestamp);
    
    // Refresh
    const todayStr = getLocalDateString(new Date());
    const waterIntake = await getDailyWaterIntake(todayStr);
    setDailyWater(waterIntake);
    const waterList = await getWaterLogsForDate(todayStr);
    setWaterLogs(waterList);
    setCustomWaterInput('');
  };

  const handleDeleteWaterLog = async (id: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await deleteWaterLog(id);
    
    // Refresh
    const todayStr = getLocalDateString(new Date());
    const waterIntake = await getDailyWaterIntake(todayStr);
    setDailyWater(waterIntake);
    const waterList = await getWaterLogsForDate(todayStr);
    setWaterLogs(waterList);
  };

  const handleLogCalories = async (calories: number, category: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try { playSFX('success'); } catch (e) {}
    const timestamp = new Date().toISOString();
    await logCalories(calories, category, timestamp);
    
    // Refresh
    const todayStr = getLocalDateString(new Date());
    const calorieIntake = await getDailyCalorieIntake(todayStr);
    setDailyCalories(calorieIntake);
    const calorieList = await getCalorieLogsForDate(todayStr);
    setCalorieLogs(calorieList);
    
    setIsLogCalorieSheetVisible(false);
    setCustomCalorieInput('');
  };

  const handleDeleteCalorieLog = async (id: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await deleteCalorieLog(id);
    
    // Refresh
    const todayStr = getLocalDateString(new Date());
    const calorieIntake = await getDailyCalorieIntake(todayStr);
    setDailyCalories(calorieIntake);
    const calorieList = await getCalorieLogsForDate(todayStr);
    setCalorieLogs(calorieList);
  };

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        <LinearGradient
          colors={['#242428', '#080808']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.8, y: 0.65 }}
          style={StyleSheet.absoluteFillObject}
        />
        <Animated.View style={[styles.container, animatedContentStyle]}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            
            {/* Header Section */}
            <View style={styles.header}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: Spacing.md }}>
                <CoreLogo size={36} color="#FFFFFF" backgroundColor="transparent" />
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
                  playSFX('beew_expand').catch(() => {});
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

                        {/* Weekly Plan Carousel Card List */}
            <View style={{ marginTop: 4, marginHorizontal: -Spacing.lg }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm }}>
                <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                  {getGreetingText()}
                </Text>
              </View>

              {(() => {
                const CARD_WIDTH = SCREEN_WIDTH * 0.82;
                const CARD_GAP = 16;
                const CARD_SPACER = (SCREEN_WIDTH - CARD_WIDTH) / 2;
                // snapToOffsets: for card i to be centered, scroll offset = i*(CARD_WIDTH+CARD_GAP)
                const snapToOffsets = weeklyRoutinesWithStats.map((_, i) => i * (CARD_WIDTH + CARD_GAP));

                return (
                  <ScrollView
                    ref={scrollViewRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToOffsets={snapToOffsets}
                    decelerationRate="fast"
                    contentContainerStyle={{ paddingHorizontal: CARD_SPACER, paddingVertical: 12, gap: CARD_GAP }}
                  >
                    {weeklyRoutinesWithStats.map((item, idx) => {
                      const today = new Date().getDay();
                      const todayIdx = today === 0 ? 6 : today - 1; // 0 = Monday, 6 = Sunday
                      const isToday = idx === todayIdx;
                      const isRest = item.is_rest === 1;

                      const dayOfWeek = (item.day_of_week !== undefined && item.day_of_week >= 0 && item.day_of_week <= 6)
                        ? item.day_of_week 
                        : idx % 7;
                      const dayName = (language === 'vi' 
                        ? ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'][dayOfWeek]
                        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][dayOfWeek]) || '';

                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.9}
                          onPress={async () => {
                            if (isRest) {
                              setRoutineModalVisible(true);
                            } else if (item.exercisesCount === 0) {
                              // Direct link to edit/design routine for this specific day
                              router.push({ pathname: '/add-routine', params: { dayOfWeek: idx } });
                            } else {
                              const active = await getActiveWorkoutSession();
                              if (active) {
                                setActiveSession(active);
                                setIsResumeModalVisible(true);
                              } else {
                                playSFX('beew_expand').catch(() => {});
                                router.push({ pathname: '/active-workout', params: { routineId: item.id } });
                              }
                            }
                          }}
                          style={{
                            width: CARD_WIDTH,
                        height: CARD_WIDTH * 1.25,
                        borderRadius: 28,
                        backgroundColor: '#111113', // pure dark card background matching image 2
                        padding: 24,
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 6 },
                        shadowOpacity: 0.35,
                        shadowRadius: 10,
                        elevation: 8,
                      }}
                    >
                      {/* Background Image */}
                      <ExpoImage
                        source={isRest 
                          ? (idx % 2 === 0 
                            ? require('../../../assets/images/rest_day_bg_1.jpg') 
                            : require('../../../assets/images/rest_day_bg_2.jpg'))
                          : (idx % 5 === 0 
                            ? require('../../../assets/images/workout_day_bg_1.jpg') 
                            : idx % 5 === 1 
                            ? require('../../../assets/images/workout_day_bg_2.jpg') 
                            : idx % 5 === 2 
                            ? require('../../../assets/images/workout_day_bg_3.jpg') 
                            : idx % 5 === 3 
                            ? require('../../../assets/images/workout_day_bg_4.jpg') 
                            : require('../../../assets/images/workout_day_bg_5.jpg'))}
                        style={[StyleSheet.absoluteFillObject, { opacity: 0.9 }]}
                        contentFit="cover"
                      />

                      {/* Dark Overlay matching image 2 - Fades up from solid black at bottom */}
                      <LinearGradient
                        colors={['rgba(0, 0, 0, 0.05)', 'rgba(0, 0, 0, 0.4)', 'rgba(0, 0, 0, 0.85)', '#0B0B0C']}
                        locations={[0, 0.35, 0.7, 1.0]}
                        style={StyleSheet.absoluteFillObject}
                      />

                      {/* Top Row: Weekday tag & Today badge */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{
                          backgroundColor: isToday ? '#FFFFFF' : 'rgba(0, 0, 0, 0.5)',
                          borderRadius: 6,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderWidth: isToday ? 0 : 0.5,
                          borderColor: 'rgba(255, 255, 255, 0.2)',
                        }}>
                          <Text style={{
                            color: isToday ? '#000000' : 'rgba(255, 255, 255, 0.8)',
                            fontSize: 9,
                            fontWeight: '900',
                            letterSpacing: 0.8,
                          }}>
                            {dayName.toUpperCase()}
                          </Text>
                        </View>

                        {isToday && (
                          <View style={{
                            backgroundColor: '#000000',
                            borderRadius: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderWidth: 0.5,
                            borderColor: 'rgba(255, 255, 255, 0.4)',
                          }}>
                            <Text style={{
                              color: '#FFFFFF',
                              fontSize: 9,
                              fontWeight: '900',
                              letterSpacing: 0.8,
                            }}>
                              {language === 'vi' ? 'HÔM NAY' : 'TODAY'}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Bottom Info Stack: Title, Specs & Start Action */}
                      <View>
                        {isRest ? (
                          <>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                              <Moon size={20} color="#8E8E93" />
                              <Text style={{ color: '#8E8E93', fontSize: 13, fontWeight: '700', letterSpacing: 0.5 }}>
                                {language === 'vi' ? 'NGÀY PHỤC HỒI' : 'RECOVERY DAY'}
                              </Text>
                            </View>
                            <Text style={{ color: '#E3E3E3', fontSize: 24, fontWeight: '900', textTransform: 'uppercase' }} numberOfLines={1}>
                              {language === 'vi' ? 'NGHỈ NGƠI' : 'REST'}
                            </Text>
                            <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '600', marginTop: 4 }}>
                              {language === 'vi' ? 'Cho phép cơ bắp phục hồi và phát triển.' : 'Let your muscles recover and grow.'}
                            </Text>
                          </>
                        ) : item.exercisesCount === 0 ? (
                          <>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                              <Dumbbell size={20} color={Colors.gold} />
                              <Text style={{ color: Colors.gold, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 }}>
                                {language === 'vi' ? 'CHƯA THIẾT LẬP' : 'NOT CONFIGURED'}
                              </Text>
                            </View>
                            <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '900', textTransform: 'uppercase' }} numberOfLines={1}>
                              {language === 'vi' ? 'CHƯA CÓ LỊCH TẬP' : 'NO ROUTINE'}
                            </Text>
                            <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '600', marginTop: 4, marginBottom: 12 }}>
                              {language === 'vi' ? 'Nhấn để thiết lập bài tập cho ngày này.' : 'Tap to set up exercises for this day.'}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Text style={{ color: Colors.gold, fontSize: 13, fontWeight: '700' }}>
                                {language === 'vi' ? 'Thiết lập ngay' : 'Setup now'} →
                              </Text>
                            </View>
                          </>
                        ) : (
                          <>
                            <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '900', textTransform: 'uppercase' }} numberOfLines={1}>
                              {translateRoutineName(item.name || '', language)}
                            </Text>
                            
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
                              <Text style={{ color: '#A3A3A3', fontSize: 13, fontWeight: '700' }}>
                                {item.exercisesCount || 0} {language === 'vi' ? 'bài tập' : 'exercises'}
                              </Text>
                               <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' }} />
                              <Text style={{ color: '#A3A3A3', fontSize: 13, fontWeight: '700' }}>
                                ~{item.estimatedDuration || 30} {language === 'vi' ? 'phút' : 'mins'}
                              </Text>
                            </View>

                            {/* Display targeted muscles as subtext */}
                            {item.targetMuscles && item.targetMuscles.length > 0 && (
                              <Text style={{ color: '#6B6B6B', fontSize: 11, fontWeight: '600', marginTop: 6 }} numberOfLines={1}>
                                {item.targetMuscles.map((m: any) => t(m)).join(', ')}
                              </Text>
                            )}
                          </>
                        )}
                      </View>
                    </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  );
                })()}
            </View>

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

            {/* Chỉ số BMI */}
            {(() => {
              const bmi = calculateBMI();
              if (bmi !== null) {
                const cat = getBMICategory(bmi);
                const pos = getGaugePosition(bmi);
                return (
                  <View style={{ marginTop: Spacing.md }}>
                    <Text style={styles.sectionTitle}>
                      {language === 'vi' ? 'PHÂN TÍCH CHỈ SỐ BMI' : 'BMI ANALYTICS'}
                    </Text>
                    <CoreCard style={{ backgroundColor: '#111111', borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 24, padding: Spacing.lg }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }}>
                        <View>
                          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                            <Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '900' }}>
                              {bmi}
                            </Text>
                            <Text style={{ color: Colors.textSecondary, fontSize: 13, marginLeft: 6, fontWeight: '600' }}>BMI</Text>
                          </View>
                          <Text style={{ color: Colors.textTertiary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 2 }}>
                            {language === 'vi' ? 'Chỉ số khối cơ thể' : 'Body Mass Index'}
                          </Text>
                        </View>
                        <View style={{ backgroundColor: `${cat.color}15`, borderWidth: 1, borderColor: `${cat.color}35`, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 }}>
                          <Text style={{ color: cat.color, fontSize: 14, fontWeight: '800' }}>{cat.label}</Text>
                        </View>
                      </View>

                      <Text style={{ color: '#A3A3A3', fontSize: 13, lineHeight: 20, marginBottom: Spacing.md }}>
                        {cat.desc}
                      </Text>

                      {/* BMI Gauge bar */}
                      <View style={{ height: 26, width: '100%', justifyContent: 'center', position: 'relative', marginTop: 8 }}>
                        {/* Background track with 4 segments (Harmonized Color Theme!) */}
                        <View style={{ height: 6, width: '100%', borderRadius: 3, overflow: 'hidden', flexDirection: 'row' }}>
                          <View style={{ flex: 25, backgroundColor: '#4E5969' }} />
                          <View style={{ flex: 35, backgroundColor: '#D4AF37' }} />
                          <View style={{ flex: 20, backgroundColor: '#F08C00' }} />
                          <View style={{ flex: 20, backgroundColor: '#C92A2A' }} />
                        </View>

                        {/* Indicator pin */}
                        <View style={{ position: 'absolute', left: `${pos}%`, marginLeft: -6, top: 0, alignItems: 'center' }}>
                          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: cat.color, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 3, elevation: 3 }} />
                        </View>
                      </View>

                      {/* Gauge labels */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingHorizontal: 4 }}>
                        <Text style={{ color: '#555555', fontSize: 9, fontWeight: '700' }}>15.0</Text>
                        <Text style={{ color: '#555555', fontSize: 9, fontWeight: '700' }}>18.5</Text>
                        <Text style={{ color: '#555555', fontSize: 9, fontWeight: '700' }}>25.0</Text>
                        <Text style={{ color: '#555555', fontSize: 9, fontWeight: '700' }}>30.0</Text>
                        <Text style={{ color: '#555555', fontSize: 9, fontWeight: '700' }}>35.0</Text>
                      </View>
                    </CoreCard>
                  </View>
                );
              }
              return null;
            })()}

            {/* Water Tracking Section */}
            <View style={{ marginTop: Spacing.md }}>
              <TouchableOpacity style={{ width: '100%' }} onPress={() => setIsWaterDetailSheetVisible(true)} activeOpacity={0.9}>
                <Text style={styles.sectionTitle}>
                  {language === 'vi' ? 'THEO DÕI NƯỚC' : 'WATER TRACKER'}
                </Text>
                <CoreCard style={{ backgroundColor: '#111111', borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 24, padding: Spacing.md, height: 130, justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0, 245, 212, 0.08)', justifyContent: 'center', alignItems: 'center' }}>
                      <Droplet size={18} color="#00F5D4" fill="#00F5D4" />
                    </View>
                    <Text style={{ color: '#00F5D4', fontSize: 14, fontWeight: '800' }}>
                      {Math.round((dailyWater / targetWater) * 100)}%
                    </Text>
                  </View>

                  <View style={{ marginVertical: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '900' }}>
                      {dailyWater} <Text style={{ fontSize: 11, fontWeight: '600', color: Colors.textSecondary }}>/ {targetWater}ml</Text>
                    </Text>
                    
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity 
                        style={{ width: 80, height: 34, borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)', justifyContent: 'center', alignItems: 'center' }}
                        onPress={() => handleLogWater(250)}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>+250ml</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={{ width: 80, height: 34, borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)', justifyContent: 'center', alignItems: 'center' }}
                        onPress={() => handleLogWater(500)}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>+500ml</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </CoreCard>
              </TouchableOpacity>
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

            {/* System Quest Hub Card */}
            {questItems && questItems.length > 0 && (
              <View style={{ marginTop: Spacing.md, marginBottom: Spacing.xl }}>
                <Text style={styles.sectionTitle}>
                  {language === 'vi' ? 'HỆ THỐNG NHIỆM VỤ' : 'SYSTEM QUEST HUB'}
                </Text>
                <CoreCard style={{ backgroundColor: '#0B0B0B', borderColor: 'rgba(0, 245, 212, 0.15)', borderWidth: 1, borderRadius: 24, padding: Spacing.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#00F5D4' }} />
                      <Text style={{ color: '#00F5D4', fontSize: FontSize.sm, fontWeight: '900', letterSpacing: 1 }}>
                        {isWorkoutDayQuest 
                          ? (language === 'vi' ? 'VƯỢT NGƯỠNG' : 'OVERLOAD') 
                          : (language === 'vi' ? 'HỒI PHỤC' : 'RECOVERY')}
                      </Text>
                    </View>
                    <View style={{ backgroundColor: 'rgba(0, 245, 212, 0.08)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginRight: 4 }}>
                      <Text style={{ color: '#00F5D4', fontSize: 11, fontWeight: '800' }}>
                        {questItems.filter(i => i.completed).length}/{questItems.length}
                      </Text>
                    </View>
                  </View>

                  <View style={{ gap: 10, marginVertical: Spacing.xs }}>
                    {questItems.map(item => (
                      <TouchableOpacity 
                        key={item.id} 
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }} 
                        onPress={() => toggleQuestItem(item.id)}
                      >
                        <View style={[
                          { width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)', alignItems: 'center', justifyContent: 'center' },
                          item.completed && { backgroundColor: '#00F5D4', borderColor: '#00F5D4' }
                        ]}>
                          {item.completed && <Text style={{ color: '#000000', fontSize: 11, fontWeight: '900' }}>✓</Text>}
                        </View>
                        <Text style={[
                          { color: '#CCCCCC', fontSize: FontSize.sm, fontWeight: '600', flex: 1 },
                          item.completed && { color: 'rgba(255, 255, 255, 0.3)', textDecorationLine: 'line-through' }
                        ]}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </CoreCard>
              </View>
            )}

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
                  playSFX('beew_expand').catch(() => {});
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
                  playSFX('dingdoo_skip').catch(() => {});
                  Alert.alert(
                    language === 'vi' ? 'Xác nhận xóa' : 'Discard session',
                    language === 'vi' ? 'Bạn có chắc chắn muốn hủy bỏ buổi tập này?' : 'Are you sure you want to discard this workout session? All unsaved logs will be lost.',
                    [
                      { text: t('cancel'), style: 'cancel' },
                      {
                        text: language === 'vi' ? 'Xóa bỏ' : 'Discard',
                        style: 'destructive',
                        onPress: async () => {
                          playSFX('bam_error').catch(() => {});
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

      {/* Water Details Bottom Sheet */}
      <Modal
        visible={isWaterDetailSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsWaterDetailSheetVisible(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'flex-end' }}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsWaterDetailSheetVisible(false)} />
            <View 
              style={{ 
                backgroundColor: '#161618', 
                borderTopLeftRadius: 24, 
                borderTopRightRadius: 24, 
                paddingHorizontal: 24, 
                paddingTop: 24, 
                paddingBottom: 34,
                maxHeight: '90%',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.05)',
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Droplet size={22} color="#00F5D4" fill="#00F5D4" />
                  <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                    {language === 'vi' ? 'Chi tiết uống nước' : 'Water Intake Details'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setIsWaterDetailSheetVisible(false)}>
                  <X size={24} color="#8E8E93" />
                </TouchableOpacity>
              </View>

              {/* Target & Progress summary */}
              <View style={{ backgroundColor: '#1E1E20', borderRadius: 16, padding: 16, marginBottom: 20, alignItems: 'center' }}>
                <Text style={{ color: Colors.textTertiary, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' }}>
                  {language === 'vi' ? 'Đã uống hôm nay' : 'Logged Today'}
                </Text>
                <Text style={{ color: '#00F5D4', fontSize: 32, fontWeight: '900', marginTop: 4 }}>
                  {dailyWater} <Text style={{ fontSize: 16, color: '#A3A3A3', fontWeight: '600' }}>/ {targetWater}ml</Text>
                </Text>
              </View>

              {/* Custom Log input row */}
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 }}>
                {language === 'vi' ? 'Nhập lượng nước khác (ml)' : 'Log Custom Amount (ml)'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                <TextInput
                  style={{
                    flex: 1,
                    backgroundColor: '#1E1E20',
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                    borderRadius: 12,
                    color: '#FFFFFF',
                    paddingHorizontal: 16,
                    height: 48,
                    fontSize: 16,
                    fontWeight: '700',
                  }}
                  value={customWaterInput}
                  onChangeText={setCustomWaterInput}
                  placeholder="e.g. 330"
                  placeholderTextColor="#6B6B6B"
                  keyboardType="numeric"
                />
                <TouchableOpacity
                  style={{
                    width: 70,
                    height: 48,
                    backgroundColor: '#00F5D4',
                    borderRadius: 12,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                  onPress={() => {
                    const amtVal = parseInt(customWaterInput, 10);
                    if (isNaN(amtVal) || amtVal <= 0) {
                      Alert.alert(language === 'vi' ? 'Lỗi' : 'Error', language === 'vi' ? 'Vui lòng nhập số ml nước hợp lệ.' : 'Please enter a valid amount.');
                      return;
                    }
                    handleLogWater(amtVal);
                  }}
                  disabled={!customWaterInput.trim()}
                >
                  <Plus size={20} color="#050505" />
                </TouchableOpacity>
              </View>

              {/* Logs List */}
              <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 }}>
                {language === 'vi' ? 'Lịch sử uống nước hôm nay' : 'Logs Today'}
              </Text>
              <ScrollView style={{ maxHeight: 380 }}>
                {waterLogs.length === 0 ? (
                  <Text style={{ color: '#6B6B6B', fontSize: 13, textAlign: 'center', marginVertical: 20 }}>
                    {language === 'vi' ? 'Chưa có lượt ghi nhận nước nào.' : 'No water logs registered yet.'}
                  </Text>
                ) : (
                  waterLogs.map((log) => {
                    const date = new Date(log.logged_at);
                    const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
                    return (
                      <View 
                        key={log.id} 
                        style={{ 
                          flexDirection: 'row', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          paddingVertical: 14, 
                          paddingHorizontal: 16,
                          backgroundColor: 'rgba(255, 255, 255, 0.03)',
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.05)',
                          marginBottom: 8,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#00F5D4' }} />
                          <View>
                            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>
                              {log.amount} ml
                            </Text>
                            <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600', marginTop: 2 }}>
                              {timeStr}
                            </Text>
                          </View>
                        </View>
                        <TouchableOpacity 
                          onPress={() => handleDeleteWaterLog(log.id)}
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 19,
                            backgroundColor: 'rgba(255, 107, 107, 0.1)',
                            justifyContent: 'center',
                            alignItems: 'center',
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Trash2 size={16} color="#FF6B6B" />
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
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
    marginBottom: Spacing.sm,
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
