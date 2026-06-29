import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Image,
  Dimensions,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, Check, Moon, Dumbbell, Home, ShieldAlert, Clock, Bell, Info, Plus } from 'lucide-react-native';
import Animated, {
  FadeIn,
  SlideInRight,
  SlideOutLeft,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { updateUserProfile, getDatabase } from '@/database/db';
import { generateWorkoutPlan } from '@/database/plan-generator';
import PrimaryButton from '@/components/core/PrimaryButton';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const TOTAL_STEPS = 13;

const GOALS = [
  { value: 'muscle', title: 'Tăng Cơ Bắp', desc: 'Tập luyện với khối lượng cao hơn để phát triển sợi cơ.' },
  { value: 'strength', title: 'Tăng Sức Mạnh', desc: 'Tập trung vào các bài nâng chính và quá tải lũy tiến.' },
  { value: 'weight_loss', title: 'Giảm Mỡ Thừa', desc: 'Thiết lập các buổi tập đều đặn để tiêu hao calo và duy trì thói quen.' },
  { value: 'stay_fit', title: 'Cải Thiện Vóc Dáng', desc: 'Tập luyện cân bằng để định hình các nét cơ và săn chắc.' },
  { value: 'consistency', title: 'Duy Trì Thói Quen', desc: 'Giáo án đơn giản, nhẹ nhàng để hình thành thói quen vận động.' },
];

const LEVELS = [
  { value: 'beginner', title: 'Người Mới Tập', desc: 'Dưới 6 tháng kinh nghiệm' },
  { value: 'intermediate', title: 'Trung Cấp', desc: 'Từ 6 tháng đến 2 năm kinh nghiệm' },
  { value: 'advanced', title: 'Nâng Cao', desc: 'Trên 2 năm kinh nghiệm tập luyện liên tục' },
];

const FREQUENCIES = [
  { value: 2, desc: 'Tối ưu nhất cho lịch phân bổ Toàn Thân (Full Body) A / B kèm nghỉ phục hồi.' },
  { value: 3, desc: 'Lịch tập cổ điển Toàn Thân A / B / C giúp kích thích cơ bắp tối ưu mỗi tuần.' },
  { value: 4, desc: 'Tối ưu nhất cho lịch chia Nửa Thân Trên / Nửa Thân Dưới (Upper / Lower) cân đối.' },
  { value: 5, desc: 'Lịch chia chuyên sâu: Đẩy (Push), Kéo (Pull), Chân (Legs), Thân Trên và Thân Dưới.' },
  { value: 6, desc: 'Lịch chia cường độ cao: Đẩy, Kéo, Chân lặp lại 2 lần mỗi tuần.' },
];

const DAYS = [
  { value: 0, label: 'T2' },
  { value: 1, label: 'T3' },
  { value: 2, label: 'T4' },
  { value: 3, label: 'T5' },
  { value: 4, label: 'T6' },
  { value: 5, label: 'T7' },
  { value: 6, label: 'CN' },
];

const ENVIRONMENTS = [
  { value: 'gym', title: 'Phòng Tập Thương Mại', desc: 'Đầy đủ các thiết bị máy, cáp, tạ đòn và tạ đơn.', icon: 'building' },
  { value: 'home_gym', title: 'Phòng Tập Tại Nhà', desc: 'Không gian tập riêng với một số trang bị cơ bản.', icon: 'home' },
  { value: 'dumbbells', title: 'Chỉ Với Tạ Đơn', desc: 'Các bài tập linh hoạt thiết kế xung quanh tạ đơn.', icon: 'dumbbell' },
  { value: 'bodyweight', title: 'Trọng Lượng Cơ Thể', desc: 'Tập luyện calisthenics, không cần bất kỳ thiết bị nào.', icon: 'user' },
];

const EQUIPMENTS = [
  { value: 'Barbell', label: 'Tạ đòn' },
  { value: 'Dumbbell', label: 'Tạ đơn' },
  { value: 'Bench', label: 'Ghế tập' },
  { value: 'Machines', label: 'Máy tập' },
  { value: 'Cable', label: 'Cáp' },
  { value: 'Pull-up Bar', label: 'Xà đơn' },
  { value: 'Resistance Bands', label: 'Dây kháng lực' },
  { value: 'Bodyweight', label: 'Trọng lượng cơ thể' },
];

const DURATIONS = [
  { value: 30, title: '30 phút', desc: 'Ngắn gọn và tập trung. Ít bài tập hơn, hoàn thành nhanh hơn.' },
  { value: 45, title: '45 phút', desc: 'Tập luyện hiệu quả với các bài phức hợp chính và bổ trợ.' },
  { value: 60, title: '60 phút', desc: 'Buổi tập cân bằng với khối lượng tập luyện vừa đủ.' },
  { value: 90, title: '90 phút', desc: 'Tập luyện với khối lượng và thời gian lớn hơn cho vận động viên.' },
];

const FOCUS_AREAS = [
  { value: 'Chest', label: 'Ngực' },
  { value: 'Back', label: 'Lưng' },
  { value: 'Shoulders', label: 'Vai' },
  { value: 'Arms', label: 'Tay' },
  { value: 'Legs', label: 'Chân' },
  { value: 'Glutes', label: 'Mông' },
  { value: 'Core', label: 'Bụng' },
];

const LIMITATIONS = [
  { value: 'None', label: 'Không có hạn chế' },
  { value: 'Shoulder', label: 'Khớp vai' },
  { value: 'Knee', label: 'Khớp gối' },
  { value: 'Lower Back', label: 'Lưng dưới' },
  { value: 'Wrist', label: 'Cổ tay' },
  { value: 'Hip', label: 'Khớp háng' },
];

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Core Survey States
  const [goal, setGoal] = useState('muscle');
  const [level, setLevel] = useState('intermediate');
  const [frequency, setFrequency] = useState(4);
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 2, 4, 6]); // T2, T4, T6, CN
  const [environment, setEnvironment] = useState('gym');
  const [selectedEquip, setSelectedEquip] = useState<string[]>(['Barbell', 'Dumbbell', 'Bench', 'Machines', 'Cable']);
  const [duration, setDuration] = useState(60);
  const [focusAreas, setFocusAreas] = useState<string[]>([]);
  const [limitations, setLimitations] = useState<string[]>(['None']);
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('18:45');

  // Preview Plan data
  const [previewRoutines, setPreviewRoutines] = useState<any[]>([]);
  const [previewExercises, setPreviewExercises] = useState<Record<number, any[]>>({});
  const [selectedDayDetail, setSelectedDayDetail] = useState<any>(null);
  const [bottomSheetVisible, setBottomSheetVisible] = useState(false);

  // Auto preselect equipments based on environment
  useEffect(() => {
    if (environment === 'gym') {
      setSelectedEquip(['Barbell', 'Dumbbell', 'Bench', 'Machines', 'Cable']);
    } else if (environment === 'home_gym') {
      setSelectedEquip(['Barbell', 'Dumbbell', 'Bench']);
    } else if (environment === 'dumbbells') {
      setSelectedEquip(['Dumbbell']);
    } else if (environment === 'bodyweight') {
      setSelectedEquip(['Bodyweight']);
    }
  }, [environment]);

  // Adjust selectedDays when frequency changes
  useEffect(() => {
    const defaults: Record<number, number[]> = {
      2: [0, 3], // Mon, Thu
      3: [0, 2, 4], // Mon, Wed, Fri
      4: [0, 2, 4, 6], // Mon, Wed, Fri, Sun
      5: [0, 1, 3, 4, 6], // Mon, Tue, Thu, Fri, Sun
      6: [0, 1, 2, 3, 4, 5], // Mon-Sat
    };
    setSelectedDays(defaults[frequency] || [0, 2, 4, 6]);
  }, [frequency]);

  // Generate Plan Preview when entering step 13
  useEffect(() => {
    if (step === 13) {
      generateAndLoadPreview();
    }
  }, [step]);

  const generateAndLoadPreview = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      // Generate actual plan into DB temporarily
      await generateWorkoutPlan({
        goal: goal === 'consistency' || goal === 'stay_fit' ? 'stay_fit' : goal,
        experience: level,
        trainingDays: frequency,
        equipment: environment === 'home_gym' ? 'gym' : environment,
        duration: duration,
        priorityMuscles: focusAreas.join(','),
        selectedDays: selectedDays.sort((a, b) => a - b),
      });

      // Load routines back
      const routines = await db.getAllAsync<any>('SELECT * FROM routines ORDER BY day_of_week ASC');
      setPreviewRoutines(routines);

      // Load routine exercises
      const exMap: Record<number, any[]> = {};
      for (const r of routines) {
        if (r.is_rest === 0) {
          const exs = await db.getAllAsync<any>(
            `SELECT re.*, e.name as exercise_name, e.primary_muscle 
             FROM routine_exercises re 
             JOIN exercises e ON re.exercise_id = e.id 
             WHERE re.routine_id = ? 
             ORDER BY re.order_index ASC`,
            [r.id]
          );
          exMap[r.id] = exs;
        }
      }
      setPreviewExercises(exMap);
    } catch (e) {
      console.error('Failed to generate preview:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Validations
    if (step === 5 && selectedDays.length !== frequency) {
      return; // Must select correct amount of days
    }
    if (step === 11 && !name.trim()) {
      alert('Vui lòng nhập tên của bạn');
      return;
    }

    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleFinish = async () => {
    setLoading(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      // Save user profile
      await updateUserProfile({
        name: name.trim(),
        goal: goal === 'consistency' || goal === 'stay_fit' ? 'stay_fit' : goal,
        experience_level: level,
        height: parseFloat(height) || 0,
        weight: parseFloat(weight) || 0,
        training_days_per_week: frequency,
        training_environment: environment,
        equipment: selectedEquip.join(','),
        preferred_duration: duration,
        priority_muscles: focusAreas.join(','),
        onboarding_completed: 1,
      });

      // Navigate to Home
      router.replace('/');
    } catch (e) {
      console.error(e);
      alert('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishEmpty = async () => {
    setLoading(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const db = await getDatabase();
      // Xóa sạch các bài tập mẫu tự động tạo để có lịch trống tự thiết kế sau
      await db.runAsync('DELETE FROM routine_exercises');

      // Save user profile
      await updateUserProfile({
        name: name.trim(),
        goal: goal === 'consistency' || goal === 'stay_fit' ? 'stay_fit' : goal,
        experience_level: level,
        height: parseFloat(height) || 0,
        weight: parseFloat(weight) || 0,
        training_days_per_week: frequency,
        training_environment: environment,
        equipment: selectedEquip.join(','),
        preferred_duration: duration,
        priority_muscles: focusAreas.join(','),
        onboarding_completed: 1,
      });

      // Navigate to Home
      router.replace('/');
    } catch (e) {
      console.error(e);
      alert('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const toggleDaySelection = (dayVal: number) => {
    Haptics.selectionAsync();
    if (selectedDays.includes(dayVal)) {
      setSelectedDays(selectedDays.filter(d => d !== dayVal));
    } else {
      if (selectedDays.length < frequency) {
        setSelectedDays([...selectedDays, dayVal]);
      }
    }
  };

  const toggleEquipSelection = (eq: string) => {
    Haptics.selectionAsync();
    if (selectedEquip.includes(eq)) {
      setSelectedEquip(selectedEquip.filter(e => e !== eq));
    } else {
      setSelectedEquip([...selectedEquip, eq]);
    }
  };

  const toggleFocusArea = (area: string) => {
    Haptics.selectionAsync();
    if (focusAreas.includes(area)) {
      setFocusAreas(focusAreas.filter(a => a !== area));
    } else {
      if (focusAreas.length < 3) {
        setFocusAreas([...focusAreas, area]);
      }
    }
  };

  const toggleLimitation = (lim: string) => {
    Haptics.selectionAsync();
    if (lim === 'None') {
      setLimitations(['None']);
    } else {
      let updated = limitations.filter(l => l !== 'None');
      if (updated.includes(lim)) {
        updated = updated.filter(l => l !== lim);
        if (updated.length === 0) updated = ['None'];
      } else {
        updated.push(lim);
      }
      setLimitations(updated);
    }
  };

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  const renderEnvironmentIcon = (iconName: string, isSelected: boolean) => {
    const color = isSelected ? '#050505' : '#A3A3A3';
    switch (iconName) {
      case 'building': return <Plus size={20} color={color} />;
      case 'home': return <Home size={20} color={color} />;
      case 'dumbbell': return <Dumbbell size={20} color={color} />;
      default: return <Plus size={20} color={color} />;
    }
  };

  const translateMuscleGroupName = (eng: string) => {
    const muscleMap: Record<string, string> = {
      'Chest': 'Ngực',
      'Back': 'Lưng',
      'Shoulders': 'Vai',
      'Triceps': 'Tay sau',
      'Biceps': 'Tay trước',
      'Quads': 'Đùi trước',
      'Hamstrings': 'Đùi sau',
      'Glutes': 'Mông',
      'Calves': 'Bắp chân',
      'Core': 'Bụng',
      'Arms': 'Tay',
    };
    return muscleMap[eng] || eng;
  };

  const translateRoutineName = (name: string) => {
    const lower = name.toLowerCase();
    if (lower === 'rest day') return 'Ngày Nghỉ Ngơi';
    if (lower === 'push') return 'Push';
    if (lower === 'pull') return 'Pull';
    if (lower === 'legs') return 'Legs';
    if (lower === 'upper body') return 'Upper Body';
    if (lower === 'lower body') return 'Lower Body';
    if (lower.startsWith('full body')) {
      const suffix = name.substring(9).trim();
      return `Full Body ${suffix}`.trim();
    }
    return name;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header with Progress Bar */}
      <View style={styles.header}>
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
                { width: `${(step / TOTAL_STEPS) * 100}%` }
              ]} 
            />
          </View>
          <Text style={styles.progressText}>Bước {step} trên {TOTAL_STEPS}</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* STEP 1: WELCOME SCREEN */}
        {step === 1 && (
          <Animated.View entering={FadeIn} style={styles.stepContainer}>
            <View style={styles.welcomeContainer}>
              <Image 
                source={require('../../assets/images/logo-symbol.png')} 
                style={styles.welcomeLogo} 
                resizeMode="contain"
              />
              <Text style={styles.welcomeTitle}>Core</Text>
              <Text style={styles.welcomeSubtitle}>
                Thiết lập hệ thống tập luyện cá nhân.{"\n"}Kiểm soát từng hiệp tập. Tiến bộ vững chắc.
              </Text>
            </View>
            <View style={styles.fixedBottom}>
              <PrimaryButton
                title="Bắt đầu ngay"
                onPress={handleNext}
                style={styles.primaryBtn}
              />
              <Text style={styles.welcomeFooterText}>Chỉ mất chưa đầy 2 phút.</Text>
            </View>
          </Animated.View>
        )}

        {/* STEP 2: MAIN GOAL */}
        {step === 2 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Mục tiêu của bạn là gì?</Text>
            <Text style={styles.questionSubtitle}>Core sẽ thiết kế lịch tập xoay quanh mục tiêu này.</Text>

            <View style={styles.optionsList}>
              {GOALS.map((opt) => {
                const isSelected = goal === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.goalCard, isSelected && styles.goalCardSelected]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setGoal(opt.value);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.goalCardTitle, isSelected && { color: '#050505' }]}>{opt.title}</Text>
                      <Text style={[styles.goalCardDesc, isSelected && { color: '#333333' }]}>{opt.desc}</Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkCircle}>
                        <Check size={12} color="#050505" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 3: EXPERIENCE LEVEL */}
        {step === 3 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Kinh nghiệm tập luyện?</Text>
            <Text style={styles.questionSubtitle}>Giúp thiết lập khối lượng bài tập và độ khó phù hợp.</Text>

            <View style={styles.optionsList}>
              {LEVELS.map((opt) => {
                const isSelected = level === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.levelCard, isSelected && styles.levelCardSelected]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setLevel(opt.value);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.goalCardTitle, isSelected && { color: '#050505' }]}>{opt.title}</Text>
                      <Text style={[styles.goalCardDesc, isSelected && { color: '#333333' }]}>{opt.desc}</Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkCircle}>
                        <Check size={12} color="#050505" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 4: TRAINING FREQUENCY */}
        {step === 4 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Tần suất tập luyện?</Text>
            <Text style={styles.questionSubtitle}>Chọn số ngày tập mỗi tuần bạn có thể duy trì đều đặn.</Text>

            <View style={styles.freqRow}>
              {[2, 3, 4, 5, 6].map((num) => {
                const isSelected = frequency === num;
                return (
                  <TouchableOpacity
                    key={num}
                    style={[styles.freqPill, isSelected && styles.freqPillSelected]}
                    onPress={() => {
                      Haptics.selectionAsync();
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

            <View style={styles.descCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                {frequency === 4 && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedBadgeText}>KHUYÊN DÙNG</Text>
                  </View>
                )}
                <Text style={styles.descCardHeader}>{frequency} ngày mỗi tuần</Text>
              </View>
              <Text style={styles.descCardBody}>
                {FREQUENCIES.find(f => f.value === frequency)?.desc}
              </Text>
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 5: CHOOSE TRAINING DAYS */}
        {step === 5 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Chọn các ngày tập cụ thể</Text>
            <Text style={styles.questionSubtitle}>Vui lòng chọn đúng {frequency} ngày tập trong tuần.</Text>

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
                    {isToday && (
                      <View style={styles.todayBadge}>
                        <Text style={styles.todayBadgeText}>Hôm nay</Text>
                      </View>
                    )}
                    <Text style={[styles.dayPillText, isSelected && styles.dayPillTextSelected]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedDays.length === frequency ? (
              <Animated.Text entering={FadeIn} style={styles.limitInfoText}>
                Đã chọn đủ {frequency} ngày tập luyện.
              </Animated.Text>
            ) : (
              <Text style={styles.limitInfoTextMuted}>
                Vui lòng chọn đủ {frequency} ngày (hiện tại đã chọn: {selectedDays.length} ngày)
              </Text>
            )}

            <View style={styles.fixedBottom}>
              <PrimaryButton 
                title="Tiếp tục" 
                onPress={handleNext} 
                style={styles.primaryBtn}
                disabled={selectedDays.length !== frequency}
              />
            </View>
          </Animated.View>
        )}

        {/* STEP 6: TRAINING ENVIRONMENT */}
        {step === 6 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Không gian tập luyện?</Text>
            <Text style={styles.questionSubtitle}>Core sẽ lựa chọn bài tập phù hợp với không gian của bạn.</Text>

            <View style={styles.optionsList}>
              {ENVIRONMENTS.map((opt) => {
                const isSelected = environment === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.envCard, isSelected && styles.envCardSelected]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setEnvironment(opt.value);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.envIconWrapper, isSelected && { backgroundColor: 'rgba(0,0,0,0.06)' }]}>
                      {renderEnvironmentIcon(opt.icon, isSelected)}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.goalCardTitle, isSelected && { color: '#050505' }]}>{opt.title}</Text>
                      <Text style={[styles.goalCardDesc, isSelected && { color: '#333333' }]}>{opt.desc}</Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkCircle}>
                        <Check size={12} color="#050505" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 7: EQUIPMENT */}
        {step === 7 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Trang thiết bị có sẵn?</Text>
            <Text style={styles.questionSubtitle}>Chọn các loại thiết bị bạn có thể sử dụng thường xuyên.</Text>

            <View style={styles.equipGrid}>
              {EQUIPMENTS.map((eq) => {
                const isSelected = selectedEquip.includes(eq.value);
                return (
                  <TouchableOpacity
                    key={eq.value}
                    style={[styles.equipChip, isSelected && styles.equipChipSelected]}
                    onPress={() => toggleEquipSelection(eq.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.equipChipText, isSelected && styles.equipChipSelectedText]}>
                      {eq.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 8: SESSION DURATION */}
        {step === 8 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Thời lượng buổi tập?</Text>
            <Text style={styles.questionSubtitle}>Core sẽ giới hạn số hiệp và bài tập trong khoảng này.</Text>

            <View style={styles.optionsList}>
              {DURATIONS.map((opt) => {
                const isSelected = duration === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.durationCard, isSelected && styles.durationCardSelected]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setDuration(opt.value);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.goalCardTitle, isSelected && { color: '#050505' }]}>{opt.title}</Text>
                      <Text style={[styles.goalCardDesc, isSelected && { color: '#333333' }]}>{opt.desc}</Text>
                    </View>
                    {isSelected && (
                      <View style={styles.checkCircle}>
                        <Check size={12} color="#050505" strokeWidth={3} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 9: FOCUS AREAS */}
        {step === 9 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Nhóm cơ ưu tiên?</Text>
            <Text style={styles.questionSubtitle}>Chọn tối đa 3 vùng cơ bạn muốn tập trung phát triển.</Text>

            <View style={styles.equipGrid}>
              {FOCUS_AREAS.map((area) => {
                const isSelected = focusAreas.includes(area.value);
                return (
                  <TouchableOpacity
                    key={area.value}
                    style={[styles.equipChip, isSelected && styles.equipChipSelected]}
                    onPress={() => toggleFocusArea(area.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.equipChipText, isSelected && styles.equipChipSelectedText]}>
                      {area.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {focusAreas.length > 3 && (
              <Text style={styles.limitInfoText}>Vui lòng chọn tối đa 3 nhóm cơ.</Text>
            )}

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
              <TouchableOpacity 
                style={styles.skipBtn} 
                onPress={() => {
                  setFocusAreas([]);
                  handleNext();
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.skipBtnText}>Bỏ qua bước này</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* STEP 10: LIMITATIONS */}
        {step === 10 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Vùng chấn thương hạn chế?</Text>
            <Text style={styles.questionSubtitle}>Giúp Core chọn bài tập tránh gây đau mỏi cơ khớp.</Text>

            <View style={styles.equipGrid}>
              {LIMITATIONS.map((lim) => {
                const isSelected = limitations.includes(lim.value);
                return (
                  <TouchableOpacity
                    key={lim.value}
                    style={[styles.equipChip, isSelected && styles.equipChipSelected]}
                    onPress={() => toggleLimitation(lim.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.equipChipText, isSelected && styles.equipChipSelectedText]}>
                      {lim.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.disclaimerBox}>
              <ShieldAlert size={14} color="#6B6B6B" style={{ marginRight: 6, marginTop: 2 }} />
              <Text style={styles.disclaimerText}>
                Core không đưa ra lời khuyên y tế chuyên khoa. Nếu bạn thấy đau nhói hoặc chấn thương dai dẳng, vui lòng ngừng tập và tham khảo ý kiến bác sĩ.
              </Text>
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton title="Tiếp tục" onPress={handleNext} style={styles.primaryBtn} />
            </View>
          </Animated.View>
        )}

        {/* STEP 11: BASICS & UNITS */}
        {step === 11 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Thông tin cơ bản</Text>
            <Text style={styles.questionSubtitle}>Bạn có thể cập nhật các chỉ số này sau trong hồ sơ cá nhân.</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>TÊN CỦA BẠN *</Text>
              <TextInput
                style={styles.textInput}
                value={name}
                onChangeText={setName}
                placeholder="Nhập tên"
                placeholderTextColor="#6B6B6B"
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>CÂN NẶNG ({unit})</Text>
                <TextInput
                  style={styles.textInput}
                  value={weight}
                  onChangeText={setWeight}
                  placeholder="e.g. 70"
                  placeholderTextColor="#6B6B6B"
                  keyboardType="numeric"
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>CHIỀU CAO (CM)</Text>
                <TextInput
                  style={styles.textInput}
                  value={height}
                  onChangeText={setHeight}
                  placeholder="e.g. 175"
                  placeholderTextColor="#6B6B6B"
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>ĐƠN VỊ ĐO CÂN NẶNG</Text>
              <View style={styles.unitSelector}>
                <TouchableOpacity
                  style={[styles.unitBtn, unit === 'kg' && styles.unitBtnSelected]}
                  onPress={() => setUnit('kg')}
                >
                  <Text style={[styles.unitText, unit === 'kg' && styles.unitTextSelected]}>kg</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.unitBtn, unit === 'lbs' && styles.unitBtnSelected]}
                  onPress={() => setUnit('lbs')}
                >
                  <Text style={[styles.unitText, unit === 'lbs' && styles.unitTextSelected]}>lbs</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton 
                title="Tiếp tục" 
                onPress={handleNext} 
                style={styles.primaryBtn}
                disabled={!name.trim()}
              />
            </View>
          </Animated.View>
        )}

        {/* STEP 12: WORKOUT REMINDERS */}
        {step === 12 && (
          <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Nhắc nhở lịch tập</Text>
            <Text style={styles.questionSubtitle}>Nhận thông báo nhắc nhở vào những ngày bạn đăng ký lịch tập.</Text>

            <View style={styles.glassReminderCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Bell size={18} color="#FFFFFF" style={{ marginRight: Spacing.sm }} />
                <Text style={styles.reminderTitle}>Thông báo nhắc nhở</Text>
              </View>

              <Text style={styles.reminderDayListLabel}>CÁC NGÀY TẬP ĐÃ CHỌN</Text>
              <Text style={styles.reminderDayList}>
                {selectedDays.sort((a, b) => a - b).map(d => DAYS.find(day => day.value === d)?.label).join(' · ')}
              </Text>

              <View style={styles.timeRow}>
                <View>
                  <Text style={styles.reminderTimeLabel}>THỜI GIAN NHẮC</Text>
                  <Text style={styles.reminderTime}>{reminderTime}</Text>
                </View>
                <TouchableOpacity style={styles.changeTimeBtn} activeOpacity={0.7}>
                  <Text style={styles.changeTimeText}>Đổi giờ</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fixedBottom}>
              <PrimaryButton 
                title="Bật nhắc nhở" 
                onPress={() => {
                  setRemindersEnabled(true);
                  handleNext();
                }} 
                style={styles.primaryBtn} 
              />
              <TouchableOpacity 
                style={styles.skipBtn} 
                onPress={() => {
                  setRemindersEnabled(false);
                  handleNext();
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.skipBtnText}>Để sau</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* STEP 13: PLAN PREVIEW */}
        {step === 13 && (
          <Animated.View entering={FadeIn} style={styles.stepContainer}>
            <Text style={styles.questionTitle}>Giáo án của bạn đã sẵn sàng</Text>
            <Text style={styles.questionSubtitle}>Xem trước lịch tập chi tiết trước khi bắt đầu.</Text>

            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="large" style={{ marginVertical: Spacing.xl }} />
            ) : (
              <View style={styles.previewList}>
                {previewRoutines.map((routine) => {
                  const isRest = routine.is_rest === 1;
                  const dayIndex = routine.day_of_week;
                  const isToday = getTodayIndex() === dayIndex;
                  const exs = previewExercises[routine.id] || [];

                  return (
                    <TouchableOpacity
                      key={routine.id}
                      style={[
                        styles.previewDayCard, 
                        isRest && styles.previewDayCardRest,
                        isToday && styles.previewDayCardToday
                      ]}
                      onPress={() => {
                        if (!isRest) {
                          setSelectedDayDetail({ routine, exercises: exs });
                          setBottomSheetVisible(true);
                        }
                      }}
                      disabled={isRest}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Text style={styles.previewDayName}>
                            {DAYS.find(d => d.value === dayIndex)?.label}
                          </Text>
                          {isToday && (
                            <View style={styles.todayBadgeSmall}>
                              <Text style={styles.todayBadgeSmallText}>Hôm nay</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.previewRoutineName, isRest && styles.previewRoutineNameRest]}>
                          {isRest ? 'Ngày Nghỉ Ngơi' : translateRoutineName(routine.name)}
                        </Text>
                        {!isRest && (
                          <Text style={styles.previewMuscleText} numberOfLines={1}>
                            {exs.map(e => translateMuscleGroupName(e.primary_muscle)).filter((v, i, self) => self.indexOf(v) === i).join(' · ')}
                          </Text>
                        )}
                      </View>
                      {!isRest && (
                        <ChevronLeft size={16} color="#A3A3A3" style={{ transform: [{ rotate: '180deg' }] }} />
                      )}
                    </TouchableOpacity>
                  );
                })}

                {/* Summary Card */}
                <View style={styles.summaryGlassCard}>
                  <View style={styles.summaryItem}>
                    <Dumbbell size={14} color="#A3A3A3" style={{ marginRight: 6 }} />
                    <Text style={styles.summaryVal}>{frequency} buổi tập / tuần</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Clock size={14} color="#A3A3A3" style={{ marginRight: 6 }} />
                    <Text style={styles.summaryVal}>~{duration} phút / buổi</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Info size={14} color="#A3A3A3" style={{ marginRight: 6 }} />
                    <Text style={styles.summaryVal} numberOfLines={1}>
                      Mục tiêu: {GOALS.find(g => g.value === goal)?.title || 'Tập luyện'}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            <View style={[styles.fixedBottom, { marginTop: Spacing.xl }]}>
              <PrimaryButton 
                title="Bắt đầu với lịch tập mẫu" 
                onPress={handleFinish} 
                style={styles.primaryBtn} 
                loading={loading}
              />
              
              <TouchableOpacity 
                style={styles.emptyPlanBtn} 
                onPress={handleFinishEmpty}
                activeOpacity={0.75}
              >
                <Text style={styles.emptyPlanBtnText}>Tự tạo bài tập sau (Lịch trống)</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.skipBtn} 
                onPress={handleBack}
                activeOpacity={0.7}
              >
                <Text style={styles.skipBtnText}>Sửa đổi thông số</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* BOTTOM SHEET FOR ROUTINE PREVIEW */}
      <Modal
        visible={bottomSheetVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setBottomSheetVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setBottomSheetVisible(false)}
        >
          <View style={styles.bottomSheetContainer}>
            <View style={styles.bottomSheetInner}>
              {/* Drag Handle */}
              <View style={styles.dragHandle} />
              
              {selectedDayDetail && (
                <>
                  <Text style={styles.sheetTitle}>{translateRoutineName(selectedDayDetail.routine.name)}</Text>
                  <Text style={styles.sheetSubTitle}>
                    {selectedDayDetail.exercises.length} Bài Tập • Buổi tập mẫu
                  </Text>

                  <FlatList
                    data={selectedDayDetail.exercises}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={{ paddingVertical: Spacing.md }}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item, index }) => (
                      <View style={styles.sheetExerciseItem}>
                        <View style={styles.sheetIndexCircle}>
                          <Text style={styles.sheetIndexText}>{index + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sheetExName}>{item.exercise_name}</Text>
                          <Text style={styles.sheetExMuscle}>{translateMuscleGroupName(item.primary_muscle)}</Text>
                        </View>
                      </View>
                    )}
                  />
                  
                  <TouchableOpacity
                    style={styles.sheetCloseBtn}
                    onPress={() => setBottomSheetVisible(false)}
                  >
                    <Text style={styles.sheetCloseBtnText}>Đóng</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
  },
  backBtn: {
    padding: 6,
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
    width: '80%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
  },
  progressText: {
    color: '#6B6B6B',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 60,
  },
  stepContainer: {
    flex: 1,
    width: '100%',
  },
  
  // Welcome step styles
  welcomeContainer: {
    alignItems: 'center',
    marginTop: SCREEN_HEIGHT * 0.16,
    marginBottom: SCREEN_HEIGHT * 0.1,
  },
  welcomeLogo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  welcomeTitle: {
    color: '#FFFFFF',
    fontSize: 42,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  welcomeSubtitle: {
    color: '#A3A3A3',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },
  welcomeFooterText: {
    color: '#6B6B6B',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 10,
  },

  // Survey Questions common styles
  questionTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  questionSubtitle: {
    color: '#A3A3A3',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 32,
  },

  optionsList: {
    gap: 12,
  },
  fixedBottom: {
    marginTop: 40,
    width: '100%',
  },
  primaryBtn: {
    height: 56,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },

  // Goal Screen Card style
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  goalCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  goalCardTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  goalCardDesc: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 18,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },

  // Level Card style
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 20,
    height: 96,
  },
  levelCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },

  // Frequency Screen styles
  freqRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 24,
  },
  freqPill: {
    flex: 1,
    height: 60,
    borderRadius: 18,
    backgroundColor: '#111111',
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
    fontSize: 20,
    fontWeight: '700',
  },
  freqPillTextSelected: {
    color: '#050505',
  },
  descCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    padding: 20,
  },
  recommendedBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 10,
  },
  recommendedBadgeText: {
    color: '#D4AF37',
    fontSize: 9,
    fontWeight: '800',
  },
  descCardHeader: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  descCardBody: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 18,
  },

  // Days Screen styles
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  dayPill: {
    width: (SCREEN_WIDTH - 60) / 4,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dayPillSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  dayPillText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '600',
  },
  dayPillTextSelected: {
    color: '#050505',
    fontWeight: '700',
  },
  todayBadge: {
    position: 'absolute',
    top: 4,
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  todayBadgeText: {
    color: '#D4AF37',
    fontSize: 7,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  limitInfoText: {
    color: '#A3A3A3',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  limitInfoTextMuted: {
    color: '#6B6B6B',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },

  // Environment styles
  envCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  envCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  envIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },

  // Equipments styles
  equipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  equipChip: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.pill,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  equipChipSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  equipChipText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '600',
  },
  equipChipSelectedText: {
    color: '#050505',
    fontWeight: '700',
  },

  // Duration styles
  durationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  durationCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },

  // Focus and Limitation styles
  skipBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 8,
  },
  skipBtnText: {
    color: '#6B6B6B',
    fontSize: 14,
    fontWeight: '600',
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    padding: 14,
    borderRadius: 16,
    marginTop: 24,
  },
  disclaimerText: {
    color: '#6B6B6B',
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },

  // Basics Input styles
  inputGroup: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    color: '#A3A3A3',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    color: '#FFFFFF',
    paddingHorizontal: 16,
    height: 54,
    fontSize: FontSize.md,
  },
  unitSelector: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  unitBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnSelected: {
    backgroundColor: '#FFFFFF',
  },
  unitText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '700',
  },
  unitTextSelected: {
    color: '#050505',
  },

  // Reminder Step styles
  glassReminderCard: {
    backgroundColor: 'rgba(24, 24, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 20,
    marginTop: 10,
  },
  reminderTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  reminderDayListLabel: {
    color: '#6B6B6B',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  reminderDayList: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingTop: 16,
  },
  reminderTimeLabel: {
    color: '#6B6B6B',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  reminderTime: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
  },
  changeTimeBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  changeTimeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // Preview Plan Step styles
  previewList: {
    gap: 10,
    marginTop: 10,
  },
  previewDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  previewDayCardRest: {
    backgroundColor: '#0C0C0C',
    borderColor: 'rgba(255, 255, 255, 0.02)',
    opacity: 0.55,
  },
  previewDayCardToday: {
    borderColor: 'rgba(212, 175, 55, 0.3)',
    backgroundColor: 'rgba(212, 175, 55, 0.02)',
  },
  previewDayName: {
    color: '#A3A3A3',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  todayBadgeSmall: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  todayBadgeSmallText: {
    color: '#D4AF37',
    fontSize: 8,
    fontWeight: '800',
  },
  previewRoutineName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  previewRoutineNameRest: {
    color: '#6B6B6B',
  },
  previewMuscleText: {
    color: '#A3A3A3',
    fontSize: 11,
    marginTop: 4,
  },
  summaryGlassCard: {
    backgroundColor: 'rgba(24, 24, 24, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 16,
    marginTop: 8,
    gap: 8,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryVal: {
    color: '#A3A3A3',
    fontSize: 12,
    fontWeight: '600',
  },

  // Bottom Sheet Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    width: '100%',
    maxHeight: SCREEN_HEIGHT * 0.75,
    backgroundColor: 'rgba(20, 20, 20, 0.96)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  bottomSheetInner: {
    padding: Spacing.lg,
    paddingTop: Spacing.md,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  sheetSubTitle: {
    color: '#A3A3A3',
    fontSize: 13,
    marginTop: 2,
    marginBottom: 6,
  },
  sheetExerciseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    padding: Spacing.md,
    marginBottom: 8,
  },
  sheetIndexCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  sheetIndexText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sheetExName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sheetExMuscle: {
    color: '#A3A3A3',
    fontSize: 11,
    marginTop: 2,
  },
  sheetCloseBtn: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  sheetCloseBtnText: {
    color: '#050505',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyPlanBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 8,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 18,
    backgroundColor: 'transparent',
    height: 56,
  },
  emptyPlanBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
