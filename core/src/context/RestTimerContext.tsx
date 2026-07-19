import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Platform, AppState, AppStateStatus } from 'react-native';
import { playSFX } from '@/utils/audio';

interface RestTimerContextType {
  isActive: boolean;
  timeLeft: number;
  duration: number;
  startTimer: (seconds: number, exerciseName?: string, setInfo?: string) => void;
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
  const [resetTrigger, setResetTrigger] = useState(0);
  
  const [currentExName, setCurrentExName] = useState('');
  const [currentSetLabel, setCurrentSetLabel] = useState('');
  
  const intervalRef = useRef<any>(null);
  const endTimeRef = useRef<number | null>(null);

  // Tự động quản lý interval đếm ngược qua useEffect
  useEffect(() => {
    if (isActive && timeLeft > 0) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsActive(false);
            if (intervalRef.current) clearInterval(intervalRef.current);
            intervalRef.current = null;
            playSFX('dingdong_timer_end').catch(() => {});
            if (Platform.OS === 'ios') {
              try {
                const { endActivity } = require('../../modules/expo-live-activity');
                endActivity();
              } catch (err) {}
            }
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
  }, [isActive, resetTrigger]); // Chạy lại khi trạng thái hoạt động hoặc trigger thay đổi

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
          playSFX('dingdong_timer_end').catch(() => {});
        } else {
          setResetTrigger((prev) => prev + 1);
        }
      }
    });
    return () => {
      subscription.remove();
    };
  }, [isActive]);

  const startTimer = (seconds: number, exerciseName?: string, setInfo?: string) => {
    const secs = Number(seconds) || 90;
    const endAt = Date.now() + secs * 1000;
    endTimeRef.current = endAt;
    setDuration(secs);
    setTimeLeft(secs);
    setIsActive(true);
    setResetTrigger((prev) => prev + 1);

    const name = exerciseName || 'Rest';
    const setLabel = setInfo || '';
    setCurrentExName(name);
    setCurrentSetLabel(setLabel);

    if (Platform.OS === 'ios') {
      try {
        const { startActivity } = require('../../modules/expo-live-activity');
        startActivity(name, setLabel, secs);
      } catch (err) {}
    }
  };

  const pauseTimer = () => {
    setIsActive(false);
    endTimeRef.current = null;

    if (Platform.OS === 'ios') {
      try {
        const { endActivity } = require('../../modules/expo-live-activity');
        endActivity();
      } catch (err) {}
    }
  };

  const resumeTimer = () => {
    if (timeLeft > 0) {
      const endAt = Date.now() + timeLeft * 1000;
      endTimeRef.current = endAt;
      setIsActive(true);
      setResetTrigger((prev) => prev + 1);

      if (Platform.OS === 'ios') {
        try {
          const { startActivity } = require('../../modules/expo-live-activity');
          startActivity(currentExName || 'Rest', currentSetLabel, timeLeft);
        } catch (err) {}
      }
    }
  };

  const stopTimer = () => {
    setIsActive(false);
    setTimeLeft(0);
    setDuration(0);
    endTimeRef.current = null;

    if (Platform.OS === 'ios') {
      try {
        const { endActivity } = require('../../modules/expo-live-activity');
        endActivity();
      } catch (err) {}
    }
  };

  const addTime = (seconds: number) => {
    if (endTimeRef.current) {
      endTimeRef.current = endTimeRef.current + seconds * 1000;
      const remaining = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      setDuration((prev) => Math.max(0, prev + seconds));
      if (remaining <= 0) {
        setIsActive(false);
        if (Platform.OS === 'ios') {
          try {
            const { endActivity } = require('../../modules/expo-live-activity');
            endActivity();
          } catch (err) {}
        }
      } else {
        setIsActive(true);
        setResetTrigger((prev) => prev + 1);
        if (Platform.OS === 'ios') {
          try {
            const { startActivity } = require('../../modules/expo-live-activity');
            startActivity(currentExName || 'Rest', currentSetLabel, remaining);
          } catch (err) {}
        }
      }
    } else {
      setTimeLeft((prev) => {
        const newVal = prev + seconds;
        if (newVal <= 0) {
          setIsActive(false);
          if (Platform.OS === 'ios') {
            try {
              const { endActivity } = require('../../modules/expo-live-activity');
              endActivity();
            } catch (err) {}
          }
          return 0;
        }
        if (Platform.OS === 'ios') {
          try {
            const { startActivity } = require('../../modules/expo-live-activity');
            startActivity(currentExName || 'Rest', currentSetLabel, newVal);
          } catch (err) {}
        }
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
