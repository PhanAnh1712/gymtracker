import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Dimensions
} from 'react-native';
import { router } from 'expo-router';
import { X, Moon, Dumbbell, MoreVertical, Check, FolderPlus, HelpCircle } from 'lucide-react-native';
import { ScreenTransition, SuccessConfirmationSheet } from '@/components/core';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase } from '@/database/db';
import { useLanguage } from '@/context/LanguageContext';
import PrimaryButton from '@/components/core/PrimaryButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface DayPlan {
  dayNameEn: string;
  dayNameVi: string;
  isRest: boolean;
  focusMuscles: string[];
}

export default function NewPlanScreen() {
  const { t, language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [activeDayIdx, setActiveDayIdx] = useState<number | null>(null);
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [savedPlanName, setSavedPlanName] = useState('');
  const [savedPlanExCount, setSavedPlanExCount] = useState(0);

  // Default: all rest days
  const [days, setDays] = useState<DayPlan[]>([
    { dayNameEn: 'Monday', dayNameVi: 'Thứ Hai', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Tuesday', dayNameVi: 'Thứ Ba', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Wednesday', dayNameVi: 'Thứ Tư', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Thursday', dayNameVi: 'Thứ Năm', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Friday', dayNameVi: 'Thứ Sáu', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Saturday', dayNameVi: 'Thứ Bảy', isRest: true, focusMuscles: [] },
    { dayNameEn: 'Sunday', dayNameVi: 'Chủ Nhật', isRest: true, focusMuscles: [] },
  ]);

  const musclesList = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];

  const handleOpenMenu = (index: number) => {
    setActiveDayIdx(index);
    setIsMenuVisible(true);
  };

  const handleToggleDayType = (isRest: boolean) => {
    if (activeDayIdx === null) return;
    const updated = [...days];
    updated[activeDayIdx] = {
      ...updated[activeDayIdx],
      isRest,
      focusMuscles: isRest ? [] : ['Chest'], // Default focus muscle
    };
    setDays(updated);
  };

  const handleToggleMuscle = (muscle: string) => {
    if (activeDayIdx === null) return;
    const updated = [...days];
    const currentMuscles = updated[activeDayIdx].focusMuscles;
    
    if (currentMuscles.includes(muscle)) {
      if (currentMuscles.length > 1) {
        updated[activeDayIdx].focusMuscles = currentMuscles.filter(m => m !== muscle);
      }
    } else {
      updated[activeDayIdx].focusMuscles = [...currentMuscles, muscle];
    }
    setDays(updated);
  };

  const handleCreatePlan = async () => {
    const hasWorkoutDay = days.some(d => !d.isRest);
    if (!hasWorkoutDay) {
      Alert.alert(
        language === 'vi' ? 'Không có ngày tập' : 'No workout days',
        language === 'vi' ? 'Vui lòng chọn ít nhất một ngày tập luyện.' : 'Please select at least one workout day.'
      );
      return;
    }

    setLoading(true);
    try {
      const db = await getDatabase();
      
      // Delete old plan
      await db.execAsync('DELETE FROM routine_exercises');
      await db.execAsync('DELETE FROM routines');

      // Create new routines for 7 days
      let totalExCount = 0;
      for (let day = 0; day < 7; day++) {
        const d = days[day];
        if (d.isRest) {
          await db.runAsync(
            'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 1)',
            [d.dayNameEn, 'Rest day', day]
          );
        } else {
          const musclesLabel = d.focusMuscles.join(', ');
          const name = d.focusMuscles.length === 1 
            ? `${d.focusMuscles[0]} Day`
            : `${d.focusMuscles.slice(0, 2).join(' & ')} Day`;

          const result = await db.runAsync(
            'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
            [name, musclesLabel, day]
          );
          const routineId = result.lastInsertRowId;

          // Select exercises for muscles
          const selectedExs: any[] = [];
          for (const muscle of d.focusMuscles) {
            const list = await db.getAllAsync<any>(
              'SELECT id FROM exercises WHERE primary_muscle = ? ORDER BY RANDOM() LIMIT 3',
              [muscle]
            );
            selectedExs.push(...list);
          }

          // Insert exercises
          for (let i = 0; i < Math.min(selectedExs.length, 6); i++) {
            const exId = selectedExs[i].id;
            await db.runAsync(
              'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, 4, 10, 90)',
              [routineId, exId, i]
            );
            totalExCount++;
          }
        }
      }

      // Update onboarding flag just in case
      await db.runAsync('UPDATE user_profile SET onboarding_completed = 1');

      setSavedPlanName(language === 'vi' ? 'Giáo án tập luyện tuần' : 'Weekly Training Plan');
      setSavedPlanExCount(totalExCount);
      setLoading(false);
      setConfirmVisible(true);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to create plan');
      setLoading(false);
    }
  };

  const currentDayConfig = activeDayIdx !== null ? days[activeDayIdx] : null;

  return (
    <ScreenTransition preset="spring">
      <SafeAreaView style={{ flex: 1 }}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn} activeOpacity={0.7}>
          <X size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{language === 'vi' ? 'Thiết lập Giáo án' : 'New Plan'}</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Intro */}
        <View style={styles.introCard}>
          <FolderPlus size={32} color="#FFFFFF" style={{ marginBottom: Spacing.sm }} />
          <Text style={styles.introTitle}>
            {language === 'vi' ? 'Tùy chỉnh lịch tuần' : 'Customize Weekly Plan'}
          </Text>
          <Text style={styles.introText}>
            {language === 'vi' 
              ? 'Tùy chỉnh các ngày tập và ngày nghỉ theo lịch biểu cá nhân của bạn. Nhấn vào các ngày để thay đổi nhóm cơ tập.'
              : 'Choose which days are rest days or workout days. Click any card to customize muscle focuses.'}
          </Text>
        </View>

        {/* Days Grid */}
        <View style={styles.gridContainer}>
          {days.map((d, index) => {
            const label = language === 'vi' ? d.dayNameVi : d.dayNameEn;
            const subtitle = d.isRest 
              ? (language === 'vi' ? 'Nghỉ ngơi' : 'Rest day')
              : `${d.focusMuscles.map(m => t(m)).join(', ')}`;

            return (
              <TouchableOpacity
                key={index}
                style={styles.dayCardWrapper}
                onPress={() => handleOpenMenu(index)}
                activeOpacity={0.85}
              >
                <View style={[styles.dayCard, !d.isRest && styles.dayCardActive]}>
                  {d.isRest ? (
                    <Moon size={40} color="#A3A3A3" fill="#A3A3A3" style={styles.moonIcon} />
                  ) : (
                    <Dumbbell size={40} color="#FFFFFF" style={styles.dumbbellIcon} />
                  )}
                </View>
                <View style={styles.dayDetails}>
                  <View style={styles.dayHeaderRow}>
                    <Text style={styles.dayName}>{label}</Text>
                    <TouchableOpacity onPress={() => handleOpenMenu(index)} style={styles.moreBtn}>
                      <MoreVertical size={16} color="#A3A3A3" />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.daySub} numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Create Button */}
        <PrimaryButton
          title={language === 'vi' ? 'Thiết Lập Giáo Án' : 'Create Plan'}
          onPress={handleCreatePlan}
          loading={loading}
          style={styles.createBtn}
        />
      </ScrollView>

      {/* Customize Day Modal */}
      <Modal
        visible={isMenuVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsMenuVisible(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setIsMenuVisible(false)}
        >
          <View style={styles.modalContent}>
            {currentDayConfig && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {language === 'vi' ? currentDayConfig.dayNameVi : currentDayConfig.dayNameEn}
                  </Text>
                  <TouchableOpacity onPress={() => setIsMenuVisible(false)} style={styles.modalCloseBtn}>
                    <X size={20} color={Colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                {/* Day Type Selector */}
                <View style={styles.typeSelectorRow}>
                  <TouchableOpacity
                    style={[styles.typeBtn, currentDayConfig.isRest && styles.typeBtnActive]}
                    onPress={() => handleToggleDayType(true)}
                  >
                    <Moon size={18} color={currentDayConfig.isRest ? '#050505' : '#FFFFFF'} />
                    <Text style={[styles.typeText, currentDayConfig.isRest && styles.typeTextActive]}>
                      {language === 'vi' ? 'Ngày nghỉ' : 'Rest Day'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.typeBtn, !currentDayConfig.isRest && styles.typeBtnActive]}
                    onPress={() => handleToggleDayType(false)}
                  >
                    <Dumbbell size={18} color={!currentDayConfig.isRest ? '#050505' : '#FFFFFF'} />
                    <Text style={[styles.typeText, !currentDayConfig.isRest && styles.typeTextActive]}>
                      {language === 'vi' ? 'Tập luyện' : 'Workout Day'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Muscle Focuses Selection */}
                {!currentDayConfig.isRest && (
                  <View style={styles.musclesSection}>
                    <Text style={styles.musclesTitle}>
                      {language === 'vi' ? 'NHÓM CƠ TẬP TRUNG' : 'MUSCLE FOCUSES'}
                    </Text>
                    <View style={styles.musclesGrid}>
                      {musclesList.map((muscle) => {
                        const isSelected = currentDayConfig.focusMuscles.includes(muscle);
                        return (
                          <TouchableOpacity
                            key={muscle}
                            style={[styles.musclePill, isSelected && styles.musclePillActive]}
                            onPress={() => handleToggleMuscle(muscle)}
                          >
                            <Text style={[styles.muscleText, isSelected && styles.muscleTextActive]}>
                              {t(muscle)}
                            </Text>
                            {isSelected && <Check size={12} color="#050505" style={{ marginLeft: 4 }} />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}

                <TouchableOpacity 
                  style={styles.modalDoneBtn}
                  onPress={() => setIsMenuVisible(false)}
                >
                  <Text style={styles.modalDoneBtnText}>
                    {language === 'vi' ? 'Hoàn tất' : 'Done'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
      <SuccessConfirmationSheet
        visible={confirmVisible}
        type="plan"
        name={savedPlanName}
        exerciseCount={savedPlanExCount}
        durationMinutes={savedPlanExCount * 10}
        language={language}
        onPrimaryPress={() => {
          setConfirmVisible(false);
          router.replace('/plan');
        }}
        onSecondaryPress={() => {
          setConfirmVisible(false);
          router.replace('/plan');
        }}
      />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 50,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  closeBtn: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  headerRightPlaceholder: {
    width: 40,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 60,
  },
  introCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  introTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  introText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 6,
    lineHeight: 18,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  dayCardWrapper: {
    width: (SCREEN_WIDTH - 48 - 12) / 2,
    marginBottom: Spacing.md,
  },
  dayCard: {
    aspectRatio: 1.1,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayCardActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  moonIcon: {
    opacity: 0.8,
  },
  dumbbellIcon: {
    opacity: 0.9,
  },
  dayDetails: {
    marginTop: Spacing.sm,
    paddingHorizontal: 4,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayName: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.bold,
  },
  moreBtn: {
    padding: 2,
  },
  daySub: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs - 1,
    marginTop: 2,
  },
  createBtn: {
    marginTop: Spacing.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  modalCloseBtn: {
    padding: 4,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: Spacing.lg,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 11,
    gap: 6,
  },
  typeBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  typeText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  typeTextActive: {
    color: '#050505',
    fontWeight: FontWeight.bold,
  },
  musclesSection: {
    marginBottom: Spacing.lg,
  },
  musclesTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.2,
    marginBottom: Spacing.sm,
  },
  musclesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  musclePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#181818',
    borderRadius: Radius.button,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  musclePillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  muscleText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs + 1,
    fontWeight: FontWeight.semibold,
  },
  muscleTextActive: {
    color: '#050505',
    fontWeight: FontWeight.bold,
  },
  modalDoneBtn: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: Radius.button,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  modalDoneBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
});
