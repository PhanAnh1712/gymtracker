import React, { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { playCrownTick } from '@/utils/audio';
import { FontSize } from '@/constants/design';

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

const TickItem = React.memo(function TickItem({
  currentVal,
  step,
}: {
  currentVal: number;
  step: number;
}) {
  let isMajor = false;
  let isMedium = false;

  if (step < 1) {
    isMajor = Math.abs(currentVal % 5) < 0.001;
    isMedium = !isMajor && Math.abs(currentVal % 1) < 0.001;
  } else {
    isMajor = currentVal % 10 === 0;
    isMedium = !isMajor && currentVal % 5 === 0;
  }

  return (
    <View style={styles.tickWrapper}>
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
});

export default function RulerPicker({
  min,
  max,
  value,
  onChange,
  unit,
  themeColor,
  step = 1,
}: RulerPickerProps) {
  const flatListRef = useRef<FlatList<number>>(null);
  const lastValRef = useRef(value);
  const [containerWidth, setContainerWidth] = useState(0);

  const totalTicks = Math.round((max - min) / step) + 1;
  const tickData = React.useMemo(
    () => Array.from({ length: totalTicks }, (_, i) => i),
    [totalTicks]
  );

  const clampedInitVal = Math.max(min, Math.min(max, value));
  const initialOffset = Math.round(((clampedInitVal - min) / step) * TICK_SPACING);
  const sidePadding = Math.max(0, containerWidth / 2 - TICK_SPACING / 2);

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
        onChange(finalVal);
        if (Platform.OS !== 'web') {
          playCrownTick().catch(() => {});
          Haptics.selectionAsync().catch(() => {});
        }
      }
    },
    [min, max, step, onChange]
  );

  const renderTick = useCallback(
    ({ item: i }: { item: number }) => {
      const currentVal = Math.round((min + i * step) * 10) / 10;
      return <TickItem currentVal={currentVal} step={step} />;
    },
    [min, step]
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: TICK_SPACING,
      offset: TICK_SPACING * index,
      index,
    }),
    []
  );

  return (
    <View style={styles.container}>
      <View
        style={styles.rulerContainer}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== containerWidth) {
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
          <FlatList
            ref={flatListRef}
            data={tickData}
            renderItem={renderTick}
            keyExtractor={(item) => `tick-${item}`}
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK_SPACING}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={handleScroll}
            getItemLayout={getItemLayout}
            contentOffset={{ x: initialOffset, y: 0 }}
            contentContainerStyle={{
              paddingHorizontal: sidePadding,
              height: 70,
              alignItems: 'flex-end',
            }}
            initialNumToRender={50}
            maxToRenderPerBatch={30}
            windowSize={7}
            removeClippedSubviews={false}
          />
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
    width: 36,
    zIndex: 5,
  },
  rightFade: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 36,
    zIndex: 5,
  },
  tickWrapper: {
    width: TICK_SPACING,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 54,
  },
  tick: {
    borderRadius: 1,
  },
  tickLabel: {
    color: '#A1A1AA',
    fontSize: 9.5,
    fontWeight: '700',
    position: 'absolute',
    top: 0,
    width: 44,
    textAlign: 'center',
  },
  unitText: {
    color: '#71717A',
    fontSize: FontSize.xs - 2,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 6,
    letterSpacing: 0.8,
  },
});
