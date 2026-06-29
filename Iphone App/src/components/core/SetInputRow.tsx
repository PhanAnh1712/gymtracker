import React, { useRef } from 'react';
import { playSFX } from '@/utils/audio';
import { View, StyleSheet, Text, TextInput, TouchableOpacity, Pressable, Animated as RNAnimated } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Check, Trash2 } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Radius, FontSize, FontWeight } from '@/constants/design';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { LinearGradient } from 'expo-linear-gradient';

interface SetInputRowProps {
  setNumber: number;
  weight: string;
  reps: string;
  completed: boolean;
  onWeightChange: (val: string) => void;
  onRepsChange: (val: string) => void;
  onComplete: () => void;
  onDelete?: () => void;
  previousWeight?: string;
  previousReps?: string;
  isTime?: boolean;
}

export default function SetInputRow({
  setNumber,
  weight,
  reps,
  completed,
  onWeightChange,
  onRepsChange,
  onComplete,
  onDelete,
  previousWeight = '-',
  previousReps = '-',
  isTime = false,
}: SetInputRowProps) {
  const opacity = useSharedValue(completed ? 0.45 : 1);
  const checkScale = useSharedValue(completed ? 1 : 0);
  const swipeableRef = useRef<Swipeable>(null);

  // Sync animated values if prop changes externally (e.g. undo)
  React.useEffect(() => {
    opacity.value = withTiming(completed ? 0.45 : 1, { duration: 80 });
    checkScale.value = completed
      ? withTiming(1.0, { duration: 100, easing: Easing.out(Easing.quad) })
      : withTiming(0, { duration: 70, easing: Easing.in(Easing.quad) });
  }, [completed]);

  const handleCheck = () => {
    // Fire haptic IMMEDIATELY on press — no await, no delay
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!completed) {
      playSFX('bading_success');
    } else {
      playSFX('dingdoo_skip');
    }

    if (!completed) {
      // Smooth fade-in without bounce
      checkScale.value = withTiming(1.0, { duration: 110, easing: Easing.out(Easing.quad) });
      opacity.value = withTiming(0.45, { duration: 80 });
    } else {
      checkScale.value = withTiming(0, { duration: 70, easing: Easing.in(Easing.quad) });
      opacity.value = withTiming(1.0, { duration: 80 });
    }

    // Call parent handler immediately
    onComplete();
  };

  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    position: 'absolute',
  }));

  const renderRightActions = (
    progress: RNAnimated.AnimatedInterpolation<number>,
    dragX: RNAnimated.AnimatedInterpolation<number>
  ) => {
    if (!onDelete) return null;

    const transX = dragX.interpolate({
      inputRange: [-60, 0],
      outputRange: [0, 60],
      extrapolate: 'clamp',
    });

    const scaleIcon = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.6, 1],
      extrapolate: 'clamp',
    });

    return (
      <RNAnimated.View style={[styles.rightActions, { transform: [{ translateX: transX }] }]}>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => {
            swipeableRef.current?.close();
            onDelete!();
          }}
          activeOpacity={0.7}
        >
          <RNAnimated.View style={{ transform: [{ scale: scaleIcon }] }}>
            <Trash2 size={20} color="#EF4444" strokeWidth={2.2} />
          </RNAnimated.View>
        </TouchableOpacity>
      </RNAnimated.View>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      friction={1.5}
      overshootRight={false}
      rightThreshold={30}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeContainer}
      onSwipeableWillOpen={() => playSFX('badoo_swipe')}
    >
      <View style={styles.row}>
        {/* Animated Wrapper for row details/inputs ONLY (leaving check button bright at 1.0 opacity) */}
        <Animated.View style={[styles.contentRow, contentAnimatedStyle]}>
          {/* Set Number */}
          <View style={styles.colSet}>
            <Text style={styles.setText}>{setNumber}</Text>
          </View>

          {/* Previous Target */}
          <View style={styles.colPrev}>
            <Text style={styles.prevText}>
              {previousReps === '-' ? '-' : (isTime ? `${previousReps}s` : `${previousWeight} kg × ${previousReps}`)}
            </Text>
          </View>

          {/* Weight Input */}
          {isTime ? (
            <View style={styles.colInput}>
              <Text style={styles.timesText}>-</Text>
            </View>
          ) : (
            <View style={styles.colInput}>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={weight}
                onChangeText={onWeightChange}
                placeholder="0"
                placeholderTextColor={Colors.textTertiary}
                editable={!completed}
                onFocus={() => playSFX('clack_mechanical')}
              />
            </View>
          )}

          <Text style={styles.timesText}>{isTime ? '' : '×'}</Text>

          {/* Reps Input */}
          <View style={styles.colInput}>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={reps}
              onChangeText={onRepsChange}
              placeholder="0"
              placeholderTextColor={Colors.textTertiary}
              editable={!completed}
              onFocus={() => playSFX('clack_mechanical')}
            />
          </View>
        </Animated.View>

        {/* Complete/Check Button — stays at 100% opacity, glows gold when completed */}
        <Pressable
          style={({ pressed }) => [
            styles.checkButton,
            completed && styles.checkButtonCompleted,
            pressed && styles.checkButtonPressed,
          ]}
          onPress={handleCheck}
          hitSlop={12}
          android_ripple={null}
          unstable_pressDelay={0}
        >
          {completed && (
            <LinearGradient
              colors={['#FFDF00', '#D4AF37']}
              style={StyleSheet.absoluteFillObject}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
          )}
          <Animated.View style={checkStyle}>
            <Check size={18} color="#050505" strokeWidth={3} />
          </Animated.View>
          {!completed && <View style={styles.checkInnerEmpty} />}
        </Pressable>
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    backgroundColor: 'transparent',
  },
  rightActions: {
    width: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginBottom: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  colSet: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },

  setText: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 14,
    fontWeight: '700',
  },
  colPrev: {
    flex: 2.2,
    alignItems: 'center',
  },
  prevText: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 11,
  },
  colInput: {
    flex: 1.5,
    alignItems: 'center',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    width: '90%',
    height: 42,
    borderRadius: 14,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  timesText: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 13,
    width: 12,
    textAlign: 'center',
  },
  checkButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
    overflow: 'hidden',
  },
  checkButtonCompleted: {
    borderColor: '#D4AF37',
    shadowColor: '#D4AF37',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 3,
  },
  checkButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.92 }],
  },
  checkInnerEmpty: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'transparent',
  },
});
