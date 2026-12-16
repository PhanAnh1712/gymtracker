import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Plus, Trash2, Dumbbell } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise, type Routine } from '@/database/db';
import {
  PrimaryButton,
  SecondaryButton,
  ScreenTransition,
  AddRoutineSkeleton,
  SuccessConfirmationSheet,
  AddExerciseSheet
} from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import Animated, { FadeIn } from 'react-native-reanimated';

export default function AddRoutine() {
  const { dayOfWeek, routineId } = useLocalSearchParams<{ dayOfWeek: string; routineId: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { t, language } = useLanguage();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<Exercise[]>([]);
  const [routine, setRoutine] = useState<any>(null);
  const [customName, setCustomName] = useState('');
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [savedRoutineName, setSavedRoutineName] = useState('');
  const [savedRoutineExCount, setSavedRoutineExCount] = useState(0);
  const [addExSheetVisible, setAddExSheetVisible] = useState(false);

  useEffect(() => {
    loadData();
  }, [dayOfWeek, routineId]);

  const loadData = async () => {
    try {
      const db = await getDatabase();
      const allEx = await db.getAllAsync<Exercise>('SELECT * FROM exercises ORDER BY primary_muscle, name');
      setExercises(allEx);

      let currentRoutine: Routine | null = null;
      let targetRoutineId = routineId ? parseInt(routineId, 10) : null;
      let targetDayOfWeek = dayOfWeek ? parseInt(dayOfWeek, 10) : null;

      // If neither is specified, default to today
      if (targetRoutineId === null && targetDayOfWeek === null) {
        const today = new Date().getDay();
        targetDayOfWeek = today === 0 ? 6 : today - 1;
      }

      if (targetRoutineId !== null) {
        currentRoutine = await db.getFirstAsync<Routine>('SELECT * FROM routines WHERE id = ?', [targetRoutineId]);
      } else if (targetDayOfWeek !== null && targetDayOfWeek !== -1) {
        currentRoutine = await db.getFirstAsync<Routine>('SELECT * FROM routines WHERE day_of_week = ?', [targetDayOfWeek]);
      }

      // If routine still doesn't exist, create a default one
      if (!currentRoutine && targetDayOfWeek !== null) {
        if (targetDayOfWeek === -1) {
          const result = await db.runAsync(
            "INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, 'Mẫu buổi tập tùy chỉnh', -1, 0)",
            ['Mẫu Tập Mới']
          );
          currentRoutine = {
            id: result.lastInsertRowId,
            name: 'Mẫu Tập Mới',
            description: 'Mẫu buổi tập tùy chỉnh',
            day_of_week: -1,
            is_rest: 0,
          };
        } else {
          const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
          const dayName = dayNames[targetDayOfWeek];
          const result = await db.runAsync(
            'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
            [`Lịch Tập ${dayName}`, 'Tập luyện tùy chỉnh', targetDayOfWeek]
          );
          currentRoutine = {
            id: result.lastInsertRowId,
            name: `Lịch Tập ${dayName}`,
            description: 'Tập luyện tùy chỉnh',
            day_of_week: targetDayOfWeek,
            is_rest: 0,
          };
        }
      }

      setRoutine(currentRoutine);

      if (currentRoutine) {
        setCustomName(currentRoutine.name || '');
        const re = await db.getAllAsync<{ exercise_id: number }>('SELECT exercise_id FROM routine_exercises WHERE routine_id = ? ORDER BY order_index', [currentRoutine.id!]);
        
        // Map the IDs back to the loaded Exercise items to preserve images and metadata
        const mappedSelected = re
          .map(r => allEx.find(ex => ex.id === r.exercise_id))
          .filter(Boolean) as Exercise[];
        
        setSelectedExercises(mappedSelected);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveExercise = (id: number) => {
    setSelectedExercises(prev => prev.filter(ex => ex.id !== id));
  };

  const handleSelectExercises = (selected: Exercise[]) => {
    setSelectedExercises(selected);
  };

  const handleSave = async () => {
    if (!routine || saving) return;
    setSaving(true);
    try {
      const db = await getDatabase();
      const selectedExIds = selectedExercises.map(ex => ex.id!);
      const isRest = routine.day_of_week === -1 ? 0 : (selectedExIds.length === 0 ? 1 : 0);
      const defaultName = routine.day_of_week === -1 ? 'Mẫu Tập Tùy Chỉnh' : 'Lịch Tập Tùy Chỉnh';
      const finalName = isRest ? 'Ngày Nghỉ Ngơi' : (customName.trim() || defaultName);
      
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE routines SET is_rest = ?, name = ? WHERE id = ?', 
          [isRest, finalName, routine.id!]
        );
        
        await db.runAsync('DELETE FROM routine_exercises WHERE routine_id = ?', [routine.id!]);
        
        for (let i = 0; i < selectedExIds.length; i++) {
          await db.runAsync(
            'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, 3, 10, 90)',
            [routine.id!, selectedExIds[i], i]
          );
        }
      });
      
      setSavedRoutineName(finalName);
      setSavedRoutineExCount(selectedExIds.length);
      setConfirmVisible(true);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <AddRoutineSkeleton />;
  }

  return (
    <ScreenTransition preset="spring">
      <SafeAreaView style={{ flex: 1 }}>
        <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1 }}>
          
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <ArrowLeft color={Colors.text} size={24} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {dayOfWeek === '-1' || routine?.day_of_week === -1
                ? (language === 'vi' ? 'Tạo Mẫu Buổi Tập' : 'Create Routine Template')
                : (language === 'vi' ? 'Thiết Kế Buổi Tập' : 'Design Routine')}
            </Text>
            <View style={{ width: 32 }} />
          </View>

          {/* Routine Name Input */}
          <View style={styles.nameInputWrapper}>
            <Text style={styles.inputLabel}>
              {dayOfWeek === '-1' || routine?.day_of_week === -1
                ? (language === 'vi' ? 'Tên mẫu giáo án (Lưu vào thư viện)' : 'Template Name (Save to Library)')
                : (language === 'vi' ? 'Tên buổi tập' : 'Routine Name')}
            </Text>
            <TextInput
              style={styles.nameInput}
              value={customName}
              onChangeText={setCustomName}
              placeholder={language === 'vi' ? "Ví dụ: Push Day, Hypertrophy Leg Day..." : "e.g., Push Day, Leg Day..."}
              placeholderTextColor={Colors.textTertiary}
              autoCorrect={false}
            />
          </View>

          {/* Section Header */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {language === 'vi' ? 'BÀI TẬP ĐÃ CHỌN' : 'SELECTED EXERCISES'}
            </Text>
            <Text style={styles.sectionSubtitle}>
              {selectedExercises.length} {language === 'vi' ? 'bài tập' : 'exercises'}
            </Text>
          </View>

          {/* Selected Exercises List */}
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {selectedExercises.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={styles.iconCircle}>
                  <Dumbbell size={24} color="#FFFFFF" />
                </View>
                <Text style={styles.emptyText}>
                  {language === 'vi' ? 'Chưa có bài tập nào được chọn.' : 'No exercises selected yet.'}
                </Text>
                <Text style={styles.emptySubtext}>
                  {language === 'vi' 
                    ? 'Lịch này sẽ là ngày nghỉ ngơi. Hãy thêm bài tập để bắt đầu thiết kế buổi tập của bạn.' 
                    : 'This day will be a rest day. Add exercises to start designing your routine.'}
                </Text>
                <TouchableOpacity 
                  style={styles.emptyAddBtn} 
                  onPress={() => setAddExSheetVisible(true)}
                  activeOpacity={0.8}
                >
                  <Plus size={16} color="#050505" strokeWidth={3} style={{ marginRight: 6 }} />
                  <Text style={styles.emptyAddBtnText}>
                    {language === 'vi' ? 'Thêm Bài Tập' : 'Add Exercises'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.exerciseList}>
                  {selectedExercises.map((ex, index) => {
                    const media = getExerciseMedia(ex.image_url);
                    return (
                      <View key={`${ex.id}-${index}`} style={styles.exerciseRow}>
                        <View style={styles.exerciseIndexWrapper}>
                          <Text style={styles.exerciseIndex}>{index + 1}</Text>
                        </View>
                        
                        {media ? (
                          <ExpoImage
                            source={media.image}
                            style={styles.thumbnail}
                            contentFit="cover"
                            transition={100}
                          />
                        ) : (
                          <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
                            <Text style={styles.thumbnailPlaceholderText}>
                              {ex.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        )}

                        <View style={styles.exInfo}>
                          <Text style={styles.exName} numberOfLines={1}>
                            {t(ex.name) || ex.name}
                          </Text>
                          <Text style={styles.exMeta}>
                            {t(ex.primary_muscle) || ex.primary_muscle} • {t(ex.equipment) || ex.equipment}
                          </Text>
                        </View>

                        <TouchableOpacity 
                          style={styles.deleteRowBtn} 
                          onPress={() => handleRemoveExercise(ex.id!)}
                          activeOpacity={0.7}
                        >
                          <Trash2 size={16} color="#FF4D4D" />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>

                {/* Add Exercise Button below the list */}
                <TouchableOpacity 
                  style={styles.addMoreBtn} 
                  onPress={() => setAddExSheetVisible(true)}
                  activeOpacity={0.7}
                >
                  <Plus size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <Text style={styles.addMoreBtnText}>
                    {language === 'vi' ? 'Thêm / Sửa Bài Tập' : 'Add / Edit Exercises'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>

          {/* Footer Save Button */}
          <View style={styles.footer}>
            {(dayOfWeek === '-1' || routine?.day_of_week === -1) ? (
              selectedExercises.length === 0 ? (
                <PrimaryButton 
                  title={language === 'vi' ? "+ Chọn Bài Tập Cho Mẫu" : "+ Select Exercises"} 
                  onPress={() => setAddExSheetVisible(true)} 
                  loading={saving} 
                />
              ) : (
                <PrimaryButton 
                  title={language === 'vi' ? "Lưu Vào Thư Viện Mẫu" : "Save to Template Library"} 
                  onPress={handleSave} 
                  loading={saving} 
                />
              )
            ) : (
              selectedExercises.length === 0 ? (
                <SecondaryButton 
                  title={language === 'vi' ? "Đặt Làm Ngày Nghỉ" : "Set as Rest Day"} 
                  onPress={handleSave} 
                  loading={saving} 
                />
              ) : (
                <PrimaryButton 
                  title={language === 'vi' ? "Lưu Lịch Tập" : "Save Routine"} 
                  onPress={handleSave} 
                  loading={saving} 
                />
              )
            )}
          </View>
        </Animated.View>
      </SafeAreaView>

      {/* Success Sheet */}
      <SuccessConfirmationSheet
        visible={confirmVisible}
        type="routine"
        name={savedRoutineName}
        exerciseCount={savedRoutineExCount}
        durationMinutes={savedRoutineExCount * 10}
        language={language}
        onPrimaryPress={() => {
          setConfirmVisible(false);
          router.replace({ pathname: '/active-workout', params: { routineId: routine.id } });
        }}
        onSecondaryPress={() => {
          setConfirmVisible(false);
          router.back();
        }}
      />

      {/* Standardized Bottom Sheet Exercise Picker */}
      <AddExerciseSheet
        visible={addExSheetVisible}
        onClose={() => setAddExSheetVisible(false)}
        onSelectExercises={handleSelectExercises}
        initialSelectedExercises={selectedExercises}
        language={language}
      />
    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    height: 54,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderMuted,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  nameInputWrapper: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    marginBottom: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  nameInput: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    backgroundColor: 'rgba(255, 255, 255, 0.015)',
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 52,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1,
  },
  sectionSubtitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
  },
  scroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 140,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.015)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: Spacing.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtext: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 100,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  emptyAddBtnText: {
    color: '#050505',
    fontSize: 14,
    fontWeight: 'bold',
  },
  exerciseList: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  exerciseIndexWrapper: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  exerciseIndex: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: 12,
    marginRight: Spacing.md,
    backgroundColor: '#161616',
  },
  thumbnailPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  thumbnailPlaceholderText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  exInfo: {
    flex: 1,
  },
  exName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  exMeta: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  deleteRowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 77, 77, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 100,
    paddingVertical: 12,
    marginTop: Spacing.sm,
  },
  addMoreBtnText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.bg,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    borderTopWidth: 1,
    borderTopColor: Colors.borderMuted,
  },
});
