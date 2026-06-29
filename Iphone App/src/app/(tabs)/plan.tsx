import React, { useState } from 'react';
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
  Modal,
  FlatList,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';
import { InteractionManager } from 'react-native';
import { Dumbbell, Calendar, Check, Plus, Clock, Award, Timer, Moon, Heart, ChevronRight, PencilLine, X, Search } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  createCustomExercise,
  type Routine,
  type RoutineExercise,
  type Exercise,
} from '@/database/db';
import { CoreCard, PrimaryButton, ScreenTransition, SwipeableRow, SwapExerciseSheet, PopUpItem, AddExerciseSheet, ExerciseDetailSheet, SuccessToast, AddRoutineSkeleton } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import { Image as ExpoImage } from 'expo-image';
import { getExerciseMedia } from '@/constants/exerciseMedia';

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

let globalSelectedDay = -1;

export default function Plan() {
  const { t, language } = useLanguage();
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

  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(12);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const triggerContentAnimation = () => {
    contentOpacity.value = withTiming(1, { duration: 450, easing: Easing.bezier(0.25, 1, 0.5, 1) });
    contentTranslateY.value = withTiming(0, { duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1) });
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

  // Segment control tab state
  const [activeSegment, setActiveSegment] = useState<'weekly' | 'library'>('weekly');
  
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

  useFocusEffect(
    React.useCallback(() => {
      // Reset animations
      contentOpacity.value = 0;
      contentTranslateY.value = 12;
      setDataReady(false);
      
      const task = InteractionManager.runAfterInteractions(() => {
        loadPlanData();
      });
      return () => task.cancel();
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

  const filteredExercises = allLibraryExercises.filter(ex => {
    const nameMatch = ex.name.toLowerCase().includes(librarySearchQuery.toLowerCase());
    const muscleMatch = !selectedMuscle || ex.primary_muscle.toLowerCase() === selectedMuscle.toLowerCase();
    const equipmentMatch = !selectedEquipment || (ex.equipment && ex.equipment.toLowerCase() === selectedEquipment.toLowerCase());
    return nameMatch && muscleMatch && equipmentMatch;
  });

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
              {activeSegment === 'weekly' ? t('plan.weekly_plan') : t('plan.library_plan')}
            </Text>
          </View>
        </View>

        {/* Segmented Control */}
        <View style={{
          flexDirection: 'row',
          backgroundColor: '#111111',
          padding: 4,
          borderRadius: Radius.button,
          marginHorizontal: Spacing.md,
          marginBottom: Spacing.md,
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.05)',
        }}>
          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              backgroundColor: activeSegment === 'weekly' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
              borderRadius: Radius.button - 2,
            }}
            onPress={() => setActiveSegment('weekly')}
            activeOpacity={0.7}
          >
            <Text style={{
              color: activeSegment === 'weekly' ? '#FFFFFF' : '#888888',
              fontSize: FontSize.xs + 1,
              fontWeight: '700',
              letterSpacing: 0.5,
            }}>
              {t('plan.weekly_tab')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              backgroundColor: activeSegment === 'library' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
              borderRadius: Radius.button - 2,
            }}
            onPress={() => setActiveSegment('library')}
            activeOpacity={0.7}
          >
            <Text style={{
              color: activeSegment === 'library' ? '#FFFFFF' : '#888888',
              fontSize: FontSize.xs + 1,
              fontWeight: '700',
              letterSpacing: 0.5,
            }}>
              {t('plan.library_tab')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Calendar Strip */}
        {activeSegment === 'weekly' && (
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
                      isToday && styles.calendarDayToday,
                    ]}
                    onPress={() => {
                      setSelectedDay(idx);
                      globalSelectedDay = idx;
                      setSelectedTemplateId(null);
                    }}
                    activeOpacity={0.7}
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
                        <Check size={12} color={isSelected ? '#050505' : '#FFFFFF'} strokeWidth={3} />
                      ) : isRest ? (
                        <View style={[styles.restDot, isSelected && styles.restDotSelected]} />
                      ) : (
                        <Dumbbell size={10} color={isSelected ? '#050505' : Colors.textTertiary} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
        )}

        {/* Animated main scroll content */}
        <Animated.View style={[{ flex: 1 }, animatedContentStyle]}>
          {activeSegment === 'weekly' ? (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {selectedRoutine && (
                <CoreCard style={styles.detailCard}>
                  <View style={styles.cardHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {isSelectedRest ? t('plan.recovery_badge') : t('plan.workout_badge')}
                        </Text>
                      </View>
                      {isTodaySelected && (
                        <View style={styles.todayBadge}>
                          <Text style={styles.todayBadgeText}>{t('plan.today_badge')}</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, marginBottom: selectedRoutine.description ? 0 : Spacing.md }}>
                    <Text style={[styles.routineName, { flexShrink: 1 }]} numberOfLines={2}>
                      {selectedRoutine.name === translateRoutineName(selectedRoutine.name, language) ? selectedRoutine.name : translateRoutineName(selectedRoutine.name, language)}
                    </Text>
                    <TouchableOpacity 
                      onPress={() => {
                        setRenameValue(selectedRoutine.name);
                        setRenameModalVisible(true);
                      }}
                      style={{ marginLeft: 12, padding: 4 }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <PencilLine size={18} color={Colors.textTertiary} />
                    </TouchableOpacity>
                  </View>
                  {selectedRoutine.description ? (
                    <Text style={styles.routineDesc}>{translateRoutineDesc(selectedRoutine.description, language)}</Text>
                  ) : null}

                  {/* Hàng hành động quản lý lịch tập */}
                  <View style={styles.routineActionsRow}>
                    <TouchableOpacity onPress={handleToggleRestDay} style={styles.actionBtn}>
                      <Text style={styles.actionBtnText}>
                        {isSelectedRest ? t('plan.set_workout_day') : t('plan.set_rest_day')}
                      </Text>
                    </TouchableOpacity>
                    {!isSelectedRest && (
                      <TouchableOpacity onPress={() => setCopyModalVisible(true)} style={styles.actionBtn}>
                        <Text style={styles.actionBtnText}>{t('plan.copy_routine')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {isSelectedRest ? (
                    <View style={styles.restMessage}>
                      {/* Visual Recovery Dashboard Panel */}
                      <View style={styles.recoveryCard}>
                        <View style={styles.recoveryCardHeader}>
                          <MaterialCommunityIcons name="heart-pulse" size={18} color={Colors.gold} style={{ marginRight: 8 }} />
                          <Text style={styles.recoveryCardTitle}>{t('progress.recovery_strategy_title')}</Text>
                        </View>
                        <Text style={styles.recoveryCardDesc}>
                          {t('progress.recovery_strategy_desc')}
                        </Text>

                        {/* Checklist Items */}
                        <View style={styles.recoveryList}>
                          <View style={styles.recoveryItem}>
                            <View style={styles.recoveryIconWrapper}>
                              <MaterialCommunityIcons name="sleep" size={14} color="#FFFFFF" />
                            </View>
                            <View style={styles.recoveryItemContent}>
                              <Text style={styles.recoveryItemTitle}>{t('progress.recovery_sleep_title')}</Text>
                              <Text style={styles.recoveryItemSub}>{t('progress.recovery_sleep_desc')}</Text>
                            </View>
                          </View>

                          <View style={styles.recoveryItem}>
                            <View style={styles.recoveryIconWrapper}>
                              <MaterialCommunityIcons name="silverware-fork-knife" size={14} color="#FFFFFF" />
                            </View>
                            <View style={styles.recoveryItemContent}>
                              <Text style={styles.recoveryItemTitle}>{t('progress.recovery_nutrition_title')}</Text>
                              <Text style={styles.recoveryItemSub}>{t('progress.recovery_nutrition_desc')}</Text>
                            </View>
                          </View>

                          <View style={styles.recoveryItem}>
                            <View style={styles.recoveryIconWrapper}>
                              <MaterialCommunityIcons name="yoga" size={14} color="#FFFFFF" />
                            </View>
                            <View style={styles.recoveryItemContent}>
                              <Text style={styles.recoveryItemTitle}>{t('progress.recovery_stretching_title')}</Text>
                              <Text style={styles.recoveryItemSub}>{t('progress.recovery_stretching_desc')}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                      
                      <View style={styles.restActionsRow}>
                        <TouchableOpacity 
                           style={styles.addRoutineBtnOutline}
                           onPress={() => setAddExerciseModalVisible(true)}
                           activeOpacity={0.75}
                        >
                           <Plus size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
                           <Text style={styles.addRoutineTextOutline}>{t('plan.add_exercise_direct')}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                           style={styles.addRoutineBtn}
                           onPress={() => router.push({ pathname: '/add-routine', params: { dayOfWeek: selectedDay.toString() } })}
                           activeOpacity={0.75}
                        >
                           <Plus size={16} color="#050505" strokeWidth={3} style={{ marginRight: 6 }} />
                           <Text style={styles.addRoutineText}>{t('plan.design_routine')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (() => {
                    const uniqueMuscles = Array.from(new Set(selectedExs.map(ex => ex.primary_muscle)));
                    const totalSetsCount = selectedExs.reduce((acc, ex) => acc + (ex.sets_target || 3), 0);
                    const estDuration = selectedExs.length * 12;
                    const uniqueEquip = Array.from(new Set(selectedExs.map(ex => ex.equipment || 'Full Gym')));
                    
                    return (
                      <View style={styles.exercisesList}>
                        {/* Target Muscles Chips */}
                        {uniqueMuscles.length > 0 && (
                          <View style={styles.muscleChipsContainer}>
                            {uniqueMuscles.map(m => (
                              <View key={m} style={styles.muscleChip}>
                                <Text style={styles.muscleChipText}>{t(m)}</Text>
                              </View>
                            ))}
                          </View>
                        )}

                        {/* Routine Summary Strip */}
                        <View style={styles.routineSummaryStrip}>
                          <View style={styles.summaryItem}>
                            <Clock size={12} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                            <Text style={styles.summaryItemText}>{estDuration} {t('workout.mins_short')}</Text>
                          </View>
                          <View style={styles.summaryDivider} />
                          <View style={styles.summaryItem}>
                            <Award size={12} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                            <Text style={styles.summaryItemText}>{totalSetsCount} {t('workout.sets_short')}</Text>
                          </View>
                          <View style={styles.summaryDivider} />
                          <View style={styles.summaryItem}>
                            <Dumbbell size={12} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                            <Text style={styles.summaryItemText} numberOfLines={1}>
                              {uniqueEquip.map(eq => t(eq)).slice(0, 1).join(', ')}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.listHeaderRow}>
                           <Text style={styles.listHeader}>{t('exercises').toUpperCase()} ({selectedExs.length})</Text>
                           <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                             <TouchableOpacity 
                                style={[styles.editRoutineBtn, { marginRight: Spacing.md }]}
                                onPress={() => router.push({ pathname: '/add-routine', params: { dayOfWeek: selectedDay.toString(), routineId: selectedRoutine.id } })}
                             >
                                <Text style={styles.editRoutineText}>{t('edit')}</Text>
                             </TouchableOpacity>
                             <TouchableOpacity 
                                style={styles.editRoutineBtn}
                                onPress={handleDeleteRoutine}
                             >
                                <Text style={[styles.editRoutineText, { color: '#FF6B6B' }]}>{t('delete')}</Text>
                             </TouchableOpacity>
                           </View>
                        </View>

                        {selectedExs.map((ex, idx) => (
                          <Animated.View
                            key={ex.id || idx}
                            entering={FadeIn.duration(250)}
                            exiting={FadeOut.duration(250)}
                            layout={LinearTransition.duration(280)}
                          >
                            <SwipeableRow
                              onSwap={() => handleOpenSwapModal(ex)}
                              onRemove={() => handleRemoveExercise(ex)}
                              onEdit={() => {
                                setEditExercise(ex);
                                setEditSets((ex.sets_target || 3).toString());
                                setEditReps((ex.reps_target || 10).toString());
                                setEditRest((ex.rest_seconds || 90).toString());
                                setEditModalVisible(true);
                              }}
                              swapLabel={t('common.swap')}
                              removeLabel={t('delete')}
                              editLabel={t('edit')}
                            >
                              <TouchableOpacity
                                 style={styles.exCard}
                                 onPress={() => setExerciseDetailId(ex.exercise_id)}
                                 activeOpacity={0.8}
                               >
                                <Animated.View key={ex.exercise_id} entering={FadeIn.duration(300)} style={{ width: '100%' }}>
                                  <View style={styles.exCardHeader}>
                                    <View style={styles.exCardIndexCircle}>
                                      <Text style={styles.exCardIndexText}>{idx + 1}</Text>
                                    </View>
                                    <View style={styles.exCardTitleBlock}>
                                      <Text style={styles.exCardName}>{translateExerciseName(ex.exercise_name, language) || t('workout.unnamed_exercise')}</Text>
                                      <Text style={styles.exCardMuscle}>{t(ex.primary_muscle) || t('workout.general_muscle')}</Text>
                                    </View>
                                    <ChevronRight size={16} color={Colors.textTertiary} />
                                  </View>
                                  
                                  <View style={styles.exCardFooter}>
                                    <View style={styles.exCardStat}>
                                      <Award size={12} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                                      <Text style={styles.exCardStatText}>
                                        {t('workout.sets_reps_pattern', { sets: ex.sets_target || 3, reps: ex.reps_target || 10 })}
                                      </Text>
                                    </View>
                                    <View style={styles.exCardStat}>
                                      <Timer size={12} color={Colors.textSecondary} style={{ marginRight: 4 }} />
                                      <Text style={styles.exCardStatText}>
                                        {t('workout.rest_seconds_pattern', { seconds: ex.rest_seconds || 90 })}
                                      </Text>
                                    </View>
                                  </View>
                                </Animated.View>
                              </TouchableOpacity>
                            </SwipeableRow>
                          </Animated.View>
                        ))}

                        <TouchableOpacity 
                          style={styles.addExerciseBtnInline}
                          onPress={() => setAddExerciseModalVisible(true)}
                          activeOpacity={0.7}
                        >
                          <Plus size={16} color={Colors.textSecondary} strokeWidth={2.5} />
                          <Text style={styles.addExerciseBtnInlineText}>{t('plan.add_exercise_direct')}</Text>
                        </TouchableOpacity>

                        <PrimaryButton
                          title={t('start_workout')}
                          onPress={() =>
                            router.push({
                              pathname: '/active-workout',
                              params: { routineId: selectedRoutine.id },
                            })
                          }
                          style={styles.startBtn}
                        />
                      </View>
                    );
                  })()}
                </CoreCard>
              )}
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
                          { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
                          selectedMuscle === null && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                        ]}
                        onPress={() => setSelectedMuscle(null)}
                      >
                        <Text style={[{ color: '#888888', fontSize: 13, fontWeight: '600' }, selectedMuscle === null && { color: '#050505', fontWeight: '700' }]}>
                          {language === 'vi' ? 'Tất cả cơ' : 'All Muscles'}
                        </Text>
                      </TouchableOpacity>
                      {['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Abs'].map(muscle => (
                        <TouchableOpacity
                          key={muscle}
                          style={[
                            { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
                            selectedMuscle === muscle && { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }
                          ]}
                          onPress={() => setSelectedMuscle(muscle)}
                        >
                          <Text style={[{ color: '#888888', fontSize: 13, fontWeight: '600' }, selectedMuscle === muscle && { color: '#050505', fontWeight: '700' }]}>
                            {t(muscle)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    {/* Equipment filters */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }} contentContainerStyle={{ gap: 8 }}>
                      <TouchableOpacity
                        style={[
                          { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
                          selectedEquipment === null && { backgroundColor: Colors.gold, borderColor: Colors.gold }
                        ]}
                        onPress={() => setSelectedEquipment(null)}
                      >
                        <Text style={[{ color: '#888888', fontSize: 13, fontWeight: '600' }, selectedEquipment === null && { color: '#050505', fontWeight: '700' }]}>
                          {language === 'vi' ? 'Tất cả thiết bị' : 'All Equipment'}
                        </Text>
                      </TouchableOpacity>
                      {['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Bands'].map(equip => (
                        <TouchableOpacity
                          key={equip}
                          style={[
                            { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
                            selectedEquipment === equip && { backgroundColor: Colors.gold, borderColor: Colors.gold }
                          ]}
                          onPress={() => setSelectedEquipment(equip)}
                        >
                          <Text style={[{ color: '#888888', fontSize: 13, fontWeight: '600' }, selectedEquipment === equip && { color: '#050505', fontWeight: '700' }]}>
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
        <View style={styles.modalOverlay}>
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
        </View>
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
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {language === 'vi' ? 'Tự Tạo Bài Tập' : 'Create Custom Exercise'}
              </Text>
              <TouchableOpacity onPress={() => setCustomExModalVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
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
    aspectRatio: 0.65,
    marginHorizontal: 3,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
  },
  calendarDaySelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  calendarDayToday: {
    borderColor: '#FFFFFF',
  },
  dayNameText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  dayTextSelected: {
    color: '#050505',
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
    paddingHorizontal: Spacing.lg,
    paddingBottom: 130, // nav height
  },
  detailCard: {
    padding: Spacing.lg,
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
    paddingVertical: 10,
    marginTop: Spacing.md,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Radius.button,
    marginTop: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  addRoutineText: {
    color: '#050505',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    marginLeft: 6,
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
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: Radius.card - 4,
    padding: Spacing.md,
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
    flexDirection: 'column',
    alignItems: 'center',
    width: '100%',
    gap: 10,
    marginTop: Spacing.sm,
  },
  addRoutineBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Radius.button,
    width: '100%',
  },
  addRoutineTextOutline: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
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
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
    marginBottom: Spacing.sm,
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
});
