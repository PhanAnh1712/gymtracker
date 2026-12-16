import React, { useRef, useState } from 'react';
import { View, StyleSheet, Text, TextInput, Pressable, Animated as RNAnimated, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { playSetComplete, playToggleOff, playPrimaryTap } from '@/utils/audio';
import { Check, Trash2, Play } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { LinearGradient } from 'expo-linear-gradient';

// [Animation Polish] Critically damped spring physics: damping: 32, stiffness: 350, mass: 0.8
const SPRING_CRITICAL = {
  damping: 32,
  stiffness: 350,
  mass: 0.8,
};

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
  onStartTimer?: () => void;
  onStartPicker?: () => void;
}

const RightActionItem = ({
  progress,
  onDeletePress,
}: {
  progress: SharedValue<number>;
  onDeletePress: () => void;
}) => {
  // [Animation Polish] Strictly push action off-screen to the right (+64px) & opacity 0 when closed
  const actionStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const isVisible = p > 0.08;
    const translateX = (1 - Math.min(1, Math.max(0, p))) * 64;
    return {
      opacity: isVisible ? p : 0,
      transform: [
        { translateX },
        { scale: isVisible ? Math.min(1, 0.5 + p * 0.5) : 0.01 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.rightActions, actionStyle]}>
      <Pressable
        style={({ pressed }) => [
          styles.deleteBtn,
          pressed && { opacity: 0.75, transform: [{ scale: 0.94 }] },
        ]}
        onPress={onDeletePress}
        hitSlop={8}
      >
        <Trash2 size={16} color="#EF4444" strokeWidth={2.4} />
      </Pressable>
    </Animated.View>
  );
};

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
  onStartTimer,
  onStartPicker,
}: SetInputRowProps) {
  const [weightFocused, setWeightFocused] = useState(false);
  const [repsFocused, setRepsFocused] = useState(false);
  const swipeableRef = useRef<SwipeableMethods>(null);

  // Animated values for high-end micro-interactions
  const checkScale = useSharedValue(completed ? 1 : 0);
  const buttonPressScale = useSharedValue(1);
  const rowOpacity = useSharedValue(completed ? 0.55 : 1);
  const setNumberScale = useSharedValue(1);
  const weightInputScale = useSharedValue(1);
  const repsInputScale = useSharedValue(1);

  const formatSeconds = (secStr: string) => {
    const totalSec = parseInt(secStr, 10) || 0;
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // [Animation Polish] Sync animation state on prop changes
  React.useEffect(() => {
    rowOpacity.value = withTiming(completed ? 0.55 : 1, { duration: 150 });
    checkScale.value = completed
      ? withSpring(1.0, SPRING_CRITICAL)
      : withTiming(0, { duration: 100, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  }, [completed]);

  const handleCheckPress = () => {
    // Instant haptic + SFX feedback - tactile confirmation
    if (!completed) {
      playSetComplete().catch(() => {});
    } else {
      playToggleOff().catch(() => {});
    }
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(
        completed
          ? Haptics.ImpactFeedbackStyle.Light
          : Haptics.ImpactFeedbackStyle.Medium
      );
    }

    // [Animation Polish] Critically damped physics on toggle
    if (!completed) {
      buttonPressScale.value = withTiming(0.97, { duration: 90, easing: Easing.out(Easing.quad) }, () => {
        buttonPressScale.value = withSpring(1.0, SPRING_CRITICAL);
      });
      checkScale.value = withSpring(1.0, SPRING_CRITICAL);
      rowOpacity.value = withTiming(0.85, { duration: 180, easing: Easing.bezier(0.16, 1, 0.3, 1) });
    } else {
      buttonPressScale.value = withTiming(0.97, { duration: 90, easing: Easing.out(Easing.quad) }, () => {
        buttonPressScale.value = withSpring(1.0, SPRING_CRITICAL);
      });
      checkScale.value = withTiming(0, { duration: 100, easing: Easing.bezier(0.16, 1, 0.3, 1) });
      rowOpacity.value = withTiming(1.0, { duration: 180, easing: Easing.bezier(0.16, 1, 0.3, 1) });
    }

    onComplete();
  };

  const handleSetNumberPress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setNumberScale.value = withTiming(0.97, { duration: 90, easing: Easing.out(Easing.quad) }, () => {
      setNumberScale.value = withSpring(1, SPRING_CRITICAL);
    });
    handleCheckPress();
  };

  // Animated styles
  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: rowOpacity.value,
  }));

  const checkButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonPressScale.value }],
  }));

  const checkIconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    opacity: checkScale.value,
  }));

  const setNumberAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: setNumberScale.value }],
  }));

  const weightInputAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: weightInputScale.value }],
  }));

  const repsInputAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: repsInputScale.value }],
  }));

  const renderRightActions = (
    progress: SharedValue<number>,
    _drag: SharedValue<number>
  ) => {
    if (!onDelete) return null;

    return (
      <RightActionItem
        progress={progress}
        onDeletePress={() => {
          if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          }
          swipeableRef.current?.close();
          onDelete();
        }}
      />
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      friction={1.4}
      overshootRight={false}
      rightThreshold={35}
      renderRightActions={renderRightActions}
      containerStyle={styles.swipeContainer}
      onSwipeableWillOpen={() => {
        if (Platform.OS !== 'web') {
          Haptics.selectionAsync();
        }
      }}
    >
      <View style={[styles.row, completed && styles.rowCompleted]}>
        {/* Row Inner Gradient Glass Overlay */}
        <LinearGradient
          colors={
            completed
              ? ['rgba(16, 185, 129, 0.14)', 'rgba(16, 185, 129, 0.03)']
              : ['rgba(255, 255, 255, 0.03)', 'transparent']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Animated Set Content */}
        <Animated.View style={[styles.contentRow, contentAnimatedStyle]}>
          {/* Set Number Badge with tactile bounce */}
          <Pressable onPress={handleSetNumberPress} hitSlop={8} style={styles.colSetWrapper}>
            <Animated.View style={[styles.colSet, setNumberAnimatedStyle, completed && styles.colSetCompleted]}>
              <Text style={[styles.setText, completed && styles.setTextCompleted]}>{setNumber}</Text>
            </Animated.View>
          </Pressable>

          {/* Previous Performance Target (Ghost Data) */}
          <View style={styles.colPrev}>
            <Text style={styles.prevLabel}>TRƯỚC</Text>
            <Text style={styles.prevText} numberOfLines={1}>
              {previousReps === '-'
                ? '—'
                : isTime
                ? formatSeconds(previousReps)
                : `${previousWeight} kg × ${previousReps}`}
            </Text>
          </View>

          {/* Weight Input (Reps-based exercises) */}
          {!isTime && (
            <>
              <Animated.View style={[styles.colInput, weightInputAnimatedStyle]}>
                <TextInput
                  style={[
                    styles.input,
                    weightFocused && styles.inputFocused,
                    completed && styles.inputCompleted,
                  ]}
                  keyboardType="numeric"
                  value={weight}
                  onChangeText={onWeightChange}
                  placeholder="0"
                  placeholderTextColor="rgba(255, 255, 255, 0.25)"
                  editable={!completed}
                  selectTextOnFocus
                  onFocus={() => {
                    setWeightFocused(true);
                    weightInputScale.value = withSpring(1.02, SPRING_CRITICAL);
                    if (Platform.OS !== 'web') Haptics.selectionAsync();
                  }}
                  onBlur={() => {
                    setWeightFocused(false);
                    weightInputScale.value = withSpring(1.0, SPRING_CRITICAL);
                  }}
                />
              </Animated.View>
              <Text style={styles.timesText}>×</Text>
            </>
          )}

          {/* Reps or Time Input */}
          <Animated.View style={[styles.colInput, repsInputAnimatedStyle]}>
            {isTime ? (
              <Pressable
                style={({ pressed }) => [
                  styles.input,
                  styles.timePickerTrigger,
                  pressed && { transform: [{ scale: 0.97 }] },
                  completed && styles.inputCompleted,
                ]}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync();
                  onStartPicker?.();
                }}
                disabled={completed}
              >
                <Text style={styles.timePickerText}>{formatSeconds(reps)}</Text>
              </Pressable>
            ) : (
              <TextInput
                style={[
                  styles.input,
                  repsFocused && styles.inputFocused,
                  completed && styles.inputCompleted,
                ]}
                keyboardType="number-pad"
                value={reps}
                onChangeText={onRepsChange}
                placeholder="0"
                placeholderTextColor="rgba(255, 255, 255, 0.25)"
                editable={!completed}
                selectTextOnFocus
                onFocus={() => {
                  setRepsFocused(true);
                  repsInputScale.value = withSpring(1.02, SPRING_CRITICAL);
                  if (Platform.OS !== 'web') Haptics.selectionAsync();
                }}
                onBlur={() => {
                  setRepsFocused(false);
                  repsInputScale.value = withSpring(1.0, SPRING_CRITICAL);
                }}
              />
            )}
          </Animated.View>
        </Animated.View>

        {/* Checkmark Action Button with Spring Physics */}
        <Animated.View style={checkButtonAnimatedStyle}>
          {completed ? (
            <Pressable
              style={styles.checkButtonCompleted}
              onPress={handleCheckPress}
              hitSlop={10}
            >
              <Animated.View style={checkIconAnimatedStyle}>
                <Check size={16} color="#000000" strokeWidth={3.2} />
              </Animated.View>
            </Pressable>
          ) : isTime ? (
            <Pressable
              style={({ pressed }) => [
                styles.playButtonCircular,
                pressed && { transform: [{ scale: 0.9 }] },
              ]}
              onPress={() => {
                playPrimaryTap().catch(() => {});
                if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onStartTimer?.();
              }}
              hitSlop={10}
            >
              <Play size={12} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 2 }} />
            </Pressable>
          ) : (
            <Pressable
              style={styles.checkButtonIncomplete}
              onPress={handleCheckPress}
              hitSlop={10}
            >
              <View style={styles.checkInnerGhost} />
            </Pressable>
          )}
        </Animated.View>
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    backgroundColor: 'transparent',
    marginBottom: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  rightActions: {
    width: 64,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#121215',
    zIndex: 10,
  },
  rowCompleted: {
    borderColor: 'rgba(16, 185, 129, 0.35)',
    backgroundColor: '#121215',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  colSetWrapper: {
    paddingRight: 6,
  },
  colSet: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  colSetCompleted: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderColor: 'transparent',
  },
  setText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  setTextCompleted: {
    color: 'rgba(255, 255, 255, 0.4)',
  },
  colPrev: {
    flex: 2.1,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  prevLabel: {
    color: 'rgba(255, 255, 255, 0.28)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  prevText: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  colInput: {
    flex: 1.5,
    alignItems: 'center',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    width: '92%',
    height: 44,
    borderRadius: 12,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    fontVariant: ['tabular-nums'],
  },
  inputFocused: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 2,
  },
  inputCompleted: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
    color: '#FFFFFF',
  },
  timesText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 14,
    fontWeight: '600',
    width: 14,
    textAlign: 'center',
  },
  timePickerTrigger: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  timePickerText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  checkButtonIncomplete: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: '#121215',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    zIndex: 2,
  },
  checkInnerGhost: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  checkButtonCompleted: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    backgroundColor: '#FFFFFF',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 4,
    zIndex: 2,
  },
  playButtonCircular: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    backgroundColor: '#121215',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    zIndex: 2,
  },
});
