import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { playTabPip } from '@/utils/audio';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
}

const TRACK_PADDING = 4;
const SLIDE_EASING = Easing.bezier(0.22, 1, 0.36, 1);

function SegmentedControlInner<T extends string>({
  options,
  value,
  onChange,
  style,
  haptic = true,
}: SegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const pillX = useSharedValue(0);
  const hasMeasuredRef = useRef(false);

  const count = Math.max(1, options.length);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );
  const slotWidth = trackWidth > TRACK_PADDING * 2 ? (trackWidth - TRACK_PADDING * 2) / count : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = activeIndex * slotWidth;
    if (!hasMeasuredRef.current || reducedMotion) {
      hasMeasuredRef.current = true;
      pillX.value = targetX;
    } else {
      pillX.value = withTiming(targetX, {
        duration: 240,
        easing: SLIDE_EASING,
      });
    }
  }, [activeIndex, slotWidth, pillX, reducedMotion]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
      setTrackWidth(w);
    }
  };

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
  }));

  return (
    <View style={[styles.track, style]} onLayout={handleLayout}>
      {slotWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingPill,
            { width: slotWidth },
            pillAnimatedStyle,
          ]}
        />
      )}

      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            style={styles.tabBtn}
            onPressIn={() => {
              if (opt.id === value) return;
              playTabPip().catch(() => {});
              if (haptic && Platform.OS !== 'web') {
                Haptics.selectionAsync().catch(() => {});
              }
            }}
            onPress={() => {
              if (opt.id === value) return;
              onChange(opt.id);
            }}
            hitSlop={4}
          >
            <Text
              style={[styles.tabText, active && styles.tabTextActive]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const SegmentedControl = React.memo(SegmentedControlInner) as typeof SegmentedControlInner;

export default SegmentedControl;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E0F13',
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: TRACK_PADDING,
    position: 'relative',
    overflow: 'hidden',
  },
  slidingPill: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: '#1E2028',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabText: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
