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
  Keyboard,
  TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Dumbbell } from 'lucide-react-native';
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

import PrimaryButton from '@/components/core/PrimaryButton';
import { RulerPicker } from '@/components/core';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const TOTAL_STEPS = 4;

const DAYS = [
  { value: 0, label: 'T2' },
  { value: 1, label: 'T3' },
  { value: 2, label: 'T4' },
  { value: 3, label: 'T5' },
  { value: 4, label: 'T6' },
  { value: 5, label: 'T7' },
  { value: 6, label: 'CN' },
];

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Profile data starts as empty for fresh setup
  const [name, setName] = useState('');
  const [weight, setWeight] = useState(70);
  const [height, setHeight] = useState(170);
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');

  // Workout Schedule States
  const [frequency, setFrequency] = useState(4);
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 2, 4, 6]); // T2, T4, T6, CN

  // Carousel slide animation
  const slideOffset = useSharedValue(0);
  useEffect(() => {
    slideOffset.value = withTiming(- (step - 1) * SCREEN_WIDTH, {
      duration: 350,
      easing: Easing.out(Easing.cubic),
    });
  }, [step]);

  const animatedSlideStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: slideOffset.value }],
    };
  });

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

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Validations
    if (step === 2 && !name.trim()) {
      alert('Vui lòng nhập tên của bạn');
      return;
    }
    if (step === 3 && selectedDays.length !== frequency) {
      return; // Must select correct amount of days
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
      const db = await getDatabase();
      // Clear out existing routines & exercises to start completely fresh
      await db.runAsync('DELETE FROM routine_exercises');
      await db.runAsync('DELETE FROM routines');
      await db.runAsync('DELETE FROM weight_logs');
      await db.runAsync('DELETE FROM water_logs');
      await db.runAsync('DELETE FROM calorie_logs');

      // Initialize 7 default routines (Monday to Sunday) as Rest Days (empty / unconfigured)
      const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      for (let i = 0; i < 7; i++) {
        await db.runAsync(
          'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 1)',
          [dayNames[i], '', i]
        );
      }

      // 2. Save user profile details
      await updateUserProfile({
        name: name.trim(),
        goal: 'stay_fit',
        experience_level: 'beginner',
        height: height,
        weight: weight,
        training_days_per_week: frequency,
        training_environment: 'gym',
        equipment: 'Barbell,Dumbbell,Bench,Machines,Cable',
        preferred_duration: 60,
        priority_muscles: '',
        onboarding_completed: 1,
      });

      // Schedule notifications reminder at 18:00
      try {
        await scheduleWorkoutReminder(18, 0, selectedDays);
        await AsyncStorage.setItem('reminders_enabled', 'true');
        await AsyncStorage.setItem('reminder_time', '18:00');
      } catch (ne) {
        console.warn('Failed to schedule notifications:', ne);
      }

      // 3. Navigate to main tab page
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

  const getTodayIndex = () => {
    const today = new Date().getDay();
    return today === 0 ? 6 : today - 1;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Full screen background image for Step 1, or LinearGradient for steps 2-4 */}
      {step === 1 ? (
        <View style={StyleSheet.absoluteFillObject}>
          <Image 
            source={require('../../assets/images/onboarding_welcome_bg.png')} 
            style={styles.fullBackgroundImage}
            resizeMode="cover"
          />
          <View style={styles.fullImageOverlay} />
        </View>
      ) : (
        <LinearGradient
          colors={['#242428', '#080808']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.8, y: 0.65 }}
          style={StyleSheet.absoluteFillObject}
        />
      )}

      {/* Header */}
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
                { width: `${(step / TOTAL_STEPS) * 100}%` }
              ]} 
            />
          </View>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.carouselContainer}>
        <Animated.View style={[styles.slidesContainer, animatedSlideStyle]}>
          
          {/* STEP 1: WELCOME SCREEN (Sleek, left-aligned, welcome-bg backdrop) */}
          <View style={styles.slidePage}>
            <View style={styles.welcomeWrapper}>
              {/* Bottom half main aligned contents */}
              <View style={styles.bottomContentBox}>
                <View style={styles.logoRow}>
                  <Text style={styles.appBrandName}>Core</Text>
                </View>

                <Text style={styles.heroText}>
                  Kỷ luật tập luyện,{"\n"}Làm chủ thể hình
                </Text>

                <Text style={styles.heroDesc}>
                  Core đồng hành cùng bạn thiết lập kỷ luật tập luyện cá nhân. Ghi lại chuẩn xác từng hiệp tập, theo dõi tiến trình và bứt phá giới hạn mỗi ngày.
                </Text>

                <View style={styles.welcomeActionContainer}>
                  <PrimaryButton
                    title="Bắt đầu ngay"
                    onPress={handleNext}
                    style={styles.welcomeBtn}
                  />
                  <Text style={styles.welcomeFooterText}>Chỉ mất chưa đầy 1 phút.</Text>
                </View>
              </View>
            </View>
          </View>

          {/* STEP 2: BASICS (Name, Weight, Height, Unit) */}
          <View style={styles.slidePage}>
            <ScrollView 
              showsVerticalScrollIndicator={false} 
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: 20, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.questionTitle}>Thông tin của bạn</Text>
                <Text style={styles.questionSubtitle}>Chúng tôi sẽ lưu trữ các chỉ số này trong hồ sơ cá nhân để tính toán kết quả tập luyện.</Text>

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
                <View style={{ gap: 16, marginBottom: Spacing.md }}>
                  {/* Weight Card */}
                  <View style={[styles.sliderCard, { backgroundColor: 'rgba(212, 175, 55, 0.03)', borderColor: 'rgba(212, 175, 55, 0.12)' }]}>
                    <View style={styles.sliderHeader}>
                      <Text style={styles.sliderTitle}>CÂN NẶNG</Text>
                      <Text style={[styles.sliderValue, { color: Colors.gold }]}>
                        {unit === 'kg' ? weight.toFixed(1).replace('.', ',') : Math.round(weight)} <Text style={styles.sliderUnit}>{unit}</Text>
                      </Text>
                    </View>
                    <RulerPicker
                      min={unit === 'kg' ? 30 : 66}
                      max={unit === 'kg' ? 180 : 396}
                      value={weight}
                      onChange={setWeight}
                      unit={unit}
                      themeColor={Colors.gold}
                      step={unit === 'kg' ? 0.1 : 1}
                    />
                  </View>

                  {/* Height Card */}
                  <View style={[styles.sliderCard, { backgroundColor: 'rgba(0, 245, 212, 0.03)', borderColor: 'rgba(0, 245, 212, 0.12)' }]}>
                    <View style={styles.sliderHeader}>
                      <Text style={styles.sliderTitle}>CHIỀU CAO</Text>
                      <Text style={[styles.sliderValue, { color: '#00F5D4' }]}>{height} <Text style={styles.sliderUnit}>cm</Text></Text>
                    </View>
                    <RulerPicker
                      min={100}
                      max={220}
                      value={height}
                      onChange={setHeight}
                      unit="cm"
                      themeColor="#00F5D4"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>ĐƠN VỊ ĐO CÂN NẶNG</Text>
                  <View style={styles.unitSelector}>
                    <TouchableOpacity
                      style={[styles.unitBtn, unit === 'kg' && styles.unitBtnSelected]}
                      onPress={() => {
                        if (unit === 'lbs') {
                          setWeight(Math.round(weight / 2.20462));
                        }
                        setUnit('kg');
                      }}
                    >
                      <Text style={[styles.unitText, unit === 'kg' && styles.unitTextSelected]}>kg</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.unitBtn, unit === 'lbs' && styles.unitBtnSelected]}
                      onPress={() => {
                        if (unit === 'kg') {
                          setWeight(Math.round(weight * 2.20462));
                        }
                        setUnit('lbs');
                      }}
                    >
                      <Text style={[styles.unitText, unit === 'lbs' && styles.unitTextSelected]}>lbs</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <View style={[styles.fixedBottom, { marginTop: 24 }]}>
                <PrimaryButton 
                  title="Tiếp tục" 
                  onPress={handleNext} 
                  style={styles.primaryBtn}
                  disabled={!name.trim()}
                />
              </View>
            </ScrollView>
          </View>

          {/* STEP 3: TRAINING FREQUENCY & SPECIFIC DAYS */}
          <View style={styles.slidePage}>
            <ScrollView 
              showsVerticalScrollIndicator={false} 
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: 20, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.questionTitle}>Lịch tập hàng tuần</Text>
                <Text style={styles.questionSubtitle}>Chọn tần suất và ngày cụ thể trong tuần bạn muốn tập luyện.</Text>

                <Text style={styles.inputLabel}>TẦN SUẤT (SỐ BUỔI TẬP / TUẦN)</Text>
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

                <Text style={[styles.inputLabel, { marginTop: 16 }]}>CHỌN {frequency} NGÀY TẬP TRONG TUẦN</Text>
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
                        {isToday && <View style={[styles.todayDot, isSelected && { backgroundColor: '#050505' }]} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedDays.length === frequency ? (
                  <Text style={styles.limitInfoText}>
                    Đã chọn đủ {frequency} ngày tập luyện.
                  </Text>
                ) : (
                  <Text style={styles.limitInfoTextMuted}>
                    Vui lòng chọn đủ {frequency} ngày (đã chọn: {selectedDays.length}/{frequency})
                  </Text>
                )}
              </View>

              <View style={[styles.fixedBottom, { marginTop: 24 }]}>
                <PrimaryButton 
                  title="Tiếp tục" 
                  onPress={handleNext} 
                  style={styles.primaryBtn}
                  disabled={selectedDays.length !== frequency}
                />
              </View>
            </ScrollView>
          </View>

          {/* STEP 4: FINISH & INITIALIZE EMPTY routines */}
          <View style={styles.slidePage}>
            <View style={{ flex: 1, width: '100%', justifyContent: 'space-between', paddingBottom: 24 }}>
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)', justifyContent: 'center', alignItems: 'center', marginBottom: 30, shadowColor: '#000000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 15, elevation: 8 }}>
                  <Dumbbell size={56} color="#FFFFFF" />
                </View>
                <Text style={[styles.questionTitle, { textAlign: 'center', marginBottom: 12 }]}>Mọi thứ đã sẵn sàng</Text>
                <Text style={[styles.questionSubtitle, { textAlign: 'center', maxWidth: '85%', color: '#8E8E93', lineHeight: 22 }]}>
                  Hệ thống đã chuẩn bị lịch tập trống. Bạn sẽ tự do thêm và thiết kế giáo án bài tập của riêng mình.
                </Text>
              </View>

              <View style={{ width: '100%' }}>
                <PrimaryButton 
                  title="Bắt đầu tập luyện" 
                  onPress={handleFinish} 
                  style={styles.primaryBtn} 
                  loading={loading}
                />
                <TouchableOpacity 
                  style={styles.skipBtn} 
                  onPress={handleBack}
                  activeOpacity={0.7}
                >
                  <Text style={styles.skipBtnText}>Sửa đổi thông tin</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

        </Animated.View>
      </View>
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
    zIndex: 10,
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
    paddingHorizontal: 24,
    flex: 1,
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
    backgroundColor: 'rgba(5, 5, 5, 0.58)',
  },
  welcomeWrapper: {
    flex: 1,
    width: SCREEN_WIDTH,
    marginLeft: -24,
    marginRight: -24,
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
    marginBottom: 16,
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
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  heroDesc: {
    color: '#B3B3B3',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 32,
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
    color: '#6B6B6B',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 10,
  },
  questionTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  questionSubtitle: {
    color: '#A3A3A3',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 28,
  },
  fixedBottom: {
    marginTop: 36,
    width: '100%',
  },
  primaryBtn: {
    height: 56,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
  },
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
  daysGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 18,
    width: '100%',
  },
  dayPill: {
    width: (SCREEN_WIDTH - 48 - 48) / 7,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#111111',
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
    color: '#A3A3A3',
    fontSize: 13,
    fontWeight: '700',
  },
  dayPillTextSelected: {
    color: '#050505',
    fontWeight: '800',
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4AF37',
    marginTop: 2,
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
    fontSize: 16,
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
  sliderCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    width: '100%',
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
    alignItems: 'baseline',
  },
  sliderTitle: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sliderValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  sliderUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  welcomeContainer: {
    alignItems: 'center',
    width: '100%',
  },
});
