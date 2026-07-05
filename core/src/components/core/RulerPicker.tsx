import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { FontSize } from '@/constants/design';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TICK_SPACING = 8;
const CENTER_PADDING = SCREEN_WIDTH / 2;

interface RulerPickerProps {
  min: number;
  max: number;
  value: number;
  onChange: (val: number) => void;
  unit: string;
  themeColor: string;
  step?: number;
}

export default function RulerPicker({
  min,
  max,
  value,
  onChange,
  unit,
  themeColor,
  step = 1,
}: RulerPickerProps) {
  const flatListRef = useRef<FlatList>(null);
  const lastValRef = useRef(value);

  // Generate ticks indices
  const totalTicks = Math.round((max - min) / step) + 1;
  const tickData = React.useMemo(() => Array.from({ length: totalTicks }, (_, i) => i), [totalTicks]);

  // Sync scroll position on load or manual value changes
  useEffect(() => {
    const targetX = ((value - min) / step) * TICK_SPACING;
    const timer = setTimeout(() => {
      flatListRef.current?.scrollToOffset({ offset: targetX, animated: false });
    }, 30);
    return () => clearTimeout(timer);
  }, [min, step]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const rawIndex = Math.round(x / TICK_SPACING);
    const rawVal = min + rawIndex * step;
    
    // Round to avoid float precision issues:
    const multiplier = 1 / step;
    const finalVal = Math.max(min, Math.min(max, Math.round(rawVal * multiplier) / multiplier));

    if (finalVal !== lastValRef.current) {
      lastValRef.current = finalVal;
      onChange(finalVal);
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
    }
  };

  const renderTick = ({ item: i }: { item: number }) => {
    const currentVal = Math.round((min + i * step) * 10) / 10;
    
    let isMajor = false;
    let isMedium = false;

    if (step === 0.1) {
      isMajor = currentVal % 1 === 0;
      isMedium = !isMajor && (currentVal * 2) % 1 === 0; // every 0.5
    } else {
      isMajor = currentVal % 10 === 0;
      isMedium = !isMajor && currentVal % 5 === 0;
    }

    return (
      <View style={styles.tickWrapper}>
        {isMajor && (
          <Text style={styles.tickLabel}>{currentVal}</Text>
        )}
        <View
          style={[
            styles.tick,
            {
              height: isMajor ? 28 : isMedium ? 18 : 10,
              backgroundColor: isMajor ? '#FFFFFF' : 'rgba(255, 255, 255, 0.35)',
            },
          ]}
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Scrollable ticks container */}
      <View style={styles.rulerContainer}>
        {/* Pointer mark in the exact center */}
        <View style={[styles.pointer, { backgroundColor: themeColor }]} pointerEvents="none" />

        <FlatList
          ref={flatListRef}
          data={tickData}
          renderItem={renderTick}
          keyExtractor={(item) => `tick-${item}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={TICK_SPACING}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={handleScroll}
          getItemLayout={(_, index) => ({
            length: TICK_SPACING,
            offset: TICK_SPACING * index,
            index,
          })}
          contentContainerStyle={{
            paddingHorizontal: CENTER_PADDING - 1, // Subtract half of pointer width
            height: 70,
            alignItems: 'flex-end',
          }}
          initialNumToRender={30}
          maxToRenderPerBatch={20}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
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
    marginTop: 8,
  },
  rulerContainer: {
    height: 75,
    width: '100%',
    position: 'relative',
    justifyContent: 'flex-end',
  },
  pointer: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 1.5,
    top: 10,
    width: 3,
    height: 44,
    borderRadius: 1.5,
    zIndex: 10,
  },
  tickWrapper: {
    width: TICK_SPACING,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  tick: {
    width: 1.5,
    borderRadius: 0.75,
  },
  tickLabel: {
    color: '#8E8E93',
    fontSize: 9,
    fontWeight: '700',
    position: 'absolute',
    top: -16,
    width: 40,
    textAlign: 'center',
  },
  unitText: {
    color: '#8E8E93',
    fontSize: FontSize.xs - 2,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 6,
    letterSpacing: 0.5,
  },
});
