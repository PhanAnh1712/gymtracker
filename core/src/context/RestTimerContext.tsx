import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Platform, AppState, AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { playSFX } from '@/utils/audio';

interface RestTimerContextType {
  isActive: boolean;
  timeLeft: number;
  duration: number;
  restStartMs: number;
  restEndMs: number;
  startTimer: (seconds: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: () => void;
  addTime: (seconds: number) => void;
}

const RestTimerContext = createContext<RestTimerContextType | undefined>(undefined);

export function RestTimerProvider({ children }: { children: React.ReactNode }) {
  const [isActive, setIsActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [duration, setDuration] = useState(0);
  const [restStartMs, setRestStartMs] = useState(0);
  const [restEndMs, setRestEndMs] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  
  const intervalRef = useRef<any>(null);
  const endTimeRef = useRef<number | null>(null);
  const notificationIdRef = useRef<string | null>(null);

  const cancelScheduledRestNotification = async () => {
    if (notificationIdRef.current) {
      try {
        await Notifications.cancelScheduledNotificationAsync(notificationIdRef.current);
      } catch (e) {}
      notificationIdRef.current = null;
    }
  };

  const scheduleRestNotification = async (secs: number) => {
    await cancelScheduledRestNotification();
    if (Platform.OS === 'web' || secs <= 0) return;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'HẾT GIỜ NGHỈ!',
          body: 'Thời gian nghỉ giữa các hiệp đã hết. Trở lại tập luyện ngay!',
          sound: true,
        },
        trigger: {
          type: 'timeInterval',
          seconds: secs,
        } as any,
      });
      notificationIdRef.current = id;
    } catch (e) {
      console.warn('Failed to schedule rest notification:', e);
    }
  };

  // Tự động quản lý interval đếm ngược qua useEffect
  useEffect(() => {
    if (isActive && timeLeft > 0) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsActive(false);
            setRestStartMs(0);
            setRestEndMs(0);
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            playSFX('dingdong_timer_end').catch(() => {});
            cancelScheduledRestNotification().catch(() => {});
            return 0;
          }
          const nextVal = prev - 1;
          if (nextVal === 3 || nextVal === 2 || nextVal === 1) {
            playSFX('thump_countdown').catch(() => {});
          }
          return nextVal;
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isActive, resetTrigger]);

  // Đồng bộ thời gian còn lại khi ứng dụng quay lại chế độ hoạt động (foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && isActive && endTimeRef.current) {
        const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
        setTimeLeft(remaining);
        if (remaining <= 0) {
          setIsActive(false);
          setTimeLeft(0);
          setDuration(0);
          setRestStartMs(0);
          setRestEndMs(0);
          playSFX('dingdong_timer_end').catch(() => {});
          cancelScheduledRestNotification().catch(() => {});
        } else {
          setResetTrigger((prev) => prev + 1);
        }
      }
    });
    return () => {
      subscription.remove();
    };
  }, [isActive]);

  const startTimer = (seconds: number) => {
    const secs = Number(seconds) || 90;
    const now = Date.now();
    const endAt = now + secs * 1000;
    endTimeRef.current = endAt;
    setRestStartMs(now);
    setRestEndMs(endAt);
    setDuration(secs);
    setTimeLeft(secs);
    setIsActive(true);
    setResetTrigger((prev) => prev + 1);
    scheduleRestNotification(secs).catch(() => {});
  };

  const pauseTimer = () => {
    setIsActive(false);
    endTimeRef.current = null;
    setRestStartMs(0);
    setRestEndMs(0);
    cancelScheduledRestNotification().catch(() => {});
  };

  const resumeTimer = () => {
    if (timeLeft > 0) {
      const now = Date.now();
      const endAt = now + timeLeft * 1000;
      endTimeRef.current = endAt;
      setRestStartMs(now);
      setRestEndMs(endAt);
      setIsActive(true);
      setResetTrigger((prev) => prev + 1);
      scheduleRestNotification(timeLeft).catch(() => {});
    }
  };

  const stopTimer = () => {
    setIsActive(false);
    setTimeLeft(0);
    setDuration(0);
    setRestStartMs(0);
    setRestEndMs(0);
    endTimeRef.current = null;
    cancelScheduledRestNotification().catch(() => {});
  };

  const addTime = (seconds: number) => {
    if (endTimeRef.current) {
      endTimeRef.current = endTimeRef.current + seconds * 1000;
      const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      setDuration((prev) => Math.max(0, prev + seconds));
      if (remaining <= 0) {
        setIsActive(false);
        setRestStartMs(0);
        setRestEndMs(0);
        cancelScheduledRestNotification().catch(() => {});
      } else {
        setRestEndMs(endTimeRef.current);
        setIsActive(true);
        setResetTrigger((prev) => prev + 1);
        scheduleRestNotification(remaining).catch(() => {});
      }
    } else {
      setTimeLeft((prev) => {
        const newVal = prev + seconds;
        if (newVal <= 0) {
          setIsActive(false);
          setRestStartMs(0);
          setRestEndMs(0);
          cancelScheduledRestNotification().catch(() => {});
          return 0;
        }
        const now = Date.now();
        endTimeRef.current = now + newVal * 1000;
        setRestStartMs(now);
        setRestEndMs(endTimeRef.current);
        scheduleRestNotification(newVal).catch(() => {});
        return newVal;
      });
      setDuration((prev) => Math.max(0, prev + seconds));
      setResetTrigger((prev) => prev + 1);
    }
  };

  return (
    <RestTimerContext.Provider
      value={{
        isActive,
        timeLeft,
        duration,
        restStartMs,
        restEndMs,
        startTimer,
        pauseTimer,
        resumeTimer,
        stopTimer,
        addTime,
      }}>
      {children}
    </RestTimerContext.Provider>
  );
}

export function useRestTimer() {
  const context = useContext(RestTimerContext);
  if (!context) {
    throw new Error('useRestTimer must be used within a RestTimerProvider');
  }
  return context;
}
