import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Dimensions,
} from 'react-native';
import { InteractionManager } from '@/utils/interaction';
import { X, ChevronDown, ChevronUp, AlertTriangle, Dumbbell, Award, Clock } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise } from '@/database/db';
import CoreCard from './CoreCard';
import Animated, { SlideInDown, FadeIn, Easing } from 'react-native-reanimated';
import { getExerciseImage } from '@/constants/exerciseImages';
import { playSFX } from '@/utils/audio';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { Image as ExpoImage } from 'expo-image';
import { useLanguage } from '@/context/LanguageContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ExerciseDetailSheetProps {
  visible: boolean;
  exerciseId: number | null;
  onClose: () => void;
  language: string;
}

const translateContent = (text: string | undefined, lang: string): string => {
  if (!text) return '';
  if (lang !== 'vi') return text;
  
  const dict: Record<string, string> = {
    // Barbell Row instructions
    'Hinge at hips to ~45 degrees. Pull bar to lower chest/upper belly. Squeeze shoulder blades.': 
      'Cúi người từ hông góc khoảng 45 độ. Kéo thanh đòn về phía ngực dưới hoặc bụng trên. Ép chặt bả vai.',
    'Hinge at hips to ~45 degrees': 'Cúi người từ hông góc khoảng 45 độ',
    'Pull bar to lower chest/upper belly': 'Kéo thanh đòn về phía ngực dưới hoặc bụng trên',
    'Squeeze shoulder blades': 'Ép chặt bả vai',

    // Barbell Bench Press instructions & mistakes
    'Lie on a flat bench. Grip the bar slightly wider than shoulder width. Lower the bar to mid-chest with control. Press back up to lockout.':
      'Nằm trên ghế phẳng. Cầm thanh đòn rộng hơn vai một chút. Hạ tạ xuống giữa ngực một cách kiểm soát. Đẩy lên vị trí khóa tay.',
    'Bouncing bar off chest. Flaring elbows too wide. Lifting hips off bench.':
      'Nảy tạ lên từ ngực. Mở rộng khuỷu tay quá mức. Nhấc mông khỏi ghế.',

    // Dumbbell Bench Press instructions & mistakes
    'Lie on flat bench with dumbbells at chest level. Press up until arms are extended. Lower with control.':
      'Nằm trên ghế phẳng với tạ đơn ở ngang ngực. Đẩy tạ lên cho đến khi thẳng tay. Hạ tạ xuống có kiểm soát.',
    'Going too heavy with poor form. Not full range of motion.':
      'Tập quá nặng làm sai tư thế. Không tập hết biên độ chuyển động.',

    // Push-Up instructions & mistakes
    'Hands shoulder-width apart. Lower chest to floor. Push back up maintaining rigid body.':
      'Đặt hai tay rộng bằng vai. Hạ thấp ngực sát sàn. Đẩy người lên đồng thời giữ thân người thẳng.',
    'Sagging hips. Not full range of motion. Flaring elbows.':
      'Võng lưng hoặc hạ hông. Không thực hiện hết biên độ. Mở rộng khuỷu tay quá mức.',

    // Deadlift instructions & mistakes
    'Stand with feet hip-width. Grip bar just outside knees. Drive through heels, extending hips and knees simultaneously.':
      'Đứng hai chân rộng bằng hông. Cầm thanh đòn sát ngoài đầu gối. Đạp mạnh gót chân, duỗi thẳng hông và đầu gối cùng lúc.',
    'Rounding lower back. Bar drifting forward. Jerking the weight.':
      'Cong lưng dưới. Thanh đòn trôi về phía trước. Giật tạ.',

    // Pull-Up instructions & mistakes
    'Hang from bar with overhand grip. Pull chin above bar. Lower with control.':
      'Treo người trên xà với lòng bàn tay hướng ra ngoài. Kéo người lên cho đến khi cằm vượt qua xà. Hạ xuống có kiểm soát.',
    'Kipping. Not full extension at bottom. Chin not clearing bar.':
      'Đung đưa người (kipping). Không duỗi thẳng tay ở dưới cùng. Cằm không vượt qua xà.',

    // Barbell Back Squat instructions & mistakes
    'Bar on upper back. Feet shoulder-width. Squat to parallel or below. Drive up through heels.':
      'Đặt thanh đòn trên vai sau. Chân rộng bằng vai. Ngồi xổm xuống song song hoặc sâu hơn. Đạp mạnh gót chân để đứng dậy.',
    'Knees caving in. Not hitting depth. Leaning too far forward.':
      'Đầu gối khép vào trong. Hạ người chưa đủ sâu. Lao người về phía trước quá nhiều.',

    // Overhead Press instructions & mistakes
    'Start with bar at shoulder height. Press overhead to lockout. Lower with control.':
      'Bắt đầu với thanh đòn ở độ cao vai. Đẩy tạ qua đầu cho đến khi thẳng tay. Hạ xuống có kiểm soát.',
    'Excessive back arch. Not full lockout. Bar path going forward.':
      'Ưỡn lưng quá mức. Không khóa tay ở trên cùng. Đường đi của tạ lệch về phía trước.',

    // Barbell Curl instructions & mistakes
    'Stand with bar at arm length. Curl to shoulder height keeping elbows at sides. Lower with control.':
      'Đứng thẳng, hai tay giữ thanh đòn. Cuốn tạ lên ngang vai và giữ khuỷu tay sát sườn. Hạ xuống có kiểm soát.',
    'Swinging body. Moving elbows forward. Not full extension.':
      'Đung đưa người lấy đà. Đẩy khuỷu tay về phía trước. Không duỗi thẳng tay hết cỡ.',

    // Plank instructions & mistakes
    'Forearms on ground, body straight from head to heels. Hold position. Brace core tight.':
      'Đặt hai cẳng tay trên mặt đất, giữ cơ thể thẳng từ đầu đến gót chân. Giữ nguyên tư thế và siết chặt cơ bụng.',
    'Hips sagging. Hips too high. Not bracing core.':
      'Võng hông xuống. Đẩy hông lên quá cao. Không siết chặt cơ bụng.',

    // Ab Crunch instructions & mistakes
    'Lie on back, knees bent. Curl upper body toward knees. Squeeze abs at top.':
      'Nằm ngửa, gập đầu gối. Cuộn phần thân trên về phía đầu gối. Siết chặt cơ bụng ở điểm cao nhất.',
    'Pulling on neck. Using momentum. Not full contraction.':
      'Dùng tay ghì cổ. Dùng đà để gập người. Không siết cơ bụng tối đa.',
  };

  if (dict[text]) return dict[text];
  
  let result = text;
  Object.keys(dict).forEach((engKey) => {
    if (engKey.length > 15 && result.includes(engKey)) {
      result = result.replace(engKey, dict[engKey]);
    }
  });
  
  return result;
};

const getParsedText = (text: string | undefined, lang: string): string => {
  if (!text) return '';
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const obj = JSON.parse(text);
      return obj[lang] || obj['en'] || '';
    } catch (e) {
      // Ignore
    }
  }
  return text;
};

export default function ExerciseDetailSheet({
  visible,
  exerciseId,
  onClose,
  language,
}: ExerciseDetailSheetProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [exercise, setExercise] = useState<Exercise | null>(null);

  // Accordion expand states
  const [expandInstructions, setExpandInstructions] = useState(true);
  const [expandMistakes, setExpandMistakes] = useState(false);

  // PR History
  const [bestWeight, setBestWeight] = useState<number | null>(null);
  const [bestReps, setBestReps] = useState<number | null>(null);
  const [prDate, setPrDate] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || exerciseId === null) {
      setExercise(null);
      setLoading(true);
      return;
    }
    
    playSFX('beew_expand').catch(() => {});
    
    setExercise(null);
    setLoading(true);
    const loadDetails = async () => {
      try {
        const db = await getDatabase();
        const exId = exerciseId;

        // Query exercise
        const res = await db.getFirstAsync<Exercise>('SELECT * FROM exercises WHERE id = ?', [exId]);

        // Query PR
        const pr = await db.getFirstAsync<{ weight: number; reps: number; date: string }>(
          'SELECT weight, reps, date FROM personal_records WHERE exercise_id = ? ORDER BY weight DESC, reps DESC LIMIT 1',
          [exId]
        );

        let bestW: number | null = null;
        let bestR: number | null = null;
        let pDate: string | null = null;

        if (pr) {
          bestW = pr.weight;
          bestR = pr.reps;
          pDate = pr.date;
        } else {
          // If no PR entry in personal_records, search set_logs
          const bestSet = await db.getFirstAsync<{ weight: number; reps: number; start_time: string }>(
            `SELECT s.weight, s.reps, w.start_time 
             FROM set_logs s
             JOIN workout_sessions w ON s.session_id = w.id
             WHERE s.exercise_id = ? AND s.completed = 1 
             ORDER BY s.weight DESC, s.reps DESC LIMIT 1`,
            [exId]
          );
          if (bestSet) {
            bestW = bestSet.weight;
            bestR = bestSet.reps;
            pDate = bestSet.start_time;
          }
        }

        InteractionManager.runAfterInteractions(() => {
          if (res) setExercise(res);
          setBestWeight(bestW);
          setBestReps(bestR);
          setPrDate(pDate);
          setLoading(false);
        });

      } catch (e) {
        console.error(e);
        InteractionManager.runAfterInteractions(() => {
          setLoading(false);
        });
      }
    };

    loadDetails();
  }, [visible, exerciseId]);

  const formatInstructionStep = (instructions: string) => {
    const cleanInstructions = getParsedText(instructions, language);
    const translated = translateContent(cleanInstructions, language);
    const steps = translated.includes('\n') ? translated.split('\n') : translated.split('. ');
    return steps.filter(s => s.trim().length > 0).map((step, idx) => {
      const cleanStep = step.endsWith('.') ? step : `${step}.`;
      return (
        <View key={idx} style={styles.stepRow}>
          <Text style={styles.stepNum}>{idx + 1}</Text>
          <Text style={styles.stepText}>{cleanStep}</Text>
        </View>
      );
    });
  };

  const getDifficultyDots = (diff: string) => {
    const count = diff === 'beginner' ? 1 : diff === 'intermediate' ? 2 : 3;
    return (
      <View style={styles.dotRow}>
        {[1, 2, 3].map((val) => (
          <View
            key={val}
            style={[
              styles.diffDot,
              val <= count ? styles.diffDotFilled : styles.diffDotEmpty,
            ]}
          />
        ))}
      </View>
    );
  };

  const isTime = exercise?.measure_type === 'time';

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* [Animation Polish] Backdrop dimming overlay 0 -> 0.6 */}
        <Animated.View 
          entering={FadeIn.duration(280).easing(Easing.out(Easing.quad))}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]} 
        />
        <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />

        {/* [Animation Polish] Critically damped spring */}
        <Animated.View 
          entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} 
          style={styles.sheetContainer}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {language === 'vi' ? 'Chi tiết bài tập' : 'Exercise Details'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color="#FFFFFF" />
            </View>
          ) : !exercise ? (
            <View style={styles.loadingWrapper}>
              <Text style={{ color: Colors.textSecondary }}>
                {language === 'vi' ? 'Không tìm thấy bài tập' : 'Exercise not found'}
              </Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              <Text style={styles.exName}>{exercise.name}</Text>
              
              <View style={styles.metaContainer}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    {t(exercise.primary_muscle) || (language === 'vi' ? 'Cơ bản' : 'General')}
                  </Text>
                </View>
                <View style={[styles.chip, styles.secondaryChip]}>
                  <Text style={[styles.chipText, styles.secondaryChipText]}>
                    {t(exercise.equipment) || (language === 'vi' ? 'Không dụng cụ' : 'Bodyweight')}
                  </Text>
                </View>
              </View>

              {exercise.image_url ? (
                (() => {
                  const media = getExerciseMedia(exercise.image_url);
                  if (media) {
                    return (
                      <View style={{ width: '100%', height: 180, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.md, backgroundColor: '#000000' }}>
                        <ExpoImage
                          source={media.gif}
                          placeholder={media.image}
                          style={{ width: '100%', height: 180 }}
                          contentFit="contain"
                          transition={200}
                        />
                      </View>
                    );
                  }
                  const localImg = getExerciseImage(exercise.image_url);
                  if (localImg) {
                    return (
                      <View style={{ width: '100%', height: 180, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.md, backgroundColor: '#000000' }}>
                        <Image source={localImg} style={{ width: '100%', height: 180, resizeMode: 'contain' }} />
                      </View>
                    );
                  }
                  if (exercise.image_url.startsWith('http')) {
                    return (
                      <View style={{ width: '100%', height: 180, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.md, backgroundColor: '#000000' }}>
                        <Image source={{ uri: exercise.image_url }} style={{ width: '100%', height: 180, resizeMode: 'contain' }} />
                      </View>
                    );
                  }
                  return null;
                })()
              ) : null}

              <View style={styles.diffRow}>
                <Text style={styles.diffLabel}>{language === 'vi' ? 'Độ khó' : 'Difficulty'}:</Text>
                {getDifficultyDots(exercise.difficulty || 'intermediate')}
                <Text style={styles.diffValText}>
                  {exercise.difficulty 
                    ? t(exercise.difficulty).toUpperCase() 
                    : 'INTERMEDIATE'}
                </Text>
              </View>

              {/* PR History Panel */}
              <CoreCard style={styles.prCard}>
                <View style={styles.prHeader}>
                  <Clock size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.prTitle}>
                    {language === 'vi' ? 'KỶ LỤC CÁ NHÂN' : 'PERSONAL BEST'}
                  </Text>
                </View>
                {bestWeight !== null ? (
                  <View style={styles.prStats}>
                    <Text style={styles.prValue}>
                      {isTime ? `${bestReps}s` : `${bestWeight} kg`}
                      {!isTime && <Text style={styles.prValueCross}> × </Text>}
                      {!isTime && `${bestReps} lần`}
                    </Text>
                    <Text style={styles.prDateText}>
                      Ghi nhận ngày: {new Date(prDate!).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.noPrText}>
                    {language === 'vi' ? 'Chưa có lịch sử tập luyện cho bài tập này.' : 'No workout history logged for this exercise.'}
                  </Text>
                )}
              </CoreCard>

              {/* Accordions */}
              <View style={styles.accordion}>
                <TouchableOpacity
                  style={styles.accordionHeader}
                  onPress={() => setExpandInstructions(!expandInstructions)}
                  activeOpacity={0.7}
                >
                  <View style={styles.accordionTitleGroup}>
                    <Dumbbell size={16} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                    <Text style={styles.accordionTitle}>
                      {language === 'vi' ? 'HƯỚNG DẪN THỰC HIỆN' : 'HOW TO PERFORM'}
                    </Text>
                  </View>
                  {expandInstructions ? <ChevronUp size={18} color={Colors.textSecondary} /> : <ChevronDown size={18} color={Colors.textSecondary} />}
                </TouchableOpacity>
                
                {expandInstructions && (
                  <View style={styles.accordionContent}>
                    {formatInstructionStep(exercise.instructions || 'No instructions.')}
                  </View>
                )}
              </View>

              {exercise.common_mistakes ? (
                <View style={styles.accordion}>
                  <TouchableOpacity
                    style={styles.accordionHeader}
                    onPress={() => setExpandMistakes(!expandMistakes)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.accordionTitleGroup}>
                      <AlertTriangle size={16} color={Colors.textSecondary} style={{ marginRight: 6 }} />
                      <Text style={styles.accordionTitle}>
                        {language === 'vi' ? 'LỖI THƯỜNG GẶP' : 'COMMON MISTAKES'}
                      </Text>
                    </View>
                    {expandMistakes ? <ChevronUp size={18} color={Colors.textSecondary} /> : <ChevronDown size={18} color={Colors.textSecondary} />}
                  </TouchableOpacity>

                  {expandMistakes && (
                    <View style={styles.accordionContent}>
                      {(() => {
                        const cleanMistakes = getParsedText(exercise.common_mistakes, language);
                        const translated = translateContent(cleanMistakes, language);
                        const items = translated.includes('\n') ? translated.split('\n') : translated.split('. ');
                        return items.filter(s => s.trim().length > 0).map((mistake, idx) => (
                          <View key={idx} style={styles.mistakeRow}>
                            <Text style={styles.bullet}>•</Text>
                            <Text style={styles.mistakeText}>
                              {mistake.endsWith('.') ? mistake : `${mistake}.`}
                            </Text>
                          </View>
                        ));
                      })()}
                    </View>
                  )}
                </View>
              ) : null}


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
    backgroundColor: '#000000',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    height: SCREEN_HEIGHT * 0.78,
    backgroundColor: '#0B0B0B',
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
  headerTitle: {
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
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl + 40,
  },
  exName: {
    color: '#FFFFFF',
    fontSize: FontSize.xxl - 4,
    fontWeight: FontWeight.bold,
    marginBottom: Spacing.sm,
  },
  metaContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.chip,
  },
  chipText: {
    color: '#050505',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  secondaryChip: {
    backgroundColor: Colors.elevatedControl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  secondaryChipText: {
    color: Colors.textSecondary,
  },
  imageContainer: {
    width: '100%',
    height: 180,
    borderRadius: Radius.card,
    marginBottom: Spacing.md,
    backgroundColor: '#000000',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exerciseImage: {
    width: '100%',
    height: 180,
    borderRadius: Radius.card,
    marginBottom: Spacing.md,
    backgroundColor: '#000000',
  },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  diffLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginRight: 8,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 4,
    marginRight: 8,
  },
  diffDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  diffDotFilled: {
    backgroundColor: '#FFFFFF',
  },
  diffDotEmpty: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  diffValText: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  prCard: {
    marginBottom: Spacing.lg,
  },
  prHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  prTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.8,
  },
  prStats: {
    marginTop: 4,
  },
  prValue: {
    color: '#FFFFFF',
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
  },
  prValueCross: {
    color: Colors.textSecondary,
  },
  prDateText: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    marginTop: 4,
  },
  noPrText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  accordion: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: Spacing.md,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accordionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accordionTitle: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.8,
  },
  accordionContent: {
    marginTop: Spacing.md,
    gap: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.elevatedControl,
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    textAlign: 'center',
    lineHeight: 22,
  },
  stepText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: FontSize.md - 1,
    lineHeight: 20,
  },
  mistakeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bullet: {
    color: '#EF4444',
    fontSize: FontSize.md,
    marginTop: -2,
  },
  mistakeText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: FontSize.md - 1,
    lineHeight: 18,
  },
  varBox: {
    marginBottom: Spacing.md,
  },
  varLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.8,
  },
  varValue: {
    color: Colors.text,
    fontSize: FontSize.md - 1,
    fontWeight: FontWeight.semibold,
    marginTop: 2,
  },
});
