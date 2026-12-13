import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import SegmentedControl from './SegmentedControl';
import {
  Footprints,
  Flame,
  MapPin,
  ChevronRight,
  ChevronLeft,
  X,
  Check,
  Trophy,
  Award,
} from 'lucide-react-native';
import CoreCard from './CoreCard';
import type {
  DailyStepDay,
  DailyStepsStatus,
  PeriodStepEntry,
  HourlyStepBucket,
} from '@/hooks/useDailySteps';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const CUBIC_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const CUBIC_IN = Easing.bezier(0.32, 0, 0.67, 0);
const SHEET_HEIGHT = Math.min(SCREEN_HEIGHT * 0.86, 685);
const CHART_CARD_HEIGHT = 312;
const CHART_PLOT_HEIGHT = 256;
const CALENDAR_CELL_HEIGHT = 38;

type PeriodTab = 'day' | 'week' | 'month';
const TAB_ORDER: PeriodTab[] = ['day', 'week', 'month'];

export interface DailyStepsCardProps {
  steps: number;
  goal: number;
  progress: number;
  distanceKm: number;
  activeKcal: number;
  status: DailyStepsStatus;
  weeklySteps: DailyStepDay[];
  isRefreshing: boolean;
  onRequestPermission: () => void;
  onRefresh: () => void;
  onUpdateGoal?: (newGoal: number) => void;
  getWeekSeries: (
    weekOffset: number
  ) => Promise<{ rangeLabel: string; days: PeriodStepEntry[] }>;
  getMonthSeries: (
    monthOffset: number
  ) => Promise<{ monthLabel: string; days: PeriodStepEntry[] }>;
  getTodayHourlySeries: () => Promise<HourlyStepBucket[]>;
  computeDistanceKm: (steps: number) => number;
  computeActiveKcal: (steps: number) => number;
  language?: 'vi' | 'en';
}

function DailyStepsCard({
  steps,
  goal,
  progress,
  distanceKm,
  activeKcal,
  status,
  onRequestPermission,
  onRefresh,
  getWeekSeries,
  getMonthSeries,
  getTodayHourlySeries,
  computeDistanceKm,
  computeActiveKcal,
  language = 'vi',
}: DailyStepsCardProps) {
  const [sheetVisible, setSheetVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<PeriodTab>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);

  const [periodLabel, setPeriodLabel] = useState('');
  const [periodDays, setPeriodDays] = useState<PeriodStepEntry[]>([]);
  const [hourlyBuckets, setHourlyBuckets] = useState<HourlyStepBucket[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [segmentWidth, setSegmentWidth] = useState(0);

  // 60fps GPU-only shared values (fixed height sheet + opacity-only crossfade)
  const backdropOpacity = useSharedValue(0);
  const sheetTranslateY = useSharedValue(SCREEN_HEIGHT);
  const pillTranslateX = useSharedValue(0);
  const contentOpacity = useSharedValue(1);
  const seriesCacheRef = React.useRef<{
    day?: { label: string; buckets: HourlyStepBucket[] };
    week: Record<number, { label: string; days: PeriodStepEntry[] }>;
    month: Record<number, { label: string; days: PeriodStepEntry[] }>;
  }>({ week: {}, month: {} });

  const isVi = language === 'vi';
  const goalReached = steps >= goal;
  const accentColor = goalReached ? '#34C759' : '#38BDF8';
  const percentText = `${Math.round(progress * 100)}%`;

  // Compact outer card ring geometry
  const ringSize = 62;
  const strokeWidth = 6;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  const tabSlotWidth = segmentWidth > 6 ? (segmentWidth - 6) / 3 : 0;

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
        if (finished) {
          runOnJS(setSheetVisible)(false);
        }
      }
    );
  }, [backdropOpacity, sheetTranslateY]);

  const prevTabRef = React.useRef<PeriodTab>(activeTab);

  // Animate segmented pill (transform only) & tab content transition (opacity + translateY)
  useEffect(() => {
    const idx = TAB_ORDER.indexOf(activeTab);
    const tabChanged = prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;

    if (tabSlotWidth > 0) {
      if (tabChanged) {
        pillTranslateX.value = withTiming(idx * tabSlotWidth, {
          duration: 240,
          easing: CUBIC_OUT,
        });
      } else {
        pillTranslateX.value = idx * tabSlotWidth;
      }
    }

    if (tabChanged) {
      contentOpacity.value = 0.35;
      contentOpacity.value = withTiming(1, { duration: 170, easing: CUBIC_OUT });
    }
  }, [activeTab, tabSlotWidth, pillTranslateX, contentOpacity]);

  const loadTabSeries = useCallback(async () => {
    if (!sheetVisible) return;
    setSelectedIdx(null);
    if (activeTab === 'day') {
      const now = new Date();
      const label = isVi
        ? `Hôm nay · ${now.getDate()} Th${now.getMonth() + 1}`
        : now.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          });
      if (seriesCacheRef.current.day) {
        setPeriodLabel(seriesCacheRef.current.day.label);
        setHourlyBuckets(seriesCacheRef.current.day.buckets);
      } else {
        setPeriodLabel(label);
      }
      const buckets = await getTodayHourlySeries();
      seriesCacheRef.current.day = { label, buckets };
      setHourlyBuckets(buckets);
    } else if (activeTab === 'week') {
      const cached = seriesCacheRef.current.week[weekOffset];
      if (cached) {
        setPeriodLabel(cached.label);
        setPeriodDays(cached.days);
      }
      const res = await getWeekSeries(weekOffset);
      const label =
        weekOffset === 0
          ? isVi
            ? `Tuần này (${res.rangeLabel})`
            : `This Week (${res.rangeLabel})`
          : res.rangeLabel;
      seriesCacheRef.current.week[weekOffset] = { label, days: res.days };
      setPeriodLabel(label);
      setPeriodDays(res.days);
    } else {
      const cached = seriesCacheRef.current.month[monthOffset];
      if (cached) {
        setPeriodLabel(cached.label);
        setPeriodDays(cached.days);
      }
      const res = await getMonthSeries(monthOffset);
      seriesCacheRef.current.month[monthOffset] = { label: res.monthLabel, days: res.days };
      setPeriodLabel(res.monthLabel);
      setPeriodDays(res.days);
    }
  }, [
    sheetVisible,
    activeTab,
    weekOffset,
    monthOffset,
    getWeekSeries,
    getMonthSeries,
    getTodayHourlySeries,
    isVi,
  ]);

  useEffect(() => {
    if (sheetVisible) {
      loadTabSeries();
    }
  }, [sheetVisible, loadTabSeries]);

  const livePeriodDays = useMemo(
    () =>
      periodDays.map((d) =>
        d.isToday ? { ...d, steps: Math.max(d.steps, steps), goal } : d
      ),
    [periodDays, steps, goal]
  );

  // Build Monday-Sunday aligned calendar grid for Month tab
  const monthCalendarCells = useMemo(() => {
    if (activeTab !== 'month' || livePeriodDays.length === 0) return [];
    const firstParts = livePeriodDays[0].dateKey.split('-').map(Number);
    const year = firstParts[0];
    const monthIndex = firstParts[1] - 1;
    const firstDate = new Date(year, monthIndex, 1);
    const startOffset = (firstDate.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const prevMonthLastDate = new Date(year, monthIndex, 0).getDate();

    type CalendarCell =
      | { kind: 'pad'; dayNum: number; key: string }
      | { kind: 'day'; entry: PeriodStepEntry; idx: number; dayNum: number; key: string };

    const cells: CalendarCell[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const dNum = prevMonthLastDate - i;
      cells.push({ kind: 'pad', dayNum: dNum, key: `prev-${dNum}` });
    }

    livePeriodDays.forEach((entry, idx) => {
      const dayNum = parseInt(entry.dateKey.split('-')[2], 10) || idx + 1;
      cells.push({ kind: 'day', entry, idx, dayNum, key: entry.dateKey });
    });

    // Always pad to exactly 42 cells (6 rows x 7 columns) so month height never jumps
    const trailingCount = Math.max(0, 42 - cells.length);
    for (let i = 1; i <= trailingCount; i++) {
      cells.push({ kind: 'pad', dayNum: i, key: `next-${i}` });
    }

    return cells;
  }, [activeTab, livePeriodDays]);

  const handleCardPress = () => {
    if (status === 'ready') {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      openSheet();
      onRefresh();
    } else if (status === 'can_ask' || status === 'denied') {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      onRequestPermission();
    }
  };

  const handleSwitchTab = (tab: PeriodTab) => {
    if (tab === activeTab) return;
    setSelectedIdx(null);
    setActiveTab(tab);
  };

  // Period statistics (Week / Month)
  const nonFutureDays = livePeriodDays.filter((d) => !d.isFuture);
  const activeLoggedDays = nonFutureDays.filter((d) => d.steps > 0);
  const totalPeriodSteps = nonFutureDays.reduce((sum, d) => sum + d.steps, 0);
  const divisor = activeLoggedDays.length > 0 ? activeLoggedDays.length : Math.max(1, nonFutureDays.length);
  const avgPeriodSteps = Math.round(totalPeriodSteps / divisor);
  const goalMetDays = nonFutureDays.filter((d) => d.steps >= goal).length;

  const bestDay = livePeriodDays.reduce<PeriodStepEntry | null>((best, curr) => {
    if (!best || curr.steps > best.steps) return curr;
    return best;
  }, null);

  const bestHour = hourlyBuckets.reduce<HourlyStepBucket | null>((best, curr) => {
    if (!best || curr.steps > best.steps) return curr;
    return best;
  }, null);

  const selectedDay =
    activeTab !== 'day' && selectedIdx !== null ? livePeriodDays[selectedIdx] || null : null;
  const selectedHour =
    activeTab === 'day' && selectedIdx !== null ? hourlyBuckets[selectedIdx] || null : null;

  // Chart scaling for Day & Week bars inside fixed CHART_PLOT_HEIGHT (256px)
  const DAY_BAR_TRACK_HEIGHT = 220;
  const WEEK_BAR_TRACK_HEIGHT = 212;
  const chartMax =
    activeTab === 'day'
      ? Math.max(500, ...hourlyBuckets.map((b) => b.steps))
      : Math.max(goal * 1.15, ...livePeriodDays.map((d) => d.steps), 2000);
  const goalLineBottom = Math.min(
    WEEK_BAR_TRACK_HEIGHT - 4,
    (goal / chartMax) * WEEK_BAR_TRACK_HEIGHT
  );

  const canGoNext =
    (activeTab === 'week' && weekOffset < 0) ||
    (activeTab === 'month' && monthOffset < 0);

  // Mini SVG Ring constants for Month calendar
  const calRingSize = 34;
  const calStroke = 2.6;
  const calRadius = (calRingSize - calStroke) / 2;
  const calCircumference = 2 * Math.PI * calRadius;

  return (
    <>
      <CoreCard style={styles.card} onPress={handleCardPress}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <View style={[styles.iconBadge, { backgroundColor: `${accentColor}1A` }]}>
              <Footprints size={15} color={accentColor} />
            </View>
            <Text style={styles.headerTitle}>
              {isVi ? 'BƯỚC CHÂN HÔM NAY' : 'DAILY STEPS'}
            </Text>
          </View>

          {status === 'ready' ? (
            <View style={styles.headerRight}>
              <View
                style={[
                  styles.percentPill,
                  {
                    backgroundColor: `${accentColor}1A`,
                    borderColor: `${accentColor}40`,
                  },
                ]}
              >
                <Text style={[styles.percentText, { color: accentColor }]}>
                  {percentText}
                </Text>
              </View>
              <ChevronRight size={15} color="#71717A" />
            </View>
          ) : null}
        </View>

        {status === 'loading' ? (
          <View style={styles.stateRow}>
            <ActivityIndicator size="small" color="#38BDF8" />
            <Text style={styles.stateMutedText}>
              {isVi ? 'Đang đọc cảm biến bước chân...' : 'Reading step sensor...'}
            </Text>
          </View>
        ) : status === 'ready' ? (
          <View style={styles.readyRow}>
            <View style={styles.ringWrap}>
              <Svg width={ringSize} height={ringSize}>
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                <Circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  stroke={accentColor}
                  strokeWidth={strokeWidth}
                  fill="none"
                  strokeDasharray={`${circumference} ${circumference}`}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                />
              </Svg>
              <View style={styles.ringCenterIcon}>
                {goalReached ? (
                  <Check size={18} color="#34C759" strokeWidth={3} />
                ) : (
                  <Footprints size={17} color="#E4E4E7" />
                )}
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.stepsValueRow}>
                <Text style={styles.stepsValue}>{steps.toLocaleString()}</Text>
                <Text style={styles.stepsGoalText}>
                  {' '}
                  / {goal.toLocaleString()} {isVi ? 'bước' : 'steps'}
                </Text>
              </View>

              <View style={styles.subMetricsRow}>
                <View style={styles.subMetricItem}>
                  <MapPin size={12} color="#38BDF8" />
                  <Text style={styles.subMetricText}>{distanceKm.toFixed(2)} km</Text>
                </View>
                <View style={styles.subMetricDot} />
                <View style={styles.subMetricItem}>
                  <Flame size={12} color="#FF9F0A" />
                  <Text style={styles.subMetricText}>~{activeKcal} kcal</Text>
                </View>
              </View>
            </View>
          </View>
        ) : status === 'can_ask' || status === 'denied' ? (
          <View style={styles.permissionContainer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.permissionTitle}>
                {isVi
                  ? 'Theo dõi bước chân từ iPhone'
                  : 'Track daily steps from iPhone'}
              </Text>
              <Text style={styles.permissionDesc}>
                {status === 'denied'
                  ? isVi
                    ? 'Quyền Chuyển động & Thể chất đang tắt. Bật trong Cài đặt để tự động đếm bước.'
                    : 'Motion & Fitness permission is off. Enable it in Settings to count steps.'
                  : isVi
                    ? 'Dùng cảm biến Core Motion — tự đếm cả ngày mà không cần mở app.'
                    : 'Uses iPhone Core Motion sensor — counts automatically in the background.'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.permissionBtn}
              onPress={onRequestPermission}
              activeOpacity={0.85}
            >
              <Text style={styles.permissionBtnText}>
                {status === 'denied'
                  ? isVi
                    ? 'Cài đặt'
                    : 'Settings'
                  : isVi
                    ? 'Kết nối'
                    : 'Enable'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.stateRow}>
            <Text style={styles.stateMutedText}>
              {isVi
                ? 'Thiết bị hiện tại chưa hỗ trợ cảm biến bước chân.'
                : 'Step counter sensor is unavailable on this device.'}
            </Text>
          </View>
        )}
      </CoreCard>

      {/* Bottom Sheet Modal (60fps GPU-only backdrop + translateY sheet) */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeSheet}
      >
        <View style={styles.sheetOverlay}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.backdropDim, animatedBackdropStyle]}
          />
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} />

          <Animated.View style={[styles.sheetContainer, animatedSheetStyle]}>
            {/* Clean Header (No Reload Icon, No Subtitle) */}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {isVi ? 'Bước Chân' : 'Steps'}
              </Text>
              <TouchableOpacity
                onPress={closeSheet}
                style={styles.sheetCloseBtn}
                activeOpacity={0.7}
              >
                <X size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Unified 60fps Sliding Pill Segmented Control */}
            <SegmentedControl
              style={{ marginBottom: 14 }}
              value={activeTab}
              onChange={handleSwitchTab}
              options={[
                { id: 'day', label: isVi ? 'Ngày' : 'Day' },
                { id: 'week', label: isVi ? 'Tuần' : 'Week' },
                { id: 'month', label: isVi ? 'Tháng' : 'Month' },
              ]}
            />

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 14 }}
            >
              <Animated.View style={animatedTabContentStyle}>
                {/* Period Navigator Bar */}
                <View style={styles.periodNavRow}>
                  {activeTab !== 'day' ? (
                    <TouchableOpacity
                      onPress={() => {
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        if (activeTab === 'week') setWeekOffset((p) => p - 1);
                        if (activeTab === 'month') setMonthOffset((p) => p - 1);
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
                    {periodLabel}
                  </Text>

                  {activeTab !== 'day' ? (
                    <TouchableOpacity
                      disabled={!canGoNext}
                      onPress={() => {
                        if (!canGoNext) return;
                        if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                        if (activeTab === 'week') setWeekOffset((p) => Math.min(0, p + 1));
                        if (activeTab === 'month') setMonthOffset((p) => Math.min(0, p + 1));
                      }}
                      style={[styles.periodNavBtn, !canGoNext && { opacity: 0.28 }]}
                      activeOpacity={0.75}
                    >
                      <ChevronRight size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                  ) : (
                    <View style={{ width: 32 }} />
                  )}
                </View>

                {/* Dynamic Hero Summary */}
                <View style={styles.healthSummaryBlock}>
                  {selectedDay ? (
                    <>
                      <Text style={styles.healthSummaryOverline}>
                        {selectedDay.fullDateLabel.toUpperCase()}
                      </Text>
                      <View style={styles.healthSummaryValRow}>
                        <Text
                          style={[
                            styles.healthSummaryBigVal,
                            selectedDay.steps >= goal && { color: '#34C759' },
                          ]}
                        >
                          {selectedDay.steps.toLocaleString()}
                        </Text>
                        <Text style={styles.healthSummaryUnit}>
                          {isVi ? 'bước' : 'steps'}
                        </Text>
                      </View>
                      <Text style={styles.healthSummarySub}>
                        {computeDistanceKm(selectedDay.steps).toFixed(2)} km · ~
                        {computeActiveKcal(selectedDay.steps)} kcal
                        {selectedDay.steps >= goal
                          ? isVi
                            ? ' · Đạt mục tiêu'
                            : ' · Goal reached'
                          : ''}
                      </Text>
                    </>
                  ) : selectedHour ? (
                    <>
                      <Text style={styles.healthSummaryOverline}>{selectedHour.rangeLabel}</Text>
                      <View style={styles.healthSummaryValRow}>
                        <Text style={styles.healthSummaryBigVal}>
                          {selectedHour.steps.toLocaleString()}
                        </Text>
                        <Text style={styles.healthSummaryUnit}>
                          {isVi ? 'bước' : 'steps'}
                        </Text>
                      </View>
                      <Text style={styles.healthSummarySub}>
                        {computeDistanceKm(selectedHour.steps).toFixed(2)} km · ~
                        {computeActiveKcal(selectedHour.steps)} kcal
                      </Text>
                    </>
                  ) : activeTab === 'day' ? (
                    <>
                      <Text style={styles.healthSummaryOverline}>
                        {isVi ? 'TỔNG HÔM NAY' : 'TOTAL TODAY'}
                      </Text>
                      <View style={styles.healthSummaryValRow}>
                        <Text style={[styles.healthSummaryBigVal, goalReached && { color: '#34C759' }]}>
                          {steps.toLocaleString()}
                        </Text>
                        <Text style={styles.healthSummaryUnit}>
                          {isVi ? 'bước' : 'steps'}
                        </Text>
                      </View>
                      <Text style={styles.healthSummarySub}>
                        {distanceKm.toFixed(2)} km · ~{activeKcal} kcal · {percentText}{' '}
                        {isVi ? 'mục tiêu' : 'of goal'}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.healthSummaryOverline}>
                        {isVi ? 'TRUNG BÌNH MỖI NGÀY' : 'DAILY AVERAGE'}
                      </Text>
                      <View style={styles.healthSummaryValRow}>
                        <Text style={styles.healthSummaryBigVal}>
                          {avgPeriodSteps.toLocaleString()}
                        </Text>
                        <Text style={styles.healthSummaryUnit}>
                          {isVi ? 'bước/ngày' : 'steps/day'}
                        </Text>
                      </View>
                      <Text style={styles.healthSummarySub}>
                        {isVi
                          ? `Tổng ${totalPeriodSteps.toLocaleString()} bước · Mục tiêu ${goal.toLocaleString()}`
                          : `Total ${totalPeriodSteps.toLocaleString()} steps · Goal ${goal.toLocaleString()}`}
                      </Text>
                    </>
                  )}
                </View>

                {/* Tab Content Visualization (Uniform fixed height across Day / Week / Month) */}
                <View style={styles.chartCard}>
                  {activeTab === 'day' ? (
                    hourlyBuckets.length > 0 ? (
                      <>
                        <View style={[styles.chartPlotArea, { height: CHART_PLOT_HEIGHT }]}>
                          <View style={styles.barsContainer}>
                            {hourlyBuckets.map((bucket, idx) => {
                              const hPct =
                                bucket.steps > 0
                                  ? Math.max(6, Math.min(100, (bucket.steps / chartMax) * 100))
                                  : 3;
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
                                  <View style={[styles.barTrackThin, { height: DAY_BAR_TRACK_HEIGHT }]}>
                                    <View
                                      style={[
                                        styles.barFill,
                                        {
                                          height: `${hPct}%`,
                                          backgroundColor: isSelected
                                            ? '#FFFFFF'
                                            : bucket.steps > 0
                                              ? '#38BDF8'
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
                            })}
                          </View>
                        </View>
                        <Text style={styles.chartHintFoot}>
                          {isVi ? 'Chạm vào từng cột giờ để xem chi tiết' : 'Tap any time block to inspect'}
                        </Text>
                      </>
                    ) : (
                      <View style={[styles.chartPlotArea, { height: CHART_PLOT_HEIGHT, justifyContent: 'center' }]}>
                        <Text style={styles.emptyChartNote}>
                          {isVi
                            ? 'Biểu đồ theo giờ khả dụng trên iPhone (Core Motion).'
                            : 'Hourly breakdown is available on iPhone Core Motion.'}
                        </Text>
                      </View>
                    )
                  ) : activeTab === 'week' ? (
                    <>
                      <View style={[styles.chartPlotArea, { height: CHART_PLOT_HEIGHT }]}>
                        <View
                          pointerEvents="none"
                          style={[styles.goalThresholdRow, { bottom: 21 + goalLineBottom }]}
                        >
                          <View style={styles.goalDashedLine} />
                          <View style={styles.goalThresholdBadge}>
                            <Text style={styles.goalThresholdText}>
                              {(goal / 1000).toFixed(goal % 1000 === 0 ? 0 : 1)}k
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.barsContainer, { gap: 10 }]}>
                          {livePeriodDays.map((day, idx) => {
                            const hPx =
                              day.steps > 0
                                ? Math.max(
                                    6,
                                    Math.min(WEEK_BAR_TRACK_HEIGHT, (day.steps / chartMax) * WEEK_BAR_TRACK_HEIGHT)
                                  )
                                : 4;
                            const isSelected = selectedIdx === idx;
                            const metGoal = day.steps >= goal;
                            const barColor = day.isFuture
                              ? 'rgba(255, 255, 255, 0.05)'
                              : isSelected
                                ? '#FFFFFF'
                                : metGoal
                                  ? '#34C759'
                                  : day.steps > 0
                                    ? '#38BDF8'
                                    : 'rgba(255, 255, 255, 0.1)';

                            const compactLabel =
                              day.steps >= 1000
                                ? `${(day.steps / 1000).toFixed(1)}k`
                                : day.steps > 0
                                  ? `${day.steps}`
                                  : '';

                            return (
                              <TouchableOpacity
                                key={day.dateKey}
                                activeOpacity={0.75}
                                disabled={day.isFuture}
                                onPress={() => {
                                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                  setSelectedIdx(isSelected ? null : idx);
                                }}
                                style={styles.barTouchCol}
                              >
                                <Text
                                  style={[
                                    styles.barTopVal,
                                    isSelected && { color: '#FFFFFF', fontWeight: '800' },
                                  ]}
                                >
                                  {day.isFuture ? '' : compactLabel}
                                </Text>

                                <View style={[styles.barTrackWide, { height: WEEK_BAR_TRACK_HEIGHT }]}>
                                  <View
                                    style={[
                                      styles.barFill,
                                      {
                                        height: Math.min(WEEK_BAR_TRACK_HEIGHT, hPx),
                                        backgroundColor: barColor,
                                      },
                                    ]}
                                  />
                                </View>

                                <Text
                                  style={[
                                    styles.axisTickText,
                                    day.isToday && { color: '#FFFFFF', fontWeight: '800' },
                                    isSelected && { color: '#38BDF8', fontWeight: '800' },
                                  ]}
                                >
                                  {day.shortLabel}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                      <Text style={styles.chartHintFoot}>
                        {isVi
                          ? 'Chạm vào cột bất kỳ để xem chi tiết ngày'
                          : 'Tap any bar to view daily details'}
                      </Text>
                    </>
                  ) : (
                    /* Month Tab: Fixed 6-row Calendar Grid matching CHART_PLOT_HEIGHT */
                    <>
                      <View style={{ height: CHART_PLOT_HEIGHT, justifyContent: 'space-between' }}>
                        <View style={styles.calendarWeekdaysRow}>
                          {(isVi
                            ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
                            : ['M', 'T', 'W', 'T', 'F', 'S', 'S']
                          ).map((wd, i) => (
                            <Text key={`${wd}-${i}`} style={styles.calendarWeekdayLabel}>
                              {wd}
                            </Text>
                          ))}
                        </View>

                        <View style={styles.calendarGrid}>
                          {monthCalendarCells.map((cell) => {
                            if (cell.kind === 'pad') {
                              return (
                                <View key={cell.key} style={styles.calendarDayCell}>
                                  <View style={styles.calendarPadCircle}>
                                    <Text style={styles.calendarPadNum}>{cell.dayNum}</Text>
                                  </View>
                                </View>
                              );
                            }

                            const { entry, idx, dayNum } = cell;
                            const pct = entry.isFuture ? 0 : Math.min(1, goal > 0 ? entry.steps / goal : 0);
                            const metGoal = !entry.isFuture && entry.steps >= goal;
                            const isSelected = selectedIdx === idx;
                            const ringColor = metGoal
                              ? '#34C759'
                              : entry.steps > 0
                                ? '#38BDF8'
                                : 'transparent';
                            const dashOffset = calCircumference * (1 - pct);

                            return (
                              <TouchableOpacity
                                key={cell.key}
                                activeOpacity={0.75}
                                disabled={entry.isFuture}
                                onPress={() => {
                                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                  setSelectedIdx(isSelected ? null : idx);
                                }}
                                style={styles.calendarDayCell}
                              >
                                <View style={styles.calendarRingWrap}>
                                  <Svg width={calRingSize + 8} height={calRingSize + 8}>
                                    {entry.isToday && !isSelected && (
                                      <Defs>
                                        <RadialGradient id="stepsTodayGlow" cx="50%" cy="50%" r="50%">
                                          <Stop
                                            offset="0%"
                                            stopColor={metGoal ? '#34C759' : '#38BDF8'}
                                            stopOpacity="0.42"
                                          />
                                          <Stop
                                            offset="68%"
                                            stopColor={metGoal ? '#34C759' : '#38BDF8'}
                                            stopOpacity="0.14"
                                          />
                                          <Stop
                                            offset="100%"
                                            stopColor={metGoal ? '#34C759' : '#38BDF8'}
                                            stopOpacity="0"
                                          />
                                        </RadialGradient>
                                      </Defs>
                                    )}
                                    {entry.isToday && !isSelected && (
                                      <Circle
                                        cx={(calRingSize + 8) / 2}
                                        cy={(calRingSize + 8) / 2}
                                        r={(calRingSize + 8) / 2}
                                        fill="url(#stepsTodayGlow)"
                                      />
                                    )}
                                    <Circle
                                      cx={(calRingSize + 8) / 2}
                                      cy={(calRingSize + 8) / 2}
                                      r={calRadius}
                                      stroke={
                                        entry.isFuture
                                          ? 'rgba(255, 255, 255, 0.04)'
                                          : entry.isToday && !isSelected
                                            ? 'rgba(255, 255, 255, 0.36)'
                                            : 'rgba(255, 255, 255, 0.1)'
                                      }
                                      strokeWidth={calStroke}
                                      fill={
                                        isSelected
                                          ? '#FFFFFF'
                                          : entry.isToday
                                            ? metGoal
                                              ? 'rgba(52, 199, 89, 0.18)'
                                              : 'rgba(56, 189, 248, 0.14)'
                                            : metGoal
                                              ? 'rgba(52, 199, 89, 0.12)'
                                              : 'transparent'
                                      }
                                    />
                                    {pct > 0 && !isSelected && (
                                      <Circle
                                        cx={(calRingSize + 8) / 2}
                                        cy={(calRingSize + 8) / 2}
                                        r={calRadius}
                                        stroke={ringColor}
                                        strokeWidth={calStroke}
                                        fill="none"
                                        strokeDasharray={`${calCircumference} ${calCircumference}`}
                                        strokeDashoffset={dashOffset}
                                        strokeLinecap="round"
                                        transform={`rotate(-90 ${(calRingSize + 8) / 2} ${(calRingSize + 8) / 2})`}
                                      />
                                    )}
                                  </Svg>
                                  <View style={styles.calendarNumCenter}>
                                    <Text
                                      style={[
                                        styles.calendarDayNum,
                                        entry.isFuture && styles.calendarDayNumFuture,
                                        entry.isToday && !isSelected && styles.calendarDayNumToday,
                                        metGoal && !isSelected && !entry.isToday && styles.calendarDayNumDone,
                                        isSelected && styles.calendarDayNumSelected,
                                      ]}
                                    >
                                      {dayNum}
                                    </Text>
                                  </View>
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>

                      <Text style={styles.chartHintFoot}>
                        {isVi
                          ? 'Chạm vào ngày bất kỳ để xem số bước chi tiết'
                          : 'Tap any day to inspect step details'}
                      </Text>
                    </>
                  )}
                </View>

                {/* Equal-Height 3-Column Stat Cards across ALL 3 tabs (Zero layout jump!) */}
                <View style={styles.highlightsRow}>
                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      <Trophy size={12} color="#FF9F0A" />
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {activeTab === 'day'
                          ? isVi
                            ? 'GIỜ ĐỈNH'
                            : 'PEAK HOUR'
                          : isVi
                            ? 'CAO NHẤT'
                            : 'BEST'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? bestHour && bestHour.steps > 0
                          ? bestHour.steps.toLocaleString()
                          : '--'
                        : bestDay && bestDay.steps > 0
                          ? bestDay.steps.toLocaleString()
                          : '--'}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? bestHour && bestHour.steps > 0
                          ? bestHour.rangeLabel
                          : isVi
                            ? 'Chưa có'
                            : 'No data'
                        : bestDay && bestDay.steps > 0
                          ? bestDay.fullDateLabel
                          : isVi
                            ? 'Chưa có'
                            : 'No data'}
                    </Text>
                  </View>

                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      <Award size={12} color="#34C759" />
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {isVi ? 'MỤC TIÊU' : 'GOAL'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? percentText
                        : `${goalMetDays}/${nonFutureDays.length}`}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? goalReached
                          ? isVi
                            ? 'Đã đạt hôm nay'
                            : 'Goal reached'
                          : isVi
                            ? `Còn ${(goal - steps).toLocaleString()}`
                            : `${(goal - steps).toLocaleString()} left`
                        : isVi
                          ? 'ngày đạt'
                          : 'days hit'}
                    </Text>
                  </View>

                  <View style={styles.highlightTile}>
                    <View style={styles.highlightHead}>
                      <Flame size={12} color="#FF6820" />
                      <Text
                        style={styles.highlightLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {isVi ? 'CALO ĐỐT' : 'BURNED'}
                      </Text>
                    </View>
                    <Text
                      style={styles.highlightVal}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {activeTab === 'day'
                        ? `${activeKcal.toLocaleString()} kcal`
                        : `${computeActiveKcal(totalPeriodSteps).toLocaleString()} kcal`}
                    </Text>
                    <Text style={styles.highlightSub} numberOfLines={1}>
                      {activeTab === 'day'
                        ? `${distanceKm.toFixed(2)} km`
                        : `${computeDistanceKm(totalPeriodSteps).toFixed(1)} km`}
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
    backgroundColor: '#111216',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: 18,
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
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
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
  percentPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  percentText: {
    fontSize: 11,
    fontWeight: '800',
  },
  readyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  ringWrap: {
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenterIcon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepsValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
  },
  stepsValue: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  stepsGoalText: {
    color: '#71717A',
    fontSize: 13,
    fontWeight: '600',
  },
  subMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  subMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subMetricDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  subMetricText: {
    color: '#D4D4D8',
    fontSize: 12.5,
    fontWeight: '600',
  },
  tapHintText: {
    color: '#71717A',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 6,
  },
  permissionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  permissionTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    marginBottom: 3,
  },
  permissionDesc: {
    color: '#8E8E93',
    fontSize: 12,
    lineHeight: 17,
  },
  permissionBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  permissionBtnText: {
    color: '#050506',
    fontSize: 12.5,
    fontWeight: '800',
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  stateMutedText: {
    color: '#71717A',
    fontSize: 12.5,
    fontWeight: '500',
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
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    height: SHEET_HEIGHT,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetDragHandleArea: {
    paddingTop: 6,
    paddingBottom: 12,
    alignItems: 'center',
  },
  sheetDragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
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
  healthSummaryBlock: {
    height: 76,
    justifyContent: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  healthSummaryOverline: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  healthSummaryValRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  healthSummaryBigVal: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  healthSummaryUnit: {
    color: '#A1A1AA',
    fontSize: 14,
    fontWeight: '700',
  },
  healthSummarySub: {
    color: '#8E8E93',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  chartCard: {
    height: CHART_CARD_HEIGHT,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderCurve: 'continuous',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  chartPlotArea: {
    position: 'relative',
    justifyContent: 'flex-end',
  },
  goalThresholdRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  goalDashedLine: {
    flex: 1,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(52, 199, 89, 0.45)',
  },
  goalThresholdBadge: {
    marginLeft: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    backgroundColor: 'rgba(52, 199, 89, 0.16)',
  },
  goalThresholdText: {
    color: '#34C759',
    fontSize: 9.5,
    fontWeight: '800',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  barTouchCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barTopVal: {
    color: '#A1A1AA',
    fontSize: 9.5,
    fontWeight: '700',
    marginBottom: 4,
    height: 12,
  },
  barTrackWide: {
    width: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barTrackThin: {
    width: 12,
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
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 6,
    height: 15,
  },
  chartHintFoot: {
    color: '#636366',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
  },
  emptyChartNote: {
    color: '#71717A',
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 32,
  },
  // Month Calendar Grid with Mini Rings
  calendarWeekdaysRow: {
    flexDirection: 'row',
    height: 20,
    alignItems: 'center',
    marginBottom: 4,
  },
  calendarWeekdayLabel: {
    flex: 1,
    textAlign: 'center',
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '700',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    position: 'relative',
    width: '14.2857%',
    height: CALENDAR_CELL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarPadCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
  },
  calendarPadNum: {
    color: 'rgba(255, 255, 255, 0.18)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  calendarRingWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarTodayHalo: {
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 4,
  },
  calendarTodayHaloDone: {
    shadowColor: '#34C759',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 4,
  },
  calendarNumCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarDayNum: {
    color: '#D4D4D8',
    fontSize: 12,
    fontWeight: '700',
  },
  calendarDayNumFuture: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontWeight: '600',
  },
  calendarDayNumToday: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  calendarDayNumDone: {
    color: '#34C759',
    fontWeight: '800',
  },
  calendarDayNumSelected: {
    color: '#050506',
    fontWeight: '900',
  },
  calendarTodayDot: {
    position: 'absolute',
    bottom: 0,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#38BDF8',
  },
  // 3-Column Equal Height Stat Cards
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
    fontSize: 16,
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

export default React.memo(DailyStepsCard);
