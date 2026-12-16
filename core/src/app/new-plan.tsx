import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Platform,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Sparkles,
  Dumbbell,
  Building2,
  Home,
  Zap,
  Target,
  Flame,
  Clock,
  Shuffle,
  BookmarkPlus,
  Play,
  Calendar,
  ChevronRight,
  Info,
  Check,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Image as ExpoImage } from 'expo-image';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise, type Routine } from '@/database/db';
import { useLanguage } from '@/context/LanguageContext';
import { PrimaryButton, SecondaryButton, ScreenTransition, SuccessConfirmationSheet } from '@/components/core';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import Animated, { SlideInDown, FadeIn, Easing } from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type WorkoutLocation = 'gym' | 'home_dumbbells' | 'home_bodyweight';
type FitnessGoal = 'hypertrophy' | 'fat_loss' | 'strength' | 'endurance';
type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
type FocusSplit = 'full_body' | 'upper' | 'lower' | 'push' | 'pull' | 'core';

interface GeneratedExerciseItem {
  exercise: Exercise;
  sets: number;
  reps: number;
  restSeconds: number;
}

export default function SmartGeneratorScreen() {
  const { t, language } = useLanguage();
  const isVi = language === 'vi';

  // Step state: 1 = Config Inputs, 2 = Generated Preview
  const [step, setStep] = useState<'config' | 'preview'>('config');
  const [loading, setLoading] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState({ title: '', sub: '' });

  // Biometrics & Personal Info
  const [heightCm, setHeightCm] = useState('175');
  const [weightKg, setWeightKg] = useState('70');
  const [gender, setGender] = useState<'male' | 'female'>('male');

  // Workout Parameters
  const [location, setLocation] = useState<WorkoutLocation>('gym');
  const [goal, setGoal] = useState<FitnessGoal>('hypertrophy');
  const [experience, setExperience] = useState<ExperienceLevel>('intermediate');
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [focusSplit, setFocusSplit] = useState<FocusSplit>('push');

  // Generated Result
  const [generatedTitle, setGeneratedTitle] = useState('');
  const [generatedExercises, setGeneratedExercises] = useState<GeneratedExerciseItem[]>([]);
  const [targetMusclesSummary, setTargetMusclesSummary] = useState('');
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);

  // Apply to day modal picker
  const [dayPickerVisible, setDayPickerVisible] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const db = await getDatabase();
      const profile = await db.getFirstAsync<{ height?: number; weight?: number; gender?: string; goal?: string }>(
        'SELECT height, weight, gender, goal FROM user_profile LIMIT 1'
      );
      if (profile) {
        if (profile.height) setHeightCm(Math.round(profile.height).toString());
        if (profile.weight) setWeightKg(Math.round(profile.weight).toString());
        if (profile.gender) setGender(profile.gender.toLowerCase() === 'female' ? 'female' : 'male');
      }

      const exList = await db.getAllAsync<Exercise>('SELECT * FROM exercises');
      setAllExercises(exList);
    } catch (e) {
      console.error('Error loading initial data:', e);
    }
  };

  // Calculate BMI and Category
  const h = parseFloat(heightCm) || 175;
  const w = parseFloat(weightKg) || 70;
  const bmi = (w / ((h / 100) * (h / 100))).toFixed(1);
  const bmiNum = parseFloat(bmi);

  const getBmiBadge = () => {
    if (bmiNum < 18.5) return { label: isVi ? 'Gầy nhẹ' : 'Underweight', color: '#5E92F3' };
    if (bmiNum <= 24.9) return { label: isVi ? 'Cân đối' : 'Normal Weight', color: '#34C759' };
    if (bmiNum <= 29.9) return { label: isVi ? 'Đô cơ / Hơi thừa cân' : 'Overweight / Muscular', color: '#FF9500' };
    return { label: isVi ? 'Rất vạm vỡ / Thừa cân' : 'Heavyweight', color: '#FF453A' };
  };

  const bmiInfo = getBmiBadge();

  // Smart Randomizer / Generation Algorithm
  const generateWorkout = async () => {
    if (allExercises.length === 0) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setLoading(true);

    try {
      // 1. Filter exercises by equipment suitability
      let filtered = allExercises.filter(ex => {
        const eq = (ex.equipment || '').toLowerCase();
        if (location === 'home_bodyweight') {
          return eq === 'bodyweight' || eq === 'none' || eq === '';
        }
        if (location === 'home_dumbbells') {
          return eq === 'dumbbell' || eq === 'bodyweight' || eq === 'none' || eq === 'bands' || eq === '';
        }
        return true; // Gym has all equipment
      });

      // 2. Define target muscle groups based on Focus Split
      let muscleGroups: string[] = [];
      let splitTitleVi = '';
      let splitTitleEn = '';

      switch (focusSplit) {
        case 'push':
          muscleGroups = ['Chest', 'Shoulders', 'Triceps'];
          splitTitleVi = 'Đẩy Ngực & Vai Tay Sau (Push)';
          splitTitleEn = 'Push Hypertrophy (Chest & Shoulders)';
          break;
        case 'pull':
          muscleGroups = ['Back', 'Biceps'];
          splitTitleVi = 'Kéo Lưng Xô & Tay Trước (Pull)';
          splitTitleEn = 'Pull Focus (Back & Biceps)';
          break;
        case 'lower':
          muscleGroups = ['Legs', 'Abs'];
          splitTitleVi = 'Thân Dưới & Chân Mông (Legs)';
          splitTitleEn = 'Lower Body & Legs Focus';
          break;
        case 'upper':
          muscleGroups = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'];
          splitTitleVi = 'Thân Trên Toàn Diện (Upper Body)';
          splitTitleEn = 'Complete Upper Body';
          break;
        case 'core':
          muscleGroups = ['Abs', 'Back'];
          splitTitleVi = 'Lõi Bụng & Lưng Dưới (Core Stability)';
          splitTitleEn = 'Core Strength & Abs';
          break;
        case 'full_body':
        default:
          muscleGroups = ['Chest', 'Back', 'Legs', 'Shoulders', 'Abs'];
          splitTitleVi = 'Toàn Thân Kích Hoạt (Full Body)';
          splitTitleEn = 'Full Body Adaptive Blast';
          break;
      }

      // Filter by target muscles
      let targetPool = filtered.filter(ex =>
        muscleGroups.some(m => (ex.primary_muscle || '').toLowerCase().includes(m.toLowerCase()))
      );

      // Fallback if too few
      if (targetPool.length < 4) {
        targetPool = filtered;
      }

      // 3. Determine exercise count based on duration & level
      let targetCount = 4;
      if (durationMinutes === 30) targetCount = experience === 'beginner' ? 3 : 4;
      else if (durationMinutes === 45) targetCount = experience === 'beginner' ? 4 : 5;
      else targetCount = experience === 'advanced' ? 6 : 5;

      // 4. Sets, Reps & Rest dynamically based on Goal & Level
      let sets = 3;
      let reps = 10;
      let rest = 90;

      if (goal === 'strength') {
        sets = experience === 'advanced' ? 5 : 4;
        reps = 5;
        rest = 120;
      } else if (goal === 'hypertrophy') {
        sets = experience === 'beginner' ? 3 : 4;
        reps = 10;
        rest = 90;
      } else if (goal === 'fat_loss') {
        sets = 3;
        reps = 14;
        rest = 60;
      } else {
        // endurance
        sets = 3;
        reps = 15;
        rest = 45;
      }

      // 5. Intelligent distribution: Ensure different muscle groups and prioritize compound movements
      const shuffled = [...targetPool].sort(() => 0.5 - Math.random());
      const selected: Exercise[] = [];
      const usedMuscles = new Set<string>();

      // First pass: 1 exercise per unique primary muscle
      for (const ex of shuffled) {
        if (!usedMuscles.has(ex.primary_muscle) && selected.length < targetCount) {
          selected.push(ex);
          usedMuscles.add(ex.primary_muscle);
        }
      }

      // Second pass: fill remaining slots
      for (const ex of shuffled) {
        if (selected.length < targetCount && !selected.some(s => s.id === ex.id)) {
          selected.push(ex);
        }
      }

      const generatedList: GeneratedExerciseItem[] = selected.map((ex, index) => {
        // Compound first exercises get slightly heavier/more sets if strength/hypertrophy
        const itemSets = index === 0 && (goal === 'strength' || goal === 'hypertrophy') ? sets + 1 : sets;
        return {
          exercise: ex,
          sets: itemSets,
          reps: reps,
          restSeconds: rest,
        };
      });

      setGeneratedTitle(isVi ? splitTitleVi : splitTitleEn);
      setGeneratedExercises(generatedList);
      setTargetMusclesSummary(muscleGroups.join(' • '));
      setStep('preview');
    } catch (e) {
      console.error('Failed to generate workout:', e);
      Alert.alert(isVi ? 'Lỗi' : 'Error', isVi ? 'Không thể tạo bài tập, vui lòng thử lại.' : 'Failed to generate.');
    } finally {
      setLoading(false);
    }
  };

  // Save generated routine as a Template in Library (`day_of_week = -1`)
  const handleSaveToLibrary = async () => {
    if (generatedExercises.length === 0) return;
    setLoading(true);

    try {
      const db = await getDatabase();
      const routineName = generatedTitle || (isVi ? 'Giáo Án Cá Nhân Hóa' : 'Athletic Custom Routine');
      const desc = `${isVi ? 'Chuẩn Khoa Học' : 'Science-Backed'} • ${targetMusclesSummary} • ${durationMinutes}p`;

      const result = await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, -1, 0)',
        [routineName, desc]
      );
      const newRoutineId = result.lastInsertRowId;

      for (let i = 0; i < generatedExercises.length; i++) {
        const item = generatedExercises[i];
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [newRoutineId, item.exercise.id!, i, item.sets, item.reps, item.restSeconds]
        );
      }

      // Save user updated biometrics
      await db.runAsync(
        'UPDATE user_profile SET height = ?, weight = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)',
        [parseFloat(heightCm) || 175, parseFloat(weightKg) || 70]
      );

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      setConfirmMsg({
        title: isVi ? 'Đã Lưu Vào Thư Viện' : 'Saved to Templates',
        sub: isVi
          ? `Mẫu "${routineName}" đã sẵn sàng trong thư viện để áp dụng vào lịch tuần bất cứ khi nào!`
          : `Template "${routineName}" is now available in your routine library!`,
      });
      setConfirmVisible(true);
    } catch (e) {
      console.error('Failed to save to library:', e);
      Alert.alert(isVi ? 'Lỗi' : 'Error', isVi ? 'Không thể lưu vào thư viện.' : 'Could not save.');
    } finally {
      setLoading(false);
    }
  };

  // Start workout immediately
  const handleStartWorkoutNow = async () => {
    if (generatedExercises.length === 0) return;
    setLoading(true);

    try {
      const db = await getDatabase();
      const routineName = generatedTitle || (isVi ? 'Buổi Tập Thông Minh' : 'Smart Workout Session');
      const desc = `${isVi ? 'Khởi động ngay' : 'Instant Start'} • ${durationMinutes}p`;

      // Save as temporary template so active-workout can load it
      const result = await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, -1, 0)',
        [routineName, desc]
      );
      const routineId = result.lastInsertRowId;

      for (let i = 0; i < generatedExercises.length; i++) {
        const item = generatedExercises[i];
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [routineId, item.exercise.id!, i, item.sets, item.reps, item.restSeconds]
        );
      }

      router.push({
        pathname: '/active-workout',
        params: { routineId: routineId.toString() },
      });
    } catch (e) {
      console.error('Failed to start workout:', e);
    } finally {
      setLoading(false);
    }
  };

  // Apply to a specific day of the week
  const handleApplyToDay = async (dayIndex: number) => {
    if (generatedExercises.length === 0) return;
    setLoading(true);
    setDayPickerVisible(false);

    try {
      const db = await getDatabase();
      const dayNames = isVi
        ? ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']
        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const targetDayName = dayNames[dayIndex];

      // Check if routine already exists for this day
      const existing = await db.getFirstAsync<Routine>('SELECT id FROM routines WHERE day_of_week = ?', [dayIndex]);

      let routineId: number;
      if (existing) {
        routineId = existing.id!;
        await db.runAsync('UPDATE routines SET name = ?, description = ?, is_rest = 0 WHERE id = ?', [
          generatedTitle,
          targetMusclesSummary,
          routineId,
        ]);
        await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [routineId]);
      } else {
        const res = await db.runAsync(
          'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
          [generatedTitle, targetMusclesSummary, dayIndex]
        );
        routineId = res.lastInsertRowId;
      }

      for (let i = 0; i < generatedExercises.length; i++) {
        const item = generatedExercises[i];
        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [routineId, item.exercise.id!, i, item.sets, item.reps, item.restSeconds]
        );
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      setConfirmMsg({
        title: isVi ? 'Đã Cập Nhật Lịch Tập' : 'Weekly Schedule Updated',
        sub: isVi
          ? `Giáo án "${generatedTitle}" đã được gán cho ${targetDayName}.`
          : `Workout "${generatedTitle}" assigned to ${targetDayName}.`,
      });
      setConfirmVisible(true);
    } catch (e) {
      console.error('Failed to apply to day:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenTransition preset="fade">
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              if (step === 'preview') setStep('config');
              else router.back();
            }}
          >
            <ArrowLeft color="#FFFFFF" size={20} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {step === 'config'
                ? (isVi ? 'Thiết Kế Lịch Tập Khoa Học' : 'Athletic Workout Builder')
                : (isVi ? 'Xem Trước Giáo Án' : 'Workout Preview')}
            </Text>
            <Text style={styles.headerSub}>
              {step === 'config'
                ? (isVi ? 'Tối ưu theo giải phẫu cơ bắp & trang thiết bị' : 'Optimized for biomechanics & equipment')
                : (isVi ? 'Tối ưu hóa khối lượng & số hiệp' : 'Engineered for progressive overload')}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {step === 'config' ? (
            <>
              {/* Section 1: Thể Trạng & Chỉ Số Sinh Học */}
              <View style={styles.sectionCard}>
                <LinearGradient
                  colors={['#16181D', '#0A0B0D']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
                <View style={styles.sectionHeaderRow}>
                  <Zap size={16} color="#FF9500" />
                  <Text style={styles.sectionHeading}>
                    {isVi ? '1. THỂ TRẠNG & CHỈ SỐ CƠ THỂ' : '1. BIOMETRICS & BODY STATS'}
                  </Text>
                </View>

                {/* Biometrics Inputs Row */}
                <View style={styles.inputRow}>
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>{isVi ? 'Chiều cao (cm)' : 'Height (cm)'}</Text>
                    <TextInput
                      style={styles.textInput}
                      value={heightCm}
                      onChangeText={setHeightCm}
                      keyboardType="numeric"
                      placeholder="175"
                      placeholderTextColor="#555"
                    />
                  </View>
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>{isVi ? 'Cân nặng (kg)' : 'Weight (kg)'}</Text>
                    <TextInput
                      style={styles.textInput}
                      value={weightKg}
                      onChangeText={setWeightKg}
                      keyboardType="numeric"
                      placeholder="70"
                      placeholderTextColor="#555"
                    />
                  </View>
                </View>

                {/* Real-time BMI Result Badge */}
                <View style={styles.bmiResultRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.bmiLabel}>BMI:</Text>
                    <Text style={styles.bmiValue}>{bmi}</Text>
                  </View>
                  <View style={[styles.bmiPill, { backgroundColor: `${bmiInfo.color}18`, borderColor: `${bmiInfo.color}40` }]}>
                    <View style={[styles.bmiDot, { backgroundColor: bmiInfo.color }]} />
                    <Text style={[styles.bmiPillText, { color: bmiInfo.color }]}>{bmiInfo.label}</Text>
                  </View>
                </View>
              </View>

              {/* Section 2: Vị Trí & Thiết Bị Tập */}
              <View style={styles.sectionCard}>
                <LinearGradient
                  colors={['#16181D', '#0A0B0D']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
                <View style={styles.sectionHeaderRow}>
                  <Building2 size={16} color="#5E92F3" />
                  <Text style={styles.sectionHeading}>
                    {isVi ? '2. ĐỊA ĐIỂM & TRANG THIẾT BỊ' : '2. LOCATION & EQUIPMENT'}
                  </Text>
                </View>

                <View style={styles.optionsGrid}>
                  <TouchableOpacity
                    style={[styles.optionCard, location === 'gym' && styles.optionCardActive]}
                    onPress={() => setLocation('gym')}
                    activeOpacity={0.8}
                  >
                    <Building2 size={20} color={location === 'gym' ? '#FFFFFF' : '#8E8E93'} />
                    <Text style={[styles.optionTitle, location === 'gym' && styles.optionTitleActive]}>
                      {isVi ? 'Phòng Gym' : 'Full Gym'}
                    </Text>
                    <Text style={styles.optionDesc}>
                      {isVi ? 'Tạ đòn, tạ đơn, máy khối, dây cáp' : 'Barbell, cables, machines'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.optionCard, location === 'home_dumbbells' && styles.optionCardActive]}
                    onPress={() => setLocation('home_dumbbells')}
                    activeOpacity={0.8}
                  >
                    <Dumbbell size={20} color={location === 'home_dumbbells' ? '#FFFFFF' : '#8E8E93'} />
                    <Text style={[styles.optionTitle, location === 'home_dumbbells' && styles.optionTitleActive]}>
                      {isVi ? 'Nhà (Có tạ đơn)' : 'Home (Dumbbells)'}
                    </Text>
                    <Text style={styles.optionDesc}>
                      {isVi ? 'Tạ tay, ghế sàn, dây kháng lực' : 'Dumbbells & floor space'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.optionCard, location === 'home_bodyweight' && styles.optionCardActive]}
                    onPress={() => setLocation('home_bodyweight')}
                    activeOpacity={0.8}
                  >
                    <Home size={20} color={location === 'home_bodyweight' ? '#FFFFFF' : '#8E8E93'} />
                    <Text style={[styles.optionTitle, location === 'home_bodyweight' && styles.optionTitleActive]}>
                      {isVi ? 'Nhà (Không tạ)' : 'Home (Bodyweight)'}
                    </Text>
                    <Text style={styles.optionDesc}>
                      {isVi ? 'Calisthenics, trọng lượng cơ thể' : 'Calisthenics & no gear'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Section 3: Mục Tiêu & Nhóm Cơ Trọng Tâm */}
              <View style={styles.sectionCard}>
                <LinearGradient
                  colors={['#16181D', '#0A0B0D']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
                <View style={styles.sectionHeaderRow}>
                  <Target size={16} color="#34C759" />
                  <Text style={styles.sectionHeading}>
                    {isVi ? '3. MỤC TIÊU & NHÓM CƠ' : '3. GOAL & TARGET MUSCLE'}
                  </Text>
                </View>

                {/* Goal Selector */}
                <Text style={styles.subLabel}>{isVi ? 'Mục tiêu chính:' : 'Primary Goal:'}</Text>
                <View style={styles.pillRow}>
                  {[
                    { id: 'hypertrophy', label: isVi ? 'Tăng cơ' : 'Hypertrophy' },
                    { id: 'fat_loss', label: isVi ? 'Giảm mỡ' : 'Fat Loss' },
                    { id: 'strength', label: isVi ? 'Tăng sức mạnh' : 'Strength' },
                    { id: 'endurance', label: isVi ? 'Sức bền' : 'Endurance' },
                  ].map(g => (
                    <TouchableOpacity
                      key={g.id}
                      style={[styles.pillBtn, goal === g.id && styles.pillBtnActive]}
                      onPress={() => setGoal(g.id as FitnessGoal)}
                    >
                      <Text style={[styles.pillText, goal === g.id && styles.pillTextActive]}>{g.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Focus Split Selector */}
                <Text style={[styles.subLabel, { marginTop: 14 }]}>
                  {isVi ? 'Phân bổ nhóm cơ muốn tập:' : 'Focus Split:'}
                </Text>
                <View style={styles.pillRow}>
                  {[
                    { id: 'push', label: isVi ? 'Đẩy (Ngực / Vai / Tay sau)' : 'Push (Chest/Triceps)' },
                    { id: 'pull', label: isVi ? 'Kéo (Lưng / Xô / Tay trước)' : 'Pull (Back/Biceps)' },
                    { id: 'lower', label: isVi ? 'Chân & Mông (Legs)' : 'Legs & Glutes' },
                    { id: 'upper', label: isVi ? 'Thân trên (Upper Body)' : 'Upper Body' },
                    { id: 'full_body', label: isVi ? 'Toàn thân (Full Body)' : 'Full Body' },
                    { id: 'core', label: isVi ? 'Bụng & Core (Abs)' : 'Core & Abs' },
                  ].map(s => (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.pillBtn, focusSplit === s.id && styles.pillBtnActive]}
                      onPress={() => setFocusSplit(s.id as FocusSplit)}
                    >
                      <Text style={[styles.pillText, focusSplit === s.id && styles.pillTextActive]}>{s.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Section 4: Thời Lượng & Cấp Độ */}
              <View style={styles.sectionCard}>
                <LinearGradient
                  colors={['#16181D', '#0A0B0D']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                />
                <View style={styles.sectionHeaderRow}>
                  <Clock size={16} color="#FFFFFF" />
                  <Text style={styles.sectionHeading}>
                    {isVi ? '4. THỜI LƯỢNG & KINH NGHIỆM' : '4. DURATION & EXPERIENCE'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {[30, 45, 60].map(mins => (
                    <TouchableOpacity
                      key={mins}
                      style={[styles.durationCard, durationMinutes === mins && styles.durationCardActive]}
                      onPress={() => setDurationMinutes(mins)}
                    >
                      <Text style={[styles.durationVal, durationMinutes === mins && { color: '#FFFFFF' }]}>
                        {mins}
                      </Text>
                      <Text style={styles.durationSub}>{isVi ? 'Phút' : 'Mins'}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Generate CTA Button */}
              <PrimaryButton
                title={isVi ? 'Thiết Lập Giáo Án Chuẩn' : 'Build Custom Routine'}
                onPress={generateWorkout}
                loading={loading}
                style={styles.mainGenerateBtn}
              />
            </>
          ) : (
            <>
              {/* Preview Mode */}
              <View style={styles.previewHeroCard}>
                <LinearGradient
                  colors={['#1F232B', '#0C0D11']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 24 }]}
                />
                <View style={styles.previewTagRow}>
                  <View style={styles.previewTagPill}>
                    <Text style={styles.previewTagText}>{isVi ? 'CHUẨN KHOA HỌC' : 'SCIENCE-BACKED'}</Text>
                  </View>
                  <Text style={styles.previewDurationText}>
                    {durationMinutes} {isVi ? 'phút' : 'mins'} • {generatedExercises.length} {isVi ? 'động tác' : 'exercises'}
                  </Text>
                </View>

                <Text style={styles.previewTitleText}>{generatedTitle}</Text>
                <Text style={styles.previewMusclesSub}>{targetMusclesSummary}</Text>

                {/* Progressive Overload Principle Note */}
                <View style={styles.adaptiveNoteBox}>
                  <Info size={14} color="#8E8E93" style={{ marginTop: 2 }} />
                  <Text style={styles.adaptiveNoteText}>
                    {isVi
                      ? 'Lịch trình được tính toán theo nguyên lý Quá Tải Tăng Tiến (Progressive Overload), đảm bảo kích thích phì đại cơ bắp và phục hồi tối ưu.'
                      : 'Structured around Progressive Overload principles to ensure consistent muscular hypertrophy and optimal recovery.'}
                  </Text>
                </View>
              </View>

              {/* List of Generated Exercises */}
              <View style={styles.exerciseListContainer}>
                <Text style={styles.exerciseListHeader}>
                  {isVi ? 'DANH SÁCH BÀI TẬP ĐƯỢC CHỌN' : 'SELECTED EXERCISES'}
                </Text>

                {generatedExercises.map((item, index) => {
                  const media = getExerciseMedia(item.exercise.name);
                  return (
                    <View key={item.exercise.id || index} style={styles.exItemCard}>
                      <LinearGradient
                        colors={['#16181D', '#0A0B0D']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[StyleSheet.absoluteFill, { borderRadius: 18 }]}
                      />
                      <View style={styles.exItemThumb}>
                        {media?.image ? (
                          <ExpoImage source={media.image} style={styles.exThumbImg} contentFit="cover" />
                        ) : (
                          <Dumbbell size={20} color="#666" />
                        )}
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.exItemName} numberOfLines={1}>
                          {item.exercise.name}
                        </Text>
                        <Text style={styles.exItemMuscle}>
                          {item.exercise.primary_muscle} • {item.exercise.equipment || 'Standard'}
                        </Text>
                      </View>

                      <View style={styles.exItemStatsBadge}>
                        <Text style={styles.exItemStatsSets}>
                          {item.sets} <Text style={{ fontSize: 11, color: '#888' }}>hiệp</Text>
                        </Text>
                        <Text style={styles.exItemStatsReps}>
                          {item.reps} reps • {item.restSeconds}s
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Preview Action Buttons */}
              <View style={styles.previewActionsGrid}>
                {/* 1. Start Now */}
                <PrimaryButton
                  title={isVi ? 'Bắt Đầu Tập Ngay' : 'Start Workout Now'}
                  onPress={handleStartWorkoutNow}
                  loading={loading}
                  style={{ marginBottom: 10 }}
                />

                {/* 2. Secondary Row: Save to Library & Apply to Day */}
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                  <TouchableOpacity
                    style={styles.secondaryActionPill}
                    onPress={handleSaveToLibrary}
                    activeOpacity={0.8}
                  >
                    <BookmarkPlus size={16} color="#FFFFFF" />
                    <Text style={styles.secondaryActionText}>
                      {isVi ? 'Lưu vào thư viện' : 'Save to Library'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryActionPill}
                    onPress={() => setDayPickerVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Calendar size={16} color="#FFFFFF" />
                    <Text style={styles.secondaryActionText}>
                      {isVi ? 'Gán vào lịch tuần' : 'Apply to Day'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 3. Shuffle / Randomize another */}
                <TouchableOpacity
                  style={styles.shuffleBtn}
                  onPress={generateWorkout}
                  activeOpacity={0.7}
                >
                  <Shuffle size={16} color="#A1A1A6" />
                  <Text style={styles.shuffleBtnText}>
                    {isVi ? 'Sinh phương án bài tập khác (Randomize)' : 'Shuffle for another combination'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>

        {/* Day Picker Modal (Assign to Monday..Sunday) */}
        {dayPickerVisible && (
          <View style={styles.modalOverlay}>
            <Animated.View
              entering={FadeIn.duration(280).easing(Easing.out(Easing.quad))}
              style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]}
            >
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={() => setDayPickerVisible(false)}
              />
            </Animated.View>

            <Animated.View
              entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)}
              style={styles.dayPickerSheet}
            >
              <Text style={styles.dayPickerTitle}>
                {isVi ? 'Chọn ngày để gán giáo án này' : 'Select day for this workout'}
              </Text>
              <Text style={styles.dayPickerSub}>
                {isVi ? 'Giáo án hiện tại của ngày đó sẽ được cập nhật.' : 'Replaces that day’s routine.'}
              </Text>

              <View style={styles.dayPickerGrid}>
                {[
                  { name: isVi ? 'Thứ 2' : 'Mon', idx: 0 },
                  { name: isVi ? 'Thứ 3' : 'Tue', idx: 1 },
                  { name: isVi ? 'Thứ 4' : 'Wed', idx: 2 },
                  { name: isVi ? 'Thứ 5' : 'Thu', idx: 3 },
                  { name: isVi ? 'Thứ 6' : 'Fri', idx: 4 },
                  { name: isVi ? 'Thứ 7' : 'Sat', idx: 5 },
                  { name: isVi ? 'Chủ Nhật' : 'Sun', idx: 6 },
                ].map(d => (
                  <TouchableOpacity
                    key={d.idx}
                    style={styles.dayPickerBtn}
                    onPress={() => handleApplyToDay(d.idx)}
                  >
                    <Text style={styles.dayPickerBtnText}>{d.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.dayPickerCancelBtn}
                onPress={() => setDayPickerVisible(false)}
              >
                <Text style={styles.dayPickerCancelText}>{isVi ? 'Hủy' : 'Cancel'}</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        )}

        {/* Success Confirmation Bottom Sheet */}
        <SuccessConfirmationSheet
          visible={confirmVisible}
          type="plan"
          name={confirmMsg.title}
          exerciseCount={generatedExercises.length}
          durationMinutes={generatedExercises.length * 10}
          language={language}
          onPrimaryPress={() => {
            setConfirmVisible(false);
            router.back();
          }}
          onSecondaryPress={() => {
            setConfirmVisible(false);
            router.back();
          }}
        />
      </SafeAreaView>
    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050506',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSub: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 2,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 40,
  },
  sectionCard: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  sectionHeading: {
    color: '#E5E5EA',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    height: 48,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bmiResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  bmiLabel: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '600',
  },
  bmiValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  bmiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  bmiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  bmiPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  optionsGrid: {
    gap: 10,
  },
  optionCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 14,
  },
  optionCardActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  optionTitle: {
    color: '#D1D1D6',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 6,
  },
  optionTitleActive: {
    color: '#FFFFFF',
  },
  optionDesc: {
    color: '#8E8E93',
    fontSize: 12,
    marginTop: 2,
  },
  subLabel: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  pillBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  pillText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#050506',
    fontWeight: '800',
  },
  durationCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  durationCardActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: '#FFFFFF',
  },
  durationVal: {
    color: '#8E8E93',
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  durationSub: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  mainGenerateBtn: {
    marginTop: 8,
    marginBottom: 20,
  },
  previewHeroCard: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  previewTagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  previewTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  previewTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  previewDurationText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
  },
  previewTitleText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  previewMusclesSub: {
    color: '#A1A1A6',
    fontSize: 13,
    marginTop: 4,
  },
  adaptiveNoteBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    padding: 12,
    marginTop: 16,
  },
  adaptiveNoteText: {
    flex: 1,
    color: '#8E8E93',
    fontSize: 11,
    lineHeight: 16,
  },
  exerciseListContainer: {
    marginBottom: 24,
  },
  exerciseListHeader: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  exItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  exItemThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exThumbImg: {
    width: '100%',
    height: '100%',
  },
  exItemName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  exItemMuscle: {
    color: '#8E8E93',
    fontSize: 11,
    marginTop: 2,
  },
  exItemStatsBadge: {
    alignItems: 'flex-end',
  },
  exItemStatsSets: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  exItemStatsReps: {
    color: '#8E8E93',
    fontSize: 11,
    marginTop: 2,
  },
  previewActionsGrid: {
    gap: 8,
  },
  secondaryActionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  secondaryActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  shuffleBtnText: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 999,
  },
  dayPickerSheet: {
    backgroundColor: '#121215',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    padding: 24,
  },
  dayPickerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  dayPickerSub: {
    color: '#8E8E93',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 18,
  },
  dayPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  dayPickerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  dayPickerBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  dayPickerCancelBtn: {
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPickerCancelText: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '600',
  },
});
