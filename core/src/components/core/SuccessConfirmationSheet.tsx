import React, { useEffect } from 'react';
import { View, StyleSheet, Text, Modal, TouchableOpacity, Dimensions } from 'react-native';
import { Check, Dumbbell, Clock } from 'lucide-react-native';
import Animated, {
  SlideInDown,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { playWorkoutComplete } from '@/utils/audio';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface SuccessConfirmationSheetProps {
  visible: boolean;
  type: 'routine' | 'plan' | 'workout' | 'general';
  name?: string;
  exerciseCount?: number;
  durationMinutes?: number;
  onPrimaryPress: () => void;
  onSecondaryPress: () => void;
  language: string;
}

export default function SuccessConfirmationSheet({
  visible,
  type,
  name,
  exerciseCount,
  durationMinutes,
  onPrimaryPress,
  onSecondaryPress,
  language,
}: SuccessConfirmationSheetProps) {
  const progress = useSharedValue(1); // 1 to 0 for drawing ring
  const checkOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      // Play complete sound effect
      playWorkoutComplete();

      // Haptic success
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      
      progress.value = 1;
      checkOpacity.value = 0;
      
      progress.value = withTiming(
        0,
        { duration: 650, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            checkOpacity.value = withTiming(1, { duration: 200 });
          }
        }
      );
    }
  }, [visible]);



  // Texts configuration based on type
  let title = language === 'vi' ? 'Đã tạo thành công' : 'Created Successfully';
  let subtitle = language === 'vi' ? 'Nội dung mới đã được lưu.' : 'Your new content has been saved.';
  let primaryText = language === 'vi' ? 'Xem' : 'View';
  let secondaryText = language === 'vi' ? 'Xong' : 'Done';

  if (type === 'routine') {
    subtitle = language === 'vi' ? 'Buổi tập đã sẵn sàng để sử dụng.' : 'Your routine is ready to use.';
    primaryText = language === 'vi' ? 'Bắt đầu tập' : 'Start Workout';
  } else if (type === 'plan') {
    subtitle = language === 'vi' ? 'Lịch tập tuần của bạn đã được lưu.' : 'Your weekly plan has been saved.';
    primaryText = language === 'vi' ? 'Xem lịch tập' : 'View Plan';
  } else if (type === 'workout') {
    subtitle = language === 'vi' ? 'Bạn có thể bắt đầu tập ngay.' : 'You can start training now.';
    primaryText = language === 'vi' ? 'Bắt đầu tập' : 'Start Workout';
  }

  const radius = 26;
  const strokeWidth = 2;
  const circumference = 2 * Math.PI * radius;

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * progress.value,
  }));

  const animatedCheckStyle = useAnimatedStyle(() => ({
    opacity: checkOpacity.value,
    transform: [{ scale: withSpring(checkOpacity.value) }],
  }));

  // Button interactive scale handlers
  const primaryScale = useSharedValue(1);
  const secondaryScale = useSharedValue(1);

  const handlePrimaryPressIn = () => {
    primaryScale.value = withTiming(0.97, { duration: 100 });
  };
  const handlePrimaryPressOut = () => {
    primaryScale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const handleSecondaryPressIn = () => {
    secondaryScale.value = withTiming(0.97, { duration: 100 });
  };
  const handleSecondaryPressOut = () => {
    secondaryScale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.dismissArea} />
        {/* [Animation Polish] Bottom sheet spring: damping: 32, stiffness: 350, mass: 0.8 */}
        <Animated.View 
          entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} 
          style={styles.sheetContainer}
        >
          <View style={styles.sheetContent}>
            <View style={styles.dragHandle} />

            {/* Completion Ring Visual */}
            <View style={styles.ringWrapper}>
              <Svg width={70} height={70} viewBox="0 0 70 70">
                <Circle
                  cx="35"
                  cy="35"
                  r={radius}
                  stroke="rgba(255, 255, 255, 0.05)"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                />
                <AnimatedCircle
                  cx="35"
                  cy="35"
                  r={radius}
                  stroke="#FFFFFF"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={circumference}
                  animatedProps={animatedCircleProps}
                  strokeLinecap="round"
                />
              </Svg>
              <Animated.View style={[styles.checkContainer, animatedCheckStyle]}>
                <Check size={20} color="#FFFFFF" strokeWidth={3} />
              </Animated.View>
            </View>

            {/* Title & Subtitle */}
            <View style={styles.textBlock}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>

            {/* Optional Summary Card */}
            {name ? (
              <View style={styles.summaryCard}>
                <Text style={styles.summaryName} numberOfLines={1}>{name}</Text>
                
                <View style={styles.summaryRow}>
                  {exerciseCount !== undefined ? (
                    <View style={styles.summaryPill}>
                      <Dumbbell size={12} color="#A3A3A3" style={{ marginRight: 6 }} />
                      <Text style={styles.summaryPillText}>
                        {exerciseCount} {language === 'vi' ? 'bài tập' : 'exercises'}
                      </Text>
                    </View>
                  ) : null}

                  {durationMinutes !== undefined ? (
                    <View style={styles.summaryPill}>
                      <Clock size={12} color="#A3A3A3" style={{ marginRight: 6 }} />
                      <Text style={styles.summaryPillText}>
                        {durationMinutes} {language === 'vi' ? 'phút' : 'mins'}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Buttons Stack */}
            <View style={styles.buttonStack}>
              <TouchableOpacity
                onPressIn={handlePrimaryPressIn}
                onPressOut={handlePrimaryPressOut}
                onPress={onPrimaryPress}
                activeOpacity={1}
                style={{ width: '100%' }}
              >
                <Animated.View style={[styles.primaryBtn, { transform: [{ scale: primaryScale }] }]}>
                  <Text style={styles.primaryBtnText}>{primaryText}</Text>
                </Animated.View>
              </TouchableOpacity>

              <TouchableOpacity
                onPressIn={handleSecondaryPressIn}
                onPressOut={handleSecondaryPressOut}
                onPress={onSecondaryPress}
                activeOpacity={1}
                style={{ width: '100%' }}
              >
                <Animated.View style={[styles.secondaryBtn, { transform: [{ scale: secondaryScale }] }]}>
                  <Text style={styles.secondaryBtnText}>{secondaryText}</Text>
                </Animated.View>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: 'rgba(17, 17, 17, 0.98)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 40,
    alignItems: 'center',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignSelf: 'center',
    marginBottom: 24,
    marginTop: 8,
  },
  ringWrapper: {
    position: 'relative',
    width: 70,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  checkContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  summaryCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 24,
  },
  summaryName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#181818',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  summaryPillText: {
    color: '#A3A3A3',
    fontSize: 13,
    fontWeight: '600',
  },
  buttonStack: {
    width: '100%',
    gap: 12,
  },
  primaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#050505',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  secondaryBtnText: {
    color: '#A3A3A3',
    fontSize: 15,
    fontWeight: '600',
  },
});
