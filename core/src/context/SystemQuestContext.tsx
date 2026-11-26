import React, { createContext, useContext } from 'react';

export type PenaltyType = 'pushups' | 'squats' | 'plank' | 'water';

interface QuestItem {
  id: string;
  label: string;
  completed: boolean;
}

interface SystemQuestContextType {
  triggerDailyQuest: (isWorkoutDay?: boolean, workoutName?: string) => void;
  triggerAmbushEvent: () => void;
  triggerPenaltyProtocol: () => void;
  triggerLevelUp: () => void;
  triggerLimitBreak: (exerciseName: string, weight: number) => void;
  questItems: QuestItem[];
  toggleQuestItem: (id: string) => void;
  isWorkoutDayQuest: boolean;
  currentWorkoutName: string;
}

const defaultValue: SystemQuestContextType = {
  triggerDailyQuest: () => {},
  triggerAmbushEvent: () => {},
  triggerPenaltyProtocol: () => {},
  triggerLevelUp: () => {},
  triggerLimitBreak: () => {},
  questItems: [],
  toggleQuestItem: () => {},
  isWorkoutDayQuest: false,
  currentWorkoutName: '',
};

const SystemQuestContext = createContext<SystemQuestContextType>(defaultValue);

export const useSystemQuest = () => {
  return useContext(SystemQuestContext) || defaultValue;
};

export const SystemQuestProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <SystemQuestContext.Provider value={defaultValue}>
      {children}
    </SystemQuestContext.Provider>
  );
};

export default SystemQuestContext;
