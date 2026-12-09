import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Trophy,
  X,
  Zap,
} from 'lucide-react-native';
import CoreCard from './CoreCard';
import {
  getWorkoutBurnedCaloriesByDateRange,
  type WorkoutBurnDaySummary,
  type WorkoutBurnSessionItem,
} from '@/database/db';
import { toDateKey, type HourlyStepBucket, type PeriodStepEntry } from '@/hooks/useDailySteps';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const CUBIC_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const CUBIC_IN = Easing.bezier(0.32, 0, 0.67, 0);
const SHEET_HEIGHT = Math.min(SCREEN_HEIGHT * 0.85, 675);
const CHART_CARD_HEIGHT = 292;
const CHART_PLOT_HEIGHT = 228;

type BurnTab = 'day' | 'month';
const TAB_ORDER: BurnTab[] = ['day', 'month'];

export interface BurnedDayEntry {
  dateKey: string;
  dayNum: number;
  fullDateLabel: string;
  stepsKcal: number;
  workoutKcal: number;
  totalKcal: number;
  workoutCount: number;
  workoutMinutes: number;
  sessions: WorkoutBurnSessionItem[];
  isToday: boolean;
  isFuture: boolean;
}

export interface BurnedCaloriesCardProps {
  todayStepsKcal: number;
  weightKg?: number | null;
  computeActiveKcal: (steps: number) => number;
  getMonthSeries: (
    monthOffset: number
  ) => Promise<{ monthLabel: string; days: PeriodStepEntry[] }>;
  getTodayHourlySeries: () => Promise<HourlyStepBucket[]>;
  refreshSignal?: number;
  language?: 'vi' | 'en';
}

export default function BurnedCaloriesCard({
  todayStepsKcal,
  weightKg,
  computeActiveKcal,
  getMonthSeries,
  getTodayHourlySeries,
  refreshSignal = 0,
  language = 'vi',
}: BurnedCaloriesCardProps) {
  const isVi = language === 'vi';
  const [sheetVisible, setSheetVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<BurnTab>('day');
  const [monthOffset, setMonthOffset] = useState(0);

  // Outer card & sheet state
  const [todayWorkouts, setTodayWorkouts] = useState<WorkoutBurnDaySummary | null>(null);
  const [currentMonthRawDays, setCurrentMonthRawDays] = useState<BurnedDayEntry[]>([]);
  const [sheetMonthLabel, setSheetMonthLabel] = useState('');
  const [sheetMonthDays, setSheetMonthDays] = useState<BurnedDayEntry[]>([]);
  const [hourlyBuckets, setHourlyBuckets] = useState<HourlyStepBucket[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [segmentWidth, setSegmentWidth] = useState(0);

  const monthCacheRef = useRef<
    Record<number, { label: string; days: BurnedDayEntry[] }>
  >({});

  // 60fps GPU-only shared values
  const backdropOpacity = useSharedValue(0);
  const sheetTranslateY = useSharedValue(SCREEN_HEIGHT);
  const pillTranslateX = useSharedValue(0);
  const contentOpacity = useSharedValue(1);

  const tabSlotWidth = segmentWidth > 6 ? (segmentWidth - 6) / 2 : 0;

  const animatedBackdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));
  const animatedSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));
  const animatedPillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillTranslateX.value }],
  }));
  const animatedTabContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  const buildMonthBurnedData = useCallback(
    async (offset: number): Promise<{ label: string; days: BurnedDayEntry[] }> => {
      const monthRes = await getMonthSeries(offset);
      const rawDays = monthRes.days;
      if (rawDays.length === 0) {
        return { label: monthRes.monthLabel, days: [] };
      }
      const startKey = rawDays[0].dateKey;
      const endKey = rawDays[rawDays.length - 1].dateKey;
      const workoutMap = await getWorkoutBurnedCaloriesByDateRange(
        startKey,
        endKey,
        weightKg
      );

      const days: BurnedDayEntry[] = rawDays.map((d, idx) => {
        const dayNum = parseInt(d.dateKey.split('-')[2], 10) || idx + 1;
        const stepsKcal = d.isFuture ? 0 : computeActiveKcal(d.steps);
        const wInfo = workoutMap[d.dateKey];
        const workoutKcal = d.isFuture ? 0 : wInfo?.workoutKcal || 0;
        return {
          dateKey: d.dateKey,
          dayNum,
          fullDateLabel: d.fullDateLabel,
          stepsKcal,
          workoutKcal,
          totalKcal: stepsKcal + workoutKcal,
          workoutCount: wInfo?.workoutCount || 0,
          workoutMinutes: wInfo?.workoutMinutes || 0,
          sessions: wInfo?.sessions || [],
          isToday: d.isToday,
          isFuture: d.isFuture,
        };
      });

      return { label: monthRes.monthLabel, days };
    },
    [computeActiveKcal, getMonthSeries, weightKg]
  );

  // Sync outer card summary (today + current month)
  const syncSummary = useCallback(async () => {
    try {
      const todayKey = toDateKey(new Date());
      const [todayMap, curMonth] = await Promise.all([
        getWorkoutBurnedCaloriesByDateRange(todayKey, todayKey, weightKg),
        buildMonthBurnedData(0),
      ]);
      setTodayWorkouts(todayMap[todayKey] || null);
      setCurrentMonthRawDays(curMonth.days);
      monthCacheRef.current[0] = curMonth;
    } catch {
      // Keep previous summary on transient read error
    }
  }, [buildMonthBurnedData, weightKg]);

  useEffect(() => {
    monthCacheRef.current = {};
    syncSummary();
  }, [syncSummary, refreshSignal]);

  // Live merged values for today and current month
  const todayWorkoutKcal = todayWorkouts?.workoutKcal || 0;
  const todayWorkoutCount = todayWorkouts?.workoutCount || 0;
  const todayTotalKcal = todayStepsKcal + todayWorkoutKcal;

  const liveCurrentMonthDays = useMemo(
    () =>
      currentMonthRawDays.map((d) => {
        if (!d.isToday) return d;
        const liveStepsKcal = Math.max(d.stepsKcal, todayStepsKcal);
        const liveWorkoutKcal = Math.max(d.workoutKcal, todayWorkoutKcal);
        return {
          ...d,
          stepsKcal: liveStepsKcal,
          workoutKcal: liveWorkoutKcal,
          totalKcal: liveStepsKcal + liveWorkoutKcal,
        };
      }),
    [currentMonthRawDays, todayStepsKcal, todayWorkoutKcal]
  );

  const curMonthNonFuture = useMemo(
    () => liveCurrentMonthDays.filter((d) => !d.isFuture),
    [liveCurrentMonthDays]
  );
  const monthTotalKcal = useMemo(
    () => curMonthNonFuture.reduce((sum, d) => sum + d.totalKcal, 0),
    [curMonthNonFuture]
  );
  const monthStepsKcal = useMemo(
    () => curMonthNonFuture.reduce((sum, d) => sum + d.stepsKcal, 0),
    [curMonthNonFuture]
  );
  const monthWorkoutKcal = useMemo(
    () => curMonthNonFuture.reduce((sum, d) => sum + d.workoutKcal, 0),
    [curMonthNonFuture]
  );
  const monthWorkoutCount = useMemo(
    () => curMonthNonFuture.reduce((sum, d) => sum + d.workoutCount, 0),
    [curMonthNonFuture]
  );
  const monthActiveDaysCount = Math.max(
    1,
    curMonthNonFuture.filter((d) => d.totalKcal > 0).length
  );
  const monthDailyAvgKcal = Math.round(monthTotalKcal / monthActiveDaysCount);

  const openSheet = useCallback(() => {
    setSheetVisible(true);
    backdropOpacity.value = 0;
    sheetTranslateY.value = SCREEN_HEIGHT;
    backdropOpacity.value = withTiming(1, { duration: 240, easing: CUBIC_OUT });
    sheetTranslateY.value = withTiming(0, { duration: 320, easing: CUBIC_OUT });
  }, [backdropOpacity, sheetTranslateY]);

  const closeSheet = useCallback(() => {
    backdropOpacity.value = withTiming(0, { duration: 200, easing: CUBIC_IN });
    sheetTranslateY.value = withTiming(
      SCREEN_HEIGHT,
      { duration: 220, easing: CUBIC_IN },
      (finished) => {
        if (finished) runOnJS(setSheetVisible)(false);
      }
    );
  }, [backdropOpacity, sheetTranslateY]);

  const prevTabRef = useRef<BurnTab>(activeTab);
  useEffect(() => {
    const idx = TAB_ORDER.indexOf(activeTab);
    const changed = prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;

    if (tabSlotWidth > 0) {
      pillTranslateX.value = changed
        ? withTiming(idx * tabSlotWidth, { duration: 220, easing: CUBIC_OUT })
        : idx * tabSlotWidth;
    }

    if (changed) {
      contentOpacity.value = 0.35;
      contentOpacity.value = withTiming(1, { duration: 170, easing: CUBIC_OUT });
    }
  }, [activeTab, tabSlotWidth, pillTranslateX, contentOpacity]);

  const loadSheetData = useCallback(async () => {
    if (!sheetVisible) return;
    setSelectedIdx(null);

    if (activeTab === 'day') {
      const buckets = await getTodayHourlySeries();
      setHourlyBuckets(buckets);
    } else {
      const cached = monthCacheRef.current[monthOffset];
      if (cached) {
        setSheetMonthLabel(cached.label);
        setSheetMonthDays(cached.days);
      }
      const fresh = await buildMonthBurnedData(monthOffset);
      monthCacheRef.current[monthOffset] = fresh;
      setSheetMonthLabel(fresh.label);
      setSheetMonthDays(fresh.days);
    }
  }, [sheetVisible, activeTab, monthOffset, getTodayHourlySeries, buildMonthBurnedData]);

  useEffect(() => {
    if (sheetVisible) {
      loadSheetData();
    }
  }, [sheetVisible, loadSheetData]);

  const liveSheetMonthDays = useMemo(
    () =>
      sheetMonthDays.map((d) => {
        if (!d.isToday) return d;
        const liveStepsKcal = Math.max(d.stepsKcal, todayStepsKcal);
        const liveWorkoutKcal = Math.max(d.workoutKcal, todayWorkoutKcal);
        return {
          ...d,
          stepsKcal: liveStepsKcal,
          workoutKcal: liveWorkoutKcal,
          totalKcal: liveStepsKcal + liveWorkoutKcal,
        };
      }),
    [sheetMonthDays, todayStepsKcal, todayWorkoutKcal]
  );

  const sheetMonthNonFuture = useMemo(
    () => liveSheetMonthDays.filter((d) => !d.isFuture),
    [liveSheetMonthDays]
  );
  const sheetMonthTotalKcal = useMemo(
    () => sheetMonthNonFuture.reduce((sum, d) => sum + d.totalKcal, 0),
    [sheetMonthNonFuture]
  );
  const sheetMonthWorkoutCount = useMemo(
    () => sheetMonthNonFuture.reduce((sum, d) => sum + d.workoutCount, 0),
    [sheetMonthNonFuture]
  );
  const sheetMonthWorkoutMin = useMemo(
    () => sheetMonthNonFuture.reduce((sum, d) => sum + d.workoutMinutes, 0),
    [sheetMonthNonFuture]
  );
  const sheetMonthBestDay = useMemo(
    () =>
      sheetMonthNonFuture.reduce<BurnedDayEntry | null>((best, curr) => {
        if (!best || curr.totalKcal > best.totalKcal) return curr;
        return best;
      }, null),
    [sheetMonthNonFuture]
  );
  const sheetMonthAvgKcal = useMemo(() => {
    const logged = sheetMonthNonFuture.filter((d) => d.totalKcal > 0).length;
    return Math.round(sheetMonthTotalKcal / Math.max(1, logged));
  }, [sheetMonthNonFuture, sheetMonthTotalKcal]);

  const selectedHour =
    activeTab === 'day' && selectedIdx !== null ? hourlyBuckets[selectedIdx] || null : null;
  const selectedDay =
    activeTab === 'month' && selectedIdx !== null
      ? liveSheetMonthDays[selectedIdx] || null
      : null;

  const hourlyKcalMax = useMemo(
    () => Math.max(30, ...hourlyBuckets.map((b) => computeActiveKcal(b.steps))),
    [hourlyBuckets, computeActiveKcal]
  );
  const monthKcalMax = useMemo(
    () => Math.max(250, ...liveSheetMonthDays.map((d) => d.totalKcal)),
    [liveSheetMonthDays]
  );

  // Outer card proportion bar
  const monthMixTotal = Math.max(1, monthStepsKcal + monthWorkoutKcal);
  const stepsSharePct =
    monthTotalKcal > 0 ? Math.round((monthStepsKcal / monthMixTotal) * 100) : 50;
  const workoutSharePct = monthTotalKcal > 0 ? 100 - stepsSharePct : 50;

  const todayShareStepsPct =
    todayTotalKcal > 0 ? Math.round((todayStepsKcal / todayTotalKcal) * 100) : 0;

  return (
    <>
      <CoreCard
        style={styles.card}
        onPress={() => {
          if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          openSheet();
        }}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={styles.flameBadge}>
              <Flame size={15} color="#FF6820" />
            </View>
            <Text style={styles.headerTitle}>
              {isVi ? 'CALO ĐÃ ĐỐT' : 'CALORIES BURNED'}
            </Text>
          </View>

          <View style={styles.headerRight}>
            <View style={styles.liveTag}>
              <Text style={styles.liveTagText}>
                {isVi ? 'NGÀY · THÁNG' : 'DAY · MONTH'}
              </Text>
            </View>
            <ChevronRight size={15} color="#71717A" />
          </View>
        </View>

        {/* 2-Column Hero Split: Today vs This Month */}
        <View style={styles.dualTileRow}>
          <View style={styles.summaryTile}>
            <Text style={styles.tileOverline}>
              {isVi ? 'TRONG NGÀY' : 'TODAY'}
            </Text>
            <View style={styles.tileValRow}>
              <Text style={styles.tileBigVal} numberOfLines={1} adjustsFontSizeToFit>
                {todayTotalKcal.toLocaleString()}
              </Text>
              <Text style={styles.tileUnit}>kcal</Text>
            </View>
            <View style={styles.tileBreakdownRow}>
              <View style={styles.miniTag}>
                <Footprints size={10} color="#38BDF8" />
                <Text style={styles.miniTagText} numberOfLines={1}>
                  {todayStepsKcal}
                </Text>
              </View>
              <View style={styles.miniTag}>
                <Dumbbell size={10} color="#FF6820" />
                <Text style={styles.miniTagText} numberOfLines={1}>
                  {todayWorkoutKcal}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.summaryTile}>
            <Text style={styles.tileOverline}>
              {isVi ? 'TRONG THÁNG' : 'THIS MONTH'}
            </Text>
            <View style={styles.tileValRow}>
              <Text
                style={[styles.tileBigVal, { color: '#FF9F0A' }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {monthTotalKcal.toLocaleString()}
              </Text>
              <Text style={styles.tileUnit}>kcal</Text>
            </View>
            <View style={styles.tileBreakdownRow}>
              <Text style={styles.tileSubText} numberOfLines={1}>
                {isVi
                  ? `TB ${monthDailyAvgKcal} kcal/ngày · ${monthWorkoutCount} buổi`
                  : `Avg ${monthDailyAvgKcal}/d · ${monthWorkoutCount} sessions`}
              </Text>
            </View>
          </View>
        </View>

        {/* Proportional Energy Mix Bar */}
        <View style={styles.mixContainer}>
          <View style={styles.mixBarTrack}>
            <View
              style={[
                styles.mixBarSteps,
                { width: `${Math.max(4, stepsSharePct)}%` },
              ]}
            />
            <View
              style={[
                styles.mixBarWorkout,
                { width: `${Math.max(4, workoutSharePct)}%` },
              ]}
            />
          </View>
          <View style={styles.mixLegendRow}>
            <View style={styles.mixLegendItem}>
              <View style={[styles.mixDot, { backgroundColor: '#38BDF8' }]} />
              <Text style={styles.mixLegendText}>
                {isVi
                  ? `Đi bộ (${monthStepsKcal.toLocaleString()} kcal)`
                  : `Steps (${monthStepsKcal.toLocaleString()} kcal)`}
              </Text>
            </View>
            <View style={styles.mixLegendItem}>
              <View style={[styles.mixDot, { backgroundColor: '#FF6820' }]} />
              <Text style={styles.mixLegendText}>
                {isVi
                  ? `Tập luyện (${monthWorkoutKcal.toLocaleString()} kcal)`
                  : `Workouts (${monthWorkoutKcal.toLocaleString()} kcal)`}
              </Text>
            </View>
          </View>
        </View>
      </CoreCard>

      {/* Fixed-Height Detail Modal Sheet (60fps smooth tab transition) */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeSheet}
      >
        <View style={styles.sheetOverlay}>
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.backdropDim, animatedBackdropStyle]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} />
          </Animated.View>

          <Animated.View style={[styles.sheetContainer, animatedSheetStyle]}>
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleGroup}>
                <Flame size={20} color="#FF6820" />
                <Text style={styles.sheetTitle}>
                  {isVi ? 'Calo Đã Đốt' : 'Calories Burned'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeSheet}
                style={styles.sheetCloseBtn}
                activeOpacity={0.7}
              >
                <X size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Sliding Pill Segmented Control */}
            <View
              style={styles.segmentContainer}
              onLayout={(e) => setSegmentWidth(e.nativeEvent.layout.width)}
            >
              {tabSlotWidth > 0 && (
                <Animated.View
                  style={[
                    styles.segmentSlidingPill,
                    { width: tabSlotWidth },
                    animatedPillStyle,
                  ]}
                />
              )}
              {(
                [
                  { id: 'day', label: isVi ? 'Trong ngày' : 'Today' },
                  { id: 'month', label: isVi ? 'Trong tháng' : 'Month' },
                ] as { id: BurnTab; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => {
                      if (tab.id === activeTab) return;
                      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                      setSelectedIdx(null);
                      setActiveTab(tab.id);
                    }}
                    style={styles.segmentBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 10 }}
            >
              <Animated.View style={animatedTabContentStyle}>
                {/* Period Header Row (fixed height across both tabs) */}
                <View style={styles.periodNavRow}>
                  {activeTab === 'month' ? (
                    <TouchableOpacity
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setSelectedIdx(null);
                        setMonthOffset((p) => p - 1);
                      }}
                      style={styles.periodNavBtn}
                      activeOpacity={0.75}
                    >
                      <ChevronLeft size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  ) : (
                    <View style={{ width: 32 }} />
                  )}

                  <Text style={styles.periodNavTitle} numberOfLines={1}>
                    {activeTab === 'day'
                      ? isVi
                        ? `Hôm nay · ${new Date().getDate()} Th${new Date().getMonth() + 1}`
                        : 'Today'
                      : sheetMonthLabel}
                  </Text>

                  {activeTab === 'month' ? (
                    <TouchableOpacity
                      disabled={monthOffset >= 0}
                      onPress={() => {
                        if (monthOffset >= 0) return;
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        setSelectedIdx(null);
                        setMonthOffset((p) => Math.min(0, p + 1));
                      }}
                      style={[styles.periodNavBtn, monthOffset >= 0 && { opacity: 0.28 }]}
                      activeOpacity={0.75}
                    >
                      <ChevronRight size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  ) : (
                    <View style={{ width: 32 }} />
                  )}
                </View>

                {/* Fixed-Height Hero Summary */}
                <View style={styles.heroBlock}>
                  {activeTab === 'day' ? (
                    selectedHour ? (
                      <>
                        <Text style={styles.heroOverline}>{selectedHour.rangeLabel}</Text>
                        <View style={styles.heroValRow}>
                          <Text style={styles.heroBigVal}>
                            {computeActiveKcal(selectedHour.steps).toLocaleString()}
                          </Text>
                          <Text style={styles.heroUnit}>kcal</Text>
                        </View>
                        <Text style={styles.heroSub}>
                          {isVi
                            ? `Từ ${selectedHour.steps.toLocaleString()} bước chân trong khung giờ này`
                            : `From ${selectedHour.steps.toLocaleString()} steps in this window`}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.heroOverline}>
                          {isVi ? 'TỔNG NĂNG LƯỢNG ĐỐT HÔM NAY' : 'TOTAL ACTIVE BURN TODAY'}
                        </Text>
                        <View style={styles.heroValRow}>
                          <Text style={[styles.heroBigVal, { color: '#FF9F0A' }]}>
                            {todayTotalKcal.toLocaleString()}
                          </Text>
                          <Text style={styles.heroUnit}>kcal</Text>
                        </View>
                        <Text style={styles.heroSub}>
                          {isVi
                            ? `Bước chân ${todayStepsKcal} kcal · Tập luyện ${todayWorkoutKcal} kcal`
                            : `Steps ${todayStepsKcal} kcal · Workouts ${todayWorkoutKcal} kcal`}
                        </Text>
                      </>
                    )
                  ) : selectedDay ? (
                    <>
                      <Text style={styles.heroOverline}>
                        {selectedDay.fullDateLabel.toUpperCase()}
                      </Text>
                      <View style={styles.heroValRow}>
                        <Text style={[styles.heroBigVal, { color: '#FF9F0A' }]}>
                          {selectedDay.totalKcal.toLocaleString()}
                        </Text>
                        <Text style={styles.heroUnit}>kcal</Text>
                      </View>
                      <Text style={styles.heroSub} numberOfLines={1}>
                        {isVi
                          ? `Đi bộ ${selectedDay.stepsKcal} kcal · Tập luyện ${selectedDay.workoutKcal} kcal (${selectedDay.workoutCount} buổi)`
                          : `Steps ${selectedDay.stepsKcal} kcal · Workouts ${selectedDay.workoutKcal} kcal (${selectedDay.workoutCount})`}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.heroOverline}>
                        {isVi ? 'TỔNG CALO ĐỐT TRONG THÁNG' : 'MONTHLY TOTAL BURNED'}
                      </Text>
                      <View style={styles.heroValRow}>
                        <Text style={[styles.heroBigVal, { color: '#FF9F0A' }]}>
                          {sheetMonthTotalKcal.toLocaleString()}
                        </Text>
                        <Text style={styles.heroUnit}>kcal</Text>
                      </View>
                      <Text style={styles.heroSub}>
                        {isVi
                          ? `Trung bình ${sheetMonthAvgKcal.toLocaleString()} kcal/ngày hoạt động`
                          : `Average ${sheetMonthAvgKcal.toLocaleString()} kcal/active day`}
                      </Text>
                    </>
                  )}
                </View>

                {/* Fixed-Height Chart Card (identical height on Day & Month!) */}
                <View style={styles.chartCard}>
                  {activeTab === 'day' ? (
                    <View style={{ height: CHART_PLOT_HEIGHT, justifyContent: 'space-between' }}>
                      {/* 2-hour active burn bar timeline */}
                      <View style={styles.dayBarsWrap}>
                        {hourlyBuckets.length > 0 ? (
                          hourlyBuckets.map((bucket, idx) => {
                            const kcal = computeActiveKcal(bucket.steps);
                            const hPct =
                              kcal > 0
                                ? Math.max(8, Math.min(100, (kcal / hourlyKcalMax) * 100))
                                : 4;
                            const isSelected = selectedIdx === idx;
                            return (
                              <TouchableOpacity
                                key={bucket.hourLabel}
                                activeOpacity={0.75}
                                onPress={() => {
                                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                  setSelectedIdx(isSelected ? null : idx);
                                }}
                                style={styles.barTouchCol}
                              >
                                <View style={styles.dayBarTrack}>
                                  <View
                                    style={[
                                      styles.barFill,
                                      {
                                        height: `${hPct}%`,
                                        backgroundColor: isSelected
                                          ? '#FFFFFF'
                                          : kcal > 0
                                            ? '#FF9F0A'
                                            : 'rgba(255, 255, 255, 0.08)',
                                      },
                                    ]}
                                  />
                                </View>
                                <Text style={styles.axisTickText}>
                                  {idx % 3 === 0 ? bucket.hourLabel : ''}
                                </Text>
                              </TouchableOpacity>
                            );
                          })
                        ) : (
                          <Text style={styles.emptyChartNote}>
                            {isVi
                              ? 'Biểu đồ đốt theo giờ khả dụng trên iPhone.'
                              : 'Hourly burn chart available on iPhone.'}
                          </Text>
                        )}
                      </View>

                      {/* Today's Workout Burn Breakdown Box */}
                      <View style={styles.todayWorkoutBox}>
                        <View style={styles.todayWorkoutHeader}>
                          <Dumbbell size={13} color="#FF6820" />
                          <Text style={styles.todayWorkoutTitle}>
                            {isVi
                              ? `Buổi tập hôm nay (${todayWorkoutCount})`
                              : `Workouts today (${todayWorkoutCount})`}
                          </Text>
                          <Text style={styles.todayWorkoutKcal}>
                            +{todayWorkoutKcal} kcal
                          </Text>
                        </View>
                        {todayWorkouts && todayWorkouts.sessions.length > 0 ? (
                          <Text style={styles.todayWorkoutSessions} numberOfLines={1}>
                            {todayWorkouts.sessions
                              .map((s) => `${s.name} (${s.durationMinutes}p · ${s.kcal} kcal)`)
                              .join(' · ')}
                          </Text>
                        ) : (
                          <Text style={styles.todayWorkoutSessions} numberOfLines={1}>
                            {isVi
                              ? 'Hoàn thành buổi tập hoặc cardio để cộng thêm calo đốt.'
                              : 'Complete a workout or cardio session to add burn.'}
                          </Text>
                        )}
                      </View>
                    </View>
                  ) : (
                    /* Monthly Stacked Daily Bar Chart (1..N) */
                    <View style={{ height: CHART_PLOT_HEIGHT, justifyContent: 'space-between' }}>
                      <View style={styles.monthLegendBar}>
                        <View style={styles.mixLegendItem}>
                          <View style={[styles.mixDot, { backgroundColor: '#38BDF8' }]} />
                          <Text style={styles.monthLegendText}>
                            {isVi ? 'Đi bộ' : 'Steps'}
                          </Text>
                        </View>
                        <View style={styles.mixLegendItem}>
                          <View style={[styles.mixDot, { backgroundColor: '#FF6820' }]} />
                          <Text style={styles.monthLegendText}>
                            {isVi ? 'Tập luyện' : 'Workouts'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.monthBarsRow}>
                        {liveSheetMonthDays.map((day, idx) => {
                          const totalH =
                            day.totalKcal > 0
                              ? Math.max(6, Math.min(156, (day.totalKcal / monthKcalMax) * 156))
                              : 3;
                          const workoutH =
                            day.totalKcal > 0 && day.workoutKcal > 0
                              ? Math.max(3, Math.round((day.workoutKcal / day.totalKcal) * totalH))
                              : 0;
                          const stepsH = Math.max(0, totalH - workoutH);
                          const isSelected = selectedIdx === idx;
                          const showLabel =
                            day.dayNum === 1 ||
                            day.dayNum % 5 === 0 ||
                            day.dayNum === liveSheetMonthDays.length;

                          return (
                            <TouchableOpacity
                              key={day.dateKey}
                              activeOpacity={0.75}
                              disabled={day.isFuture}
                              onPress={() => {
                                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                setSelectedIdx(isSelected ? null : idx);
                              }}
                              style={styles.monthBarCol}
                            >
                              <View style={styles.monthBarTrack}>
                                {day.isFuture ? (
                                  <View
                                    style={[
                                      styles.monthBarEmpty,
                                      { height: 3, backgroundColor: 'rgba(255,255,255,0.04)' },
                                    ]}
                                  />
                                ) : day.totalKcal <= 0 ? (
                                  <View style={[styles.monthBarEmpty, { height: 3 }]} />
                                ) : (
                                  <View
                                    style={[
                                      styles.monthStackedWrap,
                                      isSelected && styles.monthStackedSelected,
                                    ]}
                                  >
                                    {workoutH > 0 && (
                                      <View
                                        style={{
                                          width: '100%',
                                          height: workoutH,
                                          backgroundColor: isSelected ? '#FFFFFF' : '#FF6820',
                                        }}
                                      />
                                    )}
                                    {stepsH > 0 && (
                                      <View
                                        style={{
                                          width: '100%',
                                          height: stepsH,
                                          backgroundColor: isSelected ? '#E4E4E7' : '#38BDF8',
                                        }}
                                      />
                                    )}
                                  </View>
                                )}
                              </View>
                              <Text
                                style={[
                                  styles.monthAxisTick,
                                  day.isToday && { color: '#FFFFFF', fontWeight: '800' },
                                  isSelected && { color: '#FF9F0A', fontWeight: '800' },
                                ]}
                              >
                                {showLabel ? day.dayNum : ''}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <Text style={styles.chartHintFoot}>
                    {activeTab === 'day'
                      ? isVi
                        ? 'Chạm vào cột giờ để xem calo từ bước chân'
                        : 'Tap an hour block to inspect step burn'
                      : isVi
                        ? 'Chạm vào ngày bất kỳ để xem calo đi bộ & tập luyện'
                        : 'Tap any day to inspect steps & workout burn'}
                  </Text>
                </View>

                {/* Equal-Height 3-Column Stat Cards across BOTH tabs */}
                <View style={styles.highlightsRow}>
                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      {activeTab === 'day' ? (
                        <Footprints size={12} color="#38BDF8" />
                      ) : (
                        <Trophy size={12} color="#FF9F0A" />
                      )}
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {activeTab === 'day'
                          ? isVi
                            ? 'BƯỚC CHÂN'
                            : 'STEPS BURN'
                          : isVi
                            ? 'ĐỈNH THÁNG'
                            : 'PEAK DAY'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? `${todayStepsKcal.toLocaleString()} kcal`
                        : sheetMonthBestDay && sheetMonthBestDay.totalKcal > 0
                          ? `${sheetMonthBestDay.totalKcal.toLocaleString()} kcal`
                          : '--'}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? `${todayShareStepsPct}% tổng đốt`
                        : sheetMonthBestDay && sheetMonthBestDay.totalKcal > 0
                          ? sheetMonthBestDay.fullDateLabel
                          : isVi
                            ? 'Chưa có'
                            : 'No data'}
                    </Text>
                  </View>

                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      <Dumbbell size={12} color="#FF6820" />
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {isVi ? 'TẬP LUYỆN' : 'WORKOUTS'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? `${todayWorkoutKcal.toLocaleString()} kcal`
                        : `${sheetMonthWorkoutCount} ${isVi ? 'buổi' : 'sessions'}`}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? `${todayWorkoutCount} ${isVi ? 'buổi hôm nay' : 'today'}`
                        : `${Math.round((sheetMonthWorkoutMin / 60) * 10) / 10}h ${isVi ? 'tập luyện' : 'trained'}`}
                    </Text>
                  </View>

                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      <Zap size={12} color="#34C759" />
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {activeTab === 'day'
                          ? isVi
                            ? 'TB THÁNG'
                            : 'MONTH AVG'
                          : isVi
                            ? 'TB/NGÀY'
                            : 'DAILY AVG'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? `${monthDailyAvgKcal.toLocaleString()} kcal`
                        : `${sheetMonthAvgKcal.toLocaleString()} kcal`}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? todayTotalKcal >= monthDailyAvgKcal
                          ? isVi
                            ? 'Vượt TB tháng'
                            : 'Above avg'
                          : isVi
                            ? 'Dưới TB tháng'
                            : 'Below avg'
                        : `${sheetMonthNonFuture.filter((d) => d.totalKcal > 0).length} ${isVi ? 'ngày có log' : 'active days'}`}
                    </Text>
                  </View>
                </View>
              </Animated.View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111111',
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
    padding: 18,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flameBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 104, 32, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveTag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 104, 32, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 104, 32, 0.35)',
  },
  liveTagText: {
    color: '#FF9F0A',
    fontSize: 10,
    fontWeight: '800',
  },
  dualTileRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  summaryTile: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 12,
  },
  tileOverline: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  tileValRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 4,
  },
  tileBigVal: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  tileUnit: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '700',
  },
  tileBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  miniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniTagText: {
    color: '#D4D4D8',
    fontSize: 11.5,
    fontWeight: '700',
  },
  tileSubText: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '600',
  },
  mixContainer: {
    gap: 7,
  },
  mixBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  mixBarSteps: {
    height: '100%',
    backgroundColor: '#38BDF8',
    borderRadius: 3,
  },
  mixBarWorkout: {
    height: '100%',
    backgroundColor: '#FF6820',
    borderRadius: 3,
  },
  mixLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mixLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  mixDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  mixLegendText: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '600',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDim: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  sheetContainer: {
    backgroundColor: '#111216',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    height: SHEET_HEIGHT,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetDragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sheetTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sheetCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentContainer: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  segmentSlidingPill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    backgroundColor: '#FFFFFF',
    borderRadius: 9.5,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9.5,
    alignItems: 'center',
    zIndex: 1,
  },
  segmentText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#050506',
    fontWeight: '800',
  },
  periodNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    height: 32,
  },
  periodNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodNavTitle: {
    color: '#E4E4E7',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  heroBlock: {
    height: 76,
    justifyContent: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  heroOverline: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroValRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  heroBigVal: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  heroUnit: {
    color: '#A1A1AA',
    fontSize: 14,
    fontWeight: '700',
  },
  heroSub: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  chartCard: {
    height: CHART_CARD_HEIGHT,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  dayBarsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 158,
  },
  barTouchCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  dayBarTrack: {
    width: 12,
    height: 136,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  axisTickText: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 5,
    height: 14,
  },
  emptyChartNote: {
    flex: 1,
    color: '#71717A',
    fontSize: 12.5,
    textAlign: 'center',
    alignSelf: 'center',
  },
  todayWorkoutBox: {
    backgroundColor: 'rgba(255, 104, 32, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 104, 32, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  todayWorkoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayWorkoutTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  todayWorkoutKcal: {
    color: '#FF9F0A',
    fontSize: 12.5,
    fontWeight: '800',
  },
  todayWorkoutSessions: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '500',
  },
  monthLegendBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 14,
  },
  monthLegendText: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '600',
  },
  monthBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 186,
    gap: 2,
  },
  monthBarCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  monthBarTrack: {
    width: '100%',
    height: 160,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  monthBarEmpty: {
    width: '72%',
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  monthStackedWrap: {
    width: '78%',
    borderRadius: 3,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  monthStackedSelected: {
    width: '92%',
  },
  monthAxisTick: {
    color: '#71717A',
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 5,
    height: 14,
  },
  chartHintFoot: {
    color: '#636366',
    fontSize: 11,
    textAlign: 'center',
  },
  highlightsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  highlightTile: {
    flex: 1,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  highlightHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  highlightLabel: {
    flexShrink: 1,
    color: '#8E8E93',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  highlightVal: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  highlightSub: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
  },
});
