import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  Image,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  Pressable,
  ActionSheetIOS,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { X, Plus, ChevronLeft, ChevronRight, CheckCircle, Minus, Timer, Camera, Trophy, Sparkles, Clock, Activity, Award, Zap, Dumbbell, Check, MoreHorizontal, Play, ChevronDown, ChevronUp, Square, Pause } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { refreshStreakGuardNotification } from '@/utils/notifications';
import * as ImagePicker from 'expo-image-picker';
import { persistWorkoutPhoto } from '@/utils/photoStorage';
import { playWorkoutComplete, playPrimaryTap, playSoftError, playSFX } from '@/utils/audio';
import Animated, {
  FadeIn,
  FadeOut,
  FadeInDown,
  SlideInDown,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withDelay,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  getRoutineExercises,
  completeWorkout,
  updateWorkoutSessionPhoto,
  updateWorkoutSessionNotes,
  getUserProfile,
  type RoutineExercise,
} from '@/database/db';
import {
  FileText,
  Flame,
  TrendingUp,
  Footprints,
  Target,
  Crown,
  Brain,
  Shield,
  Star,
  Heart,
  Sun,
  Calendar,
  Coffee,
  Gem,
  Infinity,
  Moon,
  Scale,
  Skull,
  Smile,
  Sword,
  Lock,
} from 'lucide-react-native';
import { useRestTimer } from '@/context/RestTimerContext';
import { useLiveActivity } from '@/context/LiveActivityContext';
import { SetInputRow, RestTimerWidget, PrimaryButton, SwapExerciseSheet, AddExerciseSheet, ScreenTransition, ActiveWorkoutSkeleton, ExerciseDetailSheet, PhotoViewerModal, EffortSlider } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';
import { getExerciseImage } from '@/constants/exerciseImages';
import { getExerciseMedia } from '@/constants/exerciseMedia';
import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const BADGE_ICON_MAP: Record<string, any> = {
  play: Play,
  flame: Flame,
  award: Award,
  dumbbell: Dumbbell,
  zap: Zap,
  check: Check,
  footprints: Footprints,
  target: Target,
  crown: Crown,
  brain: Brain,
  star: Star,
  shield: Shield,
  trophy: Trophy,
  sparkles: Sparkles,
  activity: Activity,
  heart: Heart,
  camera: Camera,
  clock: Clock,
  sun: Sun,
  calendar: Calendar,
  coffee: Coffee,
  gem: Gem,
  infinity: Infinity,
  moon: Moon,
  scale: Scale,
  skull: Skull,
  smile: Smile,
  sword: Sword,
};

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

const translateContent = (text: string | undefined, lang: string): string => {
  if (!text) return '';
  if (lang !== 'vi') return text;
  
  const dict: Record<string, string> = {
    'Hinge at hips to ~45 degrees. Pull bar to lower chest/upper belly. Squeeze shoulder blades.': 
      'Cúi người từ hông góc khoảng 45 độ. Kéo thanh đòn về phía ngực dưới hoặc bụng trên. Ép chặt bả vai.',
    'Hinge at hips to ~45 degrees': 'Cúi người từ hông góc khoảng 45 độ',
    'Pull bar to lower chest/upper belly': 'Kéo thanh đòn về phía ngực dưới hoặc bụng trên',
    'Squeeze shoulder blades': 'Ép chặt bả vai',
    'Lie on a flat bench. Grip the bar slightly wider than shoulder width. Lower the bar to mid-chest with control. Press back up to lockout.':
      'Nằm trên ghế phẳng. Cầm thanh đòn rộng hơn vai một chút. Hạ tạ xuống giữa ngực một cách kiểm soát. Đẩy lên vị trí khóa tay.',
    'Bouncing bar off chest. Flaring elbows too wide. Lifting hips off bench.':
      'Nảy tạ lên từ ngực. Mở rộng khuỷu tay quá mức. Nhấc mông khỏi ghế.',
    'Lie on flat bench with dumbbells at chest level. Press up until arms are extended. Lower with control.':
      'Nằm trên ghế phẳng với tạ đơn ở ngang ngực. Đẩy tạ lên cho đến khi thẳng tay. Hạ tạ xuống có kiểm soát.',
    'Going too heavy with poor form. Not full range of motion.':
      'Tập quá nặng làm sai tư thế. Không tập hết biên độ chuyển động.',
    'Hands shoulder-width apart. Lower chest to floor. Push back up maintaining rigid body.':
      'Đặt hai tay rộng bằng vai. Hạ thấp ngực sát sàn. Đẩy người lên đồng thời giữ thân người thẳng.',
    'Sagging hips. Not full range of motion. Flaring elbows.':
      'Võng lưng hoặc hạ hông. Không thực hiện hết biên độ. Mở rộng khuỷu tay quá mức.',
    'Stand with feet hip-width. Grip bar just outside knees. Drive through heels, extending hips and knees simultaneously.':
      'Đứng hai chân rộng bằng hông. Cầm thanh đòn sát ngoài đầu gối. Đạp mạnh gót chân, duỗi thẳng hông và đầu gối cùng lúc.',
    'Rounding lower back. Bar drifting forward. Jerking the weight.':
      'Cong lưng dưới. Thanh đòn trôi về phía trước. Giật tạ.',
    'Hang from bar with overhand grip. Pull chin above bar. Lower with control.':
      'Treo người trên xà với lòng bàn tay hướng ra ngoài. Kéo người lên cho đến khi cằm vượt qua xà. Hạ xuống có kiểm soát.',
    'Kipping. Not full extension at bottom. Chin not clearing bar.':
      'Dung đưa người (kipping). Không duỗi thẳng tay ở dưới cùng. Cằm không vượt qua xà.',
    'Bar on upper back. Feet shoulder-width. Squat to parallel or below. Drive up through heels.':
      'Đặt thanh đòn trên vai sau. Chân rộng bằng vai. Ngồi xổm xuống song song hoặc sâu hơn. Đạp mạnh gót chân để đứng dậy.',
    'Knees caving in. Not hitting depth. Leaning too far forward.':
      'Đầu gối khép vào trong. Hạ người chưa đủ sâu. Lao người về phía trước quá nhiều.',
    'Start with bar at shoulder height. Press overhead to lockout. Lower with control.':
      'Bắt đầu với thanh đòn ở độ cao vai. Đẩy tạ qua đầu cho đến khi thẳng tay. Hạ xuống có kiểm soát.',
    'Excessive back arch. Not full lockout. Bar path going forward.':
      'Uốn lưng quá mức. Không khóa tay ở trên cùng. Đường đi của tạ lệch về phía trước.',
    'Stand with bar at arm length. Curl to shoulder height keeping elbows at sides. Lower with control.':
      'Đứng thẳng, hai tay giữ thanh đòn. Cuộn tạ lên ngang vai và giữ khuỷu tay sát sườn. Hạ xuống có kiểm soát.',
    'Swinging body. Moving elbows forward. Not full extension.':
      'Dung đưa người lấy đà. Đẩy khuỷu tay về phía trước. Không duỗi thẳng tay hết cỡ.',
    'Forearms on ground, body straight from head to heels. Hold position. Brace core tight.':
      'Đặt hai cẳng tay trên mặt đất, giữ cơ thể thẳng từ đầu đến gót chân. Giữ nguyên tư thế và siết chặt cơ bụng.',
    'Hips sagging. Hips too high. Not bracing core.':
      'Võng hông xuống. Đẩy hông lên quá cao. Không siết chặt cơ bụng.',
    'Lie on back, knees bent. Curl upper body toward knees. Squeeze abs at top.':
      'Nằm ngửa, gập đầu gối. Cuộn phần thân trên về phía đầu gối. Siết chặt cơ bụng ở điểm cao nhất.',
    'Pulling on neck. Using momentum. Not full contraction.':
      'Dùng tay ghì cổ. Dùng đà để gập người. Không siết co bụng tối đa.',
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

// Premium Count Up Text Component using requestAnimationFrame
const CountUpText = ({ value, suffix = '', formatter, style }: { value: number; suffix?: string; formatter?: (v: number) => string; style?: any }) => {
  const [displayVal, setDisplayVal] = useState(0);
  
  useEffect(() => {
    let startTime: number | null = null;
    const duration = 600; // ms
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

const CompletionRing = () => {
  const progress = useSharedValue(1); // 1 to 0
  const ringScale = useSharedValue(0.96);
  const ringOpacity = useSharedValue(0);
  const checkOpacity = useSharedValue(0);
  const checkScale = useSharedValue(0.5);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    ringOpacity.value = withTiming(1, { duration: 200 });
    ringScale.value = withTiming(1, { duration: 200 });
    
    // Snappy drawing
    progress.value = withTiming(0, { duration: 400, easing: Easing.out(Easing.cubic) });
    
    // Smooth fade-in without bounce
    checkOpacity.value = withDelay(150, withTiming(1, { duration: 150 }));
    checkScale.value = withDelay(150, withTiming(1.0, { duration: 180, easing: Easing.out(Easing.quad) }));
  }, []);

  const radius = 32;
  const strokeWidth = 1.5;
  const circumference = 2 * Math.PI * radius;

  const animatedCircleProps = useAnimatedProps(() => {
    return {
      strokeDashoffset: circumference * progress.value,
    };
  });

  const animatedRingStyle = useAnimatedStyle(() => {
    return {
      opacity: ringOpacity.value,
      transform: [{ scale: ringScale.value }],
    };
  });

  const animatedCheckStyle = useAnimatedStyle(() => {
    return {
      opacity: checkOpacity.value,
      transform: [{ scale: checkScale.value }],
    };
  });

  return (
    <Animated.View style={[styles.premiumCheckRing, animatedRingStyle]}>
      <Svg width={80} height={80} viewBox="0 0 80 80">
        <Circle
          cx="40"
          cy="40"
          r={radius}
          stroke="rgba(255, 255, 255, 0.12)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        <AnimatedCircle
          cx="40"
          cy="40"
          r={radius}
          stroke="#FFFFFF"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedCircleProps}
          strokeLinecap="round"
          transform="rotate(-90 40 40)"
        />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', top: 0 }, animatedCheckStyle]}>
        <Check size={22} color={Colors.gold} strokeWidth={2.5} />
      </Animated.View>
    </Animated.View>
  );
};

const PremiumPRCard = ({ sessionPRs, bestSet, routineName, totalSets, language }: {
  sessionPRs: any[];
  bestSet: any;
  routineName: string;
  totalSets: number;
  language: string;
}) => {
  const borderColorVal = useSharedValue(0);

  useEffect(() => {
    if (sessionPRs.length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      borderColorVal.value = withSequence(
        withTiming(1, { duration: 300 }),
        withTiming(0, { duration: 600 })
      );
    }
  }, [sessionPRs]);

  const animatedStyle = useAnimatedStyle(() => {
    const borderColor = borderColorVal.value === 0 
      ? 'rgba(255, 255, 255, 0.08)' 
      : `rgba(255, 255, 255, ${0.12 + 0.45 * borderColorVal.value})`;
    return {
      borderColor,
    };
  });

  if (sessionPRs.length === 0 && (!bestSet || bestSet.weight <= 0)) {
    return null;
  }

  return (
    <Animated.View 
      entering={FadeInDown.duration(300).delay(350)} 
      style={[styles.premiumCard, animatedStyle]}
    >
      {sessionPRs.length > 0 ? (
        <View>
          <View style={styles.prBadge}>
            <Award size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
            <Text style={styles.prBadgeText}>{language === 'vi' ? 'Kỷ lục mới' : 'NEW RECORD'}</Text>
          </View>
          <Text style={styles.prExName}>{sessionPRs[0].exercise_name}</Text>
          <Text style={styles.prValText}>
            {sessionPRs[0].weight}kg x {sessionPRs[0].reps}
          </Text>
          {sessionPRs[0].previous_weight && (
            <Text style={styles.prPreviousText}>
              {language === 'vi' ? 'Trước đây: ' : 'Previous: '}
              {sessionPRs[0].previous_weight}kg x {sessionPRs[0].previous_reps}
            </Text>
          )}
          {sessionPRs.length > 1 && (
            <Text style={styles.prMoreText}>
              {language === 'vi' ? `và thêm ${sessionPRs.length - 1} kỷ lục khác` : `and ${sessionPRs.length - 1} other record(s)`}
            </Text>
          )}
        </View>
      ) : (
        <View>
          <Text style={styles.highlightHeaderLabel}>{language === 'vi' ? 'Hiệu quả nhất' : 'Best Set'}</Text>
          <Text style={styles.prExName}>{bestSet.exerciseName}</Text>
          <Text style={styles.prValText}>
            {bestSet.weight}kg x {bestSet.reps}
          </Text>
          <Text style={styles.highlightSub}>{language === 'vi' ? 'Hiệp tập hiệu quả nhất của bạn' : 'Your most effective set'}</Text>
        </View>
      )}
    </Animated.View>
  );
};

interface ExerciseMediaPreviewProps {
  imageUrl?: string;
  isExpanded: boolean;
  onToggle: () => void;
  language: string;
}

const ExerciseMediaPreview = React.memo(({ imageUrl, isExpanded, onToggle, language }: ExerciseMediaPreviewProps) => {
  const scaleVal = useSharedValue(1);

  const animatedPressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleVal.value }],
  }));

  const handlePressIn = () => {
    scaleVal.value = withTiming(0.98, { duration: 100 });
  };

  const handlePressOut = () => {
    scaleVal.value = withTiming(1, { duration: 100 });
  };

  const collapsedText = language === 'vi' ? 'Xem kỹ thuật động tác' : 'View exercise technique';

  return (
    <View style={styles.mediaContainer}>
      {/* Collapsed Preview Button */}
      <Animated.View style={animatedPressStyle}>
        <TouchableOpacity
          activeOpacity={1}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={onToggle}
          style={styles.previewToggleRow}
        >
          <View style={styles.previewToggleLeft}>
            <Play size={12} color="#A3A3A3" fill="#A3A3A3" style={{ marginRight: 6 }} />
            <Text style={styles.previewToggleText}>{collapsedText}</Text>
          </View>
          {isExpanded ? (
            <ChevronUp size={14} color="#A3A3A3" />
          ) : (
            <ChevronDown size={14} color="#A3A3A3" />
          )}
        </TouchableOpacity>
      </Animated.View>

      {/* Expanded Media Card using high-performance Layout Transitions */}
      {isExpanded && (
        <Animated.View
          entering={FadeInDown.duration(200).easing(Easing.out(Easing.quad))}
          exiting={FadeOut.duration(150)}
          style={[styles.mediaCard, { height: 200 }]}
        >
          {(() => {
            const media = getExerciseMedia(imageUrl);
            const localImg = getExerciseImage(imageUrl);
            const hasImage = media || localImg || (imageUrl && imageUrl.startsWith('http'));

            if (hasImage) {
              return (
                <View style={{ flex: 1, backgroundColor: '#000000', position: 'relative' }}>
                  {media ? (
                    <ExpoImage
                      source={media.gif}
                      placeholder={media.image}
                      style={styles.mediaImage}
                      contentFit="contain"
                      transition={200}
                    />
                  ) : (
                    <Image
                      source={localImg ? localImg : { uri: imageUrl! }}
                      style={styles.mediaImage}
                      resizeMode="contain"
                    />
                  )}
                  {/* Small inline close button */}
                  <TouchableOpacity
                    onPress={onToggle}
                    style={styles.mediaCloseBtn}
                    activeOpacity={0.7}
                  >
                    <X size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              );
            }

            return (
              <View style={styles.placeholderContainer}>
                <View style={styles.placeholderIconContainer}>
                  <Dumbbell size={28} color="#6B6B6B" />
                </View>
                <Text style={styles.placeholderText}>
                  {language === 'vi' ? 'Chưa có minh họa' : 'No illustration'}
                </Text>
                {/* Small inline close button for placeholder */}
                <TouchableOpacity
                  onPress={onToggle}
                  style={styles.mediaCloseBtn}
                  activeOpacity={0.7}
                >
                  <X size={14} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            );
          })()}
        </Animated.View>
      )}
    </View>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.imageUrl === nextProps.imageUrl &&
    prevProps.isExpanded === nextProps.isExpanded &&
    prevProps.language === nextProps.language
  );
});

interface WorkoutExercise {
  id: number;
  exercise_id: number;
  exercise_name: string;
  primary_muscle: string;
  sets_target: number;
  reps_target: number;
  rest_seconds: number;
  image_url: string;
  measure_type: string;
  equipment?: string;
  instructions?: string;
  historyLogs?: { date: string; weight: number; reps: number }[];
  sets: {
    id?: number;
    weight: string;
    reps: string;
    completed: boolean;
    previousWeight?: string;
    previousReps?: string;
  }[];
}

const getMuscleName = (muscle: string, language: string) => {
  const m = (muscle || '').toLowerCase().trim();
  if (language === 'vi') {
    if (m.includes('chest') || m.includes('ngực')) return 'Ngực';
    if (m.includes('back') || m.includes('lưng')) return 'Lưng';
    if (m.includes('shoulders') || m.includes('vai')) return 'Vai';
    if (m.includes('biceps') || m.includes('tay trước')) return 'Tay trước';
    if (m.includes('triceps') || m.includes('tay sau')) return 'Tay sau';
    if (m.includes('legs') || m.includes('quads') || m.includes('hamstrings') || m.includes('đùi') || m.includes('glutes') || m.includes('mông') || m.includes('chân')) return 'Chân';
    if (m.includes('core') || m.includes('abs') || m.includes('bụng')) return 'Bụng / Cốt lõi';
    return 'Khác';
  } else {
    if (m.includes('chest') || m.includes('ngực')) return 'Chest';
    if (m.includes('back') || m.includes('lưng')) return 'Back';
    if (m.includes('shoulders') || m.includes('vai')) return 'Shoulders';
    if (m.includes('biceps') || m.includes('tay trước')) return 'Biceps';
    if (m.includes('triceps') || m.includes('tay sau')) return 'Triceps';
    if (m.includes('legs') || m.includes('quads') || m.includes('hamstrings') || m.includes('đùi') || m.includes('glutes') || m.includes('mông') || m.includes('chân')) return 'Legs';
    if (m.includes('core') || m.includes('abs') || m.includes('bụng')) return 'Core / Abs';
    return 'Other';
  }
};

export default function ActiveWorkout() {
  const { t, language } = useLanguage();
  const { routineId, sessionId: paramSessionId, isEmptyWorkout } = useLocalSearchParams<{ routineId?: string; sessionId?: string; isEmptyWorkout?: string }>();
  const { startTimer, stopTimer, isActive: isRestActive } = useRestTimer();
  const { syncWorkoutSnapshot, syncTimedExerciseState, stopLiveActivity, triggerPRFlash } = useLiveActivity();

  // Add Exercise state
  const [addExerciseModalVisible, setAddExerciseModalVisible] = useState(false);
  const [exerciseDetailId, setExerciseDetailId] = useState<number | null>(null);
  const [incompleteConfirmVisible, setIncompleteConfirmVisible] = useState(false);
  const [incompleteStats, setIncompleteStats] = useState({ completed: 0, remaining: 0 });
  
  const [loading, setLoading] = useState(true);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [routineName, setRoutineName] = useState('');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const sessionStartTimeRef = useRef<string>(new Date().toISOString());

  // Active Exercise Timer States
  const [activeTimerExIdx, setActiveTimerExIdx] = useState<number | null>(null);
  const [activeTimerSetIdx, setActiveTimerSetIdx] = useState<number | null>(null);

  // Time Picker wheel states
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [pickerExIdx, setPickerExIdx] = useState<number | null>(null);
  const [pickerSetIdx, setPickerSetIdx] = useState<number | null>(null);
  const [pickerMinutes, setPickerMinutes] = useState(0);
  const [pickerSeconds, setPickerSeconds] = useState(0);

  const minScrollRef = useRef<any>(null);
  const secScrollRef = useRef<any>(null);

  const openTimePicker = (exIdx: number, setIdx: number) => {
    const ex = exercises[exIdx];
    const set = ex.sets[setIdx];
    const totalSecs = parseInt(set.reps, 10) || 0;
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    
    setPickerExIdx(exIdx);
    setPickerSetIdx(setIdx);
    setPickerMinutes(mins);
    setPickerSeconds(secs);
    setTimePickerVisible(true);

    setTimeout(() => {
      minScrollRef.current?.scrollTo({ y: mins * 44, animated: false });
      secScrollRef.current?.scrollTo({ y: secs * 44, animated: false });
    }, 120);
  };

  const confirmTimePicker = () => {
    if (pickerExIdx !== null && pickerSetIdx !== null) {
      const totalSecs = pickerMinutes * 60 + pickerSeconds;
      handleUpdateSetField(pickerExIdx, pickerSetIdx, 'reps', totalSecs.toString());
      playSFX('beew_expand').catch(() => {});
    }
    setTimePickerVisible(false);
  };
  const [activeTimerSeconds, setActiveTimerSeconds] = useState<number>(0);
  const [isActiveTimerRunning, setIsActiveTimerRunning] = useState<boolean>(false);
  const [activeTimerTarget, setActiveTimerTarget] = useState<number>(60);
  const activeTimerIntervalRef = useRef<any>(null);
  const activeTimerEndMsRef = useRef<number | null>(null);
  const activeTimerMetaRef = useRef<{
    exIdx: number;
    setIdx: number;
    targetSecs: number;
    startedAtMs: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (activeTimerIntervalRef.current) {
        clearInterval(activeTimerIntervalRef.current);
      }
      syncTimedExerciseState(null);
    };
  }, []);

  const startActiveTimer = (exIdx: number, setIdx: number) => {
    if (isRestActive) {
      stopTimer();
    }
    if (activeTimerIntervalRef.current) {
      clearInterval(activeTimerIntervalRef.current);
    }

    const ex = exercises[exIdx];
    const set = ex.sets[setIdx];
    const targetSecs = parseInt(set.reps, 10) || ex.reps_target || 60;
    const now = Date.now();
    const endMs = now + targetSecs * 1000;
    activeTimerEndMsRef.current = endMs;
    activeTimerMetaRef.current = { exIdx, setIdx, targetSecs, startedAtMs: now };

    setActiveTimerExIdx(exIdx);
    setActiveTimerSetIdx(setIdx);
    setActiveTimerSeconds(targetSecs);
    setIsActiveTimerRunning(true);
    setActiveTimerTarget(targetSecs);

    syncTimedExerciseState(
      {
        exerciseName: ex.exercise_name,
        setNumber: setIdx + 1,
        totalSetsInExercise: ex.sets.length,
        targetSeconds: targetSecs,
        startMs: now,
        endMs,
      },
      () => stopActiveTimer(true)
    );

    activeTimerIntervalRef.current = setInterval(() => {
      const remaining = activeTimerEndMsRef.current
        ? Math.max(0, Math.round((activeTimerEndMsRef.current - Date.now()) / 1000))
        : 0;

      if (remaining <= 0) {
        clearInterval(activeTimerIntervalRef.current);
        activeTimerIntervalRef.current = null;
        activeTimerEndMsRef.current = null;
        activeTimerMetaRef.current = null;
        setIsActiveTimerRunning(false);
        setActiveTimerExIdx(null);
        setActiveTimerSetIdx(null);
        syncTimedExerciseState(null);

        handleUpdateSetField(exIdx, setIdx, 'reps', targetSecs.toString());
        handleToggleSetComplete(exIdx, setIdx, true);

        playSFX('dingdong_timer_end').catch(() => {});
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setActiveTimerSeconds(remaining);
        if (remaining <= 3) {
          playSFX('thump_countdown').catch(() => {});
        }
      }
    }, 1000);
  };

  const pauseActiveTimer = () => {
    if (activeTimerIntervalRef.current) {
      clearInterval(activeTimerIntervalRef.current);
      activeTimerIntervalRef.current = null;
    }
    activeTimerEndMsRef.current = null;
    setIsActiveTimerRunning(false);
    syncTimedExerciseState(null);
    playSFX('dingdoo_skip').catch(() => {});
  };

  const resumeActiveTimer = () => {
    if (activeTimerExIdx === null || activeTimerSetIdx === null) return;
    const ex = exercises[activeTimerExIdx];
    const now = Date.now();
    const endMs = now + activeTimerSeconds * 1000;
    activeTimerEndMsRef.current = endMs;
    activeTimerMetaRef.current = {
      exIdx: activeTimerExIdx,
      setIdx: activeTimerSetIdx,
      targetSecs: activeTimerTarget,
      startedAtMs: now - (activeTimerTarget - activeTimerSeconds) * 1000,
    };
    setIsActiveTimerRunning(true);

    if (ex) {
      syncTimedExerciseState(
        {
          exerciseName: ex.exercise_name,
          setNumber: activeTimerSetIdx + 1,
          totalSetsInExercise: ex.sets.length,
          targetSeconds: activeTimerTarget,
          startMs: now,
          endMs,
        },
        () => stopActiveTimer(true)
      );
    }

    activeTimerIntervalRef.current = setInterval(() => {
      const remaining = activeTimerEndMsRef.current
        ? Math.max(0, Math.round((activeTimerEndMsRef.current - Date.now()) / 1000))
        : 0;

      if (remaining <= 0) {
        clearInterval(activeTimerIntervalRef.current);
        activeTimerIntervalRef.current = null;
        activeTimerEndMsRef.current = null;
        activeTimerMetaRef.current = null;
        setIsActiveTimerRunning(false);
        setActiveTimerExIdx(null);
        setActiveTimerSetIdx(null);
        syncTimedExerciseState(null);

        handleToggleSetComplete(activeTimerExIdx, activeTimerSetIdx, true);
        playSFX('dingdong_timer_end').catch(() => {});
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setActiveTimerSeconds(remaining);
        if (remaining <= 3) {
          playSFX('thump_countdown').catch(() => {});
        }
      }
    }, 1000);
    playSFX('beew_expand').catch(() => {});
  };

  const stopActiveTimer = (saveCompleted = true) => {
    if (activeTimerIntervalRef.current) {
      clearInterval(activeTimerIntervalRef.current);
      activeTimerIntervalRef.current = null;
    }
    const meta = activeTimerMetaRef.current;
    activeTimerEndMsRef.current = null;
    activeTimerMetaRef.current = null;

    const exIdx = meta ? meta.exIdx : activeTimerExIdx;
    const setIdx = meta ? meta.setIdx : activeTimerSetIdx;
    setIsActiveTimerRunning(false);
    setActiveTimerExIdx(null);
    setActiveTimerSetIdx(null);
    syncTimedExerciseState(null);

    if (saveCompleted && exIdx !== null && setIdx !== null) {
      const elapsed = meta
        ? Math.min(meta.targetSecs, Math.max(1, Math.round((Date.now() - meta.startedAtMs) / 1000)))
        : activeTimerTarget - activeTimerSeconds;
      const finalSecs = elapsed > 0 ? elapsed : (meta?.targetSecs || activeTimerTarget);
      handleUpdateSetField(exIdx, setIdx, 'reps', finalSecs.toString());
      handleToggleSetComplete(exIdx, setIdx, true);
      playSFX('bading_success').catch(() => {});
    } else {
      playSFX('dingdoo_skip').catch(() => {});
    }
  };
  const [swapTargetIdx, setSwapTargetIdx] = useState<number | null>(null);

  // Swap modal state
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapTargetExercise, setSwapTargetExercise] = useState<any>(null);

  const handleOpenSwapModal = (ex: any, idx: number) => {
    setSwapTargetExercise({
      exercise_id: ex.exercise_id,
      exercise_name: ex.exercise_name,
      primary_muscle: ex.primary_muscle,
      equipment: ex.equipment || '',
      difficulty: ex.difficulty || 'intermediate'
    });
    setSwapTargetIdx(idx);
    setSwapModalVisible(true);
  };

  const handleSelectSwapExercise = async (newEx: any) => {
    if (swapTargetIdx === null || sessionId === null) return;
    try {
      const db = await getDatabase();
      
      // 1. Fetch previous performance of the new exercise
      const prevLog = await db.getFirstAsync<{ weight: number; reps: number }>(
        `SELECT weight, reps FROM set_logs 
         WHERE exercise_id = ? AND completed = 1 
         ORDER BY id DESC LIMIT 1`,
        [newEx.id]
      );

      const currentEx = exercises[swapTargetIdx];

      // 2. Map existing sets to new exercise previous weight/reps
      const updatedSets = currentEx.sets.map((set) => ({
        ...set,
        previousWeight: prevLog ? prevLog.weight.toString() : '-',
        previousReps: prevLog ? prevLog.reps.toString() : '-',
      }));

      // 3. Update the exercise item in the exercises array state
      const updatedExercises = [...exercises];
      updatedExercises[swapTargetIdx] = {
        ...currentEx,
        exercise_id: newEx.id,
        exercise_name: newEx.name,
        primary_muscle: newEx.primary_muscle,
        equipment: newEx.equipment || '',
        rest_seconds: newEx.rest_seconds || currentEx.rest_seconds || 90,
        image_url: newEx.image_url || '',
        measure_type: newEx.measure_type || 'reps',
        sets: updatedSets,
      };
      setExercises(updatedExercises);

      // 4. Update existing set logs in the database for this exercise in this active session
      await db.runAsync(
        'UPDATE set_logs SET exercise_id = ? WHERE session_id = ? AND exercise_id = ?',
        [newEx.id, sessionId, currentEx.exercise_id]
      );

    } catch (e) {
      console.error('Failed to swap exercise in active session:', e);
    }
  };

  const handleSelectAddExercises = async (selectedExs: any[]) => {
    if (sessionId === null) return;
    try {
      const db = await getDatabase();
      const newWorkoutExs: WorkoutExercise[] = [];

      for (let i = 0; i < selectedExs.length; i++) {
        const newEx = selectedExs[i];
        const prevLog = await db.getFirstAsync<{ weight: number; reps: number }>(
          `SELECT weight, reps FROM set_logs 
           WHERE exercise_id = ? AND completed = 1 
           ORDER BY id DESC LIMIT 1`,
          [newEx.id]
        );

        const uniqueId = Date.now() + i;

        const newWorkoutEx: WorkoutExercise = {
          id: uniqueId,
          exercise_id: newEx.id,
          exercise_name: newEx.name,
          primary_muscle: newEx.primary_muscle,
          sets_target: 3,
          reps_target: 10,
          rest_seconds: newEx.rest_seconds || 90,
          image_url: newEx.image_url || '',
          measure_type: newEx.measure_type || 'reps',
          equipment: newEx.equipment || '',
          sets: [
            {
              weight: prevLog ? prevLog.weight.toString() : '0',
              reps: prevLog ? prevLog.reps.toString() : '10',
              completed: false,
              previousWeight: prevLog ? prevLog.weight.toString() : '-',
              previousReps: prevLog ? prevLog.reps.toString() : '-',
            }
          ]
        };
        newWorkoutExs.push(newWorkoutEx);
      }

      setExercises((prev) => [...prev, ...newWorkoutExs]);
    } catch (e) {
      console.error('Failed to add exercises in active session:', e);
    }
  };


  // Stats for workout
  const [durationSec, setDurationSec] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [dbLoading, setDbLoading] = useState(false);
  const [xpEarned, setXpEarned] = useState(0);
  const [leveledUp, setLeveledUp] = useState(false);
  const [newLevel, setNewLevel] = useState(1);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [notesText, setNotesText] = useState('');
  const [fatigueRating, setFatigueRating] = useState<number>(8);
  const [totalVolume, setTotalVolume] = useState(0);
  const [totalSets, setTotalSets] = useState(0);
  const [totalReps, setTotalReps] = useState(0);
  const [sessionPRs, setSessionPRs] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [profileBefore, setProfileBefore] = useState<any>(null);
  const [volumeChangePercent, setVolumeChangePercent] = useState<number | null>(null);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [historySheetVisible, setHistorySheetVisible] = useState(false);
  
  // Exercise actions sheet and inline tabs
  const [menuExercise, setMenuExercise] = useState<{ exercise: WorkoutExercise; index: number } | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [exerciseTabs, setExerciseTabs] = useState<Record<number, 'guide' | 'history'>>({});
  const [expandedMedia, setExpandedMedia] = useState<Record<number, boolean>>({});
  
  const handleToggleMedia = (exIdx: number) => {
    setExpandedMedia(prev => ({
      ...prev,
      [exIdx]: !prev[exIdx]
    }));
  };
  
  // Target editor state
  const [editSets, setEditSets] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editRest, setEditRest] = useState('');

  // Reanimated level up animation
  const levelScale = useSharedValue(0.94);
  const levelOpacity = useSharedValue(0);
  const levelTranslateY = useSharedValue(12);
  const levelRotate = useSharedValue(0);

  useEffect(() => {
    if (isFinished && leveledUp) {
      levelScale.value = withDelay(500, withTiming(1, { duration: 380 }));
      levelOpacity.value = withDelay(500, withTiming(1, { duration: 380 }));
      levelTranslateY.value = withDelay(500, withTiming(0, { duration: 380 }));
      levelRotate.value = withDelay(500, withTiming(0, { duration: 380 }));
    }
  }, [isFinished, leveledUp]);

  useEffect(() => {
    if (isFinished) {
      playWorkoutComplete();
    }
  }, [isFinished]);

  const animatedLevelUpStyle = useAnimatedStyle(() => {
    return {
      opacity: levelOpacity.value,
      transform: [
        { translateY: levelTranslateY.value },
        { scale: levelScale.value },
        { rotate: `${levelRotate.value}deg` }
      ],
    };
  });

  const handlePickPhoto = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: language === 'vi' ? 'Kỷ niệm buổi tập' : 'Workout Memory',
          options: [
            language === 'vi' ? 'Hủy' : 'Cancel',
            language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo',
            language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library',
          ],
          cancelButtonIndex: 0,
          userInterfaceStyle: 'dark',
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            handleLaunchCamera();
          } else if (buttonIndex === 2) {
            handleLaunchLibrary();
          }
        }
      );
      return;
    }
    setPhotoSheetVisible(true);
  };

  const handleLaunchCamera = async () => {
    const wasSheetOpen = photoSheetVisible;
    if (wasSheetOpen) {
      setPhotoSheetVisible(false);
      await new Promise((resolve) => setTimeout(resolve, Platform.OS === 'ios' ? 420 : 120));
    }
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
              ? 'Vui lòng cho phép truy cập máy ảnh trong Cài đặt thiết bị để chụp ảnh buổi tập.' 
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
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0 && sessionId) {
        const permanentUri = await persistWorkoutPhoto(result.assets[0].uri, sessionId);
        setPhotoUri(permanentUri);
        const res = await updateWorkoutSessionPhoto(sessionId, permanentUri);
        if (res.leveledUp) {
          setLeveledUp(true);
          setNewLevel(res.newLevel);
        }
        if (res.xpEarned > 0) {
          setXpEarned(prev => prev + res.xpEarned);
        }
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    } catch (error: any) {
      console.error('Failed to launch camera:', error);
      Alert.alert(
        language === 'vi' ? 'Lỗi máy ảnh' : 'Camera Error',
        language === 'vi' ? 'Không thể mở máy ảnh: ' + error.message : 'Could not open camera: ' + error.message
      );
    }
  };

  const handleLaunchLibrary = async () => {
    const wasSheetOpen = photoSheetVisible;
    if (wasSheetOpen) {
      setPhotoSheetVisible(false);
      await new Promise((resolve) => setTimeout(resolve, Platform.OS === 'ios' ? 420 : 120));
    }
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
              ? 'Vui lòng cho phép truy cập thư viện ảnh trong Cài đặt thiết bị để chọn ảnh.' 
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
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0 && sessionId) {
        const permanentUri = await persistWorkoutPhoto(result.assets[0].uri, sessionId);
        setPhotoUri(permanentUri);
        const res = await updateWorkoutSessionPhoto(sessionId, permanentUri);
        if (res.leveledUp) {
          setLeveledUp(true);
          setNewLevel(res.newLevel);
        }
        if (res.xpEarned > 0) {
          setXpEarned(prev => prev + res.xpEarned);
        }
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    } catch (error: any) {
      console.error('Failed to launch image library:', error);
      Alert.alert(
        language === 'vi' ? 'Lỗi thư viện ảnh' : 'Photo Library Error',
        language === 'vi' ? 'Không thể mở thư viện ảnh: ' + error.message : 'Could not open photo library: ' + error.message
      );
    }
  };

  const handleDeletePhoto = async () => {
    setPhotoUri(null);
    await updateWorkoutSessionPhoto(sessionId!, '');
  };

  const durationIntervalRef = useRef<any>(null);

  // Load routine and create session
  useEffect(() => {
    const initWorkout = async () => {
      try {
        const db = await getDatabase();
        
        let sId: number;
        let rId = parseInt(routineId || '0', 10);
        let name = '';
        let startTime = new Date().toISOString();
        let isResumed = false;

        // Check if we have a specific session ID to resume or if there's any active session
        const querySessionId = paramSessionId ? parseInt(paramSessionId, 10) : null;
        let activeSession: any = null;

        if (querySessionId) {
          activeSession = await db.getFirstAsync<any>('SELECT * FROM workout_sessions WHERE id = ?', [querySessionId]);
        } else {
          activeSession = await db.getFirstAsync<any>('SELECT * FROM workout_sessions WHERE status = \'active\' ORDER BY id DESC LIMIT 1');
        }

        if (activeSession) {
          sId = activeSession.id;
          rId = activeSession.routine_id || 0;
          name = activeSession.name;
          startTime = activeSession.start_time;
          isResumed = true;
          if (activeSession.photo_uri) {
            setPhotoUri(activeSession.photo_uri);
          }
        } else {
          // Create new session
          name = t('workout', { default: 'Tập Luyện Tự Do' });
          if (rId) {
            const r = await db.getFirstAsync<{ name: string }>('SELECT name FROM routines WHERE id = ?', [rId]);
            if (r) name = r.name;
          }
          const now = new Date();
          const localDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
          const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
          
          const sessionResult = await db.runAsync(
            "INSERT INTO workout_sessions (routine_id, name, start_time, status, local_date, timezone) VALUES (?, ?, ?, 'active', ?, ?)",
            [rId || null, name, startTime, localDate, timezone]
          );
          sId = sessionResult.lastInsertRowId;
        }

        setSessionId(sId);
        setRoutineName(name);
        sessionStartTimeRef.current = startTime;

        // 3. Load Routine Exercises
        let routineExs: any[] = [];
        if (rId) {
          routineExs = await getRoutineExercises(rId);
        } else if (isEmptyWorkout === 'true') {
          routineExs = [];
        } else {
          routineExs = await db.getAllAsync<any>(
            `SELECT id as exercise_id, name as exercise_name, primary_muscle, equipment, image_url, measure_type, instructions, 3 as sets_target, 10 as reps_target, 90 as rest_seconds 
             FROM exercises LIMIT 5`
          );
        }

        // 4. Build exercises structure with sets & previous history in parallel
        const workoutExercises: WorkoutExercise[] = await Promise.all(
          routineExs.map(async (ex, i) => {
            const [prevLog, historyLogs, loggedSets] = await Promise.all([
              db.getFirstAsync<{ weight: number; reps: number }>(
                `SELECT weight, reps FROM set_logs 
                 WHERE exercise_id = ? AND completed = 1 
                 ORDER BY id DESC LIMIT 1`,
                [ex.exercise_id]
              ),
              db.getAllAsync<{ date: string; weight: number; reps: number }>(
                `SELECT ws.local_date as date, sl.weight, sl.reps 
                 FROM set_logs sl
                 JOIN workout_sessions ws ON sl.session_id = ws.id
                 WHERE sl.exercise_id = ? AND sl.completed = 1 AND ws.status = 'completed'
                 ORDER BY sl.id DESC LIMIT 5`,
                [ex.exercise_id]
              ),
              isResumed 
                ? db.getAllAsync<any>(
                    `SELECT * FROM set_logs WHERE session_id = ? AND exercise_id = ? ORDER BY set_number ASC`,
                    [sId, ex.exercise_id]
                  )
                : Promise.resolve([]),
            ]);

            const setsCount = Math.max(ex.sets_target || 3, (loggedSets || []).length);
            const sets = Array.from({ length: setsCount }).map((_, setIdx) => {
              const existingSet = loggedSets?.[setIdx];
              return {
                id: existingSet?.id,
                weight: existingSet ? existingSet.weight.toString() : (prevLog ? prevLog.weight.toString() : ''),
                reps: existingSet ? existingSet.reps.toString() : (prevLog ? prevLog.reps.toString() : ex.reps_target.toString()),
                completed: existingSet ? existingSet.completed === 1 : false,
                previousWeight: prevLog ? prevLog.weight.toString() : '-',
                previousReps: prevLog ? prevLog.reps.toString() : '-',
                logId: existingSet?.id,
              };
            });

            return {
              id: ex.id || i,
              exercise_id: ex.exercise_id,
              exercise_name: ex.exercise_name || ex.name,
              primary_muscle: ex.primary_muscle,
              sets_target: ex.sets_target || 3,
              reps_target: ex.reps_target || 10,
              rest_seconds: ex.rest_seconds || 90,
              image_url: ex.image_url || '',
              equipment: ex.equipment || '',
              measure_type: ex.measure_type || 'reps',
              instructions: ex.instructions || '',
              historyLogs: historyLogs || [],
              sets: sets,
            };
          })
        );

        setExercises(workoutExercises);

        // Calculate initial duration
        const elapsed = Math.max(0, Math.floor((Date.now() - new Date(startTime).getTime()) / 1000));
        setDurationSec(elapsed);

        // Start timer
        durationIntervalRef.current = setInterval(() => {
          setDurationSec(prev => prev + 1);
        }, 1000);

      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    initWorkout();

    return () => {
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
    };
  }, [routineId, paramSessionId]);

  // Sync live workout state to Global Live Activity / Dynamic Island
  useEffect(() => {
    if (!sessionId || exercises.length === 0 || isFinishing || isFinished) return;

    let activeExIdx = exercises.findIndex((ex) => ex.sets.some((s) => !s.completed));
    if (activeExIdx === -1) activeExIdx = exercises.length - 1;
    const activeEx = exercises[activeExIdx];

    let activeSetIdx = activeEx.sets.findIndex((s) => !s.completed);
    if (activeSetIdx === -1) activeSetIdx = activeEx.sets.length - 1;
    const activeSet = activeEx.sets[activeSetIdx];

    const completedSetsTotal = exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
      0
    );
    const totalSetsTotal = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

    const journeyNodes = exercises.map((ex, idx) => {
      const doneSets = ex.sets.filter((s) => s.completed).length;
      return {
        id: ex.exercise_id,
        name: ex.exercise_name,
        completedSets: doneSets,
        totalSets: ex.sets.length,
        status: (doneSets === ex.sets.length
          ? 'done'
          : idx === activeExIdx
          ? 'active'
          : 'pending') as 'done' | 'active' | 'pending',
      };
    });

    syncWorkoutSnapshot(
      {
        sessionId,
        routineName: routineName || 'Buổi tập',
        startTimeIso: sessionStartTimeRef.current,
        currentExIdx: activeExIdx,
        currentSetIdx: activeSetIdx,
        currentExerciseName: activeEx.exercise_name,
        currentSetNumber: activeSetIdx + 1,
        totalSetsInExercise: activeEx.sets.length,
        targetWeight: activeSet?.weight || '0',
        targetReps: activeSet?.reps || String(activeEx.reps_target || 10),
        measureType: activeEx.measure_type || 'reps',
        restSecondsTarget: activeEx.rest_seconds || 90,
        completedSetsTotal,
        totalSetsTotal,
        journeyNodes,
      },
      () => {
        if (!activeEx.sets[activeSetIdx]?.completed) {
          handleToggleSetComplete(activeExIdx, activeSetIdx, true);
        }
      }
    );
  }, [sessionId, routineName, exercises]);

  const handleCancel = () => {
    Alert.alert(
      t('cancel_workout', { default: 'Hủy Buổi Tập?' }),
      t('cancel_message', { default: 'Tiến trình của buổi tập này sẽ không được lưu.' }),
      [
        { text: t('keep_training', { default: 'Tiếp Tục Tập' }), style: 'cancel' },
        {
          text: t('cancel_workout', { default: 'Hủy Buổi Tập' }),
          style: 'destructive',
          onPress: async () => {
            stopTimer();
            stopLiveActivity();
            if (sessionId) {
              const db = await getDatabase();
              await db.runAsync(
                "UPDATE workout_sessions SET status = 'cancelled', end_time = ? WHERE id = ?",
                [new Date().toISOString(), sessionId]
              );
            }
            router.back();
          },
        },
      ]
    );
  };

  const handleAddSet = (exIdx: number) => {
    if (exercises.length === 0 || exIdx < 0 || exIdx >= exercises.length) return;
    playSFX('bop_high').catch(() => {});
    const currentEx = exercises[exIdx];
    
    const lastSet = currentEx.sets[currentEx.sets.length - 1];
    const newSet = {
      weight: lastSet ? lastSet.weight : '',
      reps: lastSet ? lastSet.reps : currentEx.reps_target.toString(),
      completed: false,
      previousWeight: lastSet ? lastSet.weight : '-',
      previousReps: lastSet ? lastSet.reps : '-',
    };

    const updated = [...exercises];
    updated[exIdx].sets.push(newSet);
    setExercises(updated);
  };

  const handleDeleteSet = async (exIdx: number, setIdx: number) => {
    if (!sessionId) return;
    playSFX('dingdoo_skip').catch(() => {});
    
    const db = await getDatabase();
    const currentEx = exercises[exIdx];

    const updated = [...exercises];
    updated[exIdx].sets = updated[exIdx].sets.filter((_, idx) => idx !== setIdx);
    setExercises(updated);

    await db.runAsync(
      'DELETE FROM set_logs WHERE session_id = ? AND exercise_id = ? AND set_number = ?',
      [sessionId, currentEx.exercise_id, setIdx + 1]
    );
    await db.runAsync(
      'UPDATE set_logs SET set_number = set_number - 1 WHERE session_id = ? AND exercise_id = ? AND set_number > ?',
      [sessionId, currentEx.exercise_id, setIdx + 1]
    );
  };

  const handleUpdateSetField = async (exIdx: number, setIndex: number, field: 'weight' | 'reps', value: string) => {
    const updated = [...exercises];
    updated[exIdx] = {
      ...updated[exIdx],
      sets: updated[exIdx].sets.map((s, idx) => {
        if (idx === setIndex) {
          return { ...s, [field]: value };
        }
        return s;
      }),
    };

    const oldValue = exercises[exIdx].sets[setIndex][field];
    const isFirstSet = setIndex === 0;
    const syncedIndices: number[] = [];

    if (isFirstSet) {
      updated[exIdx].sets = updated[exIdx].sets.map((s, idx) => {
        if (idx > 0) {
          const currentVal = s[field];
          if (
            currentVal === '' ||
            currentVal === '0' ||
            currentVal === oldValue
          ) {
            syncedIndices.push(idx);
            return { ...s, [field]: value };
          }
        }
        return s;
      });
    }

    setExercises(updated);

    if (sessionId) {
      const db = await getDatabase();
      const currentEx = updated[exIdx];

      const saveSetToDb = async (sIdx: number) => {
        const setObj = currentEx.sets[sIdx];
        const wVal = parseFloat(setObj.weight) || 0;
        const rVal = parseInt(setObj.reps, 10) || 0;

        const existing = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM set_logs WHERE session_id = ? AND exercise_id = ? AND set_number = ?',
          [sessionId, currentEx.exercise_id, sIdx + 1]
        );

        if (existing) {
          await db.runAsync(
            'UPDATE set_logs SET weight = ?, reps = ? WHERE id = ?',
            [wVal, rVal, existing.id]
          );
          (setObj as any).logId = existing.id;
        } else {
          const result = await db.runAsync(
            `INSERT INTO set_logs (session_id, exercise_id, set_number, weight, reps, completed, rest_time) 
             VALUES (?, ?, ?, ?, ?, 0, ?)`,
            [sessionId, currentEx.exercise_id, sIdx + 1, wVal, rVal, currentEx.rest_seconds]
          );
          (setObj as any).logId = result.lastInsertRowId;
        }
      };

      // Save edited set
      await saveSetToDb(setIndex);

      // Save all synced sets
      for (const idx of syncedIndices) {
        await saveSetToDb(idx);
      }
    }
  };

  const handleToggleSetComplete = async (exIdx: number, setIndex: number, forceState?: boolean) => {
    if (!sessionId) return;
    
    const currentEx = exercises[exIdx];
    const currentSet = currentEx.sets[setIndex];
    const newCompletedState = forceState !== undefined ? forceState : !currentSet.completed;

    // 1. Instant Haptics feedback (Sync) — SFX moved to SetInputRow for zero-delay
    if (newCompletedState) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    // 2. Instant UI state update (Sync)
    const updated = [...exercises];
    updated[exIdx].sets[setIndex].completed = newCompletedState;
    setExercises(updated);

    // 3. Instant Timer start/stop (Sync) + PR celebration flash
    if (newCompletedState) {
      startTimer(currentEx.rest_seconds);
      const wNum = parseFloat(currentSet.weight) || 0;
      const rNum = parseInt(currentSet.reps, 10) || 0;
      const prevW = parseFloat(currentSet.previousWeight || '0') || 0;
      if (prevW > 0 && wNum > prevW && rNum > 0) {
        triggerPRFlash({
          exerciseName: currentEx.exercise_name,
          weight: wNum,
          reps: rNum,
        });
      }
    } else {
      stopTimer();
    }

    // 4. Deferred Background DB Operations (Async)
    try {
      const db = await getDatabase();
      const wVal = parseFloat(currentSet.weight) || 0;
      const rVal = parseInt(currentSet.reps, 10) || 0;

      // Check if it already exists
      const existing = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM set_logs WHERE session_id = ? AND exercise_id = ? AND set_number = ?',
        [sessionId, currentEx.exercise_id, setIndex + 1]
      );

      if (existing) {
        await db.runAsync(
          'UPDATE set_logs SET completed = ?, weight = ?, reps = ? WHERE id = ?',
          [newCompletedState ? 1 : 0, wVal, rVal, existing.id]
        );
        (currentSet as any).logId = existing.id;
      } else {
        const result = await db.runAsync(
          `INSERT INTO set_logs (session_id, exercise_id, set_number, weight, reps, completed, rest_time) 
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [sessionId, currentEx.exercise_id, setIndex + 1, wVal, rVal, newCompletedState ? 1 : 0, currentEx.rest_seconds]
        );
        (currentSet as any).logId = result.lastInsertRowId;
      }
    } catch (dbErr) {
      console.error('Error saving completed set to database:', dbErr);
    }
  };



  const adjustRestTime = (exIdx: number, amount: number) => {
    if (exercises.length === 0 || exIdx < 0 || exIdx >= exercises.length) return;
    const updated = [...exercises];
    const currentRest = updated[exIdx].rest_seconds;
    updated[exIdx].rest_seconds = Math.max(10, currentRest + amount);
    setExercises(updated);
  };

  const openExerciseMenu = (exercise: WorkoutExercise, index: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setMenuExercise({ exercise, index });
    setMenuVisible(true);
  };

  const handleOpenEditModal = () => {
    if (!menuExercise) return;
    setEditSets(menuExercise.exercise.sets.length.toString());
    const targetReps = menuExercise.exercise.sets[0]?.reps || menuExercise.exercise.reps_target.toString();
    setEditReps(targetReps);
    setEditRest(menuExercise.exercise.rest_seconds.toString());
    
    setMenuVisible(false);
    setTimeout(() => {
      setEditModalVisible(true);
    }, 150);
  };

  const handleSaveEdit = () => {
    if (!menuExercise) return;
    const setsCount = Math.max(1, parseInt(editSets, 10) || 1);
    const repsVal = editReps || '10';
    const restVal = Math.max(0, parseInt(editRest, 10) || 90);
    
    const exIdx = menuExercise.index;
    const currentEx = exercises[exIdx];
    
    let updatedSets = [...currentEx.sets];
    if (setsCount < updatedSets.length) {
      updatedSets = updatedSets.slice(0, setsCount);
    } else if (setsCount > updatedSets.length) {
      const prevLog = updatedSets[updatedSets.length - 1];
      const additionalCount = setsCount - updatedSets.length;
      for (let i = 0; i < additionalCount; i++) {
        updatedSets.push({
          weight: prevLog ? prevLog.weight : '',
          reps: repsVal,
          completed: false,
          previousWeight: prevLog ? prevLog.previousWeight : '-',
          previousReps: prevLog ? prevLog.previousReps : '-',
        });
      }
    } else {
      updatedSets = updatedSets.map(s => ({ ...s, reps: s.completed ? s.reps : repsVal }));
    }

    const updated = [...exercises];
    updated[exIdx].rest_seconds = restVal;
    updated[exIdx].sets = updatedSets;
    setExercises(updated);
    
    setEditModalVisible(false);
    setMenuExercise(null);
  };

  const handleConfirmRemoveExercise = () => {
    if (!menuExercise) return;
    const exIdx = menuExercise.index;
    setDeleteConfirmVisible(false);
    
    setTimeout(() => {
      const performRemove = async () => {
        const db = await getDatabase();
        const exToRemove = exercises[exIdx];
        if (sessionId) {
          await db.runAsync(
            'DELETE FROM set_logs WHERE session_id = ? AND exercise_id = ?',
            [sessionId, exToRemove.exercise_id]
          );
        }
        setExercises(prev => prev.filter((_, idx) => idx !== exIdx));
        setMenuExercise(null);
      };
      performRemove();
    }, 150);
  };

  const setExerciseTab = (idx: number, tab: 'guide' | 'history') => {
    setExerciseTabs(prev => ({ ...prev, [idx]: tab }));
  };

  const handleRemoveExercise = (exIdx: number) => {
    const ex = exercises[exIdx];
    setMenuExercise({ exercise: ex, index: exIdx });
    setDeleteConfirmVisible(true);
  };

  const handleFinishWorkout = async () => {
    const hasAnyCompleted = exercises.some(ex => ex.sets.some(s => s.completed));
    if (!hasAnyCompleted) {
      playSoftError().catch(() => {});
      Alert.alert(t('no_exercises_completed', { default: 'Chưa Hoàn Thành Bài Tập Nào' }), t('no_exercises_message', { default: 'Vui lòng hoàn thành ít nhất một hiệp trước khi kết thúc.' }));
      return;
    }
    playPrimaryTap().catch(() => {});

    // Check if there are incomplete sets
    let completedSetsCount = 0;
    let incompleteSetsCount = 0;
    exercises.forEach(ex => {
      ex.sets.forEach(s => {
        if (s.completed) {
          completedSetsCount++;
        } else {
          incompleteSetsCount++;
        }
      });
    });

    if (incompleteSetsCount > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      playSFX('bam_error').catch(() => {});
      setIncompleteStats({ completed: completedSetsCount, remaining: incompleteSetsCount });
      setIncompleteConfirmVisible(true);
      return;
    }

    await runFinishWorkout();
  };

  const runFinishWorkout = async () => {
    setIsFinishing(true);
    setDbLoading(true);
    try {
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
      stopTimer();
      stopLiveActivity();

      // Calculate stats (Sync)
      let vol = 0;
      let sets = 0;
      let reps = 0;
      exercises.forEach(ex => {
        ex.sets.forEach(s => {
          if (s.completed) {
            const w = parseFloat(s.weight) || 0;
            const r = parseInt(s.reps, 10) || 0;
            vol += w * r;
            sets += 1;
            reps += r;
          }
        });
      });
      setTotalVolume(Math.round(vol));
      setTotalSets(sets);
      setTotalReps(reps);

      if (Platform.OS !== 'web') {
        Notifications.scheduleNotificationAsync({
          content: {
            title: language === 'vi' ? '[ HOÀN THÀNH BUỔI TẬP ]' : '[ WORKOUT COMPLETED ]',
            body: language === 'vi' 
              ? `Xuất sắc! Bạn đã hoàn thành buổi tập với tổng khối lượng ${Math.round(vol)}kg.` 
              : `Awesome! You completed your workout with a total volume of ${Math.round(vol)}kg.`,
            sound: true,
          },
          trigger: null,
        }).catch(() => {});
      }

      // Get previous session volume dynamically from SQLite for comparison
      try {
        const db = await getDatabase();
        const rows = await db.getAllAsync<{ volume: number }>(
          `SELECT total_volume as volume FROM workout_sessions 
           WHERE id != ? AND total_volume > 0 
           ORDER BY id DESC LIMIT 1`,
          [sessionId]
        );
        if (rows && rows.length > 0) {
          const prevVol = rows[0].volume;
          if (prevVol > 0) {
            const diff = ((vol - prevVol) / prevVol) * 100;
            setVolumeChangePercent(parseFloat(diff.toFixed(1)));
          }
        } else {
          setVolumeChangePercent(null);
        }
      } catch (err) {
        console.error('Error fetching previous volume:', err);
        setVolumeChangePercent(null);
      }

      // Fetch profile before completeWorkout
      try {
        const initialProfile = await getUserProfile();
        setProfileBefore(initialProfile);
      } catch (profileErr) {
        console.error('Failed to load user profile before completion:', profileErr);
      }

      const res = await completeWorkout(sessionId!);
      refreshStreakGuardNotification().catch(() => {});
      setXpEarned(res.xpEarned);
      setLeveledUp(res.leveledUp);
      setNewLevel(res.newLevel);
      if (res.prs) {
        setSessionPRs(res.prs);
      }
      try {
        const profileData = await getUserProfile();
        setUserProfile(profileData);
      } catch (profileErr) {
        console.error('Failed to load user profile on completion:', profileErr);
      }

      // Haptic and audio feedback
      playSFX('bam_complete').catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // All data loaded: now transition seamlessly to finished celebration
      setDbLoading(false);
      setIsFinished(true);
    } catch (e) {
      console.error('Finish workout error:', e);
      setDbLoading(false);
    } finally {
      setIsFinishing(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading && !isFinished) {
    return <ActiveWorkoutSkeleton />;
  }

  // Celebration Screen
  // Celebration Screen
  if (isFinished) {
    const finishTime = (() => {
      const now = new Date();
      return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    })();

    const bestSet = (() => {
      let best: any = null;
      exercises.forEach(ex => {
        ex.sets.forEach(s => {
          if (s.completed) {
            const w = parseFloat(s.weight) || 0;
            const r = parseInt(s.reps, 10) || 0;
            if (!best || w > best.weight || (w === best.weight && r > best.reps)) {
              best = { exerciseName: ex.exercise_name, weight: w, reps: r };
            }
          }
        });
      });
      return best;
    })();

    const muscleSplit = (() => {
      const splitSets: Record<string, number> = {};
      const splitVolume: Record<string, number> = {};
      let totalCompletedSets = 0;

      exercises.forEach(ex => {
        const muscleKey = getMuscleName(ex.primary_muscle, language);
        let completedSetsForEx = 0;
        let exVolume = 0;
        ex.sets.forEach(s => {
          if (s.completed) {
            completedSetsForEx += 1;
            const w = parseFloat(s.weight) || 0;
            const r = parseInt(s.reps, 10) || 0;
            exVolume += w * r;
          }
        });
        if (completedSetsForEx > 0) {
          splitSets[muscleKey] = (splitSets[muscleKey] || 0) + completedSetsForEx;
          splitVolume[muscleKey] = (splitVolume[muscleKey] || 0) + exVolume;
          totalCompletedSets += completedSetsForEx;
        }
      });

      if (totalCompletedSets === 0) return [];

      return Object.entries(splitSets)
        .map(([name, setsCount]) => ({
          name,
          sets: setsCount,
          volume: splitVolume[name] || 0,
          percentage: Math.round((setsCount / totalCompletedSets) * 100),
        }))
        .sort((a, b) => b.sets - a.sets);
    })();

    const primaryFocusText = (() => {
      if (muscleSplit.length === 0) return '';
      const topMuscle = muscleSplit[0].name;
      const secondMuscle = muscleSplit.length > 1 ? muscleSplit[1].name : null;
      if (language === 'vi') {
        return secondMuscle ? `Trọng tâm: ${topMuscle} & ${secondMuscle}` : `Trọng tâm: ${topMuscle}`;
      } else {
        return secondMuscle ? `Primary Focus: ${topMuscle} & ${secondMuscle}` : `Primary Focus: ${topMuscle}`;
      }
    })();

    const calculatedCalories = (() => {
      const userWeight = userProfile?.weight || 75;
      const minutes = durationSec / 60;
      const MET = 6.0;
      const caloriesBurned = (MET * 3.5 * userWeight / 200) * minutes;
      const volumeBonus = totalVolume * 0.005;
      return Math.max(5, Math.round(caloriesBurned + volumeBonus));
    })();

    return (
      <SafeAreaView style={styles.finishedContainer}>
        {/* Celebration Radial Backlight */}
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.12)', 'rgba(255, 255, 255, 0.03)', 'transparent']}
          style={styles.celebrationBacklight}
          pointerEvents="none"
        />

        {/* Custom Header Bar */}
        <View style={styles.finishedHeaderBar}>
          <TouchableOpacity 
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.navigate('/(tabs)');
              }
            }} 
            style={styles.finishedHeaderCloseBtn}
          >
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.finishedHeaderTitle}>CORE</Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, width: '100%' }}
        >
        <ScrollView 
          contentContainerStyle={styles.finishedScrollContent}
          showsVerticalScrollIndicator={false}
          style={{ width: '100%' }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* Top Completion Visual Area */}
          <Animated.View entering={FadeInDown.duration(300)} style={styles.completionHeaderArea}>
            <Text style={styles.premiumSavedLabel}>{language === 'vi' ? 'TỔNG KẾT BUỔI TẬP' : 'WORKOUT SUMMARY'}</Text>
            <Text style={styles.premiumWorkoutName}>
              {language === 'vi' ? 'HOÀN THÀNH\nTẬP LUYỆN' : 'WORKOUT\nCOMPLETED'}
            </Text>
            <View style={styles.completionTitleDivider} />
            <Text style={styles.premiumWorkoutMeta}>
              {routineName || (language === 'vi' ? 'Buổi tập tự do' : 'Blank Workout')} · {finishTime}
            </Text>
          </Animated.View>

          {/* Stats Report Bento Grid */}
          <Animated.View entering={FadeInDown.duration(300).delay(100)} style={styles.bentoGridContainer}>
            {/* Volume Highlight Card (Wide) */}
            <View style={styles.bentoCardWide}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bentoStatLabel}>{language === 'vi' ? 'TỔNG KHỐI LƯỢNG' : 'TOTAL VOLUME'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={styles.bentoStatValLarge}>
                    {totalVolume >= 1000 ? `${(totalVolume / 1000).toFixed(1)}k` : totalVolume.toLocaleString()}
                  </Text>
                  <Text style={styles.bentoStatUnit}> kg</Text>
                </View>
              </View>
              {volumeChangePercent !== null && (
                <View style={[
                  styles.premiumStatVolumeBadge,
                  volumeChangePercent < 0 && styles.premiumStatVolumeBadgeNegative
                ]}>
                  <TrendingUp 
                    size={12} 
                    color={volumeChangePercent >= 0 ? '#34C759' : '#FF453A'} 
                    style={{ marginRight: 4, transform: [{ rotate: volumeChangePercent >= 0 ? '0deg' : '180deg' }] }} 
                  />
                  <Text style={[
                    styles.premiumStatVolumeBadgeText,
                    volumeChangePercent < 0 && styles.premiumStatVolumeBadgeTextNegative
                  ]}>
                    {volumeChangePercent >= 0 ? `+${volumeChangePercent}%` : `${volumeChangePercent}%`}
                  </Text>
                </View>
              )}
            </View>

            {/* Split row: Duration & Calories */}
            <View style={styles.bentoRowSplit}>
              <View style={styles.bentoCardCol}>
                <Text style={styles.bentoStatLabel}>{language === 'vi' ? 'THỜI GIAN' : 'DURATION'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={styles.bentoStatVal}>
                    {Math.max(1, Math.round(durationSec / 60))}
                  </Text>
                  <Text style={styles.bentoStatUnit}> {language === 'vi' ? 'phút' : 'min'}</Text>
                </View>
              </View>

              <View style={styles.bentoCardCol}>
                <Text style={styles.bentoStatLabel}>{language === 'vi' ? 'CALO TIÊU HAO' : 'CALORIES'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={styles.bentoStatVal}>
                    {calculatedCalories}
                  </Text>
                  <Text style={styles.bentoStatUnit}> kcal</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          <Animated.View entering={FadeIn.duration(300)} style={{ width: '100%', alignItems: 'center' }}>
              {/* Highlight / PR Card */}
              <PremiumPRCard
                sessionPRs={sessionPRs}
                bestSet={bestSet}
                routineName={routineName}
                totalSets={totalSets}
                language={language}
              />

              {/* Muscle Distribution Split Bar Chart Card */}
              {muscleSplit.length > 0 && (
                <Animated.View entering={FadeInDown.duration(300).delay(150)} style={styles.premiumCard}>
                  <Text style={styles.muscleSplitHeader}>{language === 'vi' ? 'PHÂN BỐ CƠ BẮP' : 'MUSCLE GROUPS'}</Text>
                  <Text style={styles.muscleSplitSubHeader}>{primaryFocusText}</Text>
                  
                  <View style={{ marginTop: 8 }}>
                    {muscleSplit.map((item, idx) => (
                      <View style={styles.muscleBarRow} key={idx}>
                        <View style={styles.muscleTextRow}>
                          <Text style={styles.muscleNameText}>
                            {item.name.toUpperCase()}
                            {item.volume > 0 ? (
                              <Text style={styles.muscleWeightText}>  ·  {item.volume.toLocaleString()} kg</Text>
                            ) : null}
                          </Text>
                          <Text style={styles.muscleVolText}>{item.percentage}%</Text>
                        </View>
                        <View style={styles.muscleBarTrack}>
                          <View style={[styles.muscleBarFill, { width: `${item.percentage}%` }]} />
                        </View>
                      </View>
                    ))}
                  </View>
                </Animated.View>
              )}

              {/* Workout Summary Card */}
              <Animated.View entering={FadeInDown.duration(300).delay(180)} style={styles.premiumCard}>
                <Text style={styles.summarySectionTitle}>{language === 'vi' ? 'TÓM TẮT BÀI TẬP' : 'WORKOUT SUMMARY'}</Text>
                <View style={{ marginTop: 12 }}>
                  {exercises.map((ex, idx) => {
                    const completedSets = ex.sets.filter(s => s.completed);
                    if (completedSets.length === 0) return null;
                    const avgReps = Math.round(completedSets.reduce((sum, s) => sum + (parseInt(s.reps, 10) || 0), 0) / completedSets.length);
                    const maxWeight = Math.max(...completedSets.map(s => parseFloat(s.weight) || 0));
                    return (
                      <View key={idx} style={[styles.summaryExRow, idx > 0 && styles.summaryExRowBorder]}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.summaryExName}>{ex.exercise_name}</Text>
                          <Text style={styles.summaryExMeta}>
                            {completedSets.length} {language === 'vi' ? 'hiệp' : 'sets'} · {avgReps} {language === 'vi' ? 'lần' : 'reps'} · {maxWeight} kg
                          </Text>
                        </View>
                        <ChevronRight size={16} color="#48484A" />
                      </View>
                    );
                  })}
                </View>
              </Animated.View>

              {/* Workout Memory Photo Card */}
              <Animated.View entering={FadeInDown.duration(300).delay(200)} style={styles.photoSection}>
                {photoUri ? (
                  <Animated.View entering={FadeIn.duration(300)}>
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => setPhotoViewerVisible(true)}
                      style={styles.photoMemoryContainer}
                    >
                      <Image source={{ uri: photoUri }} style={styles.photoMemoryImage} />
                      <LinearGradient
                        colors={['transparent', 'rgba(5, 5, 5, 0.85)']}
                        style={styles.photoOverlayGradient}
                      />
                      <View style={styles.photoOverlayContent}>
                        <Text style={styles.photoOverlayTitle}>{routineName || (language === 'vi' ? 'Buổi tập' : 'Session')}</Text>
                        <Text style={styles.photoOverlaySub}>
                          {language === 'vi' ? 'Chạm để xem toàn màn hình' : 'Tap to view fullscreen'}
                        </Text>
                      </View>
                      <TouchableOpacity style={styles.deletePhotoPill} onPress={handleDeletePhoto}>
                        <X size={12} color="#FFFFFF" />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  </Animated.View>
                ) : (
                  <Animated.View entering={FadeIn.duration(300)} style={styles.photoMemoryCard}>
                    <View style={styles.photoCardTextContainer}>
                      <Text style={styles.photoCardTitle}>{language === 'vi' ? 'Kỷ niệm buổi tập' : 'Workout Memory'}</Text>
                      <Text style={styles.photoCardSub}>{language === 'vi' ? 'Lưu lại một khoảnh khắc sau buổi tập.' : 'Save a post-workout moment.'}</Text>
                    </View>
                    <TouchableOpacity style={styles.premiumAddPhotoPill} onPress={handlePickPhoto} activeOpacity={0.7}>
                      <Camera size={14} color="#050505" style={{ marginRight: 6 }} />
                      <Text style={styles.premiumAddPhotoPillText}>{language === 'vi' ? 'Thêm ảnh' : 'Add Photo'}</Text>
                    </TouchableOpacity>
                  </Animated.View>
                )}
              </Animated.View>

              {/* Session Effort / RPE EffortSlider */}
              <Animated.View entering={FadeInDown.duration(300).delay(210)} style={styles.notesSection}>
                <EffortSlider
                  overline={language === 'vi' ? 'ĐỘ NẶNG BUỔI TẬP (RPE)' : 'WORKOUT EFFORT (RPE)'}
                  value={fatigueRating}
                  onChange={async (val) => {
                    setFatigueRating(val);
                    if (sessionId) {
                      try {
                        const db = await getDatabase();
                        await db.runAsync(
                          'UPDATE workout_sessions SET fatigue_rating = ? WHERE id = ?',
                          [val, sessionId]
                        );
                      } catch {
                        // Ignore silent RPE save error
                      }
                    }
                  }}
                  steps={[
                    { value: 6, label: language === 'vi' ? 'Nhẹ' : 'Light', displayValue: language === 'vi' ? 'Nhẹ · RPE 6' : 'Light · RPE 6' },
                    { value: 7, label: language === 'vi' ? 'Vừa' : 'Moderate', displayValue: language === 'vi' ? 'Vừa · RPE 7' : 'Moderate · RPE 7' },
                    { value: 8, label: language === 'vi' ? 'Nặng' : 'Hard', displayValue: language === 'vi' ? 'Nặng · RPE 8' : 'Hard · RPE 8' },
                    { value: 10, label: language === 'vi' ? 'Tối đa' : 'Max', displayValue: language === 'vi' ? 'Tối đa · RPE 10' : 'Max · RPE 10' },
                  ]}
                />
              </Animated.View>

              {/* Workout Notes Card */}
              <Animated.View entering={FadeInDown.duration(300).delay(220)} style={styles.notesSection}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm }}>
                  <FileText size={16} color="#A3A3A3" style={{ marginRight: 6 }} />
                  <Text style={styles.notesSectionTitle}>{language === 'vi' ? 'Ghi chú buổi tập' : 'Workout Notes'}</Text>
                </View>
                <TextInput
                  style={styles.notesInput}
                  placeholder={language === 'vi' ? 'Hôm nay tập thế nào? Cảm giác sức mạnh...' : 'How was the workout? Feel of strength...'}
                  placeholderTextColor="#6B6B6B"
                  multiline
                  value={notesText}
                  onChangeText={setNotesText}
                  onBlur={async () => {
                    if (sessionId) {
                      const res = await updateWorkoutSessionNotes(sessionId, notesText);
                      if (res.leveledUp) {
                        setLeveledUp(true);
                        setNewLevel(res.newLevel);
                      }
                      if (res.xpEarned > 0) {
                        setXpEarned(prev => prev + res.xpEarned);
                      }
                    }
                  }}
                  maxLength={200}
                />
              </Animated.View>

              {/* Premium Actions Area */}
              <Animated.View entering={FadeInDown.duration(300).delay(250)} style={styles.premiumActionArea}>
                <TouchableOpacity 
                  style={{ width: '100%', borderRadius: 9999, overflow: 'hidden' }}
                  onPress={() => {
                    playPrimaryTap().catch(() => {});
                    if (Platform.OS !== 'web') {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                    }
                    if (router.canDismiss()) {
                      router.dismissAll();
                    }
                    router.replace('/(tabs)');
                  }}
                  activeOpacity={0.85}
                >
                  <View
                    style={{
                      height: 56,
                      justifyContent: 'center',
                      alignItems: 'center',
                      width: '100%',
                      backgroundColor: '#FFFFFF',
                      borderRadius: 9999,
                    }}
                  >
                    <Text style={{ color: '#000000', fontSize: 16, fontWeight: '700', letterSpacing: -0.3 }}>
                      {language === 'vi' ? 'Hoàn tất buổi tập' : 'Complete Workout'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>
        </ScrollView>
        </KeyboardAvoidingView>

        {/* Photo Picker Bottom Sheet (also rendered in finished summary view) */}
        <Modal
          visible={photoSheetVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPhotoSheetVisible(false)}
        >
          <TouchableOpacity
            style={styles.sheetOverlay}
            activeOpacity={1}
            onPress={() => setPhotoSheetVisible(false)}
          >
            <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
              <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
                <View style={styles.sheetDragHandle} />
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle} numberOfLines={1}>
                    {language === 'vi' ? 'Kỷ niệm buổi tập' : 'Workout Memory'}
                  </Text>
                  <TouchableOpacity onPress={() => setPhotoSheetVisible(false)}>
                    <X size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
                <View style={{ gap: 8, paddingBottom: 24 }}>
                  <TouchableOpacity style={styles.sheetOptionRow} onPress={handleLaunchCamera}>
                    <Text style={styles.sheetOptionText}>
                      {language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.sheetOptionRow} onPress={handleLaunchLibrary}>
                    <Text style={styles.sheetOptionText}>
                      {language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            </Animated.View>
          </TouchableOpacity>
        </Modal>

        <PhotoViewerModal
          visible={photoViewerVisible}
          uri={photoUri}
          title={routineName || (language === 'vi' ? 'Buổi tập' : 'Session')}
          subtitle={language === 'vi' ? 'Ảnh kỷ niệm buổi tập' : 'Workout memory'}
          onClose={() => setPhotoViewerVisible(false)}
          onChangePhoto={() => {
            setPhotoViewerVisible(false);
            setTimeout(handlePickPhoto, 260);
          }}
          onDeletePhoto={() => {
            setPhotoViewerVisible(false);
            handleDeletePhoto();
          }}
          language={language}
        />
      </SafeAreaView>
    );
  }

  const totalSetsCount = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const completedSetsCount = exercises.reduce((sum, ex) => sum + ex.sets.filter(s => s.completed).length, 0);
  const progressPercent = totalSetsCount > 0 ? (completedSetsCount / totalSetsCount) * 100 : 0;

  return (
    <ScreenTransition preset="spring">
      <SafeAreaView style={{ flex: 1 }}>
        <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1 }}>
          {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={handleCancel}>
          <X size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.routineTitle} numberOfLines={1}>
            {translateRoutineName(routineName, language)}
          </Text>
          <Text style={styles.timer}>{formatTimer(durationSec)}</Text>
        </View>
        <TouchableOpacity 
          style={styles.finishHeaderBtn} 
          onPress={handleFinishWorkout}
          disabled={isFinishing}
        >
          {isFinishing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Check size={24} color={Colors.text} strokeWidth={2.8} />
          )}
        </TouchableOpacity>
      </View>

      {/* Progress Line */}
      <View style={styles.progressBarTrack}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.2)', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressBarFill, { width: `${progressPercent}%` }]}
        />
      </View>

      {/* Dynamic Set Completion Banner */}
      {totalSetsCount > 0 && (
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: Spacing.lg,
          paddingVertical: Spacing.sm,
          backgroundColor: '#121214',
        }}>
          <Text style={{
            color: '#8E8E93',
            fontSize: FontSize.xs,
            fontWeight: '600',
            letterSpacing: 0.5,
          }}>
            {Math.round(progressPercent)}% {language === 'vi' ? 'HOÀN THÀNH' : 'COMPLETED'}
          </Text>
          <Text style={{
            color: completedSetsCount === totalSetsCount ? '#34C759' : '#FFFFFF',
            fontSize: FontSize.xs,
            fontWeight: '700',
            letterSpacing: 0.5,
          }}>
            {completedSetsCount === totalSetsCount 
              ? (language === 'vi' ? '🎉 SẴN SÀNG CÁN ĐÍCH!' : '🎉 READY TO FINISH!')
              : (language === 'vi' 
                  ? `CÒN LẠI ${totalSetsCount - completedSetsCount} HIỆP` 
                  : `ONLY ${totalSetsCount - completedSetsCount} SETS LEFT`)}
          </Text>
        </View>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {exercises.map((exercise, exIdx) => {
          const isLongTitle = translateExerciseName(exercise.exercise_name, language).length > 16;
          const fontSize = isLongTitle ? 20 : 24;
          const lineHeight = isLongTitle ? 24 : 28;

          return (
            <Animated.View
              key={exercise.exercise_id + '-' + exIdx}
              entering={FadeInDown.duration(300)}
              style={[styles.exerciseContainer, { marginBottom: Spacing.xl + 8 }]}
            >
              {/* Exercise Header */}
              <View style={styles.premiumExHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text 
                    numberOfLines={2} 
                    ellipsizeMode="tail" 
                    style={[styles.exName, { fontSize, lineHeight }]}
                  >
                    {translateExerciseName(exercise.exercise_name, language) || (language === 'vi' ? 'Bài tập chưa đặt tên' : 'Unnamed Exercise')}
                  </Text>
                  <Text style={styles.exMuscle}>
                    {t(exercise.primary_muscle) || (language === 'vi' ? 'Cơ bản' : 'General')}
                    {exercise.equipment ? ` • ${t(exercise.equipment)}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => openExerciseMenu(exercise, exIdx)}
                  style={styles.ellipsisMenuBtn}
                  activeOpacity={0.7}
                >
                  <MoreHorizontal size={20} color="#A3A3A3" />
                </TouchableOpacity>
              </View>

              {/* Collapsible Technique Preview */}
              <ExerciseMediaPreview
                imageUrl={exercise.image_url}
                isExpanded={!!expandedMedia[exIdx]}
                onToggle={() => handleToggleMedia(exIdx)}
                language={language}
              />

              {/* Rest Time Customization & Plate Calculator */}
              <View style={styles.restConfigRow}>
                <View style={styles.restConfigLeft}>
                  <Timer size={14} color="#A1A1AA" style={{ marginRight: 6 }} />
                  <Text style={styles.restConfigLabel}>{language === 'vi' ? 'Thời gian nghỉ' : 'Rest time'}</Text>
                </View>
                <View style={styles.restConfigControls}>
                  <TouchableOpacity onPress={() => adjustRestTime(exIdx, -10)} style={styles.restConfigBtn} hitSlop={8}>
                    <Minus size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                  <Text style={styles.restConfigVal}>{exercise.rest_seconds}s</Text>
                  <TouchableOpacity onPress={() => adjustRestTime(exIdx, 10)} style={styles.restConfigBtn} hitSlop={8}>
                    <Plus size={13} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Set Tracker Table Header */}
              <View style={styles.tableHeader}>
                <Text style={[styles.tableLabel, { width: 34, textAlign: 'center' }]}>{t('set', { default: 'HIỆP' })}</Text>
                <Text style={[styles.tableLabel, { flex: 2.1, paddingHorizontal: 8, textAlign: 'left' }]}>{t('previous', { default: 'LẦN TRƯỚC' })}</Text>
                {exercise.measure_type !== 'time' && (
                  <>
                    <Text style={[styles.tableLabel, { flex: 1.5, textAlign: 'center' }]}>{t('kg', { default: 'KG' })}</Text>
                    <View style={{ width: 14 }} />
                  </>
                )}
                <Text style={[styles.tableLabel, { flex: 1.5, textAlign: 'center' }]}>{exercise.measure_type === 'time' ? (language === 'vi' ? 'T.GIAN' : 'TIME') : t('reps', { default: 'LẦN' })}</Text>
                <Text style={[styles.tableLabel, { width: 34, marginLeft: 10, textAlign: 'center' }]}>✓</Text>
              </View>

              {/* Set Rows */}
              {exercise.sets.map((set, setIdx) => (
                <SetInputRow
                  key={setIdx}
                  setNumber={setIdx + 1}
                  weight={set.weight}
                  reps={set.reps}
                  completed={set.completed}
                  onWeightChange={(val) => handleUpdateSetField(exIdx, setIdx, 'weight', val)}
                  onRepsChange={(val) => handleUpdateSetField(exIdx, setIdx, 'reps', val)}
                  onComplete={() => handleToggleSetComplete(exIdx, setIdx)}
                  onDelete={() => handleDeleteSet(exIdx, setIdx)}
                  previousWeight={set.previousWeight}
                  previousReps={set.previousReps}
                  isTime={exercise.measure_type === 'time'}
                  onStartTimer={() => startActiveTimer(exIdx, setIdx)}
                  onStartPicker={() => openTimePicker(exIdx, setIdx)}
                />
              ))}

              {/* Add Set Button */}
              <TouchableOpacity style={styles.addSetBtn} onPress={() => handleAddSet(exIdx)} activeOpacity={0.7}>
                <Plus size={16} color={Colors.textSecondary} />
                <Text style={styles.addSetBtnText}>{t('add_set', { default: 'Thêm Hiệp' })}</Text>
              </TouchableOpacity>
            </Animated.View>
          );
        })}

        {/* Add New Exercise Button */}
        {exercises.length > 0 && (
          <TouchableOpacity 
            style={styles.addExerciseGeneralBtn} 
            onPress={() => { playSFX('beew_expand').catch(() => {}); setAddExerciseModalVisible(true); }}
            activeOpacity={0.7}
          >
            <Plus size={16} color={Colors.textSecondary} />
            <Text style={styles.addExerciseGeneralBtnText}>
              {language === 'vi' ? 'Thêm bài tập mới' : 'Add new exercise'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Empty Session View */}
        {exercises.length === 0 && (
          <View style={styles.emptySessionContainer}>
            <Dumbbell size={48} color={Colors.textTertiary} style={styles.emptySessionIcon} />
            <Text style={styles.emptySessionTitle}>
              {language === 'vi' ? 'Buổi tập trống' : 'Empty Workout'}
            </Text>
            <Text style={styles.emptySessionText}>
              {language === 'vi' 
                ? 'Hãy bắt đầu thêm các bài tập bạn muốn vào danh sách tập luyện.' 
                : 'Start adding exercises you want to perform during this session.'}
            </Text>
            <TouchableOpacity
              style={styles.addExBtnEmpty}
              onPress={() => { playSFX('beew_expand').catch(() => {}); setAddExerciseModalVisible(true); }}
              activeOpacity={0.8}
            >
              <Plus size={18} color="#050505" style={{ marginRight: 6 }} />
              <Text style={styles.addExBtnEmptyText}>
                {language === 'vi' ? 'Thêm bài tập' : 'Add Exercise'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Rest Timer Widget - Floating overlay */}
      <RestTimerWidget />

      {/* Active Exercise Countdown/Stopwatch Timer Widget - Floating overlay */}
      {activeTimerExIdx !== null && activeTimerSetIdx !== null && (
        <Animated.View 
          entering={FadeInDown.duration(300)} 
          exiting={FadeOut.duration(200)}
          style={styles.floatingActiveTimerContainer}
        >
          {/* Left section: Icon + Label + Timer */}
          <View style={styles.activeTimerSection}>
            <View style={styles.activeTimerLabelRow}>
              <Activity size={14} color="#34C759" style={{ marginRight: 6, flexShrink: 0 }} />
              <Text style={styles.activeTimerLabel} numberOfLines={1} ellipsizeMode="tail">
                {exercises[activeTimerExIdx]?.exercise_name} · H{activeTimerSetIdx + 1}
              </Text>
            </View>
            <Text style={styles.activeTimerText}>
              {Math.floor(activeTimerSeconds / 60).toString().padStart(2, '0')}:{(activeTimerSeconds % 60).toString().padStart(2, '0')}
            </Text>
          </View>

          {/* Right section: Control buttons */}
          <View style={styles.activeTimerControlsRow}>
            {/* Pause / Resume button */}
            <TouchableOpacity
              style={styles.activeTimerAdjustBtn}
              onPress={() => {
                playPrimaryTap().catch(() => {});
                if (isActiveTimerRunning) {
                  pauseActiveTimer();
                } else {
                  resumeActiveTimer();
                }
              }}
              activeOpacity={0.7}
            >
              {isActiveTimerRunning ? (
                <Pause size={18} color="#FFFFFF" fill="#FFFFFF" />
              ) : (
                <Play size={18} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 2 }} />
              )}
            </TouchableOpacity>

            {/* Check/Finish button */}
            <TouchableOpacity
              style={styles.activeTimerSkipBtn}
              onPress={() => stopActiveTimer(true)}
              activeOpacity={0.75}
            >
              <Check size={18} color="#050505" strokeWidth={3.5} />
            </TouchableOpacity>

            {/* Close/Discard button */}
            <TouchableOpacity
              style={styles.activeTimerCloseBtn}
              onPress={() => stopActiveTimer(false)}
              activeOpacity={0.7}
            >
              <X size={16} color="#FF453A" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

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

      {/* Scroll Wheel Time Picker Bottom Sheet Modal */}
      {/* Scroll Wheel Time Picker Bottom Sheet Modal */}
      <Modal
        visible={timePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTimePickerVisible(false)}
      >
        <View style={StyleSheet.absoluteFill}>
          {/* Backdrop absolute pressable */}
          <Pressable 
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]} 
            onPress={() => setTimePickerVisible(false)} 
          />

          {/* Bottom Sheet Container */}
          <Animated.View 
            entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} 
            style={[styles.sheetContainer, { position: 'absolute', bottom: 0, left: 0, right: 0 }]}
          >
            <View style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
              {/* Header Title */}
              <View style={[styles.sheetHeader, { borderBottomWidth: 0 }]}>
                <Text style={styles.sheetTitle}>
                  {language === 'vi' ? 'Thời gian' : 'Duration'}
                </Text>
              </View>

              {/* Scroll Wheels Container */}
              <View style={styles.wheelPickerContainer}>
                {/* Highlight selector overlay bar */}
                <View style={styles.wheelHighlightBar} pointerEvents="none" />

                {/* Hours Wheel (Fixed to 0h for standard exercises) */}
                <View style={styles.wheelColumn}>
                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    snapToInterval={44}
                    decelerationRate="fast"
                    contentContainerStyle={styles.wheelScrollContent}
                  >
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelItem}>
                      <Text style={[styles.wheelItemText, styles.wheelItemTextActive]}>0h</Text>
                    </View>
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                  </ScrollView>
                </View>

                {/* Minutes Wheel */}
                <View style={styles.wheelColumn}>
                  <ScrollView
                    ref={minScrollRef}
                    showsVerticalScrollIndicator={false}
                    snapToInterval={44}
                    decelerationRate="fast"
                    contentContainerStyle={styles.wheelScrollContent}
                    onMomentumScrollEnd={(e) => {
                      const idx = Math.round(e.nativeEvent.contentOffset.y / 44);
                      setPickerMinutes(idx);
                    }}
                  >
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                    {Array.from({ length: 60 }).map((_, i) => (
                      <View key={`m-${i}`} style={styles.wheelItem}>
                        <Text style={[styles.wheelItemText, pickerMinutes === i && styles.wheelItemTextActive]}>
                          {i}m
                        </Text>
                      </View>
                    ))}
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                  </ScrollView>
                </View>

                {/* Seconds Wheel */}
                <View style={styles.wheelColumn}>
                  <ScrollView
                    ref={secScrollRef}
                    showsVerticalScrollIndicator={false}
                    snapToInterval={44}
                    decelerationRate="fast"
                    contentContainerStyle={styles.wheelScrollContent}
                    onMomentumScrollEnd={(e) => {
                      const idx = Math.round(e.nativeEvent.contentOffset.y / 44);
                      setPickerSeconds(idx);
                    }}
                  >
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                    {Array.from({ length: 60 }).map((_, i) => (
                      <View key={`s-${i}`} style={styles.wheelItem}>
                        <Text style={[styles.wheelItemText, pickerSeconds === i && styles.wheelItemTextActive]}>
                          {i}s
                        </Text>
                      </View>
                    ))}
                    <View style={styles.wheelPaddingItem} />
                    <View style={styles.wheelPaddingItem} />
                  </ScrollView>
                </View>
              </View>

              {/* Confirm Button */}
              <TouchableOpacity
                style={styles.wheelConfirmBtn}
                onPress={confirmTimePicker}
                activeOpacity={0.8}
              >
                <Text style={styles.wheelConfirmBtnText}>
                  {language === 'vi' ? 'XÁC NHẬN' : 'CONFIRM'}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>



      {/* Exercise Options Menu Sheet */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
          <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {menuExercise ? translateExerciseName(menuExercise.exercise.exercise_name, language) : ''}
                </Text>
                <TouchableOpacity onPress={() => setMenuVisible(false)}>
                  <X size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={{ gap: 8, paddingBottom: 24 }}>
                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={() => {
                    setMenuVisible(false);
                    if (menuExercise) {
                      setExerciseDetailId(menuExercise.exercise.exercise_id);
                    }
                  }}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Xem hướng dẫn kỹ thuật' : 'View technique guide'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={() => {
                    setMenuVisible(false);
                    setTimeout(() => {
                      setHistorySheetVisible(true);
                    }, 150);
                  }}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Xem lịch sử tập luyện' : 'View training history'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={() => {
                    setMenuVisible(false);
                    if (menuExercise) {
                      handleOpenSwapModal(menuExercise.exercise, menuExercise.index);
                    }
                  }}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Thay thế bài tập' : 'Swap exercise'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={handleOpenEditModal}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Sửa chỉ số' : 'Edit targets'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sheetOptionRow, { borderBottomWidth: 0 }]}
                  onPress={() => {
                    setMenuVisible(false);
                    setTimeout(() => {
                      setDeleteConfirmVisible(true);
                    }, 150);
                  }}
                >
                  <Text style={[styles.sheetOptionText, { color: '#E0352B', fontWeight: 'bold' }]}>
                    {language === 'vi' ? 'Xóa bài tập' : 'Delete exercise'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Quick target editor modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => Keyboard.dismiss()}
          />
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {language === 'vi' ? 'Sửa Chỉ Số Bài Tập' : 'Edit Exercise Targets'}
            </Text>
            {menuExercise && (
              <Text style={styles.modalSub}>
                {translateExerciseName(menuExercise.exercise.exercise_name, language)}
              </Text>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>{language === 'vi' ? 'Số Hiệp (Sets)' : 'Sets Target'}</Text>
              <TextInput
                style={styles.textInput}
                value={editSets}
                onChangeText={setEditSets}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                {menuExercise?.exercise.measure_type === 'time' 
                  ? (language === 'vi' ? 'Số Giây (Secs)' : 'Seconds Target')
                  : (language === 'vi' ? 'Số Lần (Reps)' : 'Reps Target')}
              </Text>
              <TextInput
                style={styles.textInput}
                value={editReps}
                onChangeText={setEditReps}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputGroup}>
              <EffortSlider
                overline={language === 'vi' ? 'THỜI GIAN NGHỈ GIỮA HIỆP' : 'REST BETWEEN SETS'}
                value={
                  [45, 60, 90, 120, 180].reduce((prev, curr) => {
                    const num = parseInt(editRest, 10) || 90;
                    return Math.abs(curr - num) < Math.abs(prev - num) ? curr : prev;
                  })
                }
                onChange={(val) => setEditRest(String(val))}
                steps={[
                  { value: 45, label: '45s', displayValue: '45 giây' },
                  { value: 60, label: '60s', displayValue: '60 giây' },
                  { value: 90, label: '90s', displayValue: '90 giây' },
                  { value: 120, label: '120s', displayValue: '2 phút' },
                  { value: 180, label: '180s', displayValue: '3 phút' },
                ]}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={handleSaveEdit}
              >
                <Text style={styles.modalBtnTextPrimary}>{language === 'vi' ? 'Lưu Lại' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalBtnTextSecondary}>{language === 'vi' ? 'Hủy' : 'Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Exercise Deletion Confirmation Bottom Sheet */}
      <Modal
        visible={deleteConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteConfirmVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setDeleteConfirmVisible(false)}
        >
          {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
          <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
              <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                <Text style={styles.deleteConfirmTitle}>
                  {language === 'vi' ? 'Xác nhận xóa bài tập?' : 'Remove Exercise?'}
                </Text>
                <Text style={styles.deleteConfirmMessage}>
                  {language === 'vi' 
                    ? 'Bài tập và tất cả nhật ký hiệp tập liên quan sẽ bị xóa khỏi buổi tập hiện tại.' 
                    : 'The exercise and all its logged sets will be removed from this workout.'}
                </Text>
              </View>

              <View style={{ gap: 10, paddingBottom: 24, width: '100%' }}>
                <TouchableOpacity
                  style={styles.deleteBtnDestructive}
                  onPress={handleConfirmRemoveExercise}
                >
                  <Text style={styles.deleteBtnDestructiveText}>
                    {language === 'vi' ? 'Xóa bài tập' : 'Remove'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteBtnCancel}
                  onPress={() => setDeleteConfirmVisible(false)}
                >
                  <Text style={styles.deleteBtnCancelText}>
                    {language === 'vi' ? 'Hủy bỏ' : 'Cancel'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Exercise History Bottom Sheet */}
      <Modal
        visible={historySheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setHistorySheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setHistorySheetVisible(false)}
        >
          {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
          <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {language === 'vi' ? 'Lịch sử tập luyện' : 'Training History'}
                </Text>
                <TouchableOpacity onPress={() => setHistorySheetVisible(false)}>
                  <X size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={{ paddingBottom: 32, maxHeight: 300 }}>
                {menuExercise && menuExercise.exercise.historyLogs && menuExercise.exercise.historyLogs.length > 0 ? (
                  <ScrollView showsVerticalScrollIndicator={false}>
                    {menuExercise.exercise.historyLogs.map((log, lIdx) => (
                      <View key={lIdx} style={styles.exHistoryRow}>
                        <Text style={styles.exHistoryDate}>{log.date}</Text>
                        <Text style={styles.exHistoryVal}>
                          {menuExercise.exercise.measure_type === 'time' 
                            ? `${log.reps}s` 
                            : `${log.weight}kg x ${log.reps}`}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                ) : (
                  <Text style={styles.exNoHistoryText}>
                    {language === 'vi' ? 'Chưa có lịch sử tập luyện.' : 'No training history yet.'}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Photo Picker Bottom Sheet */}
      <Modal
        visible={photoSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setPhotoSheetVisible(false)}
        >
          {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
          <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {language === 'vi' ? 'Kỷ niệm buổi tập' : 'Workout Memory'}
                </Text>
                <TouchableOpacity onPress={() => setPhotoSheetVisible(false)}>
                  <X size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={{ gap: 8, paddingBottom: 24 }}>
                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={handleLaunchCamera}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.sheetOptionRow}
                  onPress={handleLaunchLibrary}
                >
                  <Text style={styles.sheetOptionText}>
                    {language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Incomplete Workout Confirmation Sheet */}
      <Modal
        visible={incompleteConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIncompleteConfirmVisible(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setIncompleteConfirmVisible(false)}
        >
          {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
          <Animated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
              <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                <Text style={styles.deleteConfirmTitle}>
                  {language === 'vi' ? 'Chưa hoàn thành buổi tập' : 'Workout Incomplete'}
                </Text>
                <Text style={styles.deleteConfirmMessage}>
                  {language === 'vi' 
                    ? 'Một số set vẫn chưa được đánh dấu hoàn thành. Bạn vẫn muốn lưu buổi tập này?' 
                    : 'Some sets are not marked as completed. Do you still want to save this session?'}
                </Text>

                {/* Summary Box */}
                <View style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', borderRadius: 16, padding: 14, width: '100%', marginBottom: 20, flexDirection: 'row', justifyContent: 'space-around' }}>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ color: '#A3A3A3', fontSize: 12, fontWeight: '600' }}>{language === 'vi' ? 'Đã hoàn thành' : 'Completed'}</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 4 }}>{incompleteStats.completed} set</Text>
                  </View>
                  <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.08)' }} />
                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ color: '#A3A3A3', fontSize: 12, fontWeight: '600' }}>{language === 'vi' ? 'Còn lại' : 'Remaining'}</Text>
                    <Text style={{ color: '#E0352B', fontSize: 18, fontWeight: '700', marginTop: 4 }}>{incompleteStats.remaining} set</Text>
                  </View>
                </View>
              </View>

              <View style={{ gap: 10, paddingBottom: 24, width: '100%' }}>
                <TouchableOpacity
                  style={[styles.premiumPrimaryBtn, { height: 48 }]}
                  onPress={() => setIncompleteConfirmVisible(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.premiumPrimaryBtnText}>
                    {language === 'vi' ? 'Tiếp tục tập' : 'Continue Workout'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteBtnCancel}
                  onPress={() => {
                    setIncompleteConfirmVisible(false);
                    setTimeout(() => {
                      runFinishWorkout();
                    }, 150);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.deleteBtnCancelText}>
                    {language === 'vi' ? 'Vẫn lưu buổi tập' : 'Save Workout Anyway'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ alignSelf: 'center', paddingVertical: 6 }}
                  onPress={() => {
                    setIncompleteConfirmVisible(false);
                    setTimeout(() => {
                      handleCancel();
                    }, 150);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: '#E0352B', fontSize: 14, fontWeight: '600' }}>
                    {language === 'vi' ? 'Hủy buổi tập' : 'Discard Workout'}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      <ExerciseDetailSheet
        visible={exerciseDetailId !== null}
        exerciseId={exerciseDetailId}
        onClose={() => setExerciseDetailId(null)}
        language={language}
      />
        </Animated.View>
      </SafeAreaView>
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
    backgroundColor: Colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    height: 64,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  routineTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timer: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.heavy,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  finishHeaderBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 4,
  },

  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 160,
  },
  exerciseContainer: {
    marginBottom: Spacing.lg,
  },
  exerciseImage: {
    width: '100%',
    height: 180,
    borderRadius: Radius.card,
    marginBottom: Spacing.md,
    backgroundColor: '#000000',
  },
  exHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  exName: {
    color: Colors.text,
    fontWeight: FontWeight.heavy,
  },
  exMuscle: {
    color: '#A3A3A3',
    fontSize: 14,
    marginTop: 4,
  },
  infoLink: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: '#181818',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    marginLeft: Spacing.sm,
  },
  infoLinkText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  quickActionBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: '#111111',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  restConfigRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121215',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  restConfigLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  restConfigLabel: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '600',
  },
  restConfigControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  restConfigBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restConfigVal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    minWidth: 44,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 0,
  },
  tableLabel: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: Colors.borderMuted,
    borderRadius: Radius.button,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
  },
  addSetBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    marginLeft: 6,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.bg,
    borderTopWidth: 1,
    borderTopColor: Colors.borderMuted,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.md,
  },
  footerNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  navBtn: {
    padding: Spacing.sm,
    backgroundColor: '#111111',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderMuted,
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  counterText: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  finishBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: 12,
  },
  finishBtnText: {
    color: '#050505',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  finishedContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  premiumCheckRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#111111',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 15,
    elevation: 2,
  },
  finishedHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  finishedHeaderCloseBtn: {
    padding: 8,
  },
  finishedHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  finishedScrollContent: {
    paddingTop: 24,
    paddingBottom: 40,
    alignItems: 'center',
    width: '100%',
  },
  completionHeaderArea: {
    alignItems: 'center',
    marginBottom: 32,
    paddingHorizontal: 24,
    width: '100%',
  },
  completionTitleDivider: {
    width: 40,
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginVertical: 14,
  },
  premiumSavedLabel: {
    color: '#A3A3A3',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  premiumWorkoutName: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 8,
    letterSpacing: -0.5,
    lineHeight: 38,
  },
  premiumWorkoutMeta: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  celebrationBacklight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 380,
    zIndex: 0,
  },
  bentoGridContainer: {
    width: '100%',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  bentoCardWide: {
    width: '100%',
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 22,
    padding: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  bentoRowSplit: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  bentoCardCol: {
    flex: 1,
    backgroundColor: '#121215',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 22,
    padding: 20,
  },
  bentoStatLabel: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  bentoStatValLarge: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  bentoStatVal: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
  },
  bentoStatUnit: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 2,
  },
  premiumStatsRowSplit: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 12,
  },
  premiumStatSplitCol: {
    flex: 1,
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    padding: 18,
  },
  premiumStatLabelMuted: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  premiumStatSplitVal: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  premiumStatSplitSubVal: {
    color: '#8E8E93',
    fontSize: 14,
    fontWeight: '500',
  },
  premiumStatVolumeBanner: {
    width: '100%',
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  premiumStatVolumeVal: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  premiumStatVolumeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  premiumStatVolumeBadgeText: {
    color: '#34C759',
    fontSize: 12,
    fontWeight: '700',
  },
  premiumStatVolumeBadgeNegative: {
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
    borderColor: 'rgba(255, 69, 58, 0.2)',
  },
  premiumStatVolumeBadgeTextNegative: {
    color: '#FF453A',
  },
  muscleSplitHeader: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  muscleSplitSubHeader: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 16,
  },
  muscleBarRow: {
    marginBottom: 20,
  },
  muscleTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  muscleNameText: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  muscleWeightText: {
    color: '#636366',
    fontSize: 10,
    fontWeight: '500',
  },
  muscleVolText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  muscleBarTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 3,
    overflow: 'hidden',
    width: '100%',
  },
  muscleBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  summarySectionTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  summaryExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  summaryExRowBorder: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.03)',
  },
  summaryExName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryExMeta: {
    color: '#8E8E93',
    fontSize: 12,
  },
  premiumCard: {
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 22,
    marginHorizontal: 20,
    marginBottom: 16,
    alignSelf: 'stretch',
  },
  goldGlowOverlay: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  premiumProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  premiumProgressLabel: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  premiumXpVal: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  premiumLevelSub: {
    color: '#A3A3A3',
    fontSize: FontSize.md,
    fontWeight: '500',
    marginBottom: 12,
  },
  premiumLevelUpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 16,
  },
  premiumLevelUpText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  prBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  prBadgeText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1,
  },
  prExName: {
    color: '#A3A3A3',
    fontSize: FontSize.md,
    fontWeight: '600',
    marginBottom: 4,
  },
  prValText: {
    color: '#FFFFFF',
    fontSize: FontSize.xxl - 2,
    fontWeight: '800',
    marginBottom: 6,
  },
  prPreviousText: {
    color: '#6B6B6B',
    fontSize: FontSize.sm,
    fontWeight: '500',
  },
  prMoreText: {
    color: '#38BDF8',
    fontSize: FontSize.sm,
    fontWeight: '600',
    marginTop: 8,
  },
  highlightHeaderLabel: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  highlightSub: {
    color: '#6B6B6B',
    fontSize: FontSize.sm,
    fontWeight: '500',
  },
  premiumMilestoneUnlockCard: {
    width: '90%',
    alignSelf: 'center',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
  },
  premiumMilestoneUnlockCardGradient: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  premiumBadgeUnlockCard: {
    width: '90%',
    alignSelf: 'center',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  premiumBadgeUnlockCardGradient: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  premiumLevelUpSummaryCard: {
    width: '90%',
    alignSelf: 'center',
    marginBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  premiumLevelUpSummaryCardGradient: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)', // white border
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  unlockedIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelUpIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockedHeaderLabel: {
    color: '#6B6B6B',
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  unlockedTitleLabel: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '700',
    marginTop: 2,
  },
  unlockedXpBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  unlockedXpText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  unlockedBadgeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockedBadgeHeaderLabel: {
    color: '#FFFFFF',
    fontSize: FontSize.xs - 2,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  unlockedXpBadgeGold: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  unlockedXpTextGold: {
    color: '#38BDF8',
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  notesSection: {
    width: '100%',
    paddingHorizontal: 20,
    marginBottom: 20,
    alignSelf: 'stretch',
  },
  notesSectionTitle: {
    color: '#A3A3A3',
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  notesInput: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 22,
    padding: 16,
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  photoSection: {
    width: '100%',
    paddingHorizontal: 20,
    marginBottom: 16,
    alignSelf: 'stretch',
  },
  photoMemoryCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  photoCardTextContainer: {
    flex: 1,
    marginRight: 16,
    alignItems: 'flex-start',
  },
  photoCardTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '700',
    marginBottom: 4,
  },
  photoCardSub: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    fontWeight: '500',
  },
  premiumAddPhotoPill: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  premiumAddPhotoPillText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  photoMemoryContainer: {
    position: 'relative',
    width: '100%',
    height: 220,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  photoMemoryImage: {
    width: '100%',
    height: '100%',
  },
  photoOverlayGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 100,
  },
  photoOverlayContent: {
    position: 'absolute',
    left: 20,
    bottom: 16,
    alignItems: 'flex-start',
  },
  photoOverlayTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: '700',
    marginBottom: 2,
  },
  photoOverlaySub: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    fontWeight: '500',
  },
  deletePhotoPill: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumActionArea: {
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 40,
    gap: 12,
    width: '100%',
  },
  dbLoadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  dbLoadingText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  premiumPrimaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  premiumPrimaryBtnText: {
    color: '#050505',
    fontSize: 16,
    fontWeight: '700',
  },
  premiumSecondaryBtn: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  premiumSecondaryBtnText: {
    color: '#A3A3A3',
    fontSize: 15,
    fontWeight: '600',
  },
  addExerciseGeneralBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: Radius.card,
    paddingVertical: 14,
    marginVertical: Spacing.md,
    marginHorizontal: Spacing.xs,
  },
  addExerciseGeneralBtnText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    marginLeft: 6,
  },
  emptySessionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: Spacing.xl,
  },
  emptySessionIcon: {
    marginBottom: Spacing.md,
    opacity: 0.6,
  },
  emptySessionTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    marginBottom: Spacing.sm,
  },
  emptySessionText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.xl,
  },
  addExBtnEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.button,
    paddingVertical: 12,
    paddingHorizontal: 20,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  addExBtnEmptyText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sheetDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignSelf: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  sheetOptionRow: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  sheetOptionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
  },
  deleteConfirmTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  deleteConfirmMessage: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
    marginBottom: 12,
  },
  deleteBtnDestructive: {
    backgroundColor: '#301816',
    borderWidth: 1,
    borderColor: 'rgba(224, 53, 43, 0.3)',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnDestructiveText: {
    color: '#E0352B',
    fontSize: 15,
    fontWeight: '600',
  },
  deleteBtnCancel: {
    backgroundColor: '#181818',
    borderRadius: 14,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnCancelText: {
    color: '#A3A3A3',
    fontSize: 15,
    fontWeight: '500',
  },
  premiumExHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingHorizontal: Spacing.xs,
  },
  ellipsisMenuBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  exSegmentedControl: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 14,
    padding: 3,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
    height: 44,
  },
  exSegmentBtn: {
    flex: 1,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  exSegmentBtnActive: {
    backgroundColor: '#181818',
  },
  exSegmentBtnText: {
    color: '#6B6B6B',
    fontSize: 14,
    fontWeight: '500',
  },
  exSegmentBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  exTabContent: {
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.02)',
  },
  exGuideText: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 6,
  },
  exGuideLink: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  exHistoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  exHistoryDate: {
    color: '#6B6B6B',
    fontSize: 12,
  },
  exHistoryVal: {
    color: '#A3A3A3',
    fontSize: 12,
    fontWeight: '600',
  },
  exNoHistoryText: {
    color: '#6B6B6B',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 320,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  modalSub: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 16,
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    color: '#6B6B6B',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    height: 44,
    color: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  modalBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnPrimary: {
    backgroundColor: '#FFFFFF',
  },
  modalBtnSecondary: {
    backgroundColor: '#181818',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  modalBtnTextPrimary: {
    color: '#050505',
    fontSize: 14,
    fontWeight: '600',
  },
  modalBtnTextSecondary: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '500',
  },
  mediaContainer: {
    marginBottom: Spacing.sm,
  },
  previewToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: Spacing.xs,
  },
  previewToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewToggleText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '500',
  },
  mediaCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 22,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  mediaCloseBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  placeholderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111111',
    position: 'relative',
  },
  placeholderIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#181818',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  placeholderText: {
    color: '#6B6B6B',
    fontSize: 14,
    fontWeight: '500',
  },
  floatingActiveTimerContainer: {
    position: 'absolute',
    bottom: 24,
    left: '5%',
    right: '5%',
    width: '90%',
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(18, 20, 26, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.65,
    shadowRadius: 32,
    elevation: 16,
    zIndex: 999,
  },
  activeTimerSection: {
    flexDirection: 'column',
    justifyContent: 'center',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    marginRight: 12,
  },
  activeTimerLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
    minWidth: 0,
  },
  activeTimerLabel: {
    flex: 1,
    flexShrink: 1,
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  activeTimerText: {
    color: '#34C759',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  activeTimerControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
  },
  activeTimerAdjustBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTimerSkipBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  activeTimerCloseBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 69, 58, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelPickerContainer: {
    flexDirection: 'row',
    height: 220,
    position: 'relative',
    marginVertical: 16,
    paddingHorizontal: 24,
  },
  wheelHighlightBar: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 88,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  wheelColumn: {
    flex: 1,
    height: 220,
  },
  wheelScrollContent: {
    alignItems: 'center',
  },
  wheelItem: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  wheelPaddingItem: {
    height: 44,
  },
  wheelItemText: {
    color: '#8E8E93',
    fontSize: 18,
    fontWeight: '500',
  },
  wheelItemTextActive: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  wheelConfirmBtn: {
    backgroundColor: '#FFFFFF',
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
    marginHorizontal: 24,
  },
  wheelConfirmBtnText: {
    color: '#050505',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
