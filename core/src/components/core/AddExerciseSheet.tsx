import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { X, Search, Check, Plus, Dumbbell, Sparkles } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise } from '@/database/db';
import PrimaryButton from './PrimaryButton';
import * as Haptics from 'expo-haptics';
import Animated, { SlideInDown, FadeIn, FadeInDown, Easing } from 'react-native-reanimated';

let globalExerciseCache: Exercise[] | null = null;

interface AddExerciseSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectExercise?: (exercise: Exercise) => void;
  onSelectExercises?: (exercises: Exercise[]) => void;
  language: string;
  initialSelectedExercises?: Exercise[];
}

interface MuscleFilter {
  id: string;
  labelVi: string;
  labelEn: string;
}

const MUSCLE_FILTERS: MuscleFilter[] = [
  { id: 'All', labelVi: 'Tất cả', labelEn: 'All' },
  { id: 'Chest', labelVi: 'Ngực', labelEn: 'Chest' },
  { id: 'Back', labelVi: 'Lưng / Xô', labelEn: 'Back' },
  { id: 'Shoulders', labelVi: 'Vai', labelEn: 'Shoulders' },
  { id: 'Biceps', labelVi: 'Tay trước', labelEn: 'Biceps' },
  { id: 'Triceps', labelVi: 'Tay sau', labelEn: 'Triceps' },
  { id: 'Quads', labelVi: 'Đùi trước', labelEn: 'Quads' },
  { id: 'Hamstrings', labelVi: 'Đùi sau', labelEn: 'Hamstrings' },
  { id: 'Glutes', labelVi: 'Mông', labelEn: 'Glutes' },
  { id: 'Calves', labelVi: 'Bắp chân', labelEn: 'Calves' },
  { id: 'Core', labelVi: 'Bụng / Lõi', labelEn: 'Core' },
];

interface ExerciseRowProps {
  item: Exercise;
  isSelected: boolean;
  isMultiSelect: boolean;
  onToggle: (item: Exercise) => void;
}

const ExerciseItemRow = React.memo(
  function ExerciseItemRow({ item, isSelected, isMultiSelect, onToggle }: ExerciseRowProps) {
    const media = getExerciseMedia(item.image_url);
    return (
      <Pressable
        style={({ pressed }) => [
          styles.exerciseRow,
          isSelected && styles.exerciseRowSelected,
          pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        ]}
        onPress={() => onToggle(item)}
      >
        <View style={styles.exLeft}>
          {media ? (
            <ExpoImage
              source={media.image}
              style={styles.thumbnail}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={item.id?.toString()}
            />
          ) : (
            <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
              <Text style={styles.thumbnailPlaceholderText}>
                {item.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.exInfo}>
            <Text style={styles.exName} numberOfLines={1} ellipsizeMode="tail">
              {item.name}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.metaBadge}>
                <Text style={styles.metaBadgeText}>{item.primary_muscle}</Text>
              </View>
              {item.equipment ? (
                <Text style={styles.exMeta} numberOfLines={1}>
                  • {item.equipment}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {isMultiSelect && (
          <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
            {isSelected && <Check size={13} color="#050505" strokeWidth={3.5} />}
          </View>
        )}
      </Pressable>
    );
  },
  (prev, next) => {
    return prev.isSelected === next.isSelected && prev.item.id === next.item.id;
  }
);

export default function AddExerciseSheet({
  visible,
  onClose,
  onSelectExercise,
  onSelectExercises,
  language,
  initialSelectedExercises,
}: AddExerciseSheetProps) {
  const [loading, setLoading] = useState(globalExerciseCache === null);
  const [creating, setCreating] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>(globalExerciseCache || []);
  const [search, setSearch] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');
  const [selectedExs, setSelectedExs] = useState<Exercise[]>([]);

  useEffect(() => {
    if (visible) {
      if (!globalExerciseCache) {
        loadExercises();
      } else {
        setAllExercises(globalExerciseCache);
        setLoading(false);
      }
      setSelectedExs(initialSelectedExercises || []);
    }
  }, [visible]);

  const loadExercises = async (silent = false) => {
    if (!silent && !globalExerciseCache) {
      setLoading(true);
    }
    try {
      const db = await getDatabase();
      const list = await db.getAllAsync<Exercise>('SELECT * FROM exercises ORDER BY name ASC');
      globalExerciseCache = list;
      setAllExercises(list);
    } catch (e) {
      console.error('Failed to load exercises:', e);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const filteredExercises = React.useMemo(() => {
    const query = search.toLowerCase().trim();
    return allExercises.filter((ex) => {
      const matchesSearch =
        query === '' ||
        ex.name.toLowerCase().includes(query) ||
        (ex.primary_muscle || '').toLowerCase().includes(query) ||
        (ex.equipment || '').toLowerCase().includes(query);
      const matchesMuscle = selectedMuscle === 'All' || ex.primary_muscle === selectedMuscle;
      return matchesSearch && matchesMuscle;
    });
  }, [allExercises, search, selectedMuscle]);

  const selectedIdSet = React.useMemo(() => {
    return new Set(selectedExs.map((e) => e.id));
  }, [selectedExs]);

  const handleToggleExercise = React.useCallback((exercise: Exercise) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (onSelectExercises) {
      setSelectedExs((prev) => {
        const exists = prev.some((e) => e.id === exercise.id);
        if (exists) {
          return prev.filter((e) => e.id !== exercise.id);
        } else {
          return [...prev, exercise];
        }
      });
    } else if (onSelectExercise) {
      onSelectExercise(exercise);
      onClose();
    }
  }, [onSelectExercises, onSelectExercise, onClose]);

  const renderExerciseItem = React.useCallback(
    ({ item }: { item: Exercise }) => {
      const isSelected = selectedIdSet.has(item.id);
      return (
        <ExerciseItemRow
          item={item}
          isSelected={isSelected}
          isMultiSelect={!!onSelectExercises}
          onToggle={handleToggleExercise}
        />
      );
    },
    [selectedIdSet, onSelectExercises, handleToggleExercise]
  );

  const handleConfirmSelection = () => {
    if (onSelectExercises && selectedExs.length > 0) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
      onSelectExercises(selectedExs);
      onClose();
    }
  };

  // Instant Custom Exercise Creation (Skulpt / Modern UX)
  const handleCreateCustomExercise = async () => {
    const trimmedName = search.trim();
    if (!trimmedName || creating) return;

    setCreating(true);
    try {
      const db = await getDatabase();
      const primaryMuscle = selectedMuscle !== 'All' ? selectedMuscle : 'Chest';
      const result = await db.runAsync(
        `INSERT INTO exercises (name, primary_muscle, secondary_muscles, equipment, difficulty, instructions, common_mistakes, easier_variation, harder_variation, alternatives, image_url, measure_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          trimmedName,
          primaryMuscle,
          '',
          'Machine / Free Weight',
          'Intermediate',
          'Bài tập tùy chỉnh do người dùng tạo.',
          '',
          '',
          '',
          '',
          '',
          'reps',
        ]
      );

      const newId = result.lastInsertRowId;
      const newEx: Exercise = {
        id: newId,
        name: trimmedName,
        primary_muscle: primaryMuscle,
        secondary_muscles: '',
        equipment: 'Custom',
        difficulty: 'Intermediate',
        instructions: 'Bài tập tùy chỉnh.',
        common_mistakes: '',
        easier_variation: '',
        harder_variation: '',
        alternatives: '',
        image_url: '',
        measure_type: 'reps',
      };

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      setAllExercises((prev) => [newEx, ...prev]);
      globalExerciseCache = [newEx, ...(globalExerciseCache || [])];
      setSearch('');

      if (onSelectExercises) {
        setSelectedExs((prev) => [...prev, newEx]);
      } else if (onSelectExercise) {
        onSelectExercise(newEx);
        onClose();
      }
    } catch (err) {
      console.error('Error creating custom exercise:', err);
    } finally {
      setCreating(false);
    }
  };

  const isExactMatchFound = allExercises.some(
    (e) => e.name.toLowerCase() === search.trim().toLowerCase()
  );

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* [Animation Polish] Backdrop dimming overlay */}
        <Animated.View 
          entering={FadeIn.duration(180)}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]} 
        />
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />

        {/* [Animation Polish] Bottom sheet spring: snappy iOS standard */}
        <Animated.View
          entering={SlideInDown.springify().damping(28).stiffness(320).mass(0.6)}
          style={[styles.sheetContainer, onSelectExercises && selectedExs.length > 0 && { paddingBottom: 0 }]}
        >
          {/* Sheet Handle */}
          <View style={styles.sheetHandle} />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                {language === 'vi'
                  ? onSelectExercises
                    ? 'Chọn Danh Sách Bài Tập'
                    : 'Thêm Bài Tập Mới'
                  : onSelectExercises
                  ? 'Select Exercises'
                  : 'Add Exercise'}
              </Text>
              <Text style={styles.subtitle}>
                {allExercises.length} {language === 'vi' ? 'bài tập trong thư viện' : 'exercises available'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <X size={18} color="rgba(255, 255, 255, 0.7)" />
            </TouchableOpacity>
          </View>

          {/* Search bar with tactile style */}
          <View style={styles.searchContainer}>
            <Search size={17} color="rgba(255, 255, 255, 0.4)" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder={language === 'vi' ? 'Tìm bài tập, nhóm cơ, thiết bị...' : 'Search exercise, muscle, gear...'}
              placeholderTextColor="rgba(255, 255, 255, 0.3)"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={10} style={{ paddingRight: 4 }}>
                <X size={16} color="rgba(255, 255, 255, 0.4)" />
              </TouchableOpacity>
            )}
          </View>

          {/* Visual Muscle Filter Chips */}
          <View style={styles.tabContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              {MUSCLE_FILTERS.map((item) => {
                const isSelected = selectedMuscle === item.id;
                const label = language === 'vi' ? item.labelVi : item.labelEn;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.tabBtn, isSelected && styles.tabBtnActive]}
                    onPress={() => {
                      if (Platform.OS !== 'web') Haptics.selectionAsync();
                      setSelectedMuscle(item.id);
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Quick Custom Exercise Creation Prompt */}
          {search.trim().length > 1 && !isExactMatchFound && (
            <Animated.View entering={FadeInDown.duration(200)}>
              <TouchableOpacity
                style={styles.customCreateCard}
                onPress={handleCreateCustomExercise}
                activeOpacity={0.8}
                disabled={creating}
              >
                <View style={styles.customCreateIconCircle}>
                  <Plus size={16} color="#00F5D4" strokeWidth={3} />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.customCreateLabel}>
                    {language === 'vi' ? 'Không tìm thấy? Bấm để tạo ngay:' : 'Not found? Tap to create:'}
                  </Text>
                  <Text style={styles.customCreateName} numberOfLines={1}>
                    "{search.trim()}"
                  </Text>
                </View>
                {creating ? (
                  <ActivityIndicator size="small" color="#00F5D4" />
                ) : (
                  <View style={styles.customCreateActionBadge}>
                    <Text style={styles.customCreateActionText}>
                      {language === 'vi' ? '+ Thêm' : '+ Create'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Exercises List */}
          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : filteredExercises.length === 0 && search.trim().length <= 1 ? (
            <View style={styles.emptyWrapper}>
              <Dumbbell size={32} color="rgba(255, 255, 255, 0.2)" style={{ marginBottom: 10 }} />
              <Text style={styles.emptyText}>
                {language === 'vi' ? 'Không tìm thấy bài tập nào' : 'No exercises found'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => item.id!.toString()}
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              windowSize={5}
              removeClippedSubviews={Platform.OS !== 'web'}
              renderItem={renderExerciseItem}
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* Bottom Sticky Action Button for Multi-Select */}
          {onSelectExercises && selectedExs.length > 0 && (
            <View style={styles.footerSticky}>
              <PrimaryButton
                title={
                  language === 'vi'
                    ? `Thêm ${selectedExs.length} Bài Tập Đã Chọn`
                    : `Add ${selectedExs.length} Selected Exercises`
                }
                onPress={handleConfirmSelection}
              />
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: '#0F1115',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    maxHeight: '90%',
    paddingBottom: 24,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    marginHorizontal: 20,
    marginTop: 6,
    marginBottom: 12,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  tabContainer: {
    marginBottom: 12,
  },
  tabContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  tabBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  customCreateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: 'rgba(0, 245, 212, 0.08)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 245, 212, 0.25)',
  },
  customCreateIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 245, 212, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customCreateLabel: {
    color: '#00F5D4',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  customCreateName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  customCreateActionBadge: {
    backgroundColor: '#00F5D4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  customCreateActionText: {
    color: '#050505',
    fontSize: 12,
    fontWeight: '800',
  },
  loadingWrapper: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrapper: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 13,
    fontWeight: '600',
  },
  scrollList: {
    flexGrow: 0,
    maxHeight: 380,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 8,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  exerciseRowSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  exLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1E2024',
    marginRight: 12,
  },
  thumbnailPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  thumbnailPlaceholderText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 16,
    fontWeight: '800',
  },
  exInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  exName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metaBadgeText: {
    color: '#00F5D4',
    fontSize: 10,
    fontWeight: '700',
  },
  exMeta: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  checkCircleSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  footerSticky: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#0F1115',
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
});
