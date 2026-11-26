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
  FlatList
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { X, Check } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise } from '@/database/db';
import { useLanguage } from '@/context/LanguageContext';
import Animated, { SlideInDown, FadeIn, Easing } from 'react-native-reanimated';
import { playSFX } from '@/utils/audio';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface SwapExerciseSheetProps {
  visible: boolean;
  onClose: () => void;
  currentExercise: {
    exercise_id: number;
    exercise_name: string;
    primary_muscle: string;
    equipment: string;
    difficulty: string;
  } | null;
  onSelectExercise: (newExercise: Exercise) => void;
  language: string;
}

type SwapReason = 'busy' | 'no_equip' | 'hard' | 'easy' | 'injury';

export default function SwapExerciseSheet({
  visible,
  onClose,
  currentExercise,
  onSelectExercise,
  language
}: SwapExerciseSheetProps) {
  const [loading, setLoading] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedReason, setSelectedReason] = useState<SwapReason>('busy');
  const { t } = useLanguage();

  useEffect(() => {
    if (visible && currentExercise) {
      loadAlternatives();
    }
  }, [visible, currentExercise]);

  const loadAlternatives = async () => {
    if (!currentExercise) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      // Load exercises in the same muscle group
      const allAlts = await db.getAllAsync<Exercise>(
        'SELECT * FROM exercises WHERE primary_muscle = ? AND id != ? ORDER BY name ASC',
        [currentExercise.primary_muscle, currentExercise.exercise_id]
      );
      setExercises(allAlts);
    } catch (e) {
      console.error('Failed to load alternatives:', e);
    } finally {
      setLoading(false);
    }
  };

  const getReasonLabel = (reason: SwapReason) => {
    const labels: Record<SwapReason, { vi: string; en: string }> = {
      busy: { vi: 'Máy bận', en: 'Machine busy' },
      no_equip: { vi: 'Thiếu thiết bị', en: 'No equipment' },
      hard: { vi: 'Quá khó', en: 'Too hard' },
      easy: { vi: 'Quá dễ', en: 'Too easy' },
      injury: { vi: 'Đau/Êm khớp', en: 'Pain/Injury' },
    };
    return labels[reason][language === 'vi' ? 'vi' : 'en'];
  };

  // Helper to determine difficulty numeric values
  const getDiffLevel = (diff: string) => {
    if (diff === 'beginner') return 1;
    if (diff === 'intermediate') return 2;
    return 3;
  };

  // Rank and filter exercises based on reason
  const getRankedExercises = () => {
    if (!currentExercise) return [];

    return exercises.map((ex) => {
      const tags: string[] = [language === 'vi' ? 'Cùng cơ' : 'Same muscle'];
      let score = 0;

      // 1. Less Equipment check
      const currentEquip = currentExercise.equipment.toLowerCase();
      const altEquip = ex.equipment.toLowerCase();
      
      const isLessEquip = 
        (currentEquip.includes('barbell') && (altEquip.includes('dumbbell') || altEquip.includes('bodyweight') || altEquip.includes('machine'))) ||
        (currentEquip.includes('dumbbell') && altEquip.includes('bodyweight'));
      
      if (isLessEquip) {
        tags.push(language === 'vi' ? 'Ít thiết bị' : 'Less equipment');
        if (selectedReason === 'no_equip') score += 5;
      }

      // 2. Easier check
      const currentDiffVal = getDiffLevel(currentExercise.difficulty);
      const altDiffVal = getDiffLevel(ex.difficulty);
      
      if (altDiffVal < currentDiffVal) {
        tags.push(language === 'vi' ? 'Dễ hơn' : 'Easier');
        if (selectedReason === 'hard') score += 5;
      }

      // 3. Harder check
      if (altDiffVal > currentDiffVal) {
        tags.push(language === 'vi' ? 'Khó hơn' : 'Harder');
        if (selectedReason === 'easy') score += 5;
      }

      // 4. Joint-friendly check (Machine/Cable/Bodyweight instead of heavy Barbells)
      const isJointFriendly = 
        altEquip.includes('machine') || 
        altEquip.includes('cable') || 
        altEquip.includes('bodyweight');
      
      if (isJointFriendly) {
        tags.push(language === 'vi' ? 'Êm khớp' : 'Joint-friendly');
        if (selectedReason === 'injury') score += 5;
      }

      // Check if it's listed in alternatives, variations
      const currentNameClean = currentExercise.exercise_name.toLowerCase();
      const exNameClean = ex.name.toLowerCase();
      
      if (currentExercise.difficulty === 'intermediate' && ex.difficulty === 'beginner') {
        if (selectedReason === 'hard') score += 2;
      }

      return {
        exercise: ex,
        tags: Array.from(new Set(tags)), // unique
        score
      };
    }).sort((a, b) => b.score - a.score); // sort by compatibility score
  };

  const translateExerciseName = (name: string) => {
    return name || '';
  };

  const rankedAlts = getRankedExercises();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* [Animation Polish] Backdrop dimming overlay */}
        <Animated.View 
          entering={FadeIn.duration(180)}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]} 
        />
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
        
        {/* [Animation Polish] Snappy iOS spring */}
        <Animated.View 
          entering={SlideInDown.springify().damping(28).stiffness(320).mass(0.6)} 
          style={styles.sheetContainer}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                {language === 'vi' ? 'Thay Thế Bài Tập' : 'Swap Exercise'}
              </Text>
              {currentExercise && (
                <Text style={styles.subtitle}>
                  {language === 'vi' ? 'Bài hiện tại: ' : 'Current: '}{translateExerciseName(currentExercise.exercise_name)}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Reason Selection */}
          <Text style={styles.sectionTitle}>
            {language === 'vi' ? 'LÝ DO THAY THẾ' : 'REASON FOR SWAPPING'}
          </Text>
          <View style={styles.reasonsContainer}>
            {(['busy', 'no_equip', 'hard', 'easy', 'injury'] as SwapReason[]).map((reason) => {
              const isSelected = selectedReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[
                    styles.reasonPill,
                    isSelected && styles.reasonPillSelected
                  ]}
                  onPress={() => {
                    playSFX('bop_high').catch(() => {});
                    setSelectedReason(reason);
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      isSelected && styles.reasonTextSelected
                    ]}
                  >
                    {getReasonLabel(reason)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Alternatives List */}
          <Text style={styles.sectionTitle}>
            {language === 'vi' ? 'BÀI TẬP GỢI Ý' : 'SUGGESTED EXERCISES'}
          </Text>
          
          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : rankedAlts.length === 0 ? (
            <View style={styles.emptyWrapper}>
              <Text style={styles.emptyText}>
                {language === 'vi' ? 'Không tìm thấy bài tập thay thế nào' : 'No alternative exercises found'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={rankedAlts}
              keyExtractor={(item) => item.exercise.id!.toString()}
              renderItem={({ item: { exercise, tags } }) => (
                <TouchableOpacity
                  style={styles.exerciseRow}
                   onPress={() => {
                    playSFX('bading_success').catch(() => {});
                    onSelectExercise(exercise);
                    onClose();
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.exLeft}>
                    {(() => {
                      const media = getExerciseMedia(exercise.image_url);
                      if (media) {
                        return (
                          <ExpoImage
                            source={media.image}
                            style={styles.thumbnail}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        );
                      }
                      return (
                        <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
                          <Text style={styles.thumbnailPlaceholderText}>
                            {exercise.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      );
                    })()}
                    
                    <View style={styles.exInfo}>
                      <Text style={styles.exName} numberOfLines={1} ellipsizeMode="tail">
                        {translateExerciseName(exercise.name)}
                      </Text>
                      <Text style={styles.exMeta}>
                        {t(exercise.equipment)} • {t(exercise.difficulty)}
                      </Text>
                      
                      {/* Tags */}
                      {tags.length > 0 && (
                        <View style={styles.tagsContainer}>
                          {tags.map((tag, tIdx) => (
                            <View key={tIdx} style={styles.tagBadge}>
                              <Text style={styles.tagText}>{tag}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={styles.selectArrow}>
                    <Check size={16} color="#A3A3A3" />
                  </View>
                </TouchableOpacity>
              )}
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              initialNumToRender={15}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={true}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    height: SCREEN_HEIGHT * 0.72,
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
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    backgroundColor: Colors.elevatedControl,
    borderRadius: 99,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  reasonsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    gap: 8,
  },
  reasonPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.innerCard,
    borderRadius: Radius.chip,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  reasonPillSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  reasonText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  reasonTextSelected: {
    color: '#050505',
    fontWeight: FontWeight.bold,
  },
  scrollList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  scrollContent: {
    paddingBottom: Spacing.xl,
  },
  loadingWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  emptyText: {
    color: Colors.textTertiary,
    fontSize: FontSize.md,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.innerCard,
    padding: Spacing.md,
    borderRadius: Radius.card,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  exLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  thumbnail: {
    width: 46,
    height: 46,
    borderRadius: Radius.card - 2,
    marginRight: Spacing.md,
    backgroundColor: '#000000',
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
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  exMeta: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: Colors.elevatedControl,
    borderRadius: Radius.badge,
  },
  tagText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  selectArrow: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
