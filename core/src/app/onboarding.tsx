import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  Image,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronLeft,
  Dumbbell,
  Flame,
  Zap,
  Target,
  Activity,
  Check,
  ShieldAlert,
  Sparkles,
  Clock,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { Spacing } from '@/constants/design';
import { scheduleWorkoutReminder } from '@/utils/notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updateUserProfile, getDatabase } from '@/database/db';
import {
  buildPersonalizedWeeklyPlan,
  getRecommendedSplitSummary,
  getPlanMetricsPreview,
  type JointLimitation,
  type OnboardingEnvironment,
  type OnboardingExperience,
  type OnboardingGoal,
} from '@/utils/onboardingGenerator';

import PrimaryButton from '@/components/core/PrimaryButton';
import { RulerPicker } from '@/components/core';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const TOTAL_STEPS = 6;

const DAYS = [
  { value: 0, label: 'T2' },
  { value: 1, label: 'T3' },
  { value: 2, label: 'T4' },
  { value: 3, label: 'T5' },
  { value: 4, label: 'T6' },
  { value: 5, label: 'T7' },
  { value: 6, label: 'CN' },
];

const GOALS: { id: OnboardingGoal; title: string; desc: string; icon: any }[] = [
  {
    id: 'muscle',
    title: 'Tăng cơ & Độ nét',
    desc: 'Tối ưu khối lượng cơ bắp & tỷ lệ thẩm mỹ (8–12 reps)',
    icon: Dumbbell,
  },
  {
    id: 'strength',
    title: 'Tăng sức mạnh tối đa',
    desc: 'Tập trung các bài đa khớp & mức tạ nặng (5–6 reps)',
    icon: Zap,
  },
  {
    id: 'weight_loss',
    title: 'Giảm mỡ & Săn chắc',
    desc: 'Mật độ cao, đốt nhiều năng lượng & giữ cơ (12–15 reps)',
    icon: Flame,
  },
  {
    id: 'stay_fit',
    title: 'Thể lực & Dẻo dai',
    desc: 'Tăng sức bền cơ bắp, kiểm soát cơ thể & tim mạch',
    icon: Activity,
  },
];

const EXPERIENCES: { id: OnboardingExperience; title: string; desc: string }[] = [
  { id: 'beginner', title: 'Mới bắt đầu', desc: 'Dưới 6 tháng tập đều — ưu tiên nền tảng chuẩn' },
  { id: 'intermediate', title: 'Trung cấp', desc: '6 tháng – 2 năm — đa dạng góc cơ & tăng tải' },
  { id: 'advanced', title: 'Nâng cao', desc: 'Trên 2 năm — khối lượng cao & chuyên biệt tỷ lệ' },
];

const MAX_ENVIRONMENTS = 2;
const MAX_PRIORITY_MUSCLES = 4;

const ENVIRONMENTS: {
  id: OnboardingEnvironment;
  title: string;
  shortTitle: string;
  desc: string;
  eqString: string;
}[] = [
  {
    id: 'gym',
    title: 'Phòng Gym đầy đủ',
    shortTitle: 'Phòng Gym',
    desc: 'Tạ đòn, Tạ đơn, Máy tập & Dây cáp',
    eqString: 'Barbell,Dumbbell,Bench,Machines,Cable',
  },
  {
    id: 'home_dumbbells',
    title: 'Tại nhà (Tạ đơn / Ghế)',
    shortTitle: 'Tại nhà Tạ đơn',
    desc: 'Dumbbell, Dây kháng lực & Trọng lượng cơ thể',
    eqString: 'Dumbbell,Bench,Bodyweight',
  },
  {
    id: 'home_bodyweight',
    title: 'Calisthenics / Tự trọng',
    shortTitle: 'Tại nhà Tự trọng',
    desc: 'Không cần máy — Xà đơn & Trọng lượng cơ thể',
    eqString: 'Bodyweight',
  },
];

const PRIORITY_OPTIONS = [
  { id: 'Chest', label: 'Ngực' },
  { id: 'Back', label: 'Lưng Xô' },
  { id: 'Shoulders', label: 'Vai' },
  { id: 'Biceps', label: 'Tay trước' },
  { id: 'Triceps', label: 'Tay sau' },
  { id: 'Quads', label: 'Đùi trước' },
  { id: 'Hamstrings', label: 'Đùi sau' },
  { id: 'Glutes', label: 'Mông' },
  { id: 'Abs', label: 'Bụng / Core' },
  { id: 'Calves', label: 'Bắp chuối' },
];

const LIMITATION_OPTIONS: { id: JointLimitation; label: string }[] = [
  { id: 'lower_back', label: 'Lưng dưới' },
  { id: 'shoulder', label: 'Khớp vai' },
  { id: 'knee', label: 'Đầu gối' },
  { id: 'wrist', label: 'Cổ tay' },
];

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step 2: Basics
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [weight, setWeight] = useState(70);
  const [height, setHeight] = useState(170);
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');

  // Step 3: Goal & Experience
  const [goal, setGoal] = useState<OnboardingGoal>('muscle');
  const [experience, setExperience] = useState<OnboardingExperience>('intermediate');

  // Step 4: Equipment (up to 2), Priority Muscles (up to 4) & Limitations
  const [environments, setEnvironments] = useState<OnboardingEnvironment[]>(['gym']);
  const [priorityMuscles, setPriorityMuscles] = useState<string[]>([]);
  const [limitations, setLimitations] = useState<JointLimitation[]>([]);

  // Step 5: Frequency, Specific Days & Session Duration
  const [frequency, setFrequency] = useState(4);
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 2, 4, 6]);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);

  // Step 6: Plan Mode (Auto-generate vs Empty custom)
  const [autoGenerateExercises, setAutoGenerateExercises] = useState(true);

  const slideOffset = useSharedValue(0);
  useEffect(() => {
    slideOffset.value = withTiming(-(step - 1) * SCREEN_WIDTH, {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [step]);

  const animatedSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideOffset.value }],
  }));

  useEffect(() => {
    const defaults: Record<number, number[]> = {
      2: [0, 3],
      3: [0, 2, 4],
      4: [0, 2, 4, 6],
      5: [0, 1, 3, 4, 6],
      6: [0, 1, 2, 3, 4, 5],
    };
    setSelectedDays(defaults[frequency] || [0, 2, 4, 6]);
  }, [frequency]);

  const handleNext = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    if (step === 2 && !name.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên của bạn để tiếp tục.');
      return;
    }
    if (step === 5 && selectedDays.length !== frequency) {
      return;
    }

    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const toggleEnvironment = (id: OnboardingEnvironment) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (environments.includes(id)) {
      if (environments.length > 1) {
        setEnvironments(environments.filter((item) => item !== id));
      }
      return;
    }
    if (environments.length < MAX_ENVIRONMENTS) {
      setEnvironments([...environments, id]);
    } else {
      setEnvironments([environments[1], id]);
    }
  };

  const togglePriorityMuscle = (id: string) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (priorityMuscles.includes(id)) {
      setPriorityMuscles(priorityMuscles.filter((m) => m !== id));
    } else if (priorityMuscles.length < MAX_PRIORITY_MUSCLES) {
      setPriorityMuscles([...priorityMuscles, id]);
    } else {
      setPriorityMuscles([...priorityMuscles.slice(1), id]);
    }
  };

  const toggleLimitation = (id: JointLimitation) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (limitations.includes(id)) {
      setLimitations(limitations.filter((l) => l !== id));
    } else {
      setLimitations([...limitations, id]);
    }
  };

  const toggleDaySelection = (dayVal: number) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (selectedDays.includes(dayVal)) {
      setSelectedDays(selectedDays.filter((d) => d !== dayVal));
    } else if (selectedDays.length < frequency) {
      setSelectedDays([...selectedDays, dayVal]);
    }
  };

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  const handleFinish = async () => {
    setLoading(true);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    try {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM routine_exercises');
      await db.runAsync('DELETE FROM routines');
      await db.runAsync('DELETE FROM weight_logs');
      await db.runAsync('DELETE FROM water_logs');
      await db.runAsync('DELETE FROM calorie_logs');

      await buildPersonalizedWeeklyPlan(db, {
        goal,
        experience,
        environments,
        frequency,
        selectedDays,
        durationMinutes,
        priorityMuscles,
        limitations,
        autoGenerateExercises,
      });

      const mergedEqSet = new Set<string>();
      environments.forEach((envId) => {
        const found = ENVIRONMENTS.find((e) => e.id === envId);
        if (found) {
          found.eqString.split(',').forEach((item) => {
            if (item.trim()) mergedEqSet.add(item.trim());
          });
        }
      });
      const mergedEqString =
        Array.from(mergedEqSet).join(',') || ENVIRONMENTS[0].eqString;
      const normalizedWeightKg = unit === 'lbs' ? Number((weight / 2.20462).toFixed(1)) : Number(weight.toFixed(1));

      await updateUserProfile({
        name: name.trim(),
        gender,
        goal,
        experience_level: experience,
        height,
        weight: normalizedWeightKg,
        training_days_per_week: frequency,
        training_environment: environments.join(','),
        equipment: mergedEqString,
        preferred_duration: durationMinutes,
        priority_muscles: priorityMuscles.join(','),
        onboarding_completed: 1,
      });

      await AsyncStorage.setItem('weight_unit', unit);
      await AsyncStorage.setItem('user_limitations', JSON.stringify(limitations));

      try {
        await scheduleWorkoutReminder(18, 0, [0, 1, 2, 3, 4, 5, 6], 'vi');
        await AsyncStorage.setItem('reminders_enabled', 'true');
        await AsyncStorage.setItem('reminder_time', '18:00');
      } catch (ne) {
        console.warn('Failed to schedule notifications:', ne);
      }

      router.replace('/');
    } catch (e) {
      console.error(e);
      Alert.alert('Lỗi khởi tạo', 'Có lỗi xảy ra khi lưu giáo án, vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const splitPreview = getRecommendedSplitSummary(frequency);
  const metricsPreview = getPlanMetricsPreview({ goal, experience, durationMinutes });
  const sortedDays = [...selectedDays].sort((a, b) => a - b);

  const bmiValue = (() => {
    const kg = unit === 'lbs' ? weight / 2.20462 : weight;
    const m = height / 100;
    if (!m) return 0;
    return kg / (m * m);
  })();
  const bmiCategory =
    bmiValue < 18.5
      ? 'Thiếu cân'
      : bmiValue < 23
        ? 'Cân đối'
        : bmiValue < 25
          ? 'Hơi thừa cân'
          : 'Thừa cân';

  const selectedEnvLabels = environments
    .map((id) => ENVIRONMENTS.find((e) => e.id === id)?.shortTitle)
    .filter(Boolean)
    .join(' + ');

  const selectedPriorityLabels =
    priorityMuscles.length > 0
      ? priorityMuscles
          .map((id) => PRIORITY_OPTIONS.find((p) => p.id === id)?.label || id)
          .join(', ')
      : 'Cân bằng toàn thân';

  return (
    <SafeAreaView style={styles.container}>
      {step === 1 ? (
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={require('../../assets/images/onboarding_welcome_bg.png')}
            style={styles.fullBackgroundImage}
            resizeMode="cover"
          />
          <View style={styles.fullImageOverlay} />
        </View>
      ) : (
        <LinearGradient
          colors={['#16171D', '#050506']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.8, y: 0.65 }}
          style={StyleSheet.absoluteFill}
        />
      )}

      {/* Top Progress Header */}
      <View style={[styles.header, step === 1 && { borderBottomWidth: 0 }]}>
        {step > 1 ? (
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
            <ChevronLeft size={24} color="#A3A3A3" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 44 }} />
        )}
        <View style={styles.progressBarWrapper}>
          <View style={styles.progressBarTrack}>
            <Animated.View
              style={[
                styles.progressBarFill,
                { width: `${(step / TOTAL_STEPS) * 100}%` },
              ]}
            />
          </View>
        </View>
        <View style={{ width: 44, alignItems: 'flex-end' }}>
          {step > 1 && (
            <Text style={{ color: '#71717A', fontSize: 11, fontWeight: '700' }}>
              {step}/{TOTAL_STEPS}
            </Text>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.carouselContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[styles.slidesContainer, animatedSlideStyle]}>
          {/* ================= STEP 1: WELCOME ================= */}
          <View style={styles.slidePage}>
            <View style={styles.welcomeWrapper}>
              <View style={styles.bottomContentBox}>
                <View style={styles.logoRow}>
                  <Text style={styles.appBrandName}>Core</Text>
                </View>

                <Text style={styles.heroText}>
                  Kỷ luật tập luyện,{'\n'}Làm chủ thể hình
                </Text>

                <Text style={styles.heroDesc}>
                  Thiết lập lộ trình bài tập cá nhân hóa dựa trên mục tiêu, thiết bị và cơ địa của riêng bạn.
                </Text>

                <View style={styles.welcomeActionContainer}>
                  <PrimaryButton
                    title="Bắt đầu thiết lập"
                    onPress={handleNext}
                    style={styles.welcomeBtn}
                  />
                  <Text style={styles.welcomeFooterText}>6 bước nhanh · Cá nhân hóa 100%</Text>
                </View>
              </View>
            </View>
          </View>

          {/* ================= STEP 2: BASICS ================= */}
          <View style={styles.slidePage}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollSlideContent}
              keyboardShouldPersistTaps="handled"
            >
              <View>
                <Text style={styles.questionTitle}>Chỉ số cơ bản</Text>
                <Text style={styles.questionSubtitle}>
                  Dùng để tính toán tiêu hao Calo, tỷ lệ hình thể và khối lượng tập phù hợp.
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>TÊN CỦA BẠN *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={name}
                    onChangeText={setName}
                    placeholder="Nhập tên hiển thị"
                    placeholderTextColor="#6B6B6B"
                    returnKeyType="done"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <View style={styles.sectionLabelRow}>
                    <Text style={styles.inputLabel}>GIỚI TÍNH</Text>
                    {bmiValue > 0 && (
                      <View style={styles.bmiChip}>
                        <Text style={styles.bmiChipText}>
                          BMI {bmiValue.toFixed(1)} · {bmiCategory}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.unitSelector}>
                    <TouchableOpacity
                      style={[styles.unitBtn, gender === 'male' && styles.unitBtnSelected]}
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setGender('male');
                      }}
                    >
                      <Text style={[styles.unitText, gender === 'male' && styles.unitTextSelected]}>
                        Nam
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.unitBtn, gender === 'female' && styles.unitBtnSelected]}
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setGender('female');
                      }}
                    >
                      <Text style={[styles.unitText, gender === 'female' && styles.unitTextSelected]}>
                        Nữ
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={{ gap: 14, marginBottom: Spacing.md }}>
                  <View
                    style={[
                      styles.sliderCard,
                      { backgroundColor: 'rgba(255, 255, 255, 0.03)', borderColor: 'rgba(255, 255, 255, 0.1)' },
                    ]}
                  >
                    <View style={styles.sliderHeader}>
                      <Text style={styles.sliderTitle}>CÂN NẶNG</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text style={[styles.sliderValue, { color: Colors.gold }]}>
                          {unit === 'kg' ? weight.toFixed(1).replace('.', ',') : Math.round(weight)}{' '}
                          <Text style={styles.sliderUnit}>{unit}</Text>
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            if (unit === 'kg') {
                              setWeight(Math.round(weight * 2.20462));
                              setUnit('lbs');
                            } else {
                              setWeight(Math.round(weight / 2.20462));
                              setUnit('kg');
                            }
                          }}
                          style={styles.inlineUnitPill}
                        >
                          <Text style={styles.inlineUnitPillText}>
                            Đổi {unit === 'kg' ? 'lbs' : 'kg'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <RulerPicker
                      min={unit === 'kg' ? 35 : 77}
                      max={unit === 'kg' ? 160 : 352}
                      value={weight}
                      onChange={setWeight}
                      unit={unit}
                      themeColor={Colors.gold}
                      step={unit === 'kg' ? 0.5 : 1}
                    />
                  </View>

                  <View
                    style={[
                      styles.sliderCard,
                      { backgroundColor: 'rgba(56, 189, 248, 0.03)', borderColor: 'rgba(56, 189, 248, 0.14)' },
                    ]}
                  >
                    <View style={styles.sliderHeader}>
                      <Text style={styles.sliderTitle}>CHIỀU CAO</Text>
                      <Text style={[styles.sliderValue, { color: '#38BDF8' }]}>
                        {height} <Text style={styles.sliderUnit}>cm</Text>
                      </Text>
                    </View>
                    <RulerPicker
                      min={130}
                      max={215}
                      value={height}
                      onChange={setHeight}
                      unit="cm"
                      themeColor="#38BDF8"
                    />
                  </View>
                </View>
              </View>
            </ScrollView>
            <View style={styles.stickyFooter}>
              <PrimaryButton
                title="Tiếp tục"
                onPress={handleNext}
                style={styles.primaryBtn}
                disabled={!name.trim()}
              />
            </View>
          </View>

          {/* ================= STEP 3: GOAL & EXPERIENCE ================= */}
          <View style={styles.slidePage}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollSlideContent}
            >
              <View>
                <Text style={styles.questionTitle}>Mục tiêu & Trình độ</Text>
                <Text style={styles.questionSubtitle}>
                  Quyết định khoảng số lần lặp (Reps), thời gian nghỉ và tổng khối lượng hiệp mỗi tuần.
                </Text>

                <Text style={styles.inputLabel}>MỤC TIÊU TRỌNG TÂM</Text>
                <View style={{ gap: 10, marginBottom: 22 }}>
                  {GOALS.map((g) => {
                    const Icon = g.icon;
                    const active = goal === g.id;
                    return (
                      <TouchableOpacity
                        key={g.id}
                        style={[styles.optionCard, active && styles.optionCardSelected]}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setGoal(g.id);
                        }}
                        activeOpacity={0.82}
                      >
                        <View style={[styles.optionIconBox, active && styles.optionIconBoxSelected]}>
                          <Icon size={18} color={active ? '#050506' : '#E4E4E7'} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionTitle, active && styles.optionTitleSelected]}>
                            {g.title}
                          </Text>
                          <Text style={styles.optionDesc}>{g.desc}</Text>
                        </View>
                        {active && <Check size={18} color="#FFFFFF" />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>KINH NGHIỆM TẬP LUYỆN</Text>
                <View style={{ gap: 8 }}>
                  {EXPERIENCES.map((exp) => {
                    const active = experience === exp.id;
                    return (
                      <TouchableOpacity
                        key={exp.id}
                        style={[styles.compactCard, active && styles.optionCardSelected]}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setExperience(exp.id);
                        }}
                        activeOpacity={0.82}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionTitle, active && styles.optionTitleSelected]}>
                            {exp.title}
                          </Text>
                          <Text style={styles.optionDesc}>{exp.desc}</Text>
                        </View>
                        {active && <Check size={16} color="#FFFFFF" />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
            <View style={styles.stickyFooter}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </View>

          {/* ================= STEP 4: EQUIPMENT, PRIORITY & JOINTS ================= */}
          <View style={styles.slidePage}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollSlideContent}
            >
              <View>
                <Text style={styles.questionTitle}>Thiết bị & Nhóm cơ</Text>
                <Text style={styles.questionSubtitle}>
                  Linh hoạt kết hợp nơi tập, chọn các nhóm cơ muốn nhấn mạnh và bảo vệ khớp nhạy cảm.
                </Text>

                <View style={styles.sectionLabelRow}>
                  <Text style={[styles.inputLabel, { marginBottom: 2 }]}>
                    NƠI TẬP & DỤNG CỤ (TỐI ĐA {MAX_ENVIRONMENTS})
                  </Text>
                  <View style={styles.counterPill}>
                    <Text style={styles.counterPillText}>
                      {environments.length}/{MAX_ENVIRONMENTS}
                    </Text>
                  </View>
                </View>
                <Text style={styles.sectionHelperText}>
                  Có thể chọn tối đa 2 nơi, VD: Phòng Gym + Tập tại nhà
                </Text>

                <View style={{ gap: 8, marginBottom: 20 }}>
                  {ENVIRONMENTS.map((env) => {
                    const active = environments.includes(env.id);
                    return (
                      <TouchableOpacity
                        key={env.id}
                        style={[styles.compactCard, active && styles.optionCardSelected]}
                        onPress={() => toggleEnvironment(env.id)}
                        activeOpacity={0.82}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionTitle, active && styles.optionTitleSelected]}>
                            {env.title}
                          </Text>
                          <Text style={styles.optionDesc}>{env.desc}</Text>
                        </View>
                        <View style={[styles.checkCircle, active && styles.checkCircleActive]}>
                          {active && <Check size={13} color="#050506" strokeWidth={3} />}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.sectionLabelRow}>
                  <Text style={[styles.inputLabel, { marginBottom: 2 }]}>
                    NHÓM CƠ MUỐN ƯU TIÊN (TỐI ĐA {MAX_PRIORITY_MUSCLES})
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {priorityMuscles.length > 0 && (
                      <TouchableOpacity
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setPriorityMuscles([]);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.clearLinkText}>Bỏ chọn</Text>
                      </TouchableOpacity>
                    )}
                    <View style={styles.counterPill}>
                      <Text style={styles.counterPillText}>
                        {priorityMuscles.length}/{MAX_PRIORITY_MUSCLES}
                      </Text>
                    </View>
                  </View>
                </View>
                <Text style={styles.sectionHelperText}>
                  {priorityMuscles.length > 0
                    ? `Đang ưu tiên: ${selectedPriorityLabels}`
                    : 'Không bắt buộc — bỏ trống để phát triển cân bằng toàn thân'}
                </Text>

                <View style={styles.chipWrap}>
                  {PRIORITY_OPTIONS.map((item) => {
                    const active = priorityMuscles.includes(item.id);
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.chipPill, active && styles.chipPillActive]}
                        onPress={() => togglePriorityMuscle(item.id)}
                        activeOpacity={0.8}
                      >
                        <Target size={12} color={active ? '#050506' : '#A1A1AA'} />
                        <Text style={[styles.chipPillText, active && styles.chipPillTextActive]}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.inputLabel, { marginTop: 20 }]}>
                  KHỚP NHẠY CẢM / CẦN GIẢM TẢI (TÙY CHỌN)
                </Text>
                <View style={styles.chipWrap}>
                  <TouchableOpacity
                    style={[styles.chipPill, limitations.length === 0 && styles.chipPillSafe]}
                    onPress={() => {
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setLimitations([]);
                    }}
                    activeOpacity={0.8}
                  >
                    <Check size={12} color={limitations.length === 0 ? '#38BDF8' : '#71717A'} />
                    <Text
                      style={[
                        styles.chipPillText,
                        limitations.length === 0 && { color: '#38BDF8', fontWeight: '800' },
                      ]}
                    >
                      Không có vấn đề khớp
                    </Text>
                  </TouchableOpacity>

                  {LIMITATION_OPTIONS.map((lim) => {
                    const active = limitations.includes(lim.id);
                    return (
                      <TouchableOpacity
                        key={lim.id}
                        style={[styles.chipPill, active && styles.chipPillWarn]}
                        onPress={() => toggleLimitation(lim.id)}
                        activeOpacity={0.8}
                      >
                        <ShieldAlert size={12} color={active ? '#FF9F0A' : '#71717A'} />
                        <Text style={[styles.chipPillText, active && { color: '#FF9F0A', fontWeight: '800' }]}>
                          {lim.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
            <View style={styles.stickyFooter}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </View>

          {/* ================= STEP 5: SCHEDULE & SESSION DURATION ================= */}
          <View style={styles.slidePage}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollSlideContent}
            >
              <View>
                <Text style={styles.questionTitle}>Lịch tập & Thời lượng</Text>
                <Text style={styles.questionSubtitle}>
                  Hệ thống sẽ phân bổ lịch chia nhóm cơ (Split) và số lượng bài mỗi buổi khớp với quỹ thời gian của bạn.
                </Text>

                <Text style={styles.inputLabel}>SỐ BUỔI TẬP / TUẦN</Text>
                <View style={styles.freqRow}>
                  {[2, 3, 4, 5, 6].map((num) => {
                    const isSelected = frequency === num;
                    return (
                      <TouchableOpacity
                        key={num}
                        style={[styles.freqPill, isSelected && styles.freqPillSelected]}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setFrequency(num);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.freqPillText, isSelected && styles.freqPillTextSelected]}>
                          {num}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>CHỌN {frequency} NGÀY TẬP TRONG TUẦN</Text>
                <View style={styles.daysGrid}>
                  {DAYS.map((d) => {
                    const isSelected = selectedDays.includes(d.value);
                    const isToday = getTodayIndex() === d.value;
                    return (
                      <TouchableOpacity
                        key={d.value}
                        style={[styles.dayPill, isSelected && styles.dayPillSelected]}
                        onPress={() => toggleDaySelection(d.value)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.dayPillText, isSelected && styles.dayPillTextSelected]}>
                          {d.label}
                        </Text>
                        {isToday && (
                          <View style={[styles.todayDot, isSelected && { backgroundColor: '#050505' }]} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedDays.length !== frequency && (
                  <Text style={styles.limitInfoTextMuted}>
                    Vui lòng chọn đủ {frequency} ngày (đã chọn: {selectedDays.length}/{frequency})
                  </Text>
                )}

                <Text style={[styles.inputLabel, { marginTop: 18 }]}>THỜI LƯỢNG MỖI BUỔI</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { min: 30, sub: '3–4 bài' },
                    { min: 45, sub: '4–5 bài' },
                    { min: 60, sub: '5–6 bài' },
                    { min: 75, sub: '6–7 bài' },
                  ].map((item) => {
                    const active = durationMinutes === item.min;
                    return (
                      <TouchableOpacity
                        key={item.min}
                        style={[styles.durationPill, active && styles.freqPillSelected]}
                        onPress={() => {
                          if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                          setDurationMinutes(item.min);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.durationMainText, active && styles.freqPillTextSelected]}>
                          {item.min}p
                        </Text>
                        <Text style={[styles.durationSubText, active && { color: '#27272A' }]}>
                          {item.sub}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
            <View style={styles.stickyFooter}>
              <PrimaryButton
                title="Xem lộ trình đề xuất"
                onPress={handleNext}
                style={styles.primaryBtn}
                disabled={selectedDays.length !== frequency}
              />
            </View>
          </View>

          {/* ================= STEP 6: PERSONALIZED PLAN SUMMARY ================= */}
          <View style={styles.slidePage}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollSlideContent}
            >
              <View>
                <View style={styles.summaryBadge}>
                  <Sparkles size={13} color="#38BDF8" />
                  <Text style={styles.summaryBadgeText}>LỘ TRÌNH DÀNH RIÊNG CHO {name.toUpperCase() || 'BẠN'}</Text>
                </View>

                <Text style={styles.questionTitle}>{splitPreview.splitName}</Text>
                <Text style={[styles.questionSubtitle, { marginBottom: 14 }]}>
                  {splitPreview.splitSubtitle}
                </Text>

                {/* Context Strip: Environments, Priority Muscles & Target Volume */}
                <View style={styles.planSummaryStrip}>
                  <View style={styles.planSummaryItem}>
                    <Dumbbell size={13} color="#38BDF8" />
                    <Text style={styles.planSummaryText} numberOfLines={1}>
                      {selectedEnvLabels}
                    </Text>
                  </View>
                  <View style={styles.planSummaryItem}>
                    <Clock size={13} color="#FFFFFF" />
                    <Text style={styles.planSummaryText} numberOfLines={1}>
                      {metricsPreview.exerciseCount} bài/buổi · {metricsPreview.repsText} · {metricsPreview.restSeconds}s nghỉ
                    </Text>
                  </View>
                  <View style={styles.planSummaryItem}>
                    <Target size={13} color="#A1A1AA" />
                    <Text style={styles.planSummaryText} numberOfLines={1}>
                      Ưu tiên: {selectedPriorityLabels}
                    </Text>
                  </View>
                </View>

                {/* Weekly Schedule Preview Card */}
                <View style={styles.previewScheduleCard}>
                  {sortedDays.map((dayVal, idx) => {
                    const dayObj = DAYS.find((d) => d.value === dayVal);
                    const bp = splitPreview.blueprints[idx % splitPreview.blueprints.length];
                    return (
                      <View
                        key={dayVal}
                        style={[
                          styles.previewDayRow,
                          idx < sortedDays.length - 1 && styles.previewDayDivider,
                        ]}
                      >
                        <View style={styles.previewDayBadge}>
                          <Text style={styles.previewDayBadgeText}>{dayObj?.label}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.previewRoutineName}>{bp.name}</Text>
                          <Text style={styles.previewRoutineDesc} numberOfLines={1}>
                            {bp.description}
                          </Text>
                        </View>
                        <Text style={styles.previewDurationTag}>~{durationMinutes}p</Text>
                      </View>
                    );
                  })}
                </View>

                {/* Mode Choice: Smart Auto-Filled Exercises vs Blank */}
                <Text style={[styles.inputLabel, { marginTop: 18 }]}>KHỞI TẠO DANH SÁCH BÀI TẬP</Text>
                <View style={{ gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.compactCard, autoGenerateExercises && styles.optionCardSelected]}
                    onPress={() => {
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setAutoGenerateExercises(true);
                    }}
                    activeOpacity={0.82}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.optionTitle, autoGenerateExercises && styles.optionTitleSelected]}>
                        Tạo sẵn danh sách bài tập chuẩn (Khuyên dùng)
                      </Text>
                      <Text style={styles.optionDesc}>
                        Tự chọn bài tập đúng thiết bị, ưu tiên nhóm cơ đã chọn và có thể chỉnh sửa bất kỳ lúc nào.
                      </Text>
                    </View>
                    {autoGenerateExercises && <Check size={16} color="#FFFFFF" />}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.compactCard, !autoGenerateExercises && styles.optionCardSelected]}
                    onPress={() => {
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setAutoGenerateExercises(false);
                    }}
                    activeOpacity={0.82}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.optionTitle, !autoGenerateExercises && styles.optionTitleSelected]}>
                        Chỉ tạo khung lịch trống
                      </Text>
                      <Text style={styles.optionDesc}>
                        Giữ tên buổi tập trong tuần và tự thêm từng bài tập thủ công theo ý muốn.
                      </Text>
                    </View>
                    {!autoGenerateExercises && <Check size={16} color="#FFFFFF" />}
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
            <View style={styles.stickyFooter}>
              <PrimaryButton
                title="Hoàn tất & Bắt đầu tập"
                onPress={handleFinish}
                style={styles.primaryBtn}
                loading={loading}
              />
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
    zIndex: 10,
  },
  backBtn: {
    width: 44,
    height: 40,
    justifyContent: 'center',
  },
  progressBarWrapper: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 999,
    width: '82%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
  },
  carouselContainer: {
    flex: 1,
    width: SCREEN_WIDTH,
    overflow: 'hidden',
  },
  slidesContainer: {
    flexDirection: 'row',
    width: SCREEN_WIDTH * TOTAL_STEPS,
    flex: 1,
  },
  slidePage: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 22,
    flex: 1,
  },
  scrollSlideContent: {
    flexGrow: 1,
    paddingTop: 10,
    paddingBottom: 24,
  },
  stickyFooter: {
    paddingTop: 10,
    paddingBottom: Platform.OS === 'android' ? 16 : 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: 'rgba(5, 5, 6, 0.94)',
  },
  fullBackgroundImage: {
    position: 'absolute',
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    top: 0,
    left: 0,
  },
  fullImageOverlay: {
    position: 'absolute',
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: 'rgba(5, 5, 6, 0.6)',
  },
  welcomeWrapper: {
    flex: 1,
    width: SCREEN_WIDTH,
    marginLeft: -22,
    marginRight: -22,
    justifyContent: 'flex-end',
  },
  bottomContentBox: {
    width: '100%',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  appBrandName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroText: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 42,
    marginBottom: 14,
    letterSpacing: -0.5,
  },
  heroDesc: {
    color: '#B3B3B3',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 30,
    width: SCREEN_WIDTH - 48,
  },
  welcomeActionContainer: {
    width: '100%',
  },
  welcomeBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
  },
  welcomeFooterText: {
    color: '#71717A',
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 10,
    fontWeight: '600',
  },
  questionTitle: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  questionSubtitle: {
    color: '#9CA3AF',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 22,
  },
  fixedBottom: {
    marginTop: 24,
    width: '100%',
  },
  primaryBtn: {
    height: 54,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: 0.7,
  },
  textInput: {
    backgroundColor: '#121318',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 14,
    color: '#FFFFFF',
    paddingHorizontal: 16,
    height: 50,
    fontSize: 15.5,
    fontWeight: '600',
  },
  unitSelector: {
    flexDirection: 'row',
    backgroundColor: '#111216',
    borderRadius: 13,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  unitBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnSelected: {
    backgroundColor: '#FFFFFF',
  },
  unitText: {
    color: '#A1A1AA',
    fontSize: 13.5,
    fontWeight: '700',
  },
  unitTextSelected: {
    color: '#050506',
    fontWeight: '800',
  },
  inlineUnitPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inlineUnitPillText: {
    color: '#D4D4D8',
    fontSize: 10.5,
    fontWeight: '700',
  },
  sliderCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    width: '100%',
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  sliderTitle: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sliderValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  sliderUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 16,
    padding: 14,
  },
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionCardSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  optionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconBoxSelected: {
    backgroundColor: '#FFFFFF',
  },
  optionTitle: {
    color: '#E4E4E7',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  optionTitleSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  optionDesc: {
    color: '#8E8E93',
    fontSize: 12,
    lineHeight: 17,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  chipPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  chipPillWarn: {
    backgroundColor: 'rgba(255, 159, 10, 0.12)',
    borderColor: 'rgba(255, 159, 10, 0.38)',
  },
  chipPillSafe: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderColor: 'rgba(56, 189, 248, 0.38)',
  },
  sectionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionHelperText: {
    color: '#71717A',
    fontSize: 11.5,
    marginBottom: 10,
  },
  counterPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  counterPillText: {
    color: '#E4E4E7',
    fontSize: 10.5,
    fontWeight: '800',
  },
  clearLinkText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  bmiChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    marginBottom: 6,
  },
  bmiChipText: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '700',
  },
  planSummaryStrip: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
    marginBottom: 14,
  },
  planSummaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planSummaryText: {
    color: '#D4D4D8',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  chipPillText: {
    color: '#D4D4D8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  chipPillTextActive: {
    color: '#050506',
    fontWeight: '800',
  },
  freqRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 20,
  },
  freqPill: {
    flex: 1,
    height: 54,
    borderRadius: 15,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  freqPillSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  freqPillText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  freqPillTextSelected: {
    color: '#050506',
  },
  daysGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 10,
    width: '100%',
  },
  dayPill: {
    width: (SCREEN_WIDTH - 44 - 42) / 7,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayPillSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  dayPillText: {
    color: '#A1A1AA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  dayPillTextSelected: {
    color: '#050506',
    fontWeight: '800',
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#38BDF8',
    marginTop: 2,
  },
  limitInfoTextMuted: {
    color: '#FF9F0A',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    fontWeight: '600',
  },
  durationPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationMainText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  durationSubText: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginBottom: 12,
  },
  summaryBadgeText: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  previewScheduleCard: {
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  previewDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  previewDayDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  previewDayBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewDayBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  previewRoutineName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  previewRoutineDesc: {
    color: '#8E8E93',
    fontSize: 11.5,
    marginTop: 1,
  },
  previewDurationTag: {
    color: '#A1A1AA',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
