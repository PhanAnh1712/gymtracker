import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  UIManager,
  Animated,
  Linking,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { 
  ArrowLeft, 
  Trash2, 
  Camera, 
  Clock, 
  Dumbbell, 
  Trophy, 
  ChevronDown, 
  ChevronUp, 
  Calendar, 
  Award, 
  Notebook
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { playSFX } from '@/utils/audio';
import AnimatedReanimated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, updateWorkoutSessionPhoto } from '@/database/db';
import { persistWorkoutPhoto } from '@/utils/photoStorage';
import { useLanguage } from '@/context/LanguageContext';
import { ScreenTransition, WorkoutDetailSkeleton, PhotoViewerModal } from '@/components/core';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface SetLog {
  id: number;
  set_number: number;
  weight: number;
  reps: number;
  rpe?: number;
}

interface ExerciseGroup {
  exercise_id: number;
  exercise_name: string;
  primary_muscle: string;
  sets: SetLog[];
}

// Premium Count Up Text Component using requestAnimationFrame
const CountUpText = ({ value, suffix = '', formatter, style }: { value: number; suffix?: string; formatter?: (v: number) => string; style?: any }) => {
  const [displayVal, setDisplayVal] = useState(0);
  
  useEffect(() => {
    let startTime: number | null = null;
    const duration = 450; // ms
    let animationFrameId: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setDisplayVal(progress * value);
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };
    
    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [value]);

  const formatted = formatter ? formatter(displayVal) : Math.round(displayVal).toLocaleString();
  return <Text style={style}>{formatted}{suffix}</Text>;
};

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams();
  const sessionId = parseInt(id as string, 10);
  const { t, language } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [exercises, setExercises] = useState<ExerciseGroup[]>([]);
  const [personalRecords, setPersonalRecords] = useState<any[]>([]);
  const [expandedExercises, setExpandedExercises] = useState<Record<number, boolean>>({});
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);

  useEffect(() => {
    if (sessionId) {
      loadWorkoutData();
    }
  }, [sessionId]);

  const loadWorkoutData = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      
      // 1. Lấy thông tin session
      const sessionData = await db.getFirstAsync<any>(
        'SELECT * FROM workout_sessions WHERE id = ?',
        [sessionId]
      );
      
      if (!sessionData) {
        Alert.alert('Lỗi', 'Không tìm thấy buổi tập này.');
        router.back();
        return;
      }
      setSession(sessionData);

      // 2. Lấy chi tiết các set logs của session
      const logs = await db.getAllAsync<any>(
        `SELECT sl.*, e.name as exercise_name, e.primary_muscle
         FROM set_logs sl
         JOIN exercises e ON sl.exercise_id = e.id
         WHERE sl.session_id = ? AND sl.completed = 1
         ORDER BY sl.id ASC`,
        [sessionId]
      );

      // Nhóm theo exercise_id
      const groups: Record<number, ExerciseGroup> = {};
      logs.forEach((log) => {
        if (!groups[log.exercise_id]) {
          groups[log.exercise_id] = {
            exercise_id: log.exercise_id,
            exercise_name: log.exercise_name,
            primary_muscle: log.primary_muscle,
            sets: [],
          };
        }
        groups[log.exercise_id].sets.push({
          id: log.id,
          set_number: log.set_number,
          weight: log.weight,
          reps: log.reps,
          rpe: log.rpe,
        });
      });
      setExercises(Object.values(groups));

      // 3. Lấy kỷ lục cá nhân (PR) được ghi nhận trong ngày này
      const dateStr = sessionData.start_time.substring(0, 10);
      const prs = await db.getAllAsync<any>(
        'SELECT * FROM personal_records WHERE date = ?',
        [dateStr]
      );
      setPersonalRecords(prs);

    } catch (e) {
      console.error('Failed to load workout details:', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (exerciseId: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    const willBeExpanded = !expandedExercises[exerciseId];
    if (willBeExpanded) {
      playSFX('beew_expand').catch(() => {});
    } else {
      playSFX('bop_high').catch(() => {});
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedExercises((prev) => ({
      ...prev,
      [exerciseId]: !prev[exerciseId],
    }));
  };

  const launchWorkoutPhotoFromLibrary = async () => {
    try {
      if (Platform.OS !== 'web') {
        let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        }
        if (!permission.granted) {
          Alert.alert(
            language === 'vi' ? 'Quyền truy cập thư viện' : 'Library Permission',
            language === 'vi' 
              ? 'Vui lòng cấp quyền truy cập thư viện ảnh trong Cài đặt thiết bị để chọn ảnh.' 
              : 'Please enable photo library access in device settings to select photos.',
            [
              { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
              { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() }
            ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const permanentUri = await persistWorkoutPhoto(result.assets[0].uri, sessionId);
        await updateWorkoutSessionPhoto(sessionId, permanentUri);
        setSession((prev: any) => ({ ...prev, photo_uri: permanentUri }));
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error: any) {
      console.error('Failed to add photo from library:', error);
      Alert.alert(
        language === 'vi' ? 'Lỗi thêm ảnh' : 'Photo Error',
        language === 'vi' ? 'Không thể mở thư viện ảnh: ' + error.message : 'Could not open photo library: ' + error.message
      );
    }
  };

  const launchWorkoutPhotoFromCamera = async () => {
    try {
      if (Platform.OS !== 'web') {
        let permission = await ImagePicker.getCameraPermissionsAsync();
        if (!permission.granted) {
          permission = await ImagePicker.requestCameraPermissionsAsync();
        }
        if (!permission.granted) {
          Alert.alert(
            language === 'vi' ? 'Quyền truy cập máy ảnh' : 'Camera Permission',
            language === 'vi' 
              ? 'Vui lòng cấp quyền truy cập máy ảnh trong Cài đặt thiết bị để chụp ảnh.' 
              : 'Please enable camera access in device settings to take photos.',
            [
              { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
              { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() }
            ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const permanentUri = await persistWorkoutPhoto(result.assets[0].uri, sessionId);
        await updateWorkoutSessionPhoto(sessionId, permanentUri);
        setSession((prev: any) => ({ ...prev, photo_uri: permanentUri }));
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error: any) {
      console.error('Failed to capture workout photo:', error);
      Alert.alert(
        language === 'vi' ? 'Lỗi máy ảnh' : 'Camera Error',
        language === 'vi' ? 'Không thể mở máy ảnh: ' + error.message : 'Could not open camera: ' + error.message
      );
    }
  };

  const handleAddPhoto = () => {
    Alert.alert(
      language === 'vi' ? 'Ảnh kỷ niệm buổi tập' : 'Workout Memory Photo',
      language === 'vi' ? 'Chọn nguồn ảnh để lưu vào buổi tập này' : 'Choose a source for this workout photo',
      [
        {
          text: language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library',
          onPress: launchWorkoutPhotoFromLibrary,
        },
        {
          text: language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo',
          onPress: launchWorkoutPhotoFromCamera,
        },
        { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleDeleteWorkout = () => {
    playSFX('bam_error').catch(() => {});
    Alert.alert(
      language === 'vi' ? 'Xóa buổi tập' : 'Delete Workout',
      language === 'vi' 
        ? 'Bạn có chắc chắn muốn xóa lịch sử buổi tập này? Các chỉ số, PR và hình ảnh liên quan sẽ bị xóa vĩnh viễn.' 
        : 'Are you sure you want to delete this workout? This will permanently delete its logs, photos and PRs.',
      [
        { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
        {
          text: language === 'vi' ? 'Xóa' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = await getDatabase();
              await db.runAsync('DELETE FROM workout_sessions WHERE id = ?', [sessionId]);
              if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            } catch (e) {
              console.error(e);
              Alert.alert('Error', 'Failed to delete workout');
            }
          },
        },
      ]
    );
  };

  const getFormattedDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getFormattedTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString(language === 'vi' ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  const getDuration = () => {
    if (!session || !session.end_time) return 0;
    const diff = new Date(session.end_time).getTime() - new Date(session.start_time).getTime();
    return Math.max(Math.round(diff / 60000), 1);
  };

  if (loading || !session) {
    return <WorkoutDetailSkeleton />;
  }

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <AnimatedReanimated.View entering={FadeIn.duration(300)} style={{ flex: 1 }}>
          {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
            <ArrowLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{language === 'vi' ? 'Chi Tiết Buổi Tập' : 'Training Report'}</Text>
          <TouchableOpacity style={styles.deleteBtn} onPress={handleDeleteWorkout} activeOpacity={0.7}>
            <Trash2 size={20} color="#FF4D4D" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Section (Photo or Dark Card) */}
          <AnimatedReanimated.View entering={FadeInDown.duration(400)}>
            {session.photo_uri ? (
              <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => setPhotoViewerVisible(true)}
                style={styles.heroImageContainer}
              >
                <Image source={{ uri: session.photo_uri }} style={styles.heroImage} />
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.85)']}
                  style={styles.heroGradient}
                />
                <View style={styles.heroTextContainer}>
                  <Text style={styles.heroWorkoutName}>{session.name}</Text>
                  <Text style={styles.heroWorkoutDate}>
                    {getFormattedDate(session.start_time)} · {getFormattedTime(session.start_time)}
                  </Text>
                </View>
                <TouchableOpacity style={styles.changePhotoOverlayBtn} onPress={handleAddPhoto} activeOpacity={0.75}>
                  <Camera size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.changePhotoText}>{language === 'vi' ? 'Đổi ảnh' : 'Change photo'}</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ) : (
              <LinearGradient
                colors={['#181818', '#0B0B0B']}
                style={styles.darkHeroCard}
              >
                <View style={styles.darkHeroDumbbellContainer}>
                  <Dumbbell size={24} color={Colors.gold} />
                </View>
                <Text style={styles.darkHeroName}>{session.name}</Text>
                <Text style={styles.darkHeroDate}>
                  {getFormattedDate(session.start_time)} · {getFormattedTime(session.start_time)}
                </Text>
                <TouchableOpacity style={styles.addPhotoBtn} onPress={handleAddPhoto} activeOpacity={0.7}>
                  <Camera size={15} color={Colors.gold} style={{ marginRight: 8 }} />
                  <Text style={styles.addPhotoBtnText}>{language === 'vi' ? 'Thêm ảnh kỷ niệm' : 'Add memory photo'}</Text>
                </TouchableOpacity>
              </LinearGradient>
            )}
          </AnimatedReanimated.View>

          {/* Stats Grid with Count Up Animations */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Clock size={16} color={Colors.textSecondary} style={{ marginBottom: Spacing.xs }} />
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <CountUpText value={getDuration()} style={styles.statValue} />
                <Text style={styles.statUnit}>p</Text>
              </View>
              <Text style={styles.statLabel}>{language === 'vi' ? 'Thời gian' : 'Duration'}</Text>
            </View>

            <View style={styles.statCard}>
              <Dumbbell size={16} color={Colors.textSecondary} style={{ marginBottom: Spacing.xs }} />
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <CountUpText 
                  value={session.total_volume} 
                  formatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toString()} 
                  style={styles.statValue}
                />
                <Text style={styles.statUnit}>kg</Text>
              </View>
              <Text style={styles.statLabel}>{language === 'vi' ? 'Khối lượng' : 'Volume'}</Text>
            </View>

            <View style={styles.statCard}>
              <Award size={16} color={Colors.textSecondary} style={{ marginBottom: Spacing.xs }} />
              <CountUpText value={session.total_sets} style={styles.statValue} />
              <Text style={styles.statLabel}>{language === 'vi' ? 'Hiệp tập' : 'Sets'}</Text>
            </View>

            <View style={styles.statCard}>
              <Trophy size={16} color={Colors.textSecondary} style={{ marginBottom: Spacing.xs }} />
              <CountUpText value={session.total_reps} style={styles.statValue} />
              <Text style={styles.statLabel}>{language === 'vi' ? 'Số lần' : 'Reps'}</Text>
            </View>
          </View>

          {/* PR Card Section */}
          {personalRecords.length > 0 && (
            <AnimatedReanimated.View entering={FadeIn.delay(100)} style={styles.prSection}>
              <Text style={styles.sectionTitle}>{language === 'vi' ? 'KỶ LỤC CÁ NHÂN MỚI (PR)' : 'NEW PERSONAL RECORDS'}</Text>
              {personalRecords.map((pr) => (
                <View key={pr.id} style={styles.prCard}>
                  <Trophy size={18} color={Colors.gold} fill={Colors.gold} style={{ marginRight: Spacing.sm }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prExerciseName}>{pr.exercise_name}</Text>
                    <Text style={styles.prValue}>
                      {pr.weight} kg × {pr.reps} reps
                    </Text>
                    {pr.previous_weight && (
                      <Text style={styles.prPrevious}>
                        {language === 'vi' 
                          ? `Trước đó: ${pr.previous_weight} kg × ${pr.previous_reps} reps`
                          : `Previous: ${pr.previous_weight} kg × ${pr.previous_reps} reps`}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </AnimatedReanimated.View>
          )}

          {/* Notes Section */}
          {session.notes && (
            <View style={styles.notesSection}>
              <View style={styles.notesHeader}>
                <Notebook size={14} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                <Text style={styles.notesTitle}>{language === 'vi' ? 'Ghi chú buổi tập' : 'Session Notes'}</Text>
              </View>
              <Text style={styles.notesText}>{session.notes}</Text>
            </View>
          )}

          {/* Exercise Breakdown - Staggered Slide Up */}
          <Text style={styles.sectionTitle}>{language === 'vi' ? 'CHI TIẾT BÀI TẬP' : 'EXERCISES BREAKDOWN'}</Text>
          <View style={styles.exerciseList}>
            {exercises.map((ex, idx) => {
              const isExpanded = expandedExercises[ex.exercise_id] || false;
              const bestSet = ex.sets.reduce((best, curr) => {
                if (curr.weight > best.weight) return curr;
                if (curr.weight === best.weight && curr.reps > best.reps) return curr;
                return best;
              }, ex.sets[0]);

              return (
                <AnimatedReanimated.View 
                  key={ex.exercise_id} 
                  entering={FadeInDown.duration(350).delay(150 + idx * 80)}
                  style={styles.accordionContainer}
                >
                  <TouchableOpacity
                    style={[styles.accordionHeader, isExpanded && styles.accordionHeaderActive]}
                    onPress={() => toggleExpand(ex.exercise_id)}
                    activeOpacity={0.85}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.exName}>
                        {t(ex.exercise_name) || (language === 'vi' ? 'Bài tập chưa đặt tên' : 'Unnamed Exercise')}
                      </Text>
                      <Text style={styles.exSummary}>
                        {language === 'vi' 
                          ? `${ex.sets.length} hiệp · Tốt nhất: ${bestSet.weight || 0}kg × ${bestSet.reps || 0} lần`
                          : `${ex.sets.length} sets · Best: ${bestSet.weight || 0}kg × ${bestSet.reps || 0} reps`
                        }
                      </Text>
                    </View>
                    <View style={styles.chevronWrapper}>
                      {isExpanded ? (
                        <ChevronUp size={18} color={Colors.textSecondary} />
                      ) : (
                        <ChevronDown size={18} color={Colors.textSecondary} />
                      )}
                    </View>
                  </TouchableOpacity>

                  {isExpanded && (
                    <AnimatedReanimated.View entering={FadeIn.duration(200)} style={styles.accordionContent}>
                      {ex.sets.map((set) => (
                        <View key={set.id} style={styles.setRow}>
                          <Text style={styles.setLabel}>
                            {language === 'vi' ? `Hiệp ${set.set_number}` : `Set ${set.set_number}`}
                          </Text>
                          <Text style={styles.setData}>
                            {set.weight || 0} kg × {set.reps || 0} {language === 'vi' ? 'lần' : 'reps'}
                          </Text>
                        </View>
                      ))}
                    </AnimatedReanimated.View>
                  )}
                </AnimatedReanimated.View>
              );
            })}
          </View>
        </ScrollView>
        </AnimatedReanimated.View>
      </SafeAreaView>

      <PhotoViewerModal
        visible={photoViewerVisible}
        uri={session.photo_uri || null}
        title={session.name}
        subtitle={`${getFormattedDate(session.start_time)} · ${getFormattedTime(session.start_time)}`}
        onClose={() => setPhotoViewerVisible(false)}
        onChangePhoto={() => {
          setPhotoViewerVisible(false);
          setTimeout(handleAddPhoto, 260);
        }}
        language={language}
      />
    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#050506',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 54,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
  },
  
  // Hero section photo
  heroImageContainer: {
    width: '100%',
    height: 220,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  heroTextContainer: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
  },
  heroWorkoutName: {
    color: '#FFFFFF',
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.bold,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroWorkoutDate: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
    fontWeight: FontWeight.semibold,
  },
  changePhotoOverlayBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  changePhotoText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: '700',
  },

  // Dark Hero Card
  darkHeroCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: Spacing.xl + 4,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  darkHeroDumbbellContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  darkHeroName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: FontWeight.heavy,
    textAlign: 'center',
  },
  darkHeroDate: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
    marginBottom: Spacing.md,
  },
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 14,
  },
  addPhotoBtnText: {
    color: Colors.gold,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  statCard: {
    width: '23.2%',
    backgroundColor: '#0E0E0E',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: FontWeight.heavy,
  },
  statUnit: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginLeft: 1,
  },
  statLabel: {
    color: Colors.textTertiary,
    fontSize: 9,
    fontWeight: '800',
    marginTop: Spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Section Title
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },

  // PR Section
  prSection: {
    marginBottom: Spacing.md,
  },
  prCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
  },
  prExerciseName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: FontWeight.bold,
  },
  prValue: {
    color: Colors.gold,
    fontSize: 14,
    fontWeight: FontWeight.bold,
    marginTop: 2,
  },
  prPrevious: {
    color: Colors.textTertiary,
    fontSize: 12,
    marginTop: 4,
  },

  // Notes Section
  notesSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  notesTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    textTransform: 'uppercase',
  },
  notesText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },

  // Accordion Breakdown
  exerciseList: {
    gap: 8,
  },
  accordionContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  accordionHeaderActive: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  exName: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  exSummary: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
  },
  chevronWrapper: {
    padding: 4,
  },
  accordionContent: {
    backgroundColor: 'rgba(0,0,0,0.1)',
    paddingHorizontal: 16,
    paddingVertical: Spacing.xs,
  },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 0.8,
    borderBottomColor: 'rgba(255, 255, 255, 0.02)',
  },
  setLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  setData: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
});

