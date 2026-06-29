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
  Dimensions,
  FlatList
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { X, Search, Check } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise } from '@/database/db';
import { PrimaryButton } from '@/components/core';
import { playSFX } from '@/utils/audio';
import Animated, { SlideInDown } from 'react-native-reanimated';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AddExerciseSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelectExercise?: (exercise: Exercise) => void;
  onSelectExercises?: (exercises: Exercise[]) => void;
  language: string;
  initialSelectedExercises?: Exercise[];
}

export default function AddExerciseSheet({
  visible,
  onClose,
  onSelectExercise,
  onSelectExercises,
  language,
  initialSelectedExercises
}: AddExerciseSheetProps) {
  const [loading, setLoading] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');
  const [selectedExs, setSelectedExs] = useState<Exercise[]>([]);

  useEffect(() => {
    if (visible) {
      loadExercises();
      setSelectedExs(initialSelectedExercises || []); // Pre-populate selection when sheet opens
    }
  }, [visible]);

  const loadExercises = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      const list = await db.getAllAsync<Exercise>('SELECT * FROM exercises ORDER BY name ASC');
      setAllExercises(list);
    } catch (e) {
      console.error('Failed to load exercises:', e);
    } finally {
      setLoading(false);
    }
  };

  const muscleGroups = ['All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'];

  const filteredExercises = allExercises.filter((ex) => {
    const matchesSearch = ex.name.toLowerCase().includes(search.toLowerCase()) || 
      (ex.primary_muscle || '').toLowerCase().includes(search.toLowerCase());
    const matchesMuscle = selectedMuscle === 'All' || ex.primary_muscle === selectedMuscle;
    return matchesSearch && matchesMuscle;
  });

  const handleToggleExercise = (exercise: Exercise) => {
    playSFX('bop_high').catch(() => {});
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
      playSFX('bading_success').catch(() => {});
      onSelectExercise(exercise);
      onClose();
    }
  };

  const handleConfirmSelection = () => {
    if (onSelectExercises && selectedExs.length > 0) {
      playSFX('bading_success').catch(() => {});
      onSelectExercises(selectedExs);
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
        
        <Animated.View 
          entering={SlideInDown.springify().damping(28).stiffness(300).mass(0.4)} 
          style={[styles.sheetContainer, onSelectExercises && selectedExs.length > 0 && { paddingBottom: 0 }]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              {language === 'vi' 
                ? (onSelectExercises ? 'Chọn Nhiều Bài Tập' : 'Thêm Bài Tập') 
                : (onSelectExercises ? 'Select Exercises' : 'Add Exercise')}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Search bar */}
          <View style={styles.searchContainer}>
            <Search size={16} color={Colors.textTertiary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder={language === 'vi' ? 'Tìm kiếm bài tập...' : 'Search exercises...'}
              placeholderTextColor={Colors.textTertiary}
            />
          </View>

          {/* Muscle tabs */}
          <View style={styles.tabContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
              {muscleGroups.map((muscle) => {
                const isSelected = selectedMuscle === muscle;
                return (
                  <TouchableOpacity
                    key={muscle}
                    style={[styles.tabBtn, isSelected && styles.tabBtnActive]}
                    onPress={() => setSelectedMuscle(muscle)}
                  >
                    <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                      {muscle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Exercises List */}
          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : filteredExercises.length === 0 ? (
            <View style={styles.emptyWrapper}>
              <Text style={styles.emptyText}>
                {language === 'vi' ? 'Không tìm thấy bài tập nào' : 'No exercises found'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => item.id!.toString()}
              renderItem={({ item }) => {
                const isSelected = selectedExs.some((e) => e.id === item.id);
                return (
                  <TouchableOpacity
                    style={[styles.exerciseRow, isSelected && styles.exerciseRowSelected]}
                    onPress={() => handleToggleExercise(item)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.exLeft}>
                      {(() => {
                        const media = getExerciseMedia(item.image_url);
                        if (media) {
                          return (
                            <ExpoImage
                              source={media.image}
                              style={styles.thumbnail}
                              contentFit="cover"
                              transition={100}
                            />
                          );
                        }
                        return (
                          <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
                            <Text style={styles.thumbnailPlaceholderText}>
                              {item.name.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        );
                      })()}
                      
                      <View style={styles.exInfo}>
                        <Text style={styles.exName} numberOfLines={1} ellipsizeMode="tail">
                          {item.name}
                        </Text>
                        <Text style={styles.exMeta}>
                          {item.primary_muscle} • {item.equipment}
                        </Text>
                      </View>
                    </View>
                    
                    {onSelectExercises && (
                      <View style={[
                        styles.checkCircle,
                        isSelected && styles.checkCircleSelected
                      ]}>
                        {isSelected && <Check size={12} color="#050505" strokeWidth={3} />}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              }}
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              initialNumToRender={15}
              maxToRenderPerBatch={15}
              windowSize={5}
              removeClippedSubviews={true}
            />
          )}

          {/* Bottom sticky action button for multi-select */}
          {onSelectExercises && selectedExs.length > 0 && (
            <View style={styles.footerSticky}>
              <PrimaryButton
                title={language === 'vi' ? `Thêm ${selectedExs.length} bài tập` : `Add ${selectedExs.length} exercises`}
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
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    height: SCREEN_HEIGHT * 0.78,
    backgroundColor: Colors.panel,
    borderTopLeftRadius: Radius.largeContainer,
    borderTopRightRadius: Radius.largeContainer,
    paddingTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.innerCard,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: Radius.button,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    paddingVertical: 10,
  },
  tabContainer: {
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  tabContent: {
    paddingHorizontal: Spacing.lg,
    gap: 8,
  },
  tabBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: Colors.innerCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  tabText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  tabTextActive: {
    color: '#050505',
    fontWeight: FontWeight.bold,
  },
  scrollList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl + 40,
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
  exerciseRowSelected: {
    borderColor: Colors.borderLight,
    backgroundColor: Colors.surface,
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
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.md,
  },
  checkCircleSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  footerSticky: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.panel,
    borderTopWidth: 1,
    borderTopColor: Colors.borderMuted,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl + 8,
  },
});
