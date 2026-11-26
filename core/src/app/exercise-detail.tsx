import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from 'react-native';
import { InteractionManager } from '@/utils/interaction';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronDown, ChevronUp, AlertTriangle, Dumbbell, Award, Clock } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, type Exercise } from '@/database/db';
import { CoreCard, ExerciseDetailSkeleton } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import { getExerciseImage } from '@/constants/exerciseImages';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { Image as ExpoImage } from 'expo-image';
import Animated, { FadeIn } from 'react-native-reanimated';
import { playSFX } from '@/utils/audio';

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

  // If there's an exact match in the dictionary, return it
  if (dict[text]) return dict[text];
  
  // Sentence-by-sentence replacement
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

export default function ExerciseDetail() {
  const { t, language } = useLanguage();
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  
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
    playSFX('beew_expand').catch(() => {});
    let active = true;
    const loadDetails = async () => {
      try {
        const db = await getDatabase();
        const exId = parseInt(exerciseId || '0', 10);
        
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

        if (active) {
          InteractionManager.runAfterInteractions(() => {
            if (active) {
              if (res) setExercise(res);
              setBestWeight(bestW);
              setBestReps(bestR);
              setPrDate(pDate);
              setLoading(false);
            }
          });
        }

      } catch (e) {
        console.error(e);
        if (active) {
          InteractionManager.runAfterInteractions(() => {
            if (active) setLoading(false);
          });
        }
      }
    };

    loadDetails();
    return () => {
      active = false;
    };
  }, [exerciseId]);

  if (loading) {
    return <ExerciseDetailSkeleton />;
  }

  if (!exercise) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Exercise not found</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backLinkText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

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

  const isTime = (exercise as any).measure_type === 'time';

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ flex: 1 }}>
        {/* Header Nav */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ChevronDown size={28} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('details', { default: 'Details' })}</Text>
          <View style={styles.backBtnPlaceholder} />
        </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Name and Categories */}
        <Text style={styles.exName}>{exercise.name || (language === 'vi' ? 'Bài tập chưa đặt tên' : 'Unnamed Exercise')}</Text>
        
        <View style={styles.metaContainer}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{t(exercise.primary_muscle) || (language === 'vi' ? 'Cơ bản' : 'General')}</Text>
          </View>
          <View style={[styles.chip, styles.secondaryChip]}>
            <Text style={[styles.chipText, styles.secondaryChipText]}>{t(exercise.equipment) || (language === 'vi' ? 'Không dụng cụ' : 'Bodyweight')}</Text>
          </View>
        </View>

        {(exercise as any).image_url ? (
          (() => {
            const media = getExerciseMedia((exercise as any).image_url);
            if (media) {
              return (
                <View style={{ width: '100%', height: 200, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.lg, backgroundColor: '#000000' }}>
                  <ExpoImage
                    source={media.gif}
                    placeholder={media.image}
                    style={{ width: '100%', height: 200 }}
                    contentFit="contain"
                    transition={200}
                  />
                </View>
              );
            }
            const localImg = getExerciseImage((exercise as any).image_url);
            if (localImg) {
              return (
                <View style={{ width: '100%', height: 200, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.lg, backgroundColor: '#000000' }}>
                  <Image source={localImg} style={{ width: '100%', height: 200, resizeMode: 'contain' }} />
                </View>
              );
            }
            if ((exercise as any).image_url.startsWith('http')) {
              return (
                <View style={{ width: '100%', height: 200, borderRadius: Radius.card, overflow: 'hidden', marginBottom: Spacing.lg, backgroundColor: '#000000' }}>
                  <Image source={{ uri: (exercise as any).image_url }} style={{ width: '100%', height: 200, resizeMode: 'contain' }} />
                </View>
              );
            }
            return null;
          })()
        ) : null}

        <View style={styles.diffRow}>
          <Text style={styles.diffLabel}>{t('difficulty', { default: 'Difficulty' })}:</Text>
          {getDifficultyDots(exercise.difficulty || 'intermediate')}
          <Text style={styles.diffValText}>
            {exercise.difficulty ? t(exercise.difficulty).toUpperCase() : t('intermediate').toUpperCase()}
          </Text>
        </View>

        {/* PR History Panel */}
        <CoreCard style={styles.prCard}>
          <View style={styles.prHeader}>
            <Clock size={18} color="#FFFFFF" />
            <Text style={styles.prTitle}>{t('personal_best', { default: 'PERSONAL BEST' })}</Text>
          </View>
          {bestWeight !== null ? (
            <View style={styles.prStats}>
              <Text style={styles.prValue}>
                {isTime ? `${bestReps}s` : `${bestWeight} kg`}
                {!isTime && <Text style={styles.prValueCross}> × </Text>}
                {!isTime && `${bestReps} ${t('reps')}`}
              </Text>
              <Text style={styles.prDateText}>
                {t('recorded_on', { date: new Date(prDate!).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }) })}
              </Text>
            </View>
          ) : (
            <Text style={styles.noPrText}>{t('no_pr_recorded')}</Text>
          )}
        </CoreCard>

        {/* Accordions */}
        {/* 1. Instructions */}
        <View style={styles.accordion}>
          <TouchableOpacity
            style={styles.accordionHeader}
            onPress={() => setExpandInstructions(!expandInstructions)}
            activeOpacity={0.7}
          >
            <View style={styles.accordionTitleGroup}>
              <Dumbbell size={18} color={Colors.textSecondary} />
              <Text style={styles.accordionTitle}>{t('how_to_perform', { default: 'HOW TO PERFORM' })}</Text>
            </View>
            {expandInstructions ? <ChevronUp size={18} color={Colors.textSecondary} /> : <ChevronDown size={18} color={Colors.textSecondary} />}
          </TouchableOpacity>
          
          {expandInstructions && (
            <View style={styles.accordionContent}>
              {formatInstructionStep(exercise.instructions || 'No instructions provided.')}
            </View>
          )}
        </View>

        {/* 2. Common Mistakes */}
        {exercise.common_mistakes ? (
          <View style={styles.accordion}>
            <TouchableOpacity
              style={styles.accordionHeader}
              onPress={() => setExpandMistakes(!expandMistakes)}
              activeOpacity={0.7}
            >
              <View style={styles.accordionTitleGroup}>
                <AlertTriangle size={18} color={Colors.textSecondary} />
                <Text style={styles.accordionTitle}>{t('common_mistakes', { default: 'COMMON MISTAKES' })}</Text>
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
                      <Text style={styles.mistakeText}>{mistake.endsWith('.') ? mistake : `${mistake}.`}</Text>
                    </View>
                  ));
                })()}
              </View>
            )}
          </View>
        ) : null}


      </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorText: {
    color: Colors.textSecondary,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  backLink: {
    marginTop: Spacing.md,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#111111',
    borderRadius: Radius.md,
  },
  backLinkText: {
    color: '#FFFFFF',
    fontWeight: FontWeight.semibold,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 50,
  },
  backBtn: {
    padding: 8,
  },
  backBtnPlaceholder: {
    width: 40,
  },
  headerTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  exName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.heavy,
  },
  metaContainer: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: Spacing.sm,
  },
  secondaryChip: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  secondaryChipText: {
    color: '#FFFFFF',
  },
  chipText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  imageContainer: {
    width: '100%',
    height: 200,
    borderRadius: Radius.card,
    marginBottom: Spacing.lg,
    backgroundColor: '#000000',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exerciseImage: {
    width: '100%',
    height: 200,
    borderRadius: Radius.card,
    marginBottom: Spacing.lg,
    backgroundColor: '#000000',
  },
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  diffLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  dotRow: {
    flexDirection: 'row',
    marginHorizontal: 8,
  },
  diffDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 2,
  },
  diffDotFilled: {
    backgroundColor: '#FFFFFF',
  },
  diffDotEmpty: {
    backgroundColor: '#181818',
  },
  diffValText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  prCard: {
    marginBottom: Spacing.lg,
    borderColor: Colors.borderLight,
  },
  prHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  prTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
    marginLeft: 8,
  },
  prStats: {
    marginTop: 2,
  },
  prValue: {
    color: Colors.text,
    fontSize: FontSize.xxl - 2,
    fontWeight: FontWeight.heavy,
  },
  prValueCross: {
    color: Colors.textTertiary,
    fontSize: FontSize.lg,
  },
  prDateText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
  },
  noPrText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
  },
  accordion: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    borderRadius: Radius.card,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  accordionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accordionTitle: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1,
    marginLeft: 10,
  },
  accordionContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderMuted,
    paddingTop: Spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    marginBottom: Spacing.sm,
  },
  stepNum: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#181818',
    textAlign: 'center',
    lineHeight: 22,
    marginRight: 10,
    overflow: 'hidden',
  },
  stepText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 20,
  },
  mistakeRow: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
    alignItems: 'flex-start',
  },
  bullet: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    marginRight: 8,
    marginTop: -2,
  },
  mistakeText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 18,
  },
  varBox: {
    marginBottom: Spacing.md,
  },
  varLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    letterSpacing: 1,
  },
  varValue: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    marginTop: 2,
  },
});
