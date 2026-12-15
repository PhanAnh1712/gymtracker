import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  TouchableOpacity,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { playCrownTick } from '@/utils/audio';
import { Zap } from 'lucide-react-native';

const CUBIC_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const THUMB_SIZE = 30;
const TRACK_PADDING = 3;

export interface EffortSliderStep<T = number> {
  value: T;
  label: string;
  displayValue?: string;
}

export interface EffortSliderProps<T = number> {
  overline: string;
  steps: EffortSliderStep<T>[];
  value: T;
  onChange: (val: T) => void;
}

export default function EffortSlider<T = number>({
  overline,
  steps,
  value,
  onChange,
}: EffortSliderProps<T>) {
  const propIdx = Math.max(
    0,
    steps.findIndex((s) => s.value === value)
  );

  const [displayIdx, setDisplayIdx] = useState(propIdx);
  const [trackWidth, setTrackWidth] = useState(0);

  const trackWidthRef = useRef(0);
  const trackPageXRef = useRef(0);
  const trackViewRef = useRef<any>(null);
  const isDraggingRef = useRef(false);
  const activeIdxRef = useRef(propIdx);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Pure GPU-driven shared values (60fps/120fps smooth thumb & fill)
  const thumbX = useSharedValue(TRACK_PADDING);
  const thumbScale = useSharedValue(1);

  const getUsableWidth = (w: number) => Math.max(0, w - THUMB_SIZE - TRACK_PADDING * 2);

  const getNotchX = (idx: number, w: number, count: number) => {
    const usable = getUsableWidth(w);
    const ratio = count > 1 ? idx / (count - 1) : 0;
    return TRACK_PADDING + ratio * usable;
  };

  // Sync external prop changes smoothly when not actively dragging
  useEffect(() => {
    if (isDraggingRef.current) return;
    activeIdxRef.current = propIdx;
    setDisplayIdx(propIdx);
    if (trackWidthRef.current > 0) {
      const targetX = getNotchX(propIdx, trackWidthRef.current, steps.length);
      thumbX.value = withTiming(targetX, { duration: 220, easing: CUBIC_OUT });
    }
  }, [propIdx, steps.length, trackWidth, thumbX]);

  const commitIndex = (nextIdx: number, triggerHaptic: boolean) => {
    if (nextIdx !== activeIdxRef.current) {
      activeIdxRef.current = nextIdx;
      setDisplayIdx(nextIdx);
      if (triggerHaptic && Platform.OS !== 'web') {
        playCrownTick().catch(() => {});
        Haptics.selectionAsync().catch(() => {});
      }
    }
  };

  const updateFromAbsoluteX = (moveX: number, isRelease = false) => {
    const w = trackWidthRef.current;
    const list = stepsRef.current;
    if (w <= 0 || list.length <= 1) return;

    const usable = getUsableWidth(w);
    const localX = moveX - trackPageXRef.current - THUMB_SIZE / 2;
    const clampedOffset = Math.max(0, Math.min(usable, localX - TRACK_PADDING));
    const ratio = usable > 0 ? clampedOffset / usable : 0;
    const nearestIdx = Math.round(ratio * (list.length - 1));

    if (isRelease) {
      const snapX = getNotchX(nearestIdx, w, list.length);
      thumbX.value = withTiming(snapX, { duration: 180, easing: CUBIC_OUT });
      thumbScale.value = withTiming(1, { duration: 160, easing: CUBIC_OUT });
      commitIndex(nearestIdx, false);
      const nextVal = list[nearestIdx]?.value;
      if (nextVal !== undefined) {
        onChangeRef.current(nextVal);
      }
    } else {
      // Smooth continuous finger tracking on UI thread
      thumbX.value = TRACK_PADDING + clampedOffset;
      commitIndex(nearestIdx, true);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        isDraggingRef.current = true;
        thumbScale.value = withTiming(1.08, { duration: 120, easing: CUBIC_OUT });
        const pageX = e.nativeEvent.pageX;
        const locX = e.nativeEvent.locationX;
        // Measure live track origin to guarantee exact 1:1 finger position
        trackViewRef.current?.measureInWindow((x: number) => {
          trackPageXRef.current = x;
          updateFromAbsoluteX(pageX, false);
        });
        // Immediate response before async measure callback
        if (trackPageXRef.current > 0) {
          updateFromAbsoluteX(pageX, false);
        } else if (trackWidthRef.current > 0) {
          const usable = getUsableWidth(trackWidthRef.current);
          const clampedOffset = Math.max(0, Math.min(usable, locX - THUMB_SIZE / 2 - TRACK_PADDING));
          thumbX.value = TRACK_PADDING + clampedOffset;
        }
      },
      onPanResponderMove: (_, g) => {
        if (trackPageXRef.current > 0) {
          updateFromAbsoluteX(g.moveX, false);
        }
      },
      onPanResponderRelease: (_, g) => {
        isDraggingRef.current = false;
        const targetMoveX = g.moveX || g.x0;
        if (trackPageXRef.current > 0 && targetMoveX > 0) {
          updateFromAbsoluteX(targetMoveX, true);
        } else {
          const idx = activeIdxRef.current;
          const snapX = getNotchX(idx, trackWidthRef.current, stepsRef.current.length);
          thumbX.value = withTiming(snapX, { duration: 180, easing: CUBIC_OUT });
          thumbScale.value = withTiming(1, { duration: 160, easing: CUBIC_OUT });
          const nextVal = stepsRef.current[idx]?.value;
          if (nextVal !== undefined) onChangeRef.current(nextVal);
        }
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        const idx = activeIdxRef.current;
        const snapX = getNotchX(idx, trackWidthRef.current, stepsRef.current.length);
        thumbX.value = withTiming(snapX, { duration: 180, easing: CUBIC_OUT });
        thumbScale.value = withTiming(1, { duration: 160, easing: CUBIC_OUT });
      },
    })
  ).current;

  const handleTapLabel = (idx: number) => {
    if (idx === activeIdxRef.current) return;
    commitIndex(idx, true);
    if (trackWidthRef.current > 0) {
      const snapX = getNotchX(idx, trackWidthRef.current, steps.length);
      thumbX.value = withTiming(snapX, { duration: 220, easing: CUBIC_OUT });
    }
    const nextVal = steps[idx]?.value;
    if (nextVal !== undefined) {
      onChange(nextVal);
    }
  };

  const animatedThumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }, { scale: thumbScale.value }],
  }));

  const animatedFillStyle = useAnimatedStyle(() => ({
    width: Math.max(THUMB_SIZE + 2, thumbX.value + THUMB_SIZE),
  }));

  const activeStep = steps[displayIdx] || steps[0];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.overline}>{overline}</Text>
          <Text style={styles.mainValue} numberOfLines={1}>
            {activeStep?.displayValue || activeStep?.label}
          </Text>
        </View>
        <Text style={styles.counterText}>
          {displayIdx + 1} / {steps.length}
        </Text>
      </View>

      <View
        ref={trackViewRef}
        style={styles.track}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          trackWidthRef.current = w;
          setTrackWidth(w);
          thumbX.value = getNotchX(activeIdxRef.current, w, steps.length);
          trackViewRef.current?.measureInWindow((x: number) => {
            trackPageXRef.current = x;
          });
        }}
        {...panResponder.panHandlers}
      >
        {/* Subtle Step Notch Indicators */}
        <View pointerEvents="none" style={styles.notchesRow}>
          {steps.map((s, idx) => (
            <View
              key={`notch-${String(s.value)}`}
              style={[
                styles.notchDot,
                idx <= displayIdx && styles.notchDotPassed,
              ]}
            />
          ))}
        </View>

        {/* Smooth GPU-Driven Gradient Fill */}
        {trackWidth > 0 && (
          <Animated.View pointerEvents="none" style={[styles.fillTrackWrap, animatedFillStyle]}>
            <LinearGradient
              colors={['#3A3A40', '#A1A1AA', '#FFFFFF']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        )}

        {/* Glowing Floating Circular Thumb (Pure GPU transform) */}
        <Animated.View pointerEvents="none" style={[styles.thumb, animatedThumbStyle]}>
          <Zap size={14} color="#050506" fill="#050506" />
        </Animated.View>
      </View>

      <View style={styles.labelsRow}>
        {steps.map((s, idx) => {
          const isCurrent = idx === displayIdx;
          return (
            <TouchableOpacity
              key={String(s.value)}
              onPress={() => handleTapLabel(idx)}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            >
              <Text
                style={[styles.stepLabel, isCurrent && styles.stepLabelActive]}
                numberOfLines={1}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0D0E12',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  overline: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  mainValue: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  counterText: {
    color: '#A1A1AA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  track: {
    position: 'relative',
    height: 36,
    borderRadius: 18,
    backgroundColor: '#17181E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
  },
  notchesRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notchDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  notchDotPassed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  fillTrackWrap: {
    position: 'absolute',
    left: 2,
    top: 2,
    bottom: 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 10,
    elevation: 6,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  stepLabel: {
    color: '#71717A',
    fontSize: 11.5,
    fontWeight: '600',
  },
  stepLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
