import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { playCrownTick } from '@/utils/audio';

const TICK_SPACING = 10;

interface RulerPickerProps {
  min: number;
  max: number;
  value: number;
  onChange: (val: number) => void;
  unit: string;
  themeColor: string;
  step?: number;
}

/**
 * Memoized static tick strip: rendered ONCE per (min, max, step).
 * Never re-renders while the user drags, enabling locked 60-120fps native scrolling.
 */
const TickStrip = React.memo(function TickStrip({
  min,
  max,
  step,
  sidePadding,
}: {
  min: number;
  max: number;
  step: number;
  sidePadding: number;
}) {
  const totalTicks = Math.round((max - min) / step) + 1;

  const ticks = useMemo(() => {
    const items = [];
    for (let i = 0; i < totalTicks; i++) {
      const currentVal = Math.round((min + i * step) * 10) / 10;
      let isMajor = false;
      let isMedium = false;

      if (step < 1) {
        isMajor = Math.abs(currentVal % 5) < 0.001;
        isMedium = !isMajor && Math.abs(currentVal % 1) < 0.001;
      } else {
        isMajor = currentVal % 10 === 0;
        isMedium = !isMajor && currentVal % 5 === 0;
      }

      items.push(
        <View key={i} style={styles.tickWrapper}>
          {isMajor && <Text style={styles.tickLabel}>{currentVal}</Text>}
          <View
            style={[
              styles.tick,
              {
                height: isMajor ? 28 : isMedium ? 18 : 11,
                width: isMajor ? 2 : 1.5,
                backgroundColor: isMajor
                  ? 'rgba(255, 255, 255, 0.92)'
                  : isMedium
                    ? 'rgba(255, 255, 255, 0.45)'
                    : 'rgba(255, 255, 255, 0.22)',
              },
            ]}
          />
        </View>
      );
    }
    return items;
  }, [min, step, totalTicks]);

  return (
    <View style={[styles.stripRow, { paddingHorizontal: sidePadding }]}>
      {ticks}
    </View>
  );
});

function RulerPicker({
  min,
  max,
  value,
  onChange,
  unit,
  themeColor,
  step = 1,
}: RulerPickerProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastValRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [containerWidth, setContainerWidth] = useState(0);
  const hasPositionedRef = useRef(false);
  const prevRangeKeyRef = useRef(`${min}-${max}-${step}`);

  const sidePadding = Math.max(0, containerWidth / 2 - TICK_SPACING / 2);

  // Position scroll ONLY on initial mount or when unit/range changes (NEVER mid-drag!)
  useEffect(() => {
    if (containerWidth <= 0) return;
    const rangeKey = `${min}-${max}-${step}`;
    const rangeChanged = prevRangeKeyRef.current !== rangeKey;
    prevRangeKeyRef.current = rangeKey;

    if (!hasPositionedRef.current || rangeChanged) {
      hasPositionedRef.current = true;
      const clamped = Math.max(min, Math.min(max, value));
      lastValRef.current = clamped;
      const offsetX = Math.round(((clamped - min) / step) * TICK_SPACING);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ x: offsetX, y: 0, animated: false });
      });
    }
  }, [containerWidth, min, max, step]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      const rawIndex = Math.round(x / TICK_SPACING);
      const rawVal = min + rawIndex * step;
      const multiplier = Math.round(1 / step);
      const finalVal = Math.max(
        min,
        Math.min(max, Math.round(rawVal * multiplier) / multiplier)
      );

      if (finalVal !== lastValRef.current) {
        lastValRef.current = finalVal;
        onChangeRef.current(finalVal);
        if (Platform.OS !== 'web') {
          playCrownTick().catch(() => {});
          Haptics.selectionAsync().catch(() => {});
        }
      }
    },
    [min, max, step]
  );

  return (
    <View style={styles.container}>
      <View
        style={styles.rulerContainer}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - containerWidth) > 0.5) {
            setContainerWidth(w);
          }
        }}
      >
        {/* Exact Center Pointer */}
        <View
          style={[
            styles.pointer,
            {
              backgroundColor: themeColor,
              shadowColor: themeColor,
            },
          ]}
          pointerEvents="none"
        />

        {containerWidth > 0 && (
          <ScrollView
            ref={scrollRef}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK_SPACING}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={handleScroll}
            bounces
          >
            <TickStrip
              min={min}
              max={max}
              step={step}
              sidePadding={sidePadding}
            />
          </ScrollView>
        )}

        {/* Sleek Left/Right Edge Fades */}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(18, 18, 22, 0.95)', 'rgba(18, 18, 22, 0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.leftFade}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(18, 18, 22, 0)', 'rgba(18, 18, 22, 0.95)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.rightFade}
        />
      </View>
      <Text style={styles.unitText}>{unit}</Text>
    </View>
  );
}

export default React.memo(RulerPicker);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
    marginTop: 6,
  },
  rulerContainer: {
    height: 76,
    width: '100%',
    position: 'relative',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  stripRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 70,
  },
  pointer: {
    position: 'absolute',
    left: '50%',
    marginLeft: -1.5,
    bottom: 2,
    width: 3,
    height: 44,
    borderRadius: 1.5,
    zIndex: 10,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
  },
  leftFade: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 44,
    zIndex: 5,
  },
  rightFade: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    zIndex: 5,
  },
  tickWrapper: {
    width: TICK_SPACING,
    height: 70,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
  },
  tick: {
    borderRadius: 1,
  },
  tickLabel: {
    position: 'absolute',
    top: 6,
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    width: 34,
    textAlign: 'center',
  },
  unitText: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: 4,
  },
});
