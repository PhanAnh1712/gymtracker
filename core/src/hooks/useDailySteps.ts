import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pedometer } from 'expo-sensors';
import { upsertDailyStepsBatch, getDailyStepsRange } from '@/database/db';

const STEP_GOAL_STORAGE_KEY = 'daily_step_goal';
const DEFAULT_STEP_GOAL = 8000;

export type DailyStepsStatus =
  | 'loading'
  | 'ready'
  | 'can_ask'
  | 'denied'
  | 'unavailable';

export interface DailyStepDay {
  dateKey: string;
  label: string;
  steps: number;
  isToday: boolean;
}

export interface PeriodStepEntry {
  dateKey: string;
  shortLabel: string;
  fullDateLabel: string;
  steps: number;
  goal: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface HourlyStepBucket {
  hourLabel: string;
  rangeLabel: string;
  steps: number;
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekdayShortLabel(d: Date, language: 'vi' | 'en'): string {
  const day = d.getDay(); // 0=Sun..6=Sat
  if (language === 'vi') {
    return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][day] || '';
  }
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day] || '';
}

function formatFullDateLabel(d: Date, language: 'vi' | 'en'): string {
  if (language === 'vi') {
    const wd = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][d.getDay()];
    return `${wd}, ${d.getDate()} Th${d.getMonth() + 1}`;
  }
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function useDailySteps({
  heightCm,
  weightKg,
  language = 'vi',
}: {
  heightCm?: number | null;
  weightKg?: number | null;
  language?: 'vi' | 'en';
}) {
  const [steps, setSteps] = useState(0);
  const [goal, setGoal] = useState(DEFAULT_STEP_GOAL);
  const [status, setStatus] = useState<DailyStepsStatus>('loading');
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [weeklySteps, setWeeklySteps] = useState<DailyStepDay[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const baseStepsRef = useRef(0);
  const latestStepsRef = useRef(0);
  const goalRef = useRef(DEFAULT_STEP_GOAL);
  const lastSavedStepsRef = useRef(-1);
  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const isMountedRef = useRef(true);

  goalRef.current = goal;

  const clearWatcher = useCallback(() => {
    if (subscriptionRef.current) {
      try {
        subscriptionRef.current.remove();
      } catch {
        // Ignore cleanup errors
      }
      subscriptionRef.current = null;
    }
  }, []);

  const loadGoal = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(STEP_GOAL_STORAGE_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 1000 && parsed <= 50000) {
          setGoal(parsed);
          goalRef.current = parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const updateStepGoal = useCallback(async (newGoal: number) => {
    const clamped = Math.max(1000, Math.min(50000, Math.round(newGoal)));
    setGoal(clamped);
    goalRef.current = clamped;
    try {
      await AsyncStorage.setItem(STEP_GOAL_STORAGE_KEY, String(clamped));
      await upsertDailyStepsBatch([
        {
          date: toDateKey(new Date()),
          steps: lastSavedStepsRef.current > 0 ? lastSavedStepsRef.current : baseStepsRef.current,
          goal: clamped,
        },
      ]);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const syncStepsAndHistory = useCallback(async () => {
    if (!isMountedRef.current) return;
    if (Platform.OS === 'web') {
      setStatus('unavailable');
      return;
    }

    setIsRefreshing(true);
    clearWatcher();
    await loadGoal();

    try {
      const available = await Pedometer.isAvailableAsync();
      if (!isMountedRef.current) return;

      if (!available) {
        setStatus('unavailable');
        return;
      }

      const perm = await Pedometer.getPermissionsAsync();
      if (!isMountedRef.current) return;

      setCanAskAgain(perm.canAskAgain ?? true);

      if (!perm.granted) {
        setStatus(perm.canAskAgain === false ? 'denied' : 'can_ask');
        return;
      }

      setStatus('ready');

      const now = new Date();
      const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0
      );
      const todayKey = toDateKey(now);
      const activeGoal = goalRef.current;

      if (Platform.OS === 'ios') {
        const todayRes = await Pedometer.getStepCountAsync(startOfToday, now).catch(() => ({
          steps: 0,
        }));
        if (!isMountedRef.current) return;

        const baseToday = todayRes?.steps || 0;
        baseStepsRef.current = baseToday;
        latestStepsRef.current = baseToday;
        lastSavedStepsRef.current = baseToday;
        setSteps(baseToday);

        // Build 7-day rolling breakdown from Core Motion & persist into SQLite
        const dayQueries = Array.from({ length: 7 }).map(async (_, idx) => {
          const offset = 6 - idx;
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
          const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
          const dEnd =
            offset === 0
              ? now
              : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
          const dateKey = toDateKey(d);
          const label = getWeekdayShortLabel(d, language);

          if (offset === 0) {
            return {
              dateKey,
              label,
              steps: baseToday,
              isToday: true,
            };
          }

          const res = await Pedometer.getStepCountAsync(dStart, dEnd).catch(() => ({ steps: 0 }));
          return {
            dateKey,
            label,
            steps: res?.steps || 0,
            isToday: false,
          };
        });

        const history = await Promise.all(dayQueries);
        if (isMountedRef.current) {
          setWeeklySteps(history);
        }

        upsertDailyStepsBatch(
          history.map((h) => ({
            date: h.dateKey,
            steps: h.steps,
            goal: activeGoal,
          }))
        ).catch(() => {});
      } else {
        // Android: accumulate live steps per day in AsyncStorage + SQLite
        const cacheKey = `daily_steps_cache_${todayKey}`;
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        const dbMap = await getDailyStepsRange(todayKey, todayKey).catch(() => ({} as Record<string, { steps: number; goal: number }>));
        const baseToday = Math.max(
          cachedRaw ? parseInt(cachedRaw, 10) || 0 : 0,
          dbMap[todayKey]?.steps || 0
        );
        baseStepsRef.current = baseToday;
        latestStepsRef.current = baseToday;
        lastSavedStepsRef.current = baseToday;
        setSteps(baseToday);
        setWeeklySteps([
          {
            dateKey: todayKey,
            label: getWeekdayShortLabel(now, language),
            steps: baseToday,
            isToday: true,
          },
        ]);
        upsertDailyStepsBatch([{ date: todayKey, steps: baseToday, goal: activeGoal }]).catch(() => {});
      }

      // Subscribe to live incremental step updates while app is open
      subscriptionRef.current = Pedometer.watchStepCount((result) => {
        if (!isMountedRef.current) return;
        const currentKey = toDateKey(new Date());
        if (currentKey !== todayKey) {
          // Crossed midnight while app was open: flush yesterday and re-sync new day
          if (latestStepsRef.current > 0) {
            upsertDailyStepsBatch([
              { date: todayKey, steps: latestStepsRef.current, goal: goalRef.current },
            ]).catch(() => {});
          }
          syncStepsAndHistory();
          return;
        }
        const nextTotal = baseStepsRef.current + (result?.steps || 0);
        latestStepsRef.current = nextTotal;
        setSteps(nextTotal);
        setWeeklySteps((prev) =>
          prev.map((day) => (day.isToday ? { ...day, steps: nextTotal } : day))
        );

        if (
          nextTotal - lastSavedStepsRef.current >= 5 ||
          (nextTotal > 0 && lastSavedStepsRef.current === 0)
        ) {
          lastSavedStepsRef.current = nextTotal;
          upsertDailyStepsBatch([
            { date: todayKey, steps: nextTotal, goal: goalRef.current },
          ]).catch(() => {});
          if (Platform.OS === 'android') {
            AsyncStorage.setItem(`daily_steps_cache_${todayKey}`, String(nextTotal)).catch(() => {});
          }
        }
      });
    } catch (err) {
      console.warn('useDailySteps sync error:', err);
      if (isMountedRef.current) {
        setStatus('unavailable');
      }
    } finally {
      if (isMountedRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [clearWatcher, language, loadGoal]);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'web') return;
    try {
      if (!canAskAgain && status === 'denied') {
        Linking.openSettings().catch(() => {});
        return;
      }
      const perm = await Pedometer.requestPermissionsAsync();
      setCanAskAgain(perm.canAskAgain ?? true);
      if (perm.granted) {
        await syncStepsAndHistory();
      } else {
        setStatus(perm.canAskAgain === false ? 'denied' : 'can_ask');
      }
    } catch (err) {
      console.warn('Pedometer permission request failed:', err);
    }
  }, [canAskAgain, status, syncStepsAndHistory]);

  /**
   * Returns 7 Monday..Sunday entries for `weekOffset` (0 = current week, -1 = previous week...).
   * Combines SQLite persisted history with Core Motion rolling 7-day data for accuracy.
   */
  const getWeekSeries = useCallback(
    async (weekOffset: number = 0): Promise<{ rangeLabel: string; days: PeriodStepEntry[] }> => {
      const now = new Date();
      const todayKey = toDateKey(now);
      const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
      const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

      const monday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + mondayOffset + weekOffset * 7
      );
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

      const startKey = toDateKey(monday);
      const endKey = toDateKey(sunday);
      const dbMap = await getDailyStepsRange(startKey, endKey).catch(() => ({} as Record<string, { steps: number; goal: number }>));

      // Backfill recent 7 days directly from iOS Core Motion if missing in SQLite
      const days: PeriodStepEntry[] = [];
      const backfillBatch: { date: string; steps: number; goal: number }[] = [];
      const sevenDaysAgoMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();

      for (let i = 0; i < 7; i++) {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        const key = toDateKey(d);
        const isToday = key === todayKey;
        const isFuture = d.getTime() > new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime();

        let count = dbMap[key]?.steps || 0;
        const dayGoal = dbMap[key]?.goal || goalRef.current;
        if (Platform.OS === 'ios' && !isFuture && d.getTime() >= sevenDaysAgoMs) {
          const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
          const dEnd = isToday
            ? now
            : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
          const sensorRes = await Pedometer.getStepCountAsync(dStart, dEnd).catch(() => null);
          if (sensorRes && sensorRes.steps > count) {
            count = sensorRes.steps;
            backfillBatch.push({ date: key, steps: count, goal: dayGoal });
          }
        }

        days.push({
          dateKey: key,
          shortLabel: getWeekdayShortLabel(d, language),
          fullDateLabel: formatFullDateLabel(d, language),
          steps: isFuture ? 0 : count,
          goal: dayGoal,
          isToday,
          isFuture,
        });
      }

      if (backfillBatch.length > 0) {
        upsertDailyStepsBatch(backfillBatch).catch(() => {});
      }

      const rangeLabel =
        language === 'vi'
          ? `${monday.getDate()}/${monday.getMonth() + 1} – ${sunday.getDate()}/${sunday.getMonth() + 1}`
          : `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

      return { rangeLabel, days };
    },
    [language]
  );

  /**
   * Returns all days (1..N) of a calendar month (`monthOffset` 0 = current month, -1 = previous month...).
   */
  const getMonthSeries = useCallback(
    async (monthOffset: number = 0): Promise<{ monthLabel: string; days: PeriodStepEntry[] }> => {
      const now = new Date();
      const todayKey = toDateKey(now);
      const targetFirst = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
      const year = targetFirst.getFullYear();
      const month = targetFirst.getMonth();
      const totalDays = new Date(year, month + 1, 0).getDate();

      const startKey = `${year}-${(month + 1).toString().padStart(2, '0')}-01`;
      const endKey = `${year}-${(month + 1).toString().padStart(2, '0')}-${totalDays.toString().padStart(2, '0')}`;
      const dbMap = await getDailyStepsRange(startKey, endKey).catch(() => ({} as Record<string, { steps: number; goal: number }>));

      const days: PeriodStepEntry[] = [];
      const backfillBatch: { date: string; steps: number; goal: number }[] = [];
      const sevenDaysAgoMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
      const endOfTodayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime();

      for (let dayNum = 1; dayNum <= totalDays; dayNum++) {
        const d = new Date(year, month, dayNum);
        const key = toDateKey(d);
        const isToday = key === todayKey;
        const isFuture = d.getTime() > endOfTodayMs;

        let count = dbMap[key]?.steps || 0;
        const dayGoal = dbMap[key]?.goal || goalRef.current;
        if (Platform.OS === 'ios' && !isFuture && d.getTime() >= sevenDaysAgoMs) {
          const dStart = new Date(year, month, dayNum, 0, 0, 0, 0);
          const dEnd = isToday
            ? now
            : new Date(year, month, dayNum, 23, 59, 59, 999);
          const sensorRes = await Pedometer.getStepCountAsync(dStart, dEnd).catch(() => null);
          if (sensorRes && sensorRes.steps > count) {
            count = sensorRes.steps;
            backfillBatch.push({ date: key, steps: count, goal: dayGoal });
          }
        }

        days.push({
          dateKey: key,
          shortLabel: String(dayNum),
          fullDateLabel: formatFullDateLabel(d, language),
          steps: isFuture ? 0 : count,
          goal: dayGoal,
          isToday,
          isFuture,
        });
      }

      if (backfillBatch.length > 0) {
        upsertDailyStepsBatch(backfillBatch).catch(() => {});
      }

      const monthLabel =
        language === 'vi'
          ? `Tháng ${month + 1}, ${year}`
          : targetFirst.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      return { monthLabel, days };
    },
    [language]
  );

  /**
   * Returns 12 2-hour activity buckets for today (0h..22h) on iOS.
   */
  const getTodayHourlySeries = useCallback(async (): Promise<HourlyStepBucket[]> => {
    const now = new Date();
    const currentHour = now.getHours();

    if (Platform.OS !== 'ios') {
      return [];
    }

    const bucketPromises = Array.from({ length: 12 }).map(async (_, idx) => {
      const startHour = idx * 2;
      const endHour = startHour + 2;
      const hourLabel = `${startHour}h`;
      const rangeLabel = `${startHour.toString().padStart(2, '0')}:00 – ${endHour.toString().padStart(2, '0')}:00`;

      if (startHour > currentHour) {
        return { hourLabel, rangeLabel, steps: 0 };
      }

      const bStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startHour, 0, 0, 0);
      const rawEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endHour, 0, 0, 0);
      const bEnd = rawEnd.getTime() > now.getTime() ? now : rawEnd;

      const res = await Pedometer.getStepCountAsync(bStart, bEnd).catch(() => ({ steps: 0 }));
      return {
        hourLabel,
        rangeLabel,
        steps: res?.steps || 0,
      };
    });

    return Promise.all(bucketPromises);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadGoal();
    syncStepsAndHistory();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncStepsAndHistory();
      } else if (nextState === 'background' || nextState === 'inactive') {
        const latest = latestStepsRef.current;
        if (latest > 0 && latest !== lastSavedStepsRef.current) {
          lastSavedStepsRef.current = latest;
          const todayKey = toDateKey(new Date());
          upsertDailyStepsBatch([
            { date: todayKey, steps: latest, goal: goalRef.current },
          ]).catch(() => {});
          if (Platform.OS === 'android') {
            AsyncStorage.setItem(`daily_steps_cache_${todayKey}`, String(latest)).catch(() => {});
          }
        }
      }
    });

    return () => {
      isMountedRef.current = false;
      clearWatcher();
      appStateSub.remove();
    };
  }, [loadGoal, syncStepsAndHistory, clearWatcher]);

  const computeDistanceKm = useCallback(
    (stepCount: number) => {
      const strideMeters = heightCm && heightCm > 100 ? (heightCm * 0.415) / 100 : 0.72;
      return Number(((stepCount * strideMeters) / 1000).toFixed(2));
    },
    [heightCm]
  );

  const computeActiveKcal = useCallback(
    (stepCount: number) => {
      const kcalPerStep = weightKg && weightKg > 30 ? weightKg * 0.00057 : 0.04;
      return Math.round(stepCount * kcalPerStep);
    },
    [weightKg]
  );

  const distanceKm = computeDistanceKm(steps);
  const activeKcal = computeActiveKcal(steps);
  const progress = Math.min(1, goal > 0 ? steps / goal : 0);

  return {
    steps,
    goal,
    progress,
    distanceKm,
    activeKcal,
    status,
    weeklySteps,
    isRefreshing,
    requestPermission,
    refreshSteps: syncStepsAndHistory,
    updateStepGoal,
    getWeekSeries,
    getMonthSeries,
    getTodayHourlySeries,
    computeDistanceKm,
    computeActiveKcal,
  };
}
