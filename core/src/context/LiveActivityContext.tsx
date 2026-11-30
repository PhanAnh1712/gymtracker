import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getDatabase, getActiveWorkoutSession } from '@/database/db';
import { useRestTimer } from '@/context/RestTimerContext';
import { playSFX } from '@/utils/audio';
import {
  endNativeLiveActivity,
  isNativeLiveActivitySupported,
  startOrUpdateNativeLiveActivity,
  subscribeNativeLiveActivityInteractions,
} from '@/widgets/liveActivityController';

export interface ExerciseJourneyNode {
  id: number;
  name: string;
  status: 'done' | 'active' | 'pending';
  completedSets: number;
  totalSets: number;
}

export interface LiveWorkoutSnapshot {
  sessionId: number;
  routineName: string;
  startTimeIso: string;
  currentExIdx: number;
  currentSetIdx: number;
  currentExerciseName: string;
  currentSetNumber: number;
  totalSetsInExercise: number;
  targetWeight: string;
  targetReps: string;
  measureType: string;
  restSecondsTarget: number;
  completedSetsTotal: number;
  totalSetsTotal: number;
  journeyNodes: ExerciseJourneyNode[];
}

export interface TimedSetSnapshot {
  exerciseName: string;
  setNumber: number;
  totalSetsInExercise: number;
  targetSeconds: number;
  startMs: number;
  endMs: number;
}

export interface PRFlashPayload {
  exerciseName: string;
  weight: number;
  reps: number;
}

interface LiveActivityContextType {
  isLiveActive: boolean;
  isNativeSupported: boolean;
  snapshot: LiveWorkoutSnapshot | null;
  prFlash: PRFlashPayload | null;
  syncWorkoutSnapshot: (
    data: LiveWorkoutSnapshot,
    onCompleteSetFromWidget?: () => void
  ) => void;
  syncTimedExerciseState: (
    timed: TimedSetSnapshot | null,
    onCompleteTimedFromWidget?: () => void
  ) => void;
  triggerPRFlash: (pr: PRFlashPayload) => void;
  completeCurrentSetAction: () => Promise<void>;
  stopLiveActivity: () => void;
}

const LiveActivityContext = createContext<LiveActivityContextType | undefined>(undefined);

function translateRoutineDisplay(name: string): string {
  const lower = (name || '').toLowerCase();
  if (lower === 'push') return 'PUSH';
  if (lower === 'pull') return 'PULL';
  if (lower === 'legs') return 'LEGS';
  if (lower === 'upper body') return 'UPPER';
  if (lower === 'lower body') return 'LOWER';
  return (name || 'BUỔI TẬP').toUpperCase();
}

export function LiveActivityProvider({ children }: { children: React.ReactNode }) {
  const {
    isActive: isRestActive,
    restStartMs,
    restEndMs,
    startTimer,
    stopTimer,
    addTime,
  } = useRestTimer();

  const [isLiveActive, setIsLiveActive] = useState(false);
  const [snapshot, setSnapshot] = useState<LiveWorkoutSnapshot | null>(null);
  const [timedSet, setTimedSet] = useState<TimedSetSnapshot | null>(null);
  const [prFlash, setPrFlash] = useState<PRFlashPayload | null>(null);

  const completeCallbackRef = useRef<(() => void) | null>(null);
  const completeTimedCallbackRef = useRef<(() => void) | null>(null);
  const prTimeoutRef = useRef<any>(null);
  const isNativeSupported = isNativeLiveActivitySupported();

  // Recover active workout session on app launch if one exists in SQLite
  useEffect(() => {
    const restoreActiveSession = async () => {
      try {
        const active = await getActiveWorkoutSession();
        if (!active || !active.id) {
          endNativeLiveActivity().catch(() => {});
          return;
        }

        const db = await getDatabase();
        const logs = await db.getAllAsync<{
          exercise_id: number;
          set_number: number;
          weight: number;
          reps: number;
          completed: number;
          rest_time: number;
          name: string;
          measure_type: string;
        }>(
          `SELECT sl.*, e.name, e.measure_type
           FROM set_logs sl
           JOIN exercises e ON e.id = sl.exercise_id
           WHERE sl.session_id = ?
           ORDER BY sl.id ASC`,
          [active.id]
        );

        if (logs.length === 0) return;

        const groupedMap = new Map<
          number,
          {
            id: number;
            name: string;
            measureType: string;
            sets: typeof logs;
          }
        >();

        logs.forEach((l) => {
          if (!groupedMap.has(l.exercise_id)) {
            groupedMap.set(l.exercise_id, {
              id: l.exercise_id,
              name: l.name,
              measureType: l.measure_type || 'reps',
              sets: [],
            });
          }
          groupedMap.get(l.exercise_id)!.sets.push(l);
        });

        const groups = Array.from(groupedMap.values());
        let activeExIdx = groups.findIndex((g) => g.sets.some((s) => s.completed === 0));
        if (activeExIdx === -1) activeExIdx = groups.length - 1;

        const activeGroup = groups[activeExIdx];
        let activeSetIdx = activeGroup.sets.findIndex((s) => s.completed === 0);
        if (activeSetIdx === -1) activeSetIdx = activeGroup.sets.length - 1;
        const activeSet = activeGroup.sets[activeSetIdx];

        const journeyNodes: ExerciseJourneyNode[] = groups.map((g, idx) => {
          const doneCount = g.sets.filter((s) => s.completed === 1).length;
          return {
            id: g.id,
            name: g.name,
            completedSets: doneCount,
            totalSets: g.sets.length,
            status:
              doneCount === g.sets.length
                ? 'done'
                : idx === activeExIdx
                ? 'active'
                : 'pending',
          };
        });

        setSnapshot({
          sessionId: active.id,
          routineName: active.name || 'Buổi tập',
          startTimeIso: active.start_time,
          currentExIdx: activeExIdx,
          currentSetIdx: activeSetIdx,
          currentExerciseName: activeGroup.name,
          currentSetNumber: activeSetIdx + 1,
          totalSetsInExercise: activeGroup.sets.length,
          targetWeight: activeSet?.weight ? String(activeSet.weight) : '0',
          targetReps: activeSet?.reps ? String(activeSet.reps) : '10',
          measureType: activeGroup.measureType,
          restSecondsTarget: activeSet?.rest_time || 90,
          completedSetsTotal: logs.filter((l) => l.completed === 1).length,
          totalSetsTotal: logs.length,
          journeyNodes,
        });
        setIsLiveActive(true);
      } catch (e) {
        console.warn('Failed to restore live activity session:', e);
      }
    };

    restoreActiveSession();
  }, []);

  // Push state updates to native iOS Lock Screen & Dynamic Island (ActivityKit)
  useEffect(() => {
    if (!isLiveActive || !snapshot) return;

    const workoutStartParsed = new Date(snapshot.startTimeIso).getTime();
    const workoutStartMs = Number.isFinite(workoutStartParsed) ? workoutStartParsed : Date.now();

    const now = Date.now();
    const isTimedNow = Boolean(timedSet && timedSet.endMs > now);
    const isRestingNow = !isTimedNow && isRestActive && restEndMs > now;
    const isAllSetsComplete =
      !isTimedNow &&
      !isRestingNow &&
      snapshot.totalSetsTotal > 0 &&
      snapshot.completedSetsTotal >= snapshot.totalSetsTotal;

    const mode: 'active' | 'rest' | 'timed' | 'complete' = isTimedNow
      ? 'timed'
      : isRestingNow
      ? 'rest'
      : isAllSetsComplete
      ? 'complete'
      : 'active';

    const exerciseName = isTimedNow
      ? timedSet!.exerciseName
      : snapshot.currentExerciseName || 'Bài tập';

    const setNum = isTimedNow ? timedSet!.setNumber : snapshot.currentSetNumber;
    const setTotal = isTimedNow ? timedSet!.totalSetsInExercise : snapshot.totalSetsInExercise;

    const targetLabel = isTimedNow
      ? `${timedSet!.targetSeconds}s`
      : snapshot.measureType === 'time'
      ? `${snapshot.targetReps || '45'}s`
      : Number(snapshot.targetWeight) > 0
      ? `${snapshot.targetWeight}kg × ${snapshot.targetReps}`
      : `${snapshot.targetReps} reps`;

    const prBadge = prFlash
      ? `KỶ LỤC MỚI · ${prFlash.weight}kg × ${prFlash.reps}`
      : '';

    startOrUpdateNativeLiveActivity({
      mode,
      routineName: translateRoutineDisplay(snapshot.routineName),
      exerciseName,
      setLabel: `Hiệp ${setNum}/${setTotal}`,
      compactSetLabel: `${setNum}/${setTotal}`,
      targetLabel,
      completedSets: snapshot.completedSetsTotal,
      totalSets: snapshot.totalSetsTotal,
      workoutStartMs,
      timerStartMs: isTimedNow ? timedSet!.startMs : isRestingNow ? restStartMs : 0,
      timerEndMs: isTimedNow ? timedSet!.endMs : isRestingNow ? restEndMs : 0,
      prBadge,
    }).catch(() => {});
  }, [isLiveActive, snapshot, timedSet, isRestActive, restStartMs, restEndMs, prFlash]);

  const completeCurrentSetAction = useCallback(async () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    playSFX('bading_success').catch(() => {});

    if (completeCallbackRef.current) {
      completeCallbackRef.current();
      return;
    }

    if (snapshot && snapshot.sessionId > 0) {
      try {
        const db = await getDatabase();
        const activeNode = snapshot.journeyNodes[snapshot.currentExIdx];
        if (activeNode) {
          await db.runAsync(
            `UPDATE set_logs SET completed = 1 WHERE session_id = ? AND exercise_id = ? AND set_number = ?`,
            [snapshot.sessionId, activeNode.id, snapshot.currentSetNumber]
          );
          startTimer(snapshot.restSecondsTarget || 90);
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  completedSetsTotal: Math.min(prev.totalSetsTotal, prev.completedSetsTotal + 1),
                  currentSetNumber: Math.min(prev.totalSetsInExercise, prev.currentSetNumber + 1),
                }
              : null
          );
        }
      } catch (e) {
        console.warn('Failed background set completion from Live Activity:', e);
      }
    }
  }, [snapshot, startTimer]);

  const actionsRef = useRef({
    addTime,
    stopTimer,
    completeCurrentSetAction,
  });
  useEffect(() => {
    actionsRef.current = { addTime, stopTimer, completeCurrentSetAction };
  }, [addTime, stopTimer, completeCurrentSetAction]);

  // Listen to native SwiftUI Button taps on iOS Lock Screen & Dynamic Island
  useEffect(() => {
    const unsubscribe = subscribeNativeLiveActivityInteractions((target) => {
      if (target === 'rest_add_15s') {
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        actionsRef.current.addTime(15);
      } else if (target === 'rest_skip') {
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
        actionsRef.current.stopTimer();
      } else if (target === 'complete_timed_set') {
        if (completeTimedCallbackRef.current) {
          completeTimedCallbackRef.current();
        } else {
          setTimedSet(null);
          actionsRef.current.completeCurrentSetAction();
        }
      } else if (target === 'complete_set') {
        actionsRef.current.completeCurrentSetAction();
      }
    });

    return unsubscribe;
  }, []);

  const syncWorkoutSnapshot = useCallback(
    (data: LiveWorkoutSnapshot, onCompleteSetFromWidget?: () => void) => {
      setSnapshot(data);
      setIsLiveActive(true);
      if (onCompleteSetFromWidget) {
        completeCallbackRef.current = onCompleteSetFromWidget;
      }
    },
    []
  );

  const syncTimedExerciseState = useCallback(
    (timed: TimedSetSnapshot | null, onCompleteTimedFromWidget?: () => void) => {
      setTimedSet(timed);
      completeTimedCallbackRef.current = onCompleteTimedFromWidget || null;
    },
    []
  );

  const triggerPRFlash = useCallback((pr: PRFlashPayload) => {
    setPrFlash(pr);
    if (prTimeoutRef.current) clearTimeout(prTimeoutRef.current);
    prTimeoutRef.current = setTimeout(() => {
      setPrFlash(null);
    }, 8000);
  }, []);

  const stopLiveActivity = useCallback(() => {
    setIsLiveActive(false);
    setSnapshot(null);
    setTimedSet(null);
    setPrFlash(null);
    completeCallbackRef.current = null;
    completeTimedCallbackRef.current = null;
    endNativeLiveActivity().catch(() => {});
  }, []);

  return (
    <LiveActivityContext.Provider
      value={{
        isLiveActive,
        isNativeSupported,
        snapshot,
        prFlash,
        syncWorkoutSnapshot,
        syncTimedExerciseState,
        triggerPRFlash,
        completeCurrentSetAction,
        stopLiveActivity,
      }}
    >
      {children}
    </LiveActivityContext.Provider>
  );
}

export function useLiveActivity() {
  const ctx = useContext(LiveActivityContext);
  if (!ctx) {
    throw new Error('useLiveActivity must be used within a LiveActivityProvider');
  }
  return ctx;
}
