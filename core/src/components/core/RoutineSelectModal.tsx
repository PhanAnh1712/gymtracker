import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { X, Play, Plus, Dumbbell, ChevronDown, ChevronUp, Calendar } from 'lucide-react-native';
import { router } from 'expo-router';
import Animated, { SlideInDown, FadeIn, Easing } from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Routine } from '@/database/db';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface RoutineSelectModalProps {
  visible: boolean;
  onClose: () => void;
  language: string;
}

export default function RoutineSelectModal({
  visible,
  onClose,
  language,
}: RoutineSelectModalProps) {
  const [loading, setLoading] = useState(false);
  const [weeklyRoutines, setWeeklyRoutines] = useState<Routine[]>([]);
  const [customTemplates, setCustomTemplates] = useState<Routine[]>([]);
  const [exerciseCounts, setExerciseCounts] = useState<Record<number, number>>({});
  const [expandedRoutineId, setExpandedRoutineId] = useState<number | null>(null);
  const [exercisesList, setExercisesList] = useState<Record<number, string[]>>({});

  useEffect(() => {
    if (visible) {
      loadRoutines();
    }
  }, [visible]);

  const loadRoutines = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      // Load weekly routines (0-6)
      const weekly = await db.getAllAsync<Routine>(
        'SELECT * FROM routines WHERE day_of_week >= 0 ORDER BY day_of_week ASC'
      );
      setWeeklyRoutines(weekly);

      // Load custom templates (-1)
      const templates = await db.getAllAsync<Routine>(
        'SELECT * FROM routines WHERE day_of_week = -1 ORDER BY id DESC'
      );
      setCustomTemplates(templates);

      // Count exercises for all routines via a single fast query
      const allExRows = await db.getAllAsync<{ routine_id: number; name: string }>(
        `SELECT re.routine_id, e.name FROM routine_exercises re 
         JOIN exercises e ON re.exercise_id = e.id 
         ORDER BY re.order_index ASC`
      );
      const counts: Record<number, number> = {};
      const exercisesMap: Record<number, string[]> = {};

      for (const row of allExRows) {
        counts[row.routine_id] = (counts[row.routine_id] || 0) + 1;
        if (!exercisesMap[row.routine_id]) exercisesMap[row.routine_id] = [];
        exercisesMap[row.routine_id].push(row.name);
      }

      setExerciseCounts(counts);
      setExercisesList(exercisesMap);
    } catch (e) {
      console.error('Failed to load routines in modal:', e);
    } finally {
      setLoading(false);
    }
  };

  const startWorkout = (routineId?: number, isEmptyWorkout = false) => {
    onClose();
    if (isEmptyWorkout) {
      router.push({
        pathname: '/active-workout',
        params: { isEmptyWorkout: 'true' },
      });
    } else if (routineId) {
      router.push({
        pathname: '/active-workout',
        params: { routineId: routineId.toString() },
      });
    }
  };

  const getDayName = (dayIdx: number) => {
    const dayNamesVi = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
    const dayNamesEn = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return language === 'vi' ? dayNamesVi[dayIdx] : dayNamesEn[dayIdx];
  };

  const toggleExpand = (id: number) => {
    setExpandedRoutineId(prev => (prev === id ? null : id));
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          entering={FadeIn.duration(280).easing(Easing.out(Easing.quad))}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]}
        >
          <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
        </Animated.View>
        
        <Animated.View
          entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)}
          style={styles.sheetContainer}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              {language === 'vi' ? 'Bắt Đầu Tập Luyện' : 'Start Training'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : (
            <ScrollView style={styles.scrollList} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              
              {/* Quick Blank Workout Option */}
              <TouchableOpacity
                style={styles.freeWorkoutBtn}
                onPress={() => startWorkout(undefined, true)}
                activeOpacity={0.8}
              >
                <View style={styles.freeWorkoutIconWrapper}>
                  <Play size={20} color="#050505" fill="#050505" />
                </View>
                <View style={styles.freeWorkoutDetails}>
                  <Text style={styles.freeWorkoutTitle}>
                    {language === 'vi' ? 'Tập Luyện Tự Do' : 'Free Workout'}
                  </Text>
                  <Text style={styles.freeWorkoutSub}>
                    {language === 'vi' ? 'Bắt đầu nhanh không cần lịch trình' : 'Start a blank session instantly'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* SECTION: Custom Templates */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {language === 'vi' ? 'MẪU BUỔI TẬP ĐÃ LƯU' : 'WORKOUT TEMPLATES'}
                </Text>
                <TouchableOpacity
                  style={styles.createBtn}
                  onPress={() => {
                    onClose();
                    router.push({
                      pathname: '/add-routine',
                      params: { dayOfWeek: '-1' },
                    });
                  }}
                  activeOpacity={0.7}
                >
                  <Plus size={14} color={Colors.textSecondary} />
                  <Text style={styles.createBtnText}>
                    {language === 'vi' ? 'Tạo Mẫu' : 'New Template'}
                  </Text>
                </TouchableOpacity>
              </View>

              {customTemplates.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Dumbbell size={20} color={Colors.textTertiary} />
                  <Text style={styles.emptyCardText}>
                    {language === 'vi' ? 'Chưa có mẫu tự thiết kế nào' : 'No custom templates saved yet'}
                  </Text>
                </View>
              ) : (
                customTemplates.map((template) => {
                  const isExpanded = expandedRoutineId === template.id;
                  const count = exerciseCounts[template.id!] || 0;
                  const exs = exercisesList[template.id!] || [];

                  return (
                    <View key={template.id} style={styles.routineCard}>
                      <TouchableOpacity
                        style={styles.routineCardHeader}
                        onPress={() => toggleExpand(template.id!)}
                        activeOpacity={0.8}
                      >
                        <View style={styles.routineCardLeft}>
                          <Dumbbell size={18} color="#FFFFFF" style={{ marginRight: 10 }} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.routineName} numberOfLines={1}>{template.name}</Text>
                            <Text style={styles.routineExCount}>{count} {language === 'vi' ? 'bài tập' : 'exercises'}</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <TouchableOpacity
                            style={styles.startBtn}
                            onPress={() => startWorkout(template.id)}
                            activeOpacity={0.8}
                          >
                            <Play size={10} color="#050505" fill="#050505" style={{ marginRight: 4 }} />
                            <Text style={styles.startBtnText}>
                              {language === 'vi' ? 'Tập' : 'Start'}
                            </Text>
                          </TouchableOpacity>
                          {isExpanded ? <ChevronUp size={16} color={Colors.textTertiary} style={{ marginLeft: 8 }} /> : <ChevronDown size={16} color={Colors.textTertiary} style={{ marginLeft: 8 }} />}
                        </View>
                      </TouchableOpacity>

                      {isExpanded && exs.length > 0 && (
                        <View style={styles.exercisesListExpanded}>
                          {exs.map((name, i) => (
                            <Text key={i} style={styles.exerciseNameExpanded}>
                              • {name}
                            </Text>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })
              )}

              {/* SECTION: Weekly Plan */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {language === 'vi' ? 'LỊCH TẬP HÀNG TUẦN' : 'WEEKLY PLAN'}
                </Text>
              </View>

              {weeklyRoutines.map((routine) => {
                const isExpanded = expandedRoutineId === routine.id;
                const isRest = routine.is_rest === 1;
                const count = exerciseCounts[routine.id!] || 0;
                const exs = exercisesList[routine.id!] || [];
                const dayName = getDayName(routine.day_of_week);

                return (
                  <View key={routine.id} style={styles.routineCard}>
                    <TouchableOpacity
                      style={styles.routineCardHeader}
                      onPress={() => !isRest && toggleExpand(routine.id!)}
                      disabled={isRest}
                      activeOpacity={0.8}
                    >
                      <View style={styles.routineCardLeft}>
                        <Calendar size={18} color={isRest ? Colors.textTertiary : '#FFFFFF'} style={{ marginRight: 10 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dayLabelText}>{dayName}</Text>
                          <Text style={[styles.routineName, isRest && { color: Colors.textTertiary }]} numberOfLines={1}>
                            {routine.name}
                          </Text>
                        </View>
                      </View>
                      
                      {!isRest ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <TouchableOpacity
                            style={styles.startBtn}
                            onPress={() => startWorkout(routine.id)}
                            activeOpacity={0.8}
                          >
                            <Play size={10} color="#050505" fill="#050505" style={{ marginRight: 4 }} />
                            <Text style={styles.startBtnText}>
                              {language === 'vi' ? 'Tập' : 'Start'}
                            </Text>
                          </TouchableOpacity>
                          {isExpanded ? <ChevronUp size={16} color={Colors.textTertiary} style={{ marginLeft: 8 }} /> : <ChevronDown size={16} color={Colors.textTertiary} style={{ marginLeft: 8 }} />}
                        </View>
                      ) : (
                        <Text style={styles.restDayBadge}>
                          {language === 'vi' ? 'Nghỉ ngơi' : 'Rest'}
                        </Text>
                      )}
                    </TouchableOpacity>

                    {isExpanded && exs.length > 0 && (
                      <View style={styles.exercisesListExpanded}>
                        {exs.map((name, i) => (
                          <Text key={i} style={styles.exerciseNameExpanded}>
                            • {name}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}

            </ScrollView>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    height: SCREEN_HEIGHT * 0.8,
    backgroundColor: Colors.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderMuted,
  },
  title: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  closeBtn: {
    padding: 6,
    backgroundColor: Colors.elevatedControl,
    borderRadius: 99,
  },
  loadingWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  scrollContent: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl + 20,
  },
  freeWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: Spacing.md,
    borderRadius: Radius.card,
    marginBottom: Spacing.lg,
  },
  freeWorkoutIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EAEAEA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  freeWorkoutDetails: {
    flex: 1,
  },
  freeWorkoutTitle: {
    color: '#050505',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  freeWorkoutSub: {
    color: '#666666',
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.2,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  createBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.innerCard,
    borderRadius: Radius.card,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    marginBottom: Spacing.md,
  },
  emptyCardText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 8,
    textAlign: 'center',
  },
  routineCard: {
    backgroundColor: Colors.innerCard,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  routineCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  routineCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dayLabelText: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  routineName: {
    color: '#FFFFFF',
    fontSize: FontSize.md - 1,
    fontWeight: FontWeight.bold,
  },
  routineExCount: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.badge,
  },
  startBtnText: {
    color: '#050505',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  restDayBadge: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    backgroundColor: Colors.elevatedControl,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.badge,
  },
  exercisesListExpanded: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: Spacing.md + 20,
    paddingBottom: Spacing.md,
    paddingTop: Spacing.xs,
    gap: 4,
  },
  exerciseNameExpanded: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
  },
});
