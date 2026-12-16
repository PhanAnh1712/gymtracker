import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Modal,
  FlatList,
  Platform,
  Dimensions,
  Pressable,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  FadeIn,
  FadeOut,
  SlideInDown,
  LinearTransition,
} from 'react-native-reanimated';
import { InteractionManager } from '@/utils/interaction';
import { Dumbbell, Calendar, Check, Plus, Clock, Award, Timer, Moon, Heart, ChevronRight, PencilLine, X, Search, FolderOpen, BookmarkPlus, Sparkles, Play, Trash2, FolderPlus, MoreVertical, Copy, Compass, Layers } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  createCustomExercise,
  getActiveWorkoutSession,
  type Routine,
  type RoutineExercise,
  type Exercise,
} from '@/database/db';
import { CoreCard, PrimaryButton, ScreenTransition, SwipeableRow, SwapExerciseSheet, PopUpItem, AddExerciseSheet, ExerciseDetailSheet, SuccessToast, AddRoutineSkeleton, SegmentedControl } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import { Image as ExpoImage } from 'expo-image';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { detectRoutineCategory, getHeroImageByCategory } from '@/constants/heroMedia';
import { searchAndRankExercises } from '@/utils/exerciseSearch';
import { playWorkoutComplete } from '@/utils/audio';

const translateExerciseName = (name: string, lang: string) => {
  return name || '';
};

const translateRoutineName = (name: string, lang: string) => {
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

const DAYS_OF_WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HERO_CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.82);
const HERO_IMAGE_HEIGHT = Math.round(HERO_CARD_WIDTH * 1.25);
const HERO_CARD_HEIGHT = Math.round(HERO_CARD_WIDTH * 1.44);
const HERO_CARD_GAP = 16;
const HERO_CARD_SPACER = Math.round((SCREEN_WIDTH - HERO_CARD_WIDTH) / 2);

const SUGGESTED_HERO_PLANS = [
  {
    id: 'push_hypertrophy',
    tag: 'ĐỀ XUẤT',
    tagEn: 'FEATURED',
    name: 'Đẩy (Push)',
    nameEn: 'Push (Chest & Shoulders)',
    focus: 'Tập trung cơ ngực, vai và tay sau.',
    focusEn: 'Focus on chest, shoulders, and triceps.',
    duration: '45-50 phút',
    durationEn: '45-50 min',
    exCount: 5,
    exercises: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Dumbbell Shoulder Press', 'Lateral Raise', 'Triceps Rope Pushdown'],
    bgImage: require('../../../assets/images/workout_day_bg_1.jpg'),
  },
  {
    id: 'pull_power',
    tag: 'SỨC MẠNH',
    tagEn: 'STRENGTH',
    name: 'Kéo (Pull)',
    nameEn: 'Pull (Back & Biceps)',
    focus: 'Tập trung cơ lưng, xô và tay trước.',
    focusEn: 'Focus on back, lats, and biceps.',
    duration: '45-50 phút',
    durationEn: '45-50 min',
    exCount: 5,
    exercises: ['Barbell Deadlift', 'Lat Pulldown', 'Barbell Bent Over Row', 'Face Pull', 'Barbell Bicep Curl'],
    bgImage: require('../../../assets/images/workout_day_bg_2.jpg'),
  },
  {
    id: 'legs_core',
    tag: 'THÂN DƯỚI',
    tagEn: 'LOWER BODY',
    name: 'Chân & Bụng (Legs)',
    nameEn: 'Legs & Core',
    focus: 'Tập trung đùi, mông, bắp chân và bụng.',
    focusEn: 'Focus on quads, hamstrings, glutes, and core.',
    duration: '50-55 phút',
    durationEn: '50-55 min',
    exCount: 6,
    exercises: ['Barbell Squat', 'Romanian Deadlift', 'Leg Press', 'Lying Leg Curls', 'Standing Calf Raises', 'Hanging Leg Raise'],
    bgImage: require('../../../assets/images/workout_day_bg_3.jpg'),
  },
  {
    id: 'upper_aesthetic',
    tag: 'THÂN TRÊN',
    tagEn: 'UPPER BODY',
    name: 'Thân Trên (Upper)',
    nameEn: 'Upper Body',
    focus: 'Cân đối cơ ngực, lưng, vai và cánh tay.',
    focusEn: 'Balanced development of chest, back, shoulders, and arms.',
    duration: '50 phút',
    durationEn: '50 min',
    exCount: 6,
    exercises: ['Incline Barbell Bench Press', 'Pull-Up', 'Dumbbell Lateral Raise', 'Cable Fly', 'Hammer Curls', 'Overhead Triceps Extension'],
    bgImage: require('../../../assets/images/workout_day_bg_4.jpg'),
  },
  {
    id: 'full_body_armor',
    tag: 'TOÀN THÂN',
    tagEn: 'FULL BODY',
    name: 'Toàn Thân (Full Body)',
    nameEn: 'Full Body',
    focus: 'Kích hoạt toàn diện các nhóm cơ chính.',
    focusEn: 'Engage all major muscle groups in one session.',
    duration: '45 phút',
    durationEn: '45 min',
    exCount: 5,
    exercises: ['Barbell Squat', 'Dumbbell Bench Press', 'Seated Cable Row', 'Overhead Press', 'Plank'],
    bgImage: require('../../../assets/images/workout_day_bg_5.jpg'),
  },
];

let globalSelectedDay = -1;

export default function Plan() {
  const { t, language } = useLanguage();
  const [heroSeed] = useState(() => Math.floor(Math.random() * 100));
  const [dataReady, setDataReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [selectedDay, setSelectedDay] = useState(() => {
    if (globalSelectedDay !== -1) {
      return globalSelectedDay;
    }
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  });
  const [routineExercises, setRoutineExercises] = useState<
    Record<number, (RoutineExercise & { exercise_name: string; primary_muscle: string; equipment?: string; difficulty?: string })[]>
  >({});
  
  // Track which days are completed this week
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [selectedSuggestedIdx, setSelectedSuggestedIdx] = useState(0);
  const [heroToApply, setHeroToApply] = useState<typeof SUGGESTED_HERO_PLANS[0] | null>(null);
  const [heroActionPlan, setHeroActionPlan] = useState<typeof SUGGESTED_HERO_PLANS[0] | null>(null);
  const suggestedScrollRef = useRef<any>(null);

  const contentOpacity = useSharedValue(1);
  const contentTranslateY = useSharedValue(0);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  // Subtle crossfade ONLY when switching inner sub-tabs (Weekly / Curated / Exercises)
  const prevMainTabRef = useRef<string>('weekly');
  const triggerContentAnimation = (forceFade = false) => {
    if (!forceFade) {
      contentOpacity.value = 1;
      contentTranslateY.value = 0;
      return;
    }
    contentOpacity.value = 0.72;
    contentTranslateY.value = 4;
    contentOpacity.value = withTiming(1, { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) });
    contentTranslateY.value = withTiming(0, { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1) });
  };

  // Swap modal state
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapTargetExercise, setSwapTargetExercise] = useState<any>(null);

  // New Custom templates states
  const [customTemplates, setCustomTemplates] = useState<Routine[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);

  // Add Exercise Sheet state
  const [addExerciseModalVisible, setAddExerciseModalVisible] = useState(false);
  const [exerciseDetailId, setExerciseDetailId] = useState<number | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastTitle, setToastTitle] = useState('');
  const [toastSub, setToastSub] = useState('');

  // Edit sets/reps modal state
  const [editExercise, setEditExercise] = useState<any>(null);
  const [editSets, setEditSets] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editRest, setEditRest] = useState('');
  const [editModalVisible, setEditModalVisible] = useState(false);

  // Copy routine modal state
  const [copyModalVisible, setCopyModalVisible] = useState(false);

  // Custom delete confirmation sheet state
  const [deleteTargetExercise, setDeleteTargetExercise] = useState<any>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  // Rename routine modal state
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  // Single-Tier Navigation: 3 equal tabs (Lịch Tuần | Giáo Án Mẫu | Thư Viện Động Tác)
  const [mainTab, setMainTab] = useState<'weekly' | 'templates' | 'exercises'>('weekly');
  const [templatePickerVisible, setTemplatePickerVisible] = useState(false);
  const [templateToApply, setTemplateToApply] = useState<Routine | null>(null);

  // Modern Action Sheets for clean UI
  const [dayActionsSheetVisible, setDayActionsSheetVisible] = useState(false);
  const [templateActionsSheetVisible, setTemplateActionsSheetVisible] = useState(false);
  const [activeTemplateForAction, setActiveTemplateForAction] = useState<Routine | null>(null);

  // [Animation Polish] Exact layout tracking for segmented control pill
  const [tabLayouts, setTabLayouts] = useState<{ x: number; width: number }[]>([
    { x: 3, width: 0 },
    { x: 0, width: 0 },
    { x: 0, width: 0 },
  ]);
  const pillTranslateX = useSharedValue(3);
  const pillWidthValue = useSharedValue(0);

  useEffect(() => {
    const activeIdx = mainTab === 'weekly' ? 0 : mainTab === 'templates' ? 1 : 2;
    const target = tabLayouts[activeIdx];
    if (target && target.width > 0) {
      // [Animation Polish] Active tab indicator spring physics: damping: 32, stiffness: 350, mass: 0.8
      pillTranslateX.value = withSpring(target.x, { damping: 32, stiffness: 350, mass: 0.8 });
      pillWidthValue.value = withSpring(target.width, { damping: 32, stiffness: 350, mass: 0.8 });
    }
    if (prevMainTabRef.current !== mainTab) {
      prevMainTabRef.current = mainTab;
      triggerContentAnimation(true);
    }
  }, [mainTab, tabLayouts]);

  const slidingPillStyle = useAnimatedStyle(() => {
    return {
      width: pillWidthValue.value > 0 ? pillWidthValue.value : '33.333%',
      transform: [{ translateX: pillTranslateX.value }],
    };
  });

  // Apply a template from the library to a specific day of the week
  const handleApplyTemplateToDay = async (templateId: number, targetDayIndex: number) => {
    setLoading(true);
    setTemplatePickerVisible(false);
    setTemplateToApply(null);
    try {
      const db = await getDatabase();
      const template = customTemplates.find(t => t.id === templateId);
      if (!template) return;
      const templateExs = routineExercises[templateId] || [];

      // Check if routine already exists for this day
      const existing = await db.getFirstAsync<Routine>('SELECT id FROM routines WHERE day_of_week = ?', [targetDayIndex]);
      let targetRoutineId: number;

      if (existing) {
        targetRoutineId = existing.id!;
        await db.runAsync(
          'UPDATE routines SET name = ?, description = ?, is_rest = 0 WHERE id = ?',
          [template.name, template.description || '', targetRoutineId]
        );
        await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [targetRoutineId]);
      } else {
        const res = await db.runAsync(
          'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
          [template.name, template.description || '', targetDayIndex]
        );
        targetRoutineId = res.lastInsertRowId;
      }

      for (let i = 0; i < templateExs.length; i++) {
        const ex = templateExs[i];
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [targetRoutineId, ex.exercise_id, i, ex.sets_target || 3, ex.reps_target || 10, ex.rest_seconds || 90]
        );
      }

      await loadPlanData();
      setSelectedDay(targetDayIndex);
      globalSelectedDay = targetDayIndex;
      setSelectedTemplateId(null);

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      const dayName = language === 'vi' ? DAYS_OF_WEEK[targetDayIndex] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][targetDayIndex];
      setToastTitle(language === 'vi' ? 'Đã áp dụng mẫu' : 'Template Applied');
      setToastSub(language === 'vi' ? `Đã gán mẫu "${template.name}" cho ${dayName}` : `Assigned "${template.name}" to ${dayName}`);
      setToastVisible(true);
    } catch (e) {
      console.error('Failed to apply template:', e);
    } finally {
      setLoading(false);
    }
  };

  // Apply Curated Hero Plan to chosen day of the week
  const handleApplyHeroToDay = async (hero: typeof SUGGESTED_HERO_PLANS[0], targetDayIndex: number) => {
    setLoading(true);
    setHeroToApply(null);
    try {
      const db = await getDatabase();
      const existing = await db.getFirstAsync<Routine>('SELECT id FROM routines WHERE day_of_week = ?', [targetDayIndex]);
      let targetRoutineId: number;

      if (existing) {
        targetRoutineId = existing.id!;
        await db.runAsync(
          'UPDATE routines SET name = ?, description = ?, is_rest = 0 WHERE id = ?',
          [hero.name, hero.focus, targetRoutineId]
        );
        await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [targetRoutineId]);
      } else {
        const res = await db.runAsync(
          'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
          [hero.name, hero.focus, targetDayIndex]
        );
        targetRoutineId = res.lastInsertRowId;
      }

      const allExs = await db.getAllAsync<Exercise>('SELECT id, name FROM exercises');
      const nameMap = new Map<string, number>();
      allExs.forEach(e => nameMap.set(e.name.toLowerCase().trim(), e.id!));

      for (let i = 0; i < hero.exercises.length; i++) {
        const exName = hero.exercises[i].trim();
        let exId = nameMap.get(exName.toLowerCase());
        if (!exId) {
          const match = allExs.find(e => 
            exName.toLowerCase().includes(e.name.toLowerCase()) || 
            e.name.toLowerCase().includes(exName.toLowerCase())
          );
          if (match && match.id) {
            exId = match.id;
          } else {
            const insRes = await db.runAsync(
              'INSERT INTO exercises (name, primary_muscle, equipment, image_url, measure_type, instructions) VALUES (?, ?, ?, NULL, ?, ?)',
              [exName, 'All', 'Barbell', 'reps', '']
            );
            exId = insRes.lastInsertRowId;
          }
        }
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, 4, 10, 90)',
          [targetRoutineId, exId, i]
        );
      }

      await loadPlanData();
      setSelectedDay(targetDayIndex);
      globalSelectedDay = targetDayIndex;
      setMainTab('weekly');

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      const dayName = language === 'vi' ? DAYS_OF_WEEK[targetDayIndex] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][targetDayIndex];
      setToastTitle(language === 'vi' ? 'Đã áp dụng giáo án' : 'Program Applied');
      setToastSub(language === 'vi' ? `Đã thiết lập "${hero.name}" cho ${dayName}` : `Assigned "${hero.name}" to ${dayName}`);
      setToastVisible(true);
    } catch (e) {
      console.error('Failed to apply hero plan:', e);
    } finally {
      setLoading(false);
    }
  };

  // Start workout directly from Hero Plan
  const handleStartHeroNow = async (hero: typeof SUGGESTED_HERO_PLANS[0]) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setHeroActionPlan(null);
    try {
      const db = await getDatabase();
      const active = await getActiveWorkoutSession();
      if (active) {
        Alert.alert(
          language === 'vi' ? 'Đang có buổi tập diễn ra' : 'Active Workout In Progress',
          language === 'vi' 
            ? `Bạn đang có buổi tập "${active.name}" chưa hoàn thành. Bạn có muốn tiếp tục buổi tập đó không?`
            : `You have an unfinished session "${active.name}". Would you like to resume it?`,
          [
            { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
            { 
              text: language === 'vi' ? 'Tiếp tục tập' : 'Resume', 
              onPress: () => router.push({ pathname: '/active-workout', params: { sessionId: active.id!.toString() } })
            }
          ]
        );
        return;
      }

      // Check if temporary or existing routine exists
      let routine = await db.getFirstAsync<Routine>(
        'SELECT id FROM routines WHERE name = ? AND day_of_week = -1 LIMIT 1',
        [hero.name]
      );
      let routineId: number;

      if (routine && routine.id) {
        routineId = routine.id;
      } else {
        const res = await db.runAsync(
          'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, -1, 0)',
          [hero.name, hero.focus]
        );
        routineId = res.lastInsertRowId;

        const allExs = await db.getAllAsync<Exercise>('SELECT id, name FROM exercises');
        const nameMap = new Map<string, number>();
        allExs.forEach(e => nameMap.set(e.name.toLowerCase().trim(), e.id!));

        for (let i = 0; i < hero.exercises.length; i++) {
          const exName = hero.exercises[i].trim();
          let exId = nameMap.get(exName.toLowerCase());
          if (!exId) {
            const match = allExs.find(e => 
              exName.toLowerCase().includes(e.name.toLowerCase()) || 
              e.name.toLowerCase().includes(exName.toLowerCase())
            );
            if (match && match.id) {
              exId = match.id;
            } else {
              const insRes = await db.runAsync(
                'INSERT INTO exercises (name, primary_muscle, equipment, image_url, measure_type, instructions) VALUES (?, ?, ?, NULL, ?, ?)',
                [exName, 'All', 'Barbell', 'reps', '']
              );
              exId = insRes.lastInsertRowId;
            }
          }
          await db.runAsync(
            'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, 4, 10, 90)',
            [routineId, exId, i]
          );
        }
      }

      router.push({ pathname: '/active-workout', params: { routineId: routineId.toString() } });
    } catch (e) {
      console.error('Failed to start hero routine:', e);
    }
  };

  // Save Hero Plan into User's Reusable Templates Library
  const handleSaveHeroAsTemplate = async (hero: typeof SUGGESTED_HERO_PLANS[0]) => {
    setHeroActionPlan(null);
    setLoading(true);
    try {
      const db = await getDatabase();
      const res = await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, -1, 0)',
        [hero.name, hero.focus]
      );
      const newRoutineId = res.lastInsertRowId;

      const allExs = await db.getAllAsync<Exercise>('SELECT id, name FROM exercises');
      const nameMap = new Map<string, number>();
      allExs.forEach(e => nameMap.set(e.name.toLowerCase().trim(), e.id!));

      for (let i = 0; i < hero.exercises.length; i++) {
        const exName = hero.exercises[i].trim();
        let exId = nameMap.get(exName.toLowerCase());
        if (!exId) {
          const match = allExs.find(e => 
            exName.toLowerCase().includes(e.name.toLowerCase()) || 
            e.name.toLowerCase().includes(exName.toLowerCase())
          );
          if (match && match.id) {
            exId = match.id;
          } else {
            const insRes = await db.runAsync(
              'INSERT INTO exercises (name, primary_muscle, equipment, image_url, measure_type, instructions) VALUES (?, ?, ?, NULL, ?, ?)',
              [exName, 'All', 'Barbell', 'reps', '']
            );
            exId = insRes.lastInsertRowId;
          }
        }
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, 4, 10, 90)',
          [newRoutineId, exId, i]
        );
      }

      await loadPlanData();
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setToastTitle(language === 'vi' ? 'Đã lưu mẫu giáo án' : 'Template Saved');
      setToastSub(language === 'vi' ? `"${hero.name}" đã được thêm vào kho bài tập cá nhân` : `Added "${hero.name}" to your templates`);
      setToastVisible(true);
    } catch (e) {
      console.error('Failed to save hero template:', e);
    } finally {
      setLoading(false);
    }
  };

  // Save current day's routine into Template Library
  const handleSaveDayAsTemplate = async () => {
    if (!selectedRoutine || selectedExs.length === 0) {
      Alert.alert(language === 'vi' ? 'Thông báo' : 'Notice', language === 'vi' ? 'Ngày này chưa có bài tập nào để lưu thành mẫu.' : 'No exercises to save.');
      return;
    }
    setLoading(true);
    try {
      const db = await getDatabase();
      const tplName = `${selectedRoutine.name} (Mẫu)`;

      const res = await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, -1, 0)',
        [tplName, selectedRoutine.description || '']
      );
      const newTplId = res.lastInsertRowId;

      for (let i = 0; i < selectedExs.length; i++) {
        const ex = selectedExs[i];
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [newTplId, ex.exercise_id, i, ex.sets_target || 3, ex.reps_target || 10, ex.rest_seconds || 90]
        );
      }

      await loadPlanData();
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setToastTitle(language === 'vi' ? 'Đã lưu vào thư viện' : 'Saved to Library');
      setToastSub(language === 'vi' ? `Mẫu "${tplName}" đã sẵn sàng trong thư viện` : `Template "${tplName}" is now in your library`);
      setToastVisible(true);
    } catch (e) {
      console.error('Failed to save day as template:', e);
    } finally {
      setLoading(false);
    }
  };

  // Delete a template from library
  const handleDeleteTemplate = async (templateId: number) => {
    Alert.alert(
      language === 'vi' ? 'Xóa mẫu giáo án' : 'Delete Template',
      language === 'vi' ? 'Bạn có chắc chắn muốn xóa mẫu này khỏi thư viện?' : 'Are you sure you want to delete this template?',
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const db = await getDatabase();
              await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [templateId]);
              await db.runAsync('DELETE FROM routines WHERE id = ?', [templateId]);
              await loadPlanData();
            } catch (e) {
              console.error(e);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };
  
  // Exercise library and filtering states
  const [allLibraryExercises, setAllLibraryExercises] = useState<Exercise[]>([]);
  const [librarySearchQuery, setLibrarySearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(null);

  // Custom exercise creation modal states
  const [customExModalVisible, setCustomExModalVisible] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExMuscle, setCustomExMuscle] = useState('Chest');
  const [customExEquipment, setCustomExEquipment] = useState('Dumbbell');
  const [customExInstructions, setCustomExInstructions] = useState('');

  const handleOpenSwapModal = (ex: any) => {
    setSwapTargetExercise(ex);
    setSwapModalVisible(true);
  };

  const handleSelectSwapExercise = async (newEx: any) => {
    if (!swapTargetExercise) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE routine_exercises SET exercise_id = ? WHERE id = ?',
        [newEx.id, swapTargetExercise.id]
      );
      await loadPlanData();
    } catch (e) {
      console.error('Failed to swap exercise:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveExercise = (ex: any) => {
    setDeleteTargetExercise(ex);
    setDeleteConfirmVisible(true);
  };

  const handleRenameRoutine = async () => {
    if (!renameValue.trim() || !selectedRoutine) {
      setRenameModalVisible(false);
      return;
    }
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE routines SET name = ? WHERE id = ?',
        [renameValue.trim(), selectedRoutine.id!]
      );
      await loadPlanData();
      playWorkoutComplete().catch(() => {});
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setRenameModalVisible(false);
    } catch (e) {
      console.error('Failed to rename routine:', e);
    } finally {
      setLoading(false);
    }
  };


  const handleDeleteRoutine = async () => {
    if (!selectedRoutine) return;
    
    Alert.alert(
      language === 'vi' ? 'Xóa lịch tập' : 'Delete routine',
      language === 'vi' ? 'Bạn có chắc chắn muốn xóa tất cả bài tập trong ngày này và chuyển thành ngày nghỉ?' : 'Are you sure you want to delete all exercises for this day and set it as a rest day?',
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const db = await getDatabase();
              await db.withTransactionAsync(async () => {
                await db.runAsync("UPDATE routines SET is_rest = 1, name = 'Ngày Nghỉ Ngơi' WHERE id = ?", [selectedRoutine.id!]);
                await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [selectedRoutine.id!]);
              });
              await loadPlanData();
            } catch (e) {
              console.error(e);
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const loadPlanData = async () => {
    try {
      const db = await getDatabase();
      const allRoutines = await db.getAllAsync<Routine>('SELECT * FROM routines ORDER BY day_of_week ASC');
      
      const weekly = allRoutines.filter(r => r.day_of_week >= 0);
      const templates = allRoutines.filter(r => r.day_of_week === -1);
      
      setRoutines(weekly);
      setCustomTemplates(templates);

      // Load exercises for each routine
      const exerciseMap: typeof routineExercises = {};
      for (const r of allRoutines) {
        const exList = await db.getAllAsync<any>(
          `SELECT re.*, e.name as exercise_name, e.primary_muscle, e.equipment, e.difficulty 
           FROM routine_exercises re 
           JOIN exercises e ON re.exercise_id = e.id 
           WHERE re.routine_id = ? 
           ORDER BY re.order_index ASC`,
          [r.id || 0]
        );
        exerciseMap[r.id!] = exList;
      }
      setRoutineExercises(exerciseMap);


      // Check which workouts were completed in the current ISO week
      const recentCompleted = await db.getAllAsync<{ start_time: string }>(
        "SELECT start_time FROM workout_sessions WHERE status = 'completed' AND start_time >= datetime('now', '-7 days')"
      );

      const compDays = recentCompleted.map(session => {
        const date = new Date(session.start_time);
        const day = date.getDay(); // 0=Sun, 1=Mon...
        return day === 0 ? 6 : day - 1; // map to 0=Mon, 6=Sun
      });
      setCompletedDays(compDays);

      // Query all exercises for library
      const allEx = await db.getAllAsync<any>('SELECT * FROM exercises ORDER BY primary_muscle, name');
      setAllLibraryExercises(allEx);

      // Select today by default on first load if globalSelectedDay hasn't been set yet
      if (globalSelectedDay === -1) {
        const today = new Date().getDay();
        const todayIndex = today === 0 ? 6 : today - 1;
        setSelectedDay(todayIndex);
        globalSelectedDay = todayIndex;
      }

    } catch (e) {
      console.error(e);
    } finally {
      setDataReady(true);
      triggerContentAnimation();
      setLoading(false);
    }
  };

  const isFirstLoad = React.useRef(true);

  const lastFetchTimeRef = useRef(0);

  // Preload silently on mount (since Tabs uses lazy: false) to eliminate first-tap skeleton flash
  useEffect(() => {
    const timer = setTimeout(() => {
      if (lastFetchTimeRef.current === 0) {
        isFirstLoad.current = false;
        lastFetchTimeRef.current = Date.now();
        loadPlanData();
      }
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      const now = Date.now();
      const isInitial = isFirstLoad.current;
      if (isInitial) {
        isFirstLoad.current = false;
      } else if (now - lastFetchTimeRef.current < 3000) {
        return;
      }

      const delay = isInitial ? 0 : 220;
      const timer = setTimeout(() => {
        lastFetchTimeRef.current = Date.now();
        loadPlanData();
      }, delay);
      return () => clearTimeout(timer);
    }, [])
  );

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  const handleSelectAddExercises = async (exercises: any[]) => {
    if (!selectedRoutine) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      const startIdx = selectedExs.length;

      await db.withTransactionAsync(async () => {
        if (selectedRoutine.is_rest === 1) {
          const newName = selectedRoutine.day_of_week === -1 
            ? 'Mẫu Tập Tùy Chỉnh' 
            : `Lịch Tập ${DAYS_OF_WEEK[selectedRoutine.day_of_week]}`;
          
          await db.runAsync(
            'UPDATE routines SET is_rest = 0, name = ? WHERE id = ?',
            [newName, selectedRoutine.id!]
          );
        }

        for (let i = 0; i < exercises.length; i++) {
          await db.runAsync(
            'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
            [selectedRoutine.id!, exercises[i].id, startIdx + i, 3, 10, 90]
          );
        }
      });
      await loadPlanData();
      setToastTitle(language === 'vi' ? 'Đã thêm bài tập thành công' : 'Exercises added successfully');
      setToastSub(language === 'vi' ? 'Bài tập đã được lưu vào lịch tập của bạn.' : 'The exercises have been saved to your routine.');
      setToastVisible(true);
    } catch (e) {
      console.error('Failed to add exercises to routine:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editExercise) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE routine_exercises SET sets_target = ?, reps_target = ?, rest_seconds = ? WHERE id = ?',
        [parseInt(editSets, 10) || 3, parseInt(editReps, 10) || 10, parseInt(editRest, 10) || 90, editExercise.id]
      );
      await loadPlanData();
      setEditModalVisible(false);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRestDay = async () => {
    if (!selectedRoutine) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      const newIsRest = selectedRoutine.is_rest === 1 ? 0 : 1;
      const newName = newIsRest 
        ? 'Ngày Nghỉ Ngơi' 
        : (selectedRoutine.day_of_week === -1 ? 'Mẫu Tập Tùy Chỉnh' : `Lịch Tập ${DAYS_OF_WEEK[selectedRoutine.day_of_week]}`);
      
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE routines SET is_rest = ?, name = ? WHERE id = ?',
          [newIsRest, newName, selectedRoutine.id!]
        );
        if (newIsRest === 1) {
          await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [selectedRoutine.id!]);
        }
      });
      await loadPlanData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyRoutine = async (targetDayIdx: number) => {
    if (!selectedRoutine) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      const targetRoutine = routines.find(r => r.day_of_week === targetDayIdx);
      if (!targetRoutine) return;

      const currentExs = routineExercises[selectedRoutine.id!] || [];

      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "UPDATE routines SET is_rest = 0, name = ?, description = ? WHERE id = ?",
          [selectedRoutine.name, selectedRoutine.description || '', targetRoutine.id!]
        );

        await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [targetRoutine.id!]);

        for (let i = 0; i < currentExs.length; i++) {
          const ex = currentExs[i];
          await db.runAsync(
            'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
            [targetRoutine.id!, ex.exercise_id, ex.order_index, ex.sets_target, ex.reps_target, ex.rest_seconds]
          );
        }
      });

      await loadPlanData();
      setCopyModalVisible(false);
      Alert.alert(language === 'vi' ? 'Thành công' : 'Success', language === 'vi' ? 'Đã sao chép lịch tập thành công!' : 'Routine copied successfully!');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCustomExercise = async () => {
    if (!customExName.trim()) {
      Alert.alert(language === 'vi' ? 'Lỗi' : 'Error', language === 'vi' ? 'Vui lòng nhập tên bài tập' : 'Please enter exercise name');
      return;
    }
    setLoading(true);
    try {
      await createCustomExercise(
        customExName.trim(),
        customExMuscle,
        customExEquipment,
        'reps',
        customExInstructions.trim()
      );
      
      // Reload database & states
      await loadPlanData();
      
      // Reset form
      setCustomExName('');
      setCustomExInstructions('');
      setCustomExModalVisible(false);
      
      setToastTitle(language === 'vi' ? 'Thành công' : 'Success');
      setToastSub(language === 'vi' ? 'Đã tạo bài tập tùy chỉnh mới thành công.' : 'New custom exercise created successfully.');
      setToastVisible(true);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to create custom exercise');
    } finally {
      setLoading(false);
    }
  };

  const selectedRoutine = selectedDay === -1
    ? (customTemplates.find(t => t.id === selectedTemplateId) || customTemplates[0] || routines[0])
    : routines.find(r => r.day_of_week === selectedDay);
  const selectedExs = selectedRoutine ? routineExercises[selectedRoutine.id!] || [] : [];
  const isTodaySelected = selectedDay === getTodayIndex();
  const isSelectedRest = selectedRoutine?.is_rest === 1;

  const filteredExercises = React.useMemo(() => {
    const byFacet = allLibraryExercises.filter((ex) => {
      const muscleMatch = !selectedMuscle || ex.primary_muscle.toLowerCase() === selectedMuscle.toLowerCase();
      const equipmentMatch = !selectedEquipment || (ex.equipment && ex.equipment.toLowerCase() === selectedEquipment.toLowerCase());
      return muscleMatch && equipmentMatch;
    });
    return searchAndRankExercises(byFacet, librarySearchQuery);
  }, [allLibraryExercises, librarySearchQuery, selectedMuscle, selectedEquipment]);

  if (!dataReady) {
    return <AddRoutineSkeleton />;
  }

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>{t('plan.title')}</Text>
            <Text style={styles.headerSubtitle}>
              {mainTab === 'weekly' 
                ? (language === 'vi' ? 'Lịch tập phân bổ theo ngày trong tuần' : 'Weekly workout split & routines')
                : mainTab === 'templates'
                ? (language === 'vi' ? 'Bộ sưu tập giáo án chuyên sâu đề xuất' : 'Curated programs & suggested routines')
                : (language === 'vi' ? 'Tra cứu kỹ thuật hơn 1,000+ động tác chuẩn' : 'Directory of 1,000+ gym exercises')}
            </Text>
          </View>
        </View>

        {/* Unified 60fps Sliding Pill Navigation */}
        <SegmentedControl
          style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md }}
          value={mainTab}
          onChange={setMainTab}
          options={[
            { id: 'weekly', label: language === 'vi' ? 'Lịch Tuần' : 'Weekly' },
            { id: 'templates', label: language === 'vi' ? 'Đề Xuất' : 'Curated' },
            { id: 'exercises', label: language === 'vi' ? 'Thư Viện' : 'Exercises' },
          ]}
        />

        {/* Slim Vertical Pill Calendar Strip (T2 -> CN) */}
        {mainTab === 'weekly' && (
          <View style={styles.calendarStrip}>
              {DAYS_OF_WEEK.map((dayName, idx) => {
                const isSelected = selectedDay === idx;
                const isToday = getTodayIndex() === idx;
                const isCompleted = completedDays.includes(idx);
                const routine = routines.find(r => r.day_of_week === idx);
                const isRest = routine?.is_rest === 1;

                return (
                  <TouchableOpacity
                    key={dayName}
                    style={[
                      styles.calendarDay,
                      isSelected && styles.calendarDaySelected,
                    ]}
                    onPress={() => {
                      if (Platform.OS !== 'web') {
                        Haptics.selectionAsync().catch(() => {});
                      }
                      setSelectedDay(idx);
                      globalSelectedDay = idx;
                      setSelectedTemplateId(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dayNameText,
                        isSelected && styles.dayTextSelected,
                        isToday && !isSelected && styles.dayTextToday,
                      ]}
                    >
                      {dayName}
                    </Text>
                    
                    <View style={styles.statusDotContainer}>
                      {isCompleted ? (
                        <Check size={11} color={isSelected ? '#050506' : '#FFFFFF'} strokeWidth={3} />
                      ) : isRest ? (
                        <View style={[styles.restDot, isSelected && styles.restDotSelected]} />
                      ) : (
                        <Dumbbell size={10} color={isSelected ? '#050506' : '#71717A'} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
        )}

        {/* Animated main scroll content */}
        <Animated.View style={[{ flex: 1 }, animatedContentStyle]}>
          {mainTab === 'weekly' ? (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {selectedRoutine && (
                <CoreCard style={styles.detailCard}>
                  {/* Single Clean Header: Routine Name & ••• Menu Button */}
                  <View style={styles.cardHeaderCleanRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.routineTitleClean} numberOfLines={1}>
                        {selectedRoutine.name
                          ? translateRoutineName(selectedRoutine.name, language)
                          : (language === 'vi' ? `Buổi Tập ${DAYS_OF_WEEK[selectedDay]}` : `${DAYS_OF_WEEK[selectedDay]} Workout`)}
                      </Text>
                      {/* Single clean text summary line */}
                      {!isSelectedRest && (
                        <Text style={styles.routineSummaryLineClean}>
                          {selectedExs.length} {language === 'vi' ? 'bài tập' : 'exercises'} • {selectedExs.reduce((acc, ex) => acc + (ex.sets_target || 3), 0)} {language === 'vi' ? 'hiệp' : 'sets'} • ~{Math.max(15, selectedExs.length * 10)} phút • {selectedExs.length * 55 + 120} kcal
                        </Text>
                      )}
                    </View>

                    {/* Consolidated ••• Actions Menu Button */}
                    <TouchableOpacity
                      style={styles.moreActionsBtn}
                      onPress={() => {
                        if (Platform.OS !== 'web') {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        }
                        setDayActionsSheetVisible(true);
                      }}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      activeOpacity={0.7}
                    >
                      <MoreVertical size={18} color="#A1A1AA" />
                    </TouchableOpacity>
                  </View>

                  {/* Muscle Tags */}
                  {!isSelectedRest && (() => {
                    const uniqueMuscles = Array.from(new Set(selectedExs.map(ex => ex.primary_muscle)));
                    if (uniqueMuscles.length === 0) return null;
                    return (
                      <View style={styles.muscleChipsCleanContainer}>
                        {uniqueMuscles.map(m => (
                          <View key={m} style={styles.muscleChipClean}>
                            <Text style={styles.muscleChipCleanText}>{t(m) || m}</Text>
                          </View>
                        ))}
                      </View>
                    );
                  })()}

                  {/* Primary Action Button: Platinum White ▶ Bắt đầu buổi tập */}
                  {!isSelectedRest && selectedExs.length > 0 && (
                    <TouchableOpacity
                      style={styles.startWorkoutPillBtn}
                      onPress={() => {
                        if (Platform.OS !== 'web') {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                        }
                        router.push({
                          pathname: '/active-workout',
                          params: { routineId: selectedRoutine.id },
                        });
                      }}
                      activeOpacity={0.85}
                    >
                      <Play size={14} color="#09090B" fill="#09090B" style={{ marginRight: 8 }} />
                      <Text style={styles.startWorkoutPillBtnText}>
                        {language === 'vi' ? 'Bắt đầu buổi tập' : 'Start Workout'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {isSelectedRest ? (
                    <View style={styles.restMessage}>
                      <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 14 }}>
                        <Moon size={28} color="rgba(255, 255, 255, 0.35)" style={{ marginBottom: 10 }} />
                        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 4 }}>
                          {language === 'vi' ? 'Hôm nay là ngày nghỉ' : 'Today is a rest day'}
                        </Text>
                        <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center' }}>
                          {language === 'vi' ? 'Nghỉ ngơi và hồi phục cơ bắp tối ưu' : 'Rest and recover for your next session'}
                        </Text>
                      </View>
                      
                      <View style={styles.restActionsRow}>
                        <TouchableOpacity 
                           style={styles.addRoutineBtnOutline}
                           onPress={() => setAddExerciseModalVisible(true)}
                           activeOpacity={0.75}
                        >
                           <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                           <Text 
                             style={styles.addRoutineTextOutline} 
                             numberOfLines={1} 
                             adjustsFontSizeToFit 
                             minimumFontScale={0.75}
                           >
                             {t('plan.add_exercise_direct')}
                           </Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                           style={styles.addRoutineBtn}
                           onPress={() => router.push({ pathname: '/add-routine', params: { dayOfWeek: selectedDay.toString() } })}
                           activeOpacity={0.75}
                        >
                           <Plus size={14} color="#050505" strokeWidth={2.5} />
                           <Text 
                             style={styles.addRoutineText} 
                             numberOfLines={1} 
                             adjustsFontSizeToFit 
                             minimumFontScale={0.75}
                           >
                             {t('plan.design_routine')}
                           </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={{ marginTop: selectedExs.length > 0 ? Spacing.sm : 0 }}>
                      {/* Clean flat exercise rows separated by subtle line */}
                      {selectedExs.map((ex, idx) => (
                        <TouchableOpacity
                          key={ex.id || idx}
                          style={styles.cleanExRow}
                          onPress={() => setExerciseDetailId(ex.exercise_id)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.cleanExIndexBox}>
                            <Text style={styles.cleanExIndexText}>{idx + 1}</Text>
                          </View>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.cleanExName} numberOfLines={1}>
                              {translateExerciseName(ex.exercise_name, language) || t('workout.unnamed_exercise')}
                            </Text>
                            <Text style={styles.cleanExMeta}>
                              {t(ex.primary_muscle) || 'Muscle'} • {ex.sets_target || 3} hiệp × {ex.reps_target || 10} lần • Nghỉ {ex.rest_seconds || 90}s
                            </Text>
                          </View>
                          <ChevronRight size={16} color="#71717A" />
                        </TouchableOpacity>
                      ))}

                      {/* Add exercise inline button */}
                      <TouchableOpacity 
                        style={styles.addExerciseBtnClean}
                        onPress={() => setAddExerciseModalVisible(true)}
                        activeOpacity={0.7}
                      >
                        <Plus size={15} color="#A1A1AA" strokeWidth={2.5} style={{ marginRight: 6 }} />
                        <Text style={styles.addExerciseBtnCleanText}>{t('plan.add_exercise_direct')}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </CoreCard>
              )}
            </ScrollView>
          ) : mainTab === 'templates' ? (
            <ScrollView 
              contentContainerStyle={{ paddingBottom: 130 }} 
              showsVerticalScrollIndicator={false}
            >
              {/* Header Action Bar */}
              <View style={{ marginTop: 12, marginBottom: 12, paddingHorizontal: Spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#71717A', fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                  {language === 'vi' ? 'GỢI Ý TẬP LUYỆN' : 'CURATED PROGRAMS'}
                </Text>

                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 14,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderWidth: 1,
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                  }}
                  onPress={() => router.push('/new-plan')}
                  activeOpacity={0.75}
                >
                  <PencilLine size={13} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                    {language === 'vi' ? 'Thiết Kế Mới' : 'Custom Builder'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Horizontal Hero Card Carousel (Identical to Homepage Dimensions) */}
              {(() => {
                const snapToOffsets = SUGGESTED_HERO_PLANS.map((_, i) => i * (HERO_CARD_WIDTH + HERO_CARD_GAP));

                const handleCarouselScroll = (e: any) => {
                  const offsetX = e.nativeEvent.contentOffset.x;
                  const index = Math.round(offsetX / (HERO_CARD_WIDTH + HERO_CARD_GAP));
                  const clamped = Math.max(0, Math.min(index, SUGGESTED_HERO_PLANS.length - 1));
                  if (clamped !== selectedSuggestedIdx) {
                    setSelectedSuggestedIdx(clamped);
                    if (Platform.OS !== 'web') {
                      Haptics.selectionAsync().catch(() => {});
                    }
                  }
                };

                return (
                  <View>
                    <ScrollView
                      ref={suggestedScrollRef}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      snapToOffsets={snapToOffsets}
                      decelerationRate="fast"
                      scrollEventThrottle={16}
                      onScroll={handleCarouselScroll}
                      onMomentumScrollEnd={handleCarouselScroll}
                      contentContainerStyle={{
                        paddingHorizontal: HERO_CARD_SPACER,
                        paddingVertical: 10,
                        gap: HERO_CARD_GAP,
                      }}
                    >
                      {SUGGESTED_HERO_PLANS.map((hero, idx) => {
                        const isSelected = idx === selectedSuggestedIdx;

                        return (
                          <TouchableOpacity
                            key={hero.id}
                            activeOpacity={0.9}
                            onPress={() => {
                              setSelectedSuggestedIdx(idx);
                              suggestedScrollRef.current?.scrollTo({
                                x: idx * (HERO_CARD_WIDTH + HERO_CARD_GAP),
                                animated: true,
                              });
                              setHeroActionPlan(hero);
                            }}
                            style={{
                              width: HERO_CARD_WIDTH,
                              height: HERO_CARD_HEIGHT,
                              borderRadius: 28,
                              backgroundColor: '#0B0B0C',
                              borderWidth: 1,
                              borderColor: isSelected ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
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
                            {/* Background Image - Native 4:5 anchored at top so character stays clear above bottom text */}
                            <ExpoImage
                              source={getHeroImageByCategory(
                                detectRoutineCategory(hero.nameEn, hero.focusEn, false),
                                idx,
                                heroSeed
                              )}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                height: HERO_IMAGE_HEIGHT,
                              }}
                              contentFit="cover"
                              contentPosition="top"
                            />

                            {/* Seamless Dark Gradient - Blends 4:5 image bottom edge into solid #0B0B0C text zone */}
                            <LinearGradient
                              colors={['transparent', 'transparent', 'rgba(11, 11, 12, 0.55)', 'rgba(11, 11, 12, 0.96)', '#0B0B0C']}
                              locations={[0, 0.52, 0.72, 0.85, 1.0]}
                              style={StyleSheet.absoluteFill}
                            />

                            {/* Top Row: Tag badge on left & Duration on right matching Homepage */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <View style={{
                                backgroundColor: isSelected ? '#FFFFFF' : 'rgba(0, 0, 0, 0.55)',
                                borderRadius: 6,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderWidth: isSelected ? 0 : 0.5,
                                borderColor: 'rgba(255, 255, 255, 0.2)',
                              }}>
                                <Text style={{
                                  color: isSelected ? '#000000' : 'rgba(255, 255, 255, 0.85)',
                                  fontSize: 9,
                                  fontWeight: '900',
                                  letterSpacing: 0.8,
                                }}>
                                  {(language === 'vi' ? hero.tag : hero.tagEn).toUpperCase()}
                                </Text>
                              </View>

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
                                  {(language === 'vi' ? hero.duration : hero.durationEn).toUpperCase()}
                                </Text>
                              </View>
                            </View>

                            {/* Bottom Info Stack: Title, Specs, Subtitle & Interactive Pill matching Homepage */}
                            <View>
                              <Text
                                style={{
                                  color: '#FFFFFF',
                                  fontSize: 22,
                                  fontWeight: '900',
                                  textTransform: 'uppercase',
                                  letterSpacing: -0.4,
                                }}
                                numberOfLines={1}
                              >
                                {language === 'vi' ? hero.name : hero.nameEn}
                              </Text>

                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                                <Text style={{ color: '#A3A3A3', fontSize: 13, fontWeight: '700' }}>
                                  {hero.exCount} {language === 'vi' ? 'bài tập' : 'exercises'}
                                </Text>
                                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' }} />
                                <Text style={{ color: '#38BDF8', fontSize: 13, fontWeight: '700' }}>
                                  {language === 'vi' ? 'Tiêu chuẩn' : 'Standard'}
                                </Text>
                              </View>

                              <Text
                                style={{
                                  color: '#8E8E93',
                                  fontSize: 11.5,
                                  fontWeight: '600',
                                  marginTop: 6,
                                  lineHeight: 16,
                                }}
                                numberOfLines={2}
                              >
                                {language === 'vi' ? hero.focus : hero.focusEn}
                              </Text>

                              {/* Interactive Action Pill on Card */}
                              <View style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                backgroundColor: isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.14)',
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                                borderRadius: 20,
                                marginTop: 10,
                                alignSelf: 'flex-start',
                              }}>
                                <Play size={10} color={isSelected ? '#050506' : '#FFFFFF'} fill={isSelected ? '#050506' : '#FFFFFF'} />
                                <Text style={{
                                  color: isSelected ? '#050506' : '#FFFFFF',
                                  fontSize: 11,
                                  fontWeight: '800',
                                  letterSpacing: 0.3,
                                }}>
                                  {language === 'vi' ? 'Tập Ngay hoặc Lưu' : 'Train or Save'}
                                </Text>
                              </View>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    {/* Pagination Indicators */}
                    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 12, marginBottom: 18 }}>
                      {SUGGESTED_HERO_PLANS.map((_, i) => (
                        <TouchableOpacity
                          key={i}
                          onPress={() => {
                            setSelectedSuggestedIdx(i);
                            suggestedScrollRef.current?.scrollTo({
                              x: i * (HERO_CARD_WIDTH + HERO_CARD_GAP),
                              animated: true,
                            });
                          }}
                          style={{
                            width: i === selectedSuggestedIdx ? 22 : 6,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: i === selectedSuggestedIdx ? '#FFFFFF' : 'rgba(255, 255, 255, 0.2)',
                          }}
                        />
                      ))}
                    </View>
                  </View>
                );
              })()}

              {/* Detailed Exercises & Action Container - Synchronized in real time with swiping */}
              {(() => {
                const activeHero = SUGGESTED_HERO_PLANS[selectedSuggestedIdx] || SUGGESTED_HERO_PLANS[0];

                return (
                  <View style={{ paddingHorizontal: Spacing.md }}>
                    <Animated.View 
                      key={activeHero.id}
                      entering={FadeIn.duration(200)}
                      style={{
                        backgroundColor: '#111216',
                        borderRadius: 24,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.08)',
                        padding: 18,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', flexShrink: 1 }}>
                          {language === 'vi' ? 'DANH SÁCH BÀI TẬP' : 'EXERCISE LIST'}
                        </Text>
                        <Text style={{ color: '#38BDF8', fontSize: 12, fontWeight: '700', marginLeft: 12 }}>
                          {activeHero.exCount} {language === 'vi' ? 'bài' : 'exercises'}
                        </Text>
                      </View>

                      {/* Exercise Rows */}
                      <View style={{ gap: 8 }}>
                        {activeHero.exercises.map((exName, exIdx) => (
                          <View
                            key={exIdx}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              backgroundColor: 'rgba(255, 255, 255, 0.04)',
                              borderRadius: 14,
                              paddingVertical: 11,
                              paddingHorizontal: 12,
                              borderWidth: 1,
                              borderColor: 'rgba(255, 255, 255, 0.05)',
                            }}
                          >
                            <View style={{
                              width: 22,
                              height: 22,
                              borderRadius: 11,
                              backgroundColor: 'rgba(255, 255, 255, 0.08)',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginRight: 10,
                            }}>
                              <Text style={{ color: '#A1A1AA', fontSize: 11, fontWeight: '700' }}>
                                {exIdx + 1}
                              </Text>
                            </View>
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600', flex: 1 }} numberOfLines={1}>
                              {exName}
                            </Text>
                            <ChevronRight size={14} color="#71717A" />
                          </View>
                        ))}
                      </View>

                      {/* Action CTA Buttons */}
                      <View style={{ marginTop: 18, gap: 10 }}>
                        {/* Primary CTA: Bắt Đầu Tập Ngay */}
                        <TouchableOpacity
                          style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: 14,
                            height: 50,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.28,
                            shadowRadius: 8,
                            elevation: 5,
                          }}
                          onPress={() => handleStartHeroNow(activeHero)}
                          activeOpacity={0.85}
                        >
                          <Play size={17} color="#050506" fill="#050506" style={{ marginLeft: 2 }} />
                          <Text style={{ color: '#050506', fontSize: 14.5, fontWeight: '900', letterSpacing: -0.2 }}>
                            {language === 'vi' ? 'Bắt Đầu Tập Ngay' : 'Start Workout Now'}
                          </Text>
                        </TouchableOpacity>

                        {/* Secondary Actions Row: Lưu vào lịch tuần + Lưu mẫu riêng */}
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <TouchableOpacity
                            style={{
                              flex: 1,
                              backgroundColor: 'rgba(255, 255, 255, 0.08)',
                              borderRadius: 14,
                              height: 44,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              borderWidth: 1,
                              borderColor: 'rgba(255, 255, 255, 0.12)',
                            }}
                            onPress={() => setHeroToApply(activeHero)}
                            activeOpacity={0.8}
                          >
                            <Calendar size={14} color="#38BDF8" />
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                              {language === 'vi' ? 'Lưu Vào Lịch' : 'Assign to Split'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={{
                              flex: 1,
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              borderRadius: 14,
                              height: 44,
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              borderWidth: 1,
                              borderColor: 'rgba(255, 255, 255, 0.08)',
                            }}
                            onPress={() => handleSaveHeroAsTemplate(activeHero)}
                            activeOpacity={0.8}
                          >
                            <FolderPlus size={14} color="#A1A1AA" />
                            <Text style={{ color: '#A1A1AA', fontSize: 13, fontWeight: '700' }}>
                              {language === 'vi' ? 'Lưu Mẫu Riêng' : 'Save Template'}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                          style={{
                            backgroundColor: 'transparent',
                            borderRadius: 12,
                            height: 36,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            marginTop: 2,
                          }}
                          onPress={() => router.push('/new-plan')}
                          activeOpacity={0.7}
                        >
                          <PencilLine size={13} color="#71717A" />
                          <Text style={{ color: '#71717A', fontSize: 12, fontWeight: '600' }}>
                            {language === 'vi' ? 'Tùy biến giáo án này trong trình thiết kế' : 'Customize in Athletic Split Builder'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </Animated.View>
                  </View>
                );
              })()}
            </ScrollView>
          ) : (
            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => item.id!.toString()}
              ListHeaderComponent={
                <View style={{ paddingHorizontal: Spacing.md, paddingTop: Spacing.xs }}>
                  {/* 2. Exercise Library Section */}
                  <View style={{ marginTop: Spacing.xs, marginBottom: Spacing.sm }}>
                    <Text style={[styles.sectionTitle, { marginBottom: Spacing.sm, marginTop: 0 }]}>
                      {language === 'vi' ? 'THƯ VIỆN BÀI TẬP' : 'EXERCISE LIBRARY'}
                    </Text>

                    {/* Search input for exercise library */}
                    <View style={[styles.searchBar, { marginHorizontal: 0, marginBottom: Spacing.md }]}>
                      <Search size={18} color={Colors.textSecondary} style={styles.searchIcon} />
                      <TextInput
                        style={styles.searchInput}
                        value={librarySearchQuery}
                        onChangeText={setLibrarySearchQuery}
                        placeholder={language === 'vi' ? 'Tìm bài tập hoặc nhóm cơ...' : 'Search exercises...'}
                        placeholderTextColor={Colors.textTertiary}
                        clearButtonMode="while-editing"
                        autoCorrect={false}
                      />
                    </View>

                    {/* Muscle filters */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }} contentContainerStyle={{ gap: 8 }}>
                      <TouchableOpacity
                        style={[
                          { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)' },
                          selectedMuscle === null && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 }
                        ]}
                        onPress={() => setSelectedMuscle(null)}
                      >
                        <Text style={[{ color: '#8E8E93', fontSize: 13, fontWeight: '600' }, selectedMuscle === null && { color: '#050506', fontWeight: '800' }]}>
                          {language === 'vi' ? 'Tất cả cơ' : 'All Muscles'}
                        </Text>
                      </TouchableOpacity>
                      {['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Abs'].map(muscle => (
                        <TouchableOpacity
                          key={muscle}
                          style={[
                            { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)' },
                            selectedMuscle === muscle && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 }
                          ]}
                          onPress={() => setSelectedMuscle(muscle)}
                        >
                          <Text style={[{ color: '#8E8E93', fontSize: 13, fontWeight: '600' }, selectedMuscle === muscle && { color: '#050506', fontWeight: '800' }]}>
                            {t(muscle)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    {/* Equipment filters */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }} contentContainerStyle={{ gap: 8 }}>
                      <TouchableOpacity
                        style={[
                          { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)' },
                          selectedEquipment === null && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 }
                        ]}
                        onPress={() => setSelectedEquipment(null)}
                      >
                        <Text style={[{ color: '#8E8E93', fontSize: 13, fontWeight: '600' }, selectedEquipment === null && { color: '#050506', fontWeight: '800' }]}>
                          {language === 'vi' ? 'Tất cả thiết bị' : 'All Equipment'}
                        </Text>
                      </TouchableOpacity>
                      {['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Bands'].map(equip => (
                        <TouchableOpacity
                          key={equip}
                          style={[
                            { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)' },
                            selectedEquipment === equip && { backgroundColor: '#FFFFFF', shadowColor: '#FFFFFF', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 3 }
                          ]}
                          onPress={() => setSelectedEquipment(equip)}
                        >
                          <Text style={[{ color: '#8E8E93', fontSize: 13, fontWeight: '600' }, selectedEquipment === equip && { color: '#050506', fontWeight: '800' }]}>
                            {t(equip) || equip}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                </View>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    borderColor: 'rgba(255, 255, 255, 0.05)',
                    borderWidth: 1,
                    borderRadius: 12,
                    padding: Spacing.md,
                    marginBottom: Spacing.xs,
                    marginHorizontal: Spacing.md,
                  }}
                  onPress={() => setExerciseDetailId(item.id!)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: Spacing.sm }}>
                    {(() => {
                      const media = getExerciseMedia(item.image_url);
                      if (media) {
                        return (
                          <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: '#000000', overflow: 'hidden', marginRight: 12 }}>
                            <ExpoImage
                              source={media.image}
                              style={{ width: '100%', height: '100%' }}
                              contentFit="contain"
                            />
                          </View>
                        );
                      }
                      return (
                        <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: '#181818', overflow: 'hidden', marginRight: 12, justifyContent: 'center', alignItems: 'center' }}>
                          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' }}>
                            {item.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      );
                    })()}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: FontSize.md, fontWeight: '600' }} numberOfLines={1} ellipsizeMode="tail">
                        {translateExerciseName(item.name, language)}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: FontSize.xs, marginTop: 4 }} numberOfLines={1} ellipsizeMode="tail">
                        {t(item.primary_muscle)} • {item.equipment ? t(item.equipment) : (language === 'vi' ? 'Tự do' : 'None')}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={16} color={Colors.textTertiary} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <CoreCard style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)', borderColor: 'rgba(255, 255, 255, 0.05)', padding: Spacing.lg, alignItems: 'center', marginHorizontal: Spacing.md }}>
                  <Text style={{ color: '#8E8E93', fontSize: FontSize.sm }}>
                    {language === 'vi' ? 'Không tìm thấy bài tập nào khớp bộ lọc.' : 'No exercises match your filters.'}
                  </Text>
                </CoreCard>
              }
              contentContainerStyle={{ paddingBottom: Spacing.xxl + 40 }}
              showsVerticalScrollIndicator={false}
              initialNumToRender={15}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={true}
            />
          )}
        </Animated.View>
      </SafeAreaView>

      <SwapExerciseSheet
        visible={swapModalVisible}
        onClose={() => setSwapModalVisible(false)}
        currentExercise={swapTargetExercise}
        onSelectExercise={handleSelectSwapExercise}
        language={language}
      />

      <AddExerciseSheet
        visible={addExerciseModalVisible}
        onClose={() => setAddExerciseModalVisible(false)}
        onSelectExercises={handleSelectAddExercises}
        language={language}
      />

      {/* Quick Sets/Reps Editor Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => Keyboard.dismiss()}
          />
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sửa Chỉ Số Bài Tập</Text>
            {editExercise && (
              <Text style={styles.modalSub}>{editExercise.exercise_name}</Text>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Số Hiệp (Sets)</Text>
              <TextInput
                style={styles.textInput}
                value={editSets}
                onChangeText={setEditSets}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Số Lần (Reps)</Text>
              <TextInput
                style={styles.textInput}
                value={editReps}
                onChangeText={setEditReps}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Nghỉ (Giây)</Text>
              <TextInput
                style={styles.textInput}
                value={editRest}
                onChangeText={setEditRest}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={handleSaveEdit}
              >
                <Text style={styles.modalBtnTextPrimary}>Lưu Lại</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalBtnTextSecondary}>Hủy</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Copy Routine Selection Modal */}
      <Modal
        visible={copyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCopyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sao Chép Lịch Tập</Text>
            <Text style={styles.modalSub}>Chọn ngày đích để sao chép lịch tập này sang:</Text>

            <ScrollView style={{ maxHeight: 250, marginVertical: Spacing.md }}>
              {DAYS_OF_WEEK.map((dayName, idx) => {
                if (selectedRoutine?.day_of_week === idx) return null;
                const r = routines.find(item => item.day_of_week === idx);
                
                return (
                  <TouchableOpacity
                    key={dayName}
                    style={styles.copyDayRow}
                    onPress={() => handleCopyRoutine(idx)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.copyDayText}>{dayName}: {r?.name || 'Ngày nghỉ'}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalBtn, styles.modalBtnSecondary, { width: '100%' }]}
              onPress={() => setCopyModalVisible(false)}
            >
              <Text style={styles.modalBtnTextSecondary}>Hủy</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Sheet */}
      <Modal
        visible={deleteConfirmVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDeleteConfirmVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.dismissArea} 
            activeOpacity={1} 
            onPress={() => setDeleteConfirmVisible(false)} 
          />
          <View style={styles.confirmSheetContent}>
            <Text style={styles.confirmSheetTitle}>
              {language === 'vi' ? 'Xóa Bài Tập?' : 'Remove Exercise?'}
            </Text>
            <Text style={styles.confirmSheetSub}>
              {language === 'vi' 
                ? `Bạn có chắc chắn muốn xóa bài tập "${translateExerciseName(deleteTargetExercise?.exercise_name, language)}" khỏi lịch tập này?` 
                : `Are you sure you want to remove "${deleteTargetExercise?.exercise_name}" from this routine?`
              }
            </Text>
            <View style={styles.confirmSheetActions}>
              <TouchableOpacity
                style={[styles.confirmSheetBtn, styles.confirmSheetBtnCancel]}
                onPress={() => setDeleteConfirmVisible(false)}
                activeOpacity={0.7}
              >
                <Text style={styles.confirmSheetBtnTextCancel}>
                  {language === 'vi' ? 'Hủy' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmSheetBtn, styles.confirmSheetBtnDelete]}
                onPress={async () => {
                  if (!deleteTargetExercise) return;
                  setDeleteConfirmVisible(false);
                  setLoading(true);
                  try {
                    const db = await getDatabase();
                    await db.withTransactionAsync(async () => {
                      await db.runAsync('DELETE FROM routine_exercises WHERE id = ?', [deleteTargetExercise.id]);
                      await db.runAsync(
                        'UPDATE routine_exercises SET order_index = order_index - 1 WHERE routine_id = ? AND order_index > ?',
                        [deleteTargetExercise.routine_id, deleteTargetExercise.order_index]
                      );
                    });
                    await loadPlanData();
                  } catch (e) {
                    console.error('Failed to remove exercise:', e);
                  } finally {
                    setLoading(false);
                  }
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.confirmSheetBtnTextDelete}>
                  {language === 'vi' ? 'Xóa' : 'Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <ExerciseDetailSheet
        visible={exerciseDetailId !== null}
        exerciseId={exerciseDetailId}
        onClose={() => setExerciseDetailId(null)}
        language={language}
      />

      <SuccessToast
        visible={toastVisible}
        title={toastTitle}
        subtitle={toastSub}
        onHide={() => setToastVisible(false)}
      />

      {/* Custom Exercise Creation Modal */}
      <Modal
        visible={customExModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomExModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => Keyboard.dismiss()}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {language === 'vi' ? 'Tự Tạo Bài Tập' : 'Create Custom Exercise'}
              </Text>
              <TouchableOpacity onPress={() => setCustomExModalVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: 380 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              <View style={{ gap: Spacing.md, paddingTop: Spacing.xs }}>
                {/* Name */}
                <View>
                  <Text style={{ color: '#A3A3A3', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>
                    {language === 'vi' ? 'TÊN BÀI TẬP' : 'EXERCISE NAME'}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    value={customExName}
                    onChangeText={setCustomExName}
                    placeholder={language === 'vi' ? 'Ví dụ: Đẩy ngực Smith...' : 'e.g., Smith Bench Press...'}
                    placeholderTextColor={Colors.textTertiary}
                    autoCorrect={false}
                  />
                </View>

                {/* Muscle Selector */}
                <View>
                  <Text style={{ color: '#A3A3A3', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>
                    {language === 'vi' ? 'NHÓM CƠ CHÍNH' : 'PRIMARY MUSCLE'}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Abs'].map(m => {
                      const isSel = customExMuscle === m;
                      return (
                        <TouchableOpacity
                          key={m}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: isSel ? '#FFFFFF' : 'rgba(255,255,255,0.05)',
                          }}
                          onPress={() => setCustomExMuscle(m)}
                        >
                          <Text style={{ color: isSel ? '#050505' : '#888888', fontSize: 11, fontWeight: '600' }}>
                            {t(m)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Equipment Selector */}
                <View>
                  <Text style={{ color: '#A3A3A3', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>
                    {language === 'vi' ? 'THIẾT BỊ' : 'EQUIPMENT'}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell'].map(eq => {
                      const isSel = customExEquipment === eq;
                      return (
                        <TouchableOpacity
                          key={eq}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: isSel ? Colors.gold : 'rgba(255,255,255,0.05)',
                          }}
                          onPress={() => setCustomExEquipment(eq)}
                        >
                          <Text style={{ color: isSel ? '#050505' : '#888888', fontSize: 11, fontWeight: '600' }}>
                            {t(eq) || eq}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Instructions */}
                <View>
                  <Text style={{ color: '#A3A3A3', fontSize: 11, fontWeight: '600', marginBottom: 6 }}>
                    {language === 'vi' ? 'HƯỚNG DẪN KỸ THUẬT (TÙY CHỌN)' : 'INSTRUCTIONS (OPTIONAL)'}
                  </Text>
                  <TextInput
                    style={[styles.textInput, { height: 70, textAlignVertical: 'top', paddingTop: 8 }]}
                    value={customExInstructions}
                    onChangeText={setCustomExInstructions}
                    placeholder={language === 'vi' ? 'Nhập mô tả thực hiện động tác...' : 'Enter exercise description...'}
                    placeholderTextColor={Colors.textTertiary}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={[styles.modalActions, { marginTop: Spacing.lg }]}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setCustomExModalVisible(false)}
              >
                <Text style={styles.modalBtnTextSecondary}>
                  {language === 'vi' ? 'Hủy' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary, { backgroundColor: '#5E92F3' }]}
                onPress={handleSaveCustomExercise}
              >
                <Text style={[styles.modalBtnTextPrimary, { color: '#FFFFFF' }]}>
                  {language === 'vi' ? 'Tạo ngay' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* 1. Template Picker Sheet (Choose a saved template to apply to selectedDay) */}
      <Modal
        visible={templatePickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTemplatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.templatePickerSheet}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>
                {language === 'vi' ? `Chọn Mẫu Cho ${DAYS_OF_WEEK[selectedDay]}` : `Select Template for ${DAYS_OF_WEEK[selectedDay]}`}
              </Text>
              <TouchableOpacity onPress={() => setTemplatePickerVisible(false)} style={{ padding: 4 }}>
                <X size={20} color="#8E8E93" />
              </TouchableOpacity>
            </View>
            <Text style={{ color: '#8E8E93', fontSize: 13, marginBottom: 16 }}>
              {language === 'vi'
                ? 'Các bài tập của ngày này sẽ được cập nhật theo mẫu bạn chọn.'
                : 'This day’s routine will be replaced by the chosen template.'}
            </Text>

            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {customTemplates.length === 0 ? (
                <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                  <FolderOpen size={32} color="rgba(255,255,255,0.2)" style={{ marginBottom: 10 }} />
                  <Text style={{ color: '#8E8E93', fontSize: 13, textAlign: 'center', marginBottom: 14 }}>
                    {language === 'vi' ? 'Bạn chưa có mẫu nào trong thư viện.' : 'No templates found in library.'}
                  </Text>
                  <TouchableOpacity
                    style={{
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 12,
                      backgroundColor: '#FFFFFF',
                    }}
                    onPress={() => {
                      setTemplatePickerVisible(false);
                      router.push({ pathname: '/add-routine', params: { dayOfWeek: '-1' } });
                    }}
                  >
                    <Text style={{ color: '#050506', fontSize: 13, fontWeight: '800' }}>
                      {language === 'vi' ? '+ Tạo Mẫu Mới Ngay' : '+ Create New Template'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                customTemplates.map(tpl => {
                  const exs = routineExercises[tpl.id!] || [];
                  return (
                    <TouchableOpacity
                      key={tpl.id}
                      style={styles.templatePickRow}
                      onPress={() => handleApplyTemplateToDay(tpl.id!, selectedDay)}
                      activeOpacity={0.7}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.templatePickTitle}>{tpl.name}</Text>
                        <Text style={styles.templatePickSub} numberOfLines={1}>
                          {exs.length} {language === 'vi' ? 'bài tập' : 'exercises'} • {tpl.description || (language === 'vi' ? 'Tùy chỉnh' : 'Custom')}
                        </Text>
                      </View>
                      <ChevronRight size={18} color="#8E8E93" />
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {customTemplates.length > 0 && (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: 'rgba(255,255,255,0.06)',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.1)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onPress={() => {
                    setTemplatePickerVisible(false);
                    router.push({ pathname: '/add-routine', params: { dayOfWeek: '-1' } });
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                    {language === 'vi' ? '+ Tạo Mẫu Mới' : '+ New Template'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 6,
                  }}
                  onPress={() => {
                    setTemplatePickerVisible(false);
                    router.push('/new-plan');
                  }}
                >
                  <PencilLine size={15} color="#050506" />
                  <Text style={{ color: '#050506', fontSize: 13, fontWeight: '800' }}>
                    {language === 'vi' ? 'Thiết Kế Mới' : 'Custom Builder'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Day Actions Menu Sheet (••• menu on Schedule Card) */}
      <Modal
        visible={dayActionsSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDayActionsSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDayActionsSheetVisible(false)}
        >
          <View style={[styles.modalContent, { backgroundColor: '#0D0E12', borderColor: 'rgba(255,255,255,0.08)' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>
                {language === 'vi' ? `Tùy Chọn Lịch Tập (${DAYS_OF_WEEK[selectedDay]})` : `Schedule Options (${DAYS_OF_WEEK[selectedDay]})`}
              </Text>
              <TouchableOpacity onPress={() => setDayActionsSheetVisible(false)} style={{ padding: 4 }}>
                <X size={18} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              {/* Toggle rest day */}
              <TouchableOpacity
                style={styles.actionSheetOption}
                onPress={() => {
                  setDayActionsSheetVisible(false);
                  handleToggleRestDay();
                }}
              >
                {isSelectedRest ? <Dumbbell size={18} color="#FFFFFF" /> : <Moon size={18} color="#FFFFFF" />}
                <Text style={styles.actionSheetOptionText}>
                  {isSelectedRest ? (language === 'vi' ? 'Thiết lập thành ngày tập' : 'Set as workout day') : (language === 'vi' ? 'Đặt làm ngày nghỉ ngơi' : 'Set as rest day')}
                </Text>
              </TouchableOpacity>

              {/* Apply template from library */}
              <TouchableOpacity
                style={styles.actionSheetOption}
                onPress={() => {
                  setDayActionsSheetVisible(false);
                  setTemplatePickerVisible(true);
                }}
              >
                <FolderOpen size={18} color="#38BDF8" />
                <Text style={styles.actionSheetOptionText}>
                  {language === 'vi' ? 'Chọn giáo án từ thư viện' : 'Choose from template library'}
                </Text>
              </TouchableOpacity>

              {/* Save as template */}
              {!isSelectedRest && selectedExs.length > 0 && (
                <TouchableOpacity
                  style={styles.actionSheetOption}
                  onPress={() => {
                    setDayActionsSheetVisible(false);
                    handleSaveDayAsTemplate();
                  }}
                >
                  <BookmarkPlus size={18} color="#FFFFFF" />
                  <Text style={styles.actionSheetOptionText}>
                    {language === 'vi' ? 'Lưu ngày này thành mẫu giáo án' : 'Save day as routine template'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Rename routine */}
              <TouchableOpacity
                style={styles.actionSheetOption}
                onPress={() => {
                  const currentName = selectedRoutine?.name || '';
                  setDayActionsSheetVisible(false);
                  setRenameValue(currentName);
                  setTimeout(() => {
                    setRenameModalVisible(true);
                  }, 260);
                }}
              >
                <PencilLine size={18} color="#A1A1AA" />
                <Text style={styles.actionSheetOptionText}>
                  {language === 'vi' ? 'Đổi tên buổi tập' : 'Rename routine'}
                </Text>
              </TouchableOpacity>

              {/* Copy routine */}
              {!isSelectedRest && (
                <TouchableOpacity
                  style={styles.actionSheetOption}
                  onPress={() => {
                    setDayActionsSheetVisible(false);
                    setTimeout(() => {
                      setCopyModalVisible(true);
                    }, 260);
                  }}
                >
                  <Copy size={18} color="#A1A1AA" />
                  <Text style={styles.actionSheetOptionText}>
                    {language === 'vi' ? 'Sao chép sang thứ khác' : 'Copy routine to another day'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Rename Routine Modal */}
      <Modal
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setRenameModalVisible(false)}
          />
          <View style={[styles.modalContent, { backgroundColor: '#111216', borderColor: 'rgba(255,255,255,0.10)', borderCurve: 'continuous' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: -0.2 }}>
                {language === 'vi' ? 'Đổi tên buổi tập' : 'Rename Routine'}
              </Text>
              <TouchableOpacity onPress={() => setRenameModalVisible(false)} style={{ padding: 4 }}>
                <X size={18} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={{
                backgroundColor: '#0A0B0E',
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.12)',
                borderRadius: 14,
                borderCurve: 'continuous',
                color: '#FFFFFF',
                fontSize: 15,
                fontWeight: '600',
                paddingHorizontal: 14,
                paddingVertical: 13,
                marginBottom: 16,
              }}
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder={language === 'vi' ? 'VD: Đẩy (Ngực - Vai - Tay sau)' : 'e.g. Push Day'}
              placeholderTextColor="rgba(255,255,255,0.32)"
              autoFocus
              maxLength={48}
              returnKeyType="done"
              onSubmitEditing={handleRenameRoutine}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 14,
                  borderCurve: 'continuous',
                  backgroundColor: 'rgba(255,255,255,0.06)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.08)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => setRenameModalVisible(false)}
                activeOpacity={0.75}
              >
                <Text style={{ color: '#A1A1AA', fontSize: 14, fontWeight: '700' }}>
                  {language === 'vi' ? 'Hủy' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 14,
                  borderCurve: 'continuous',
                  backgroundColor: renameValue.trim() ? '#FFFFFF' : 'rgba(255,255,255,0.2)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                disabled={!renameValue.trim()}
                onPress={handleRenameRoutine}
                activeOpacity={0.85}
              >
                <Text style={{ color: '#050506', fontSize: 14, fontWeight: '800' }}>
                  {language === 'vi' ? 'Lưu tên' : 'Save'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Template Actions Menu Sheet (••• menu on Saved Routine Template card) */}
      <Modal
        visible={templateActionsSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTemplateActionsSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setTemplateActionsSheetVisible(false)}
        >
          <View style={[styles.modalContent, { backgroundColor: '#0D0E12', borderColor: 'rgba(255,255,255,0.08)' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>
                {activeTemplateForAction?.name || (language === 'vi' ? 'Mẫu giáo án' : 'Routine Template')}
              </Text>
              <TouchableOpacity onPress={() => setTemplateActionsSheetVisible(false)} style={{ padding: 4 }}>
                <X size={18} color="#8E8E93" />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              {/* Apply to weekly schedule */}
              <TouchableOpacity
                style={styles.actionSheetOption}
                onPress={() => {
                  setTemplateActionsSheetVisible(false);
                  if (activeTemplateForAction) {
                    setTemplateToApply(activeTemplateForAction);
                  }
                }}
              >
                <Calendar size={18} color="#38BDF8" />
                <Text style={styles.actionSheetOptionText}>
                  {language === 'vi' ? 'Áp dụng vào lịch tuần...' : 'Apply to weekly schedule...'}
                </Text>
              </TouchableOpacity>

              {/* Edit routine */}
              <TouchableOpacity
                style={styles.actionSheetOption}
                onPress={() => {
                  setTemplateActionsSheetVisible(false);
                  if (activeTemplateForAction) {
                    router.push({ pathname: '/add-routine', params: { routineId: activeTemplateForAction.id!.toString() } });
                  }
                }}
              >
                <PencilLine size={18} color="#FFFFFF" />
                <Text style={styles.actionSheetOptionText}>
                  {language === 'vi' ? 'Chỉnh sửa danh sách bài tập' : 'Edit exercises'}
                </Text>
              </TouchableOpacity>

              {/* Delete routine */}
              <TouchableOpacity
                style={[styles.actionSheetOption, { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', marginTop: 4, paddingTop: 12 }]}
                onPress={() => {
                  setTemplateActionsSheetVisible(false);
                  if (activeTemplateForAction) {
                    handleDeleteTemplate(activeTemplateForAction.id!);
                  }
                }}
              >
                <Trash2 size={18} color="#FF453A" />
                <Text style={[styles.actionSheetOptionText, { color: '#FF453A' }]}>
                  {language === 'vi' ? 'Xóa mẫu giáo án này' : 'Delete template'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 2. Day Picker Modal (Assign templateToApply or heroToApply to chosen day) */}
      <Modal
        visible={templateToApply !== null || heroToApply !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setTemplateToApply(null);
          setHeroToApply(null);
        }}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'flex-end' }}
          activeOpacity={1}
          onPress={() => {
            setTemplateToApply(null);
            setHeroToApply(null);
          }}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={{
              backgroundColor: '#0E1015',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.1)',
              paddingTop: 12,
              paddingHorizontal: 20,
              paddingBottom: Platform.OS === 'ios' ? 38 : 24,
              width: '100%',
              maxHeight: '85%',
            }}
          >
            {/* Grabber indicator */}
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: 'rgba(255, 255, 255, 0.25)',
                alignSelf: 'center',
                marginBottom: 16,
              }}
            />

            {/* Header with Title & Close Button */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: -0.3 }}>
                  {language === 'vi' ? 'Chọn Ngày Áp Dụng' : 'Assign to Day'}
                </Text>
                <Text style={{ color: '#8E8E93', fontSize: 12.5, marginTop: 2 }}>
                  {language === 'vi' ? 'Giáo án sẽ được gán vào lịch tuần của bạn' : 'The workout split will be applied to this day'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  setTemplateToApply(null);
                  setHeroToApply(null);
                }}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} color="#A1A1AA" />
              </TouchableOpacity>
            </View>

            {/* Routine Name Tag */}
            {(templateToApply || heroToApply) && (
              <View style={{
                alignSelf: 'flex-start',
                backgroundColor: 'rgba(56, 189, 248, 0.1)',
                borderWidth: 1,
                borderColor: 'rgba(56, 189, 248, 0.25)',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 5,
                marginTop: 12,
                marginBottom: 14,
              }}>
                <Text style={{ color: '#38BDF8', fontSize: 12, fontWeight: '700' }}>
                  {templateToApply?.name || heroToApply?.name}
                </Text>
              </View>
            )}

            {/* Weekday List */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
              {[
                { name: language === 'vi' ? 'Thứ Hai' : 'Monday', short: 'T2', enShort: 'Mon', idx: 0 },
                { name: language === 'vi' ? 'Thứ Ba' : 'Tuesday', short: 'T3', enShort: 'Tue', idx: 1 },
                { name: language === 'vi' ? 'Thứ Tư' : 'Wednesday', short: 'T4', enShort: 'Wed', idx: 2 },
                { name: language === 'vi' ? 'Thứ Năm' : 'Thursday', short: 'T5', enShort: 'Thu', idx: 3 },
                { name: language === 'vi' ? 'Thứ Sáu' : 'Friday', short: 'T6', enShort: 'Fri', idx: 4 },
                { name: language === 'vi' ? 'Thứ Bảy' : 'Saturday', short: 'T7', enShort: 'Sat', idx: 5 },
                { name: language === 'vi' ? 'Chủ Nhật' : 'Sunday', short: 'CN', enShort: 'Sun', idx: 6 },
              ].map(d => {
                const currentRoutine = routines.find(r => r.day_of_week === d.idx);
                const isRest = !currentRoutine || currentRoutine.is_rest === 1;

                return (
                  <TouchableOpacity
                    key={d.idx}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      borderRadius: 14,
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 255, 255, 0.06)',
                    }}
                    onPress={() => {
                      if (heroToApply) {
                        handleApplyHeroToDay(heroToApply, d.idx);
                      } else if (templateToApply) {
                        handleApplyTemplateToDay(templateToApply.id!, d.idx);
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
                          {language === 'vi' ? d.short : d.enShort}
                        </Text>
                      </View>
                      <View>
                        <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                          {d.name}
                        </Text>
                        <Text style={{ color: '#71717A', fontSize: 11.5, marginTop: 2 }}>
                          {isRest
                            ? (language === 'vi' ? 'Ngày nghỉ' : 'Rest day')
                            : (language === 'vi' ? `Hiện tại: ${currentRoutine.name}` : `Current: ${currentRoutine.name}`)}
                        </Text>
                      </View>
                    </View>

                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                    }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                        {language === 'vi' ? 'Chọn' : 'Select'}
                      </Text>
                      <ChevronRight size={13} color="#FFFFFF" />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* 3. Hero Plan Action Sheet Modal (Bấm vào ảnh lịch tập để chọn Tập hoặc Lưu) */}
      <Modal
        visible={heroActionPlan !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setHeroActionPlan(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'flex-end' }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setHeroActionPlan(null)} />
          
          <Animated.View
            entering={SlideInDown.springify().damping(28).stiffness(320).mass(0.6)}
            style={{
              backgroundColor: '#111216',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.1)',
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: Platform.OS === 'ios' ? 38 : 24,
            }}
          >
            {/* Grabber */}
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: 'rgba(255, 255, 255, 0.25)',
                alignSelf: 'center',
                marginBottom: 16,
              }}
            />

            {heroActionPlan && (
              <>
                {/* Header Info */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 }}>
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Text style={{ color: '#38BDF8', fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' }}>
                        {(language === 'vi' ? heroActionPlan.tag : heroActionPlan.tagEn)}
                      </Text>
                      <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.3)' }} />
                      <Text style={{ color: '#A1A1AA', fontSize: 11, fontWeight: '600' }}>
                        {heroActionPlan.duration}
                      </Text>
                    </View>
                    <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '900', textTransform: 'uppercase' }} numberOfLines={1}>
                      {language === 'vi' ? heroActionPlan.name : heroActionPlan.nameEn}
                    </Text>
                    <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '500', marginTop: 2 }}>
                      {heroActionPlan.exCount} {language === 'vi' ? 'bài tập khoa học' : 'curated exercises'} • {language === 'vi' ? heroActionPlan.focus : heroActionPlan.focusEn}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setHeroActionPlan(null)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <X size={16} color="#A1A1AA" />
                  </TouchableOpacity>
                </View>

                {/* Actions Stack */}
                <View style={{ gap: 10 }}>
                  {/* Option 1: Bắt đầu tập ngay */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.28,
                      shadowRadius: 8,
                      elevation: 5,
                    }}
                    onPress={() => handleStartHeroNow(heroActionPlan)}
                    activeOpacity={0.85}
                  >
                    <View style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: '#050506',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Play size={20} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 2 }} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#050506', fontSize: 15.5, fontWeight: '900' }}>
                        {language === 'vi' ? 'Bắt Đầu Tập Ngay' : 'Start Workout Now'}
                      </Text>
                      <Text style={{ color: '#52525B', fontSize: 12, fontWeight: '600', marginTop: 1 }}>
                        {language === 'vi' ? 'Khởi tạo buổi tập và theo dõi từng hiệp ngay' : 'Launch session with progressive logging'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color="#050506" />
                  </TouchableOpacity>

                  {/* Option 2: Lưu vào lịch tuần */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      borderRadius: 16,
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 255, 255, 0.1)',
                    }}
                    onPress={() => {
                      const hero = heroActionPlan;
                      setHeroActionPlan(null);
                      setTimeout(() => setHeroToApply(hero), 200);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: 'rgba(56, 189, 248, 0.15)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Calendar size={20} color="#38BDF8" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                        {language === 'vi' ? 'Lưu Vào Lịch Tuần' : 'Assign to Weekly Split'}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '500', marginTop: 1 }}>
                        {language === 'vi' ? 'Gán cho thứ Hai, thứ Ba... trong tuần' : 'Set as routine for specific weekday'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color="#71717A" />
                  </TouchableOpacity>

                  {/* Option 3: Lưu thành giáo án mẫu riêng */}
                  <TouchableOpacity
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                      borderRadius: 16,
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 14,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 255, 255, 0.06)',
                    }}
                    onPress={() => handleSaveHeroAsTemplate(heroActionPlan)}
                    activeOpacity={0.8}
                  >
                    <View style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <FolderPlus size={20} color="#A1A1AA" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                        {language === 'vi' ? 'Lưu Vào Kho Mẫu Riêng' : 'Save as Custom Template'}
                      </Text>
                      <Text style={{ color: '#8E8E93', fontSize: 12, fontWeight: '500', marginTop: 1 }}>
                        {language === 'vi' ? 'Lưu lại để sử dụng bất cứ lúc nào' : 'Store in your reusable workout templates'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color="#71717A" />
                  </TouchableOpacity>
                </View>
              </>
            )}
          </Animated.View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  calendarStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  calendarDay: {
    flex: 1,
    height: 58,
    marginHorizontal: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  calendarDaySelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.03 }],
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 8,
  },
  calendarDayToday: {
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  dayNameText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  dayTextSelected: {
    color: '#050506',
    fontWeight: '800',
  },
  dayTextToday: {
    color: '#FFFFFF',
  },
  statusDotContainer: {
    height: 14,
    marginTop: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  restDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.textTertiary,
  },
  restDotSelected: {
    backgroundColor: '#050505',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 132, // nav height
  },
  detailCard: {
    padding: 22,
    backgroundColor: '#141416',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  igniteHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  igniteDayBadgeBlock: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  igniteDayLabel: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  igniteDayNumber: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 36,
  },
  igniteMetricsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  igniteMetricPill: {
    backgroundColor: '#1C1C20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
  },
  igniteMetricValue: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
  },
  igniteStatusBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
  },
  igniteStatusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  igniteTodayStatusBadge: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  igniteTodayStatusText: {
    color: '#000000',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    backgroundColor: '#181818',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  badgeText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1,
  },
  todayBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todayBadgeText: {
    color: Colors.gold,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  routineName: {
    color: Colors.text,
    fontSize: FontSize.xl + 2,
    fontWeight: FontWeight.heavy,
    marginTop: Spacing.sm,
  },
  routineDesc: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
    lineHeight: 18,
  },
  restMessage: {
    alignItems: 'center',
    paddingVertical: 2,
    marginTop: 4,
    width: '100%',
  },
  recoveryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: Radius.card,
    padding: Spacing.md + 4,
    width: '100%',
    marginBottom: Spacing.lg,
  },
  recoveryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  recoveryCardTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  recoveryCardDesc: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 18,
    marginBottom: Spacing.lg,
  },
  recoveryList: {
    gap: Spacing.md,
  },
  recoveryItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  recoveryIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    marginTop: 2,
  },
  recoveryItemContent: {
    flex: 1,
  },
  recoveryItemTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  recoveryItemSub: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 16,
    marginTop: 2,
  },
  addRoutineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 10,
    marginTop: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  addRoutineText: {
    color: '#050505',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  exercisesList: {
    marginTop: Spacing.md,
  },
  muscleChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.md,
  },
  muscleChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  muscleChipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    letterSpacing: 0.5,
  },
  routineSummaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },
  summaryItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryItemText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  summaryDivider: {
    width: 1,
    height: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
  },
  listHeader: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
  },
  editRoutineBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  editRoutineText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  routineActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: FontWeight.bold,
  },
  exCard: {
    backgroundColor: '#0F1014',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    padding: 16,
  },
  exCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exCardIndexCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  exCardIndexText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  exCardTitleBlock: {
    flex: 1,
  },
  exCardName: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  exCardMuscle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  exCardFooter: {
    flexDirection: 'row',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.04)',
    gap: 20,
  },
  exCardStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exCardStatText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  startBtn: {
    marginTop: Spacing.lg,
  },
  addExerciseBtnInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: Spacing.sm,
    borderRadius: Radius.card - 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  addExerciseBtnInlineText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    marginLeft: 8,
  },
  templatesSection: {
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
  },
  templatesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  templatesTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  newTemplateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  newTemplateBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  emptyTemplatesCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  emptyTemplatesText: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    marginTop: 6,
  },
  templatesScrollContent: {
    gap: 10,
    paddingRight: Spacing.lg,
  },
  templateItemCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 130,
  },
  templateItemCardSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  templateItemName: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  templateItemCount: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  editBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    marginLeft: 'auto',
    marginRight: 6,
  },
  editBadgeText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: FontWeight.semibold,
  },
  toggleRestBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toggleRestBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: FontWeight.bold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radius.card,
    padding: Spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalBody: {
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  modalSub: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  inputGroup: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginBottom: 6,
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    color: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: FontSize.sm,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: Spacing.md,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnPrimary: {
    backgroundColor: '#FFFFFF',
  },
  modalBtnTextPrimary: {
    color: '#050505',
    fontWeight: '700',
    fontSize: FontSize.sm,
  },
  modalBtnSecondary: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  modalBtnTextSecondary: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: FontSize.sm,
  },
  copyDayRow: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: 8,
  },
  copyDayText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
  },
  restActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 10,
    marginTop: 14,
  },
  addRoutineBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#181A20',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 10,
  },
  addRoutineTextOutline: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  dismissArea: {
    flex: 1,
  },
  confirmSheetContent: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: 40,
  },
  confirmSheetTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    marginBottom: Spacing.sm,
  },
  confirmSheetSub: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
    marginBottom: Spacing.xl,
  },
  confirmSheetActions: {
    flexDirection: 'row',
    gap: 12,
  },
  confirmSheetBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSheetBtnCancel: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  confirmSheetBtnDelete: {
    backgroundColor: '#7F1D1D', // Đỏ trầm premium
  },
  confirmSheetBtnTextCancel: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  confirmSheetBtnTextDelete: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.3,
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    paddingHorizontal: 12,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    height: 46,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    height: '100%',
  },
  templatePickerSheet: {
    backgroundColor: '#0F1014',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 24,
    width: '100%',
  },
  templatePickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 8,
  },
  templatePickTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  templatePickSub: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 2,
  },
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
    backgroundColor: '#121215',
    borderRadius: 14,
    padding: 3,
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  slidingPill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    borderRadius: 11,
    backgroundColor: '#202229',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
  },
  cardHeaderCleanRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  routineTitleClean: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  routineSummaryLineClean: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 12,
  },
  muscleChipsCleanContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  muscleChipClean: {
    backgroundColor: '#1C1C21',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  muscleChipCleanText: {
    color: '#E4E4E7',
    fontSize: 11,
    fontWeight: '600',
  },
  startWorkoutPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    height: 44,
    borderRadius: 22,
    marginBottom: 16,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  startWorkoutPillBtnText: {
    color: '#09090B',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cleanExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  cleanExIndexBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cleanExIndexText: {
    color: '#71717A',
    fontSize: 12,
    fontWeight: '700',
  },
  cleanExName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 3,
  },
  cleanExMeta: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '500',
  },
  addExerciseBtnClean: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  addExerciseBtnCleanText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '600',
  },
  pillSpecularLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentBtnText: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  segmentBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  frostedGlassTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  frostedGlassTagText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  moreActionsBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  actionSheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  actionSheetOptionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  heroPlanWrapper: {
    marginBottom: 16,
  },
  heroPlanCard: {
    height: 226,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: '#050506',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  heroPlanContent: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
  },
  heroPlanTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroPlanTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  heroPlanDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  heroPlanTagText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroPlanDurationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  heroPlanDurationText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    fontWeight: '600',
  },
  heroPlanTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  heroPlanFocus: {
    color: '#A1A1AA',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  heroPlanExChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  heroPlanExChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    maxWidth: 130,
  },
  heroPlanExChipText: {
    color: '#E4E4E7',
    fontSize: 10.5,
    fontWeight: '600',
  },
  heroPlanExChipMore: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  heroPlanExChipMoreText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  heroPlanBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  heroPlanMeta: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '600',
  },
  heroPlanStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  heroPlanStartBtnText: {
    color: '#050506',
    fontSize: 12,
    fontWeight: '800',
  },
});
