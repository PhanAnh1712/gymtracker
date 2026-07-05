import React, { createContext, useContext, useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet, Platform, Animated, Easing } from 'react-native';
import * as Haptics from 'expo-haptics';
import { playSFX } from '@/utils/audio';
import { getDatabase } from '@/database/db';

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

const SystemQuestContext = createContext<SystemQuestContextType | null>(null);

export const useSystemQuest = () => {
  const context = useContext(SystemQuestContext);
  if (!context) {
    throw new Error('useSystemQuest must be used within a SystemQuestProvider');
  }
  return context;
};

const AnimatedQuestCard: React.FC<{
  visible: boolean;
  onClose: () => void;
  borderColor: string;
  children: React.ReactNode;
  alignItems?: 'center' | 'stretch';
}> = ({ visible, onClose, borderColor, children, alignItems = 'stretch' }) => {
  const cardAnim = React.useRef(new Animated.Value(0)).current;
  const contentAnim = React.useRef(new Animated.Value(0)).current;
  const [shouldRender, setShouldRender] = useState(visible);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      cardAnim.setValue(0);
      contentAnim.setValue(0);
      
      Animated.sequence([
        // Stage 1: Card container opens up with smooth overshoot
        Animated.timing(cardAnim, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.back(1.05)),
          useNativeDriver: true,
        }),
        // Stage 2: Content fades in afterwards
        Animated.timing(contentAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        })
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(contentAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(cardAnim, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        })
      ]).start(() => {
        setShouldRender(false);
      });
    }
  }, [visible]);

  if (!shouldRender) return null;

  const backdropOpacity = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const cardScaleY = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.01, 1],
  });

  const cardScaleX = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1],
  });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.modalBackdrop, { opacity: backdropOpacity }]}>
        <Animated.View style={[
          styles.questCard, 
          { 
            borderColor,
            transform: [
              { scaleY: cardScaleY },
              { scaleX: cardScaleX }
            ]
          }
        ]}>
          <Animated.View style={{ opacity: contentAnim, width: '100%', alignItems }}>
            {children}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

export const SystemQuestProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Modals visibility states
  const [dailyQuestVisible, setDailyQuestVisible] = useState(false);
  const [ambushVisible, setAmbushVisible] = useState(false);
  const [penaltyVisible, setPenaltyVisible] = useState(false);
  const [levelUpVisible, setLevelUpVisible] = useState(false);
  const [limitBreakVisible, setLimitBreakVisible] = useState(false);

  // Data states
  const [isWorkoutDayQuest, setIsWorkoutDayQuest] = useState(true);
  const [currentWorkoutName, setCurrentWorkoutName] = useState('');
  const [questItems, setQuestItems] = useState<QuestItem[]>([]);
  const [selectedPenalty, setSelectedPenalty] = useState<{ type: PenaltyType; label: string; reps: number }>({
    type: 'pushups',
    label: 'Thử thách Atlas (Squats)',
    reps: 25,
  });
  const [limitBreakData, setLimitBreakData] = useState({ exercise: '', weight: 0 });

  // Initialize Quest items on mount
  useEffect(() => {
    const initQuest = async () => {
      try {
        const db = await getDatabase();
        const today = new Date().getDay();
        const todayIdx = today === 0 ? 6 : today - 1; // 0=Mon, 6=Sun
        
        const todayRoutineObj = await db.getFirstAsync<any>(
          "SELECT * FROM routines WHERE day_of_week = ? LIMIT 1",
          [todayIdx]
        );
        
        const isWorkout = todayRoutineObj && todayRoutineObj.is_rest !== 1;
        const workoutName = todayRoutineObj?.name || '';
        
        setIsWorkoutDayQuest(isWorkout);
        setCurrentWorkoutName(workoutName);
        
        if (isWorkout) {
          setQuestItems([
            { id: '1', label: `Hoàn thành buổi tập: ${workoutName}`, completed: false },
            { id: '2', label: 'Hấp thu nước: Đạt mục tiêu 2000ml', completed: false },
          ]);
        } else {
          setQuestItems([
            { id: '1', label: 'Cho cơ bắp nghỉ ngơi (Rest Day)', completed: true },
            { id: '2', label: 'Đo lường thể trạng: Ghi nhận Cân nặng', completed: false },
            { id: '3', label: 'Hấp thu nước phục hồi: Đạt mục tiêu 2000ml', completed: false },
          ]);
        }
      } catch (e) {
        console.error("Failed to initialize quest items:", e);
      }
    };
    initQuest();
  }, []);

  // 1. Trigger Daily Quest
  const triggerDailyQuest = (isWorkout: boolean = true, workoutName: string = 'Đùi & Mông') => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('badum_welcome').catch(() => {});
    setIsWorkoutDayQuest(isWorkout);
    setCurrentWorkoutName(workoutName);

    if (isWorkout) {
      setQuestItems([
        { id: '1', label: `Hoàn thành buổi tập: ${workoutName}`, completed: false },
        { id: '2', label: 'Hấp thu nước: Đạt mục tiêu 2000ml', completed: false },
      ]);
    } else {
      setQuestItems([
        { id: '1', label: 'Cho cơ bắp nghỉ ngơi (Rest Day)', completed: true },
        { id: '2', label: 'Đo lường thể trạng: Ghi nhận Cân nặng', completed: false },
        { id: '3', label: 'Hấp thu nước phục hồi: Đạt mục tiêu 2000ml', completed: false },
      ]);
    }
    setDailyQuestVisible(true);
  };

  // Toggle Quest Item completion
  const toggleQuestItem = (id: string) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setQuestItems(prev => {
      const updated = prev.map(item => item.id === id ? { ...item, completed: !item.completed } : item);
      const allDone = updated.every(item => item.completed);
      if (allDone) {
        setTimeout(() => {
          playSFX('beew_expand').catch(() => {});
          if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          setDailyQuestVisible(false);
        }, 500);
      }
      return updated;
    });
  };

  // 2. Trigger Ambush Event
  const triggerAmbushEvent = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('badum_welcome').catch(() => {});
    setAmbushVisible(true);
  };

  // 3. Trigger Penalty Protocol
  const triggerPenaltyProtocol = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('badum_welcome').catch(() => {});

    // Roll random penalty
    const penalties: { type: PenaltyType; label: string; reps: number }[] = [
      { type: 'pushups', label: 'Thử thách Poseidon (Chống đẩy)', reps: 25 },
      { type: 'squats', label: 'Thử thách Atlas (Squats)', reps: 30 },
      { type: 'plank', label: 'Thử thách Chronos (Plank)', reps: 90 },
      { type: 'water', label: 'Thử thách Oceanus (Uống nước)', reps: 1500 },
    ];
    const rolled = penalties[Math.floor(Math.random() * penalties.length)];
    setSelectedPenalty(rolled);
    setPenaltyVisible(true);
  };

  // Complete Penalty
  const handleCompletePenalty = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('beew_expand').catch(() => {});
    setPenaltyVisible(false);
  };

  // 4. Trigger Level Up
  const triggerLevelUp = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('beew_expand').catch(() => {});
    setLevelUpVisible(true);
  };

  // 5. Trigger Limit Break
  const triggerLimitBreak = (exerciseName: string, weight: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    playSFX('beew_expand').catch(() => {});
    setLimitBreakData({ exercise: exerciseName, weight });
    setLimitBreakVisible(true);
  };

  return (
    <SystemQuestContext.Provider value={{
      triggerDailyQuest,
      triggerAmbushEvent,
      triggerPenaltyProtocol,
      triggerLevelUp,
      triggerLimitBreak,
      questItems,
      toggleQuestItem,
      isWorkoutDayQuest,
      currentWorkoutName
    }}>
      {children}

      {/* 1. Modal [DAILY QUEST] */}
      <AnimatedQuestCard visible={dailyQuestVisible} onClose={() => setDailyQuestVisible(false)} borderColor="#00F5D4">
        <Text style={[styles.questHeader, { color: '#00F5D4' }]}>[ NHIỆM VỤ HẰNG NGÀY ]</Text>
        <Text style={styles.questSubtitle}>
          {isWorkoutDayQuest ? '"VƯỢT NGƯỠNG SỨC MẠNH"' : '"HỒI PHỤC NĂNG LƯỢNG"'}
        </Text>

        <View style={styles.separator} />

        <View style={{ gap: 12, marginVertical: 8 }}>
          {questItems.map(item => (
            <TouchableOpacity key={item.id} style={styles.checkRow} onPress={() => toggleQuestItem(item.id)}>
              <View style={[styles.checkbox, item.completed && styles.checkboxCompleted]}>
                {item.completed && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={[styles.checkLabel, item.completed && styles.checkLabelCompleted]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.separator} />
        <Text style={styles.warningText}>*Hình phạt kích hoạt nếu thất bại trước 23:59.*</Text>

        <TouchableOpacity style={[styles.btnAction, { backgroundColor: '#00F5D4' }]} onPress={() => setDailyQuestVisible(false)}>
          <Text style={styles.btnTextBlack}>CHẤP NHẬN</Text>
        </TouchableOpacity>
      </AnimatedQuestCard>

      {/* 2. Modal [AMBUSH EVENT] */}
      <AnimatedQuestCard visible={ambushVisible} onClose={() => setAmbushVisible(false)} borderColor="#FF007F">
        <Text style={[styles.questHeader, { color: '#FF007F' }]}>[ SỰ KIỆN BẤT NGỜ ]</Text>
        <Text style={styles.questSubtitle}>"THỬ THÁCH ĐỘT XUẤT"</Text>

        <View style={styles.separator} />

        <Text style={styles.detailText}>
          Đột phá cường độ: Thực hiện hiệp tiếp theo với kỹ thuật Tempo chậm (hạ tạ trong 3 giây) để kích thích tối đa sợi cơ!
        </Text>

        <View style={styles.separator} />
        <Text style={styles.rewardText}>Thưởng: +1.5x XP cho buổi tập này</Text>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <TouchableOpacity style={[styles.btnHalf, { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#FF007F' }]} onPress={() => setAmbushVisible(false)}>
            <Text style={{ color: '#FF007F', fontWeight: '800', fontSize: 13 }}>BỎ QUA</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnHalf, { backgroundColor: '#FF007F' }]} onPress={() => {
            playSFX('beew_expand').catch(() => {});
            setAmbushVisible(false);
          }}>
            <Text style={styles.btnTextBlack}>CHẤP NHẬN</Text>
          </TouchableOpacity>
        </View>
      </AnimatedQuestCard>

      {/* 3. Modal [PENALTY PROTOCOL] */}
      <AnimatedQuestCard visible={penaltyVisible} onClose={() => setPenaltyVisible(false)} borderColor="#FF3B30">
        <Text style={[styles.questHeader, { color: '#FF3B30' }]}>[ HÌNH PHẠT HỆ THỐNG ]</Text>
        <Text style={styles.questSubtitle}>"THẤT BẠI NHIỆM VỤ NGÀY HÔM QUA"</Text>

        <View style={styles.separator} />

        <Text style={[styles.detailText, { textAlign: 'center', fontSize: 13, color: '#FFFFFF', paddingHorizontal: 8 }]}>
          Kích hoạt: {selectedPenalty.label}
        </Text>
        
        <Text style={styles.penaltyTargetText}>
          Yêu cầu: {selectedPenalty.type === 'water' ? `${selectedPenalty.reps} ml` : `${selectedPenalty.reps} cái`}
        </Text>

        <View style={styles.separator} />
        <Text style={styles.warningText}>*Hoàn thành để mở khóa.*</Text>

        <TouchableOpacity style={[styles.btnAction, { backgroundColor: '#FF3B30' }]} onPress={handleCompletePenalty}>
          <Text style={styles.btnTextWhite}>HOÀN THÀNH HÌNH PHẠT</Text>
        </TouchableOpacity>
      </AnimatedQuestCard>

      {/* 4. Modal [LEVEL UP] */}
      <AnimatedQuestCard visible={levelUpVisible} onClose={() => setLevelUpVisible(false)} borderColor="#00F5D4" alignItems="center">
        <Text style={[styles.questHeader, { color: '#00F5D4', fontSize: 24, letterSpacing: 2 }]}>[ LEVEL UP ]</Text>
        
        <View style={styles.hudBadgeContainer}>
          <Text style={styles.hudBadgeLevel}>LEVEL UP</Text>
        </View>

        <Text style={styles.levelCongratText}>
          Chúc mừng! Cấp độ tập luyện của bạn đã được nâng cao. Hãy tiếp tục kiên trì tập luyện để bứt phá hiệu suất!
        </Text>

        <TouchableOpacity style={[styles.btnAction, { backgroundColor: '#00F5D4', width: '100%', marginTop: 12 }]} onPress={() => setLevelUpVisible(false)}>
          <Text style={styles.btnTextBlack}>ĐỒNG Ý</Text>
        </TouchableOpacity>
      </AnimatedQuestCard>

      {/* 5. Modal [LIMIT BREAK] */}
      <AnimatedQuestCard visible={limitBreakVisible} onClose={() => setLimitBreakVisible(false)} borderColor="#FFFFFF" alignItems="center">
        <Text style={[styles.questHeader, { color: '#FFFFFF', letterSpacing: 2 }]}>[ LIMIT BREAK ]</Text>
        <Text style={[styles.questSubtitle, { color: '#8E8E93' }]}>VƯỢT QUA GIỚI HẠN BẢN THÂN</Text>

        <View style={styles.separator} />

        <Text style={styles.limitBreakLabel}>{limitBreakData.exercise}</Text>
        <Text style={styles.limitBreakValue}>+{limitBreakData.weight}kg</Text>

        <Text style={styles.limitBreakDesc}>
          Ghi nhận kỷ lục cá nhân mới. Chỉ số sức mạnh của bạn đã được cập nhật thành công!
        </Text>

        <TouchableOpacity style={[styles.btnAction, { backgroundColor: '#FFFFFF', width: '100%' }]} onPress={() => setLimitBreakVisible(false)}>
          <Text style={styles.btnTextBlack}>TIẾP TỤC</Text>
        </TouchableOpacity>
      </AnimatedQuestCard>
    </SystemQuestContext.Provider>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  questCard: {
    width: '100%',
    backgroundColor: '#0C0C0E',
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 20,
    shadowColor: '#00',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  questHeader: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 1,
    marginBottom: 8,
  },
  questSubtitle: {
    color: '#E3E3E3',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  separator: {
    height: 0.5,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 12,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCompleted: {
    backgroundColor: '#00F5D4',
    borderColor: '#00F5D4',
  },
  checkMark: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '900',
  },
  checkLabel: {
    flex: 1,
    color: '#CCCCCC',
    fontSize: 13,
    fontWeight: '600',
  },
  checkLabelCompleted: {
    color: 'rgba(255, 255, 255, 0.3)',
    textDecorationLine: 'line-through',
  },
  warningText: {
    color: '#8E8E93',
    fontSize: 11,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: 16,
  },
  rewardText: {
    color: '#E3E3E3',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
  },
  detailText: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 20,
  },
  penaltyTargetText: {
    color: '#FF3B30',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    marginVertical: 8,
    letterSpacing: 1,
  },
  levelCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: '#00F5D4',
    backgroundColor: 'rgba(0, 245, 212, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  levelText: {
    color: '#00F5D4',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
  },
  levelCongratText: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  limitBreakLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  limitBreakValue: {
    color: '#FFFFFF',
    fontSize: 48,
    fontWeight: '900',
    textAlign: 'center',
    marginVertical: 8,
  },
  limitBreakDesc: {
    color: '#A3A3A3',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  btnAction: {
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  btnHalf: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnTextBlack: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
  },
  btnTextWhite: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  hudBadgeContainer: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 245, 212, 0.3)',
    backgroundColor: 'rgba(0, 245, 212, 0.04)',
    marginVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudBadgeLevel: {
    color: '#00F5D4',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 3,
  },
  statsContainer: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    marginBottom: 16,
    gap: 10,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  statLabel: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  statValue: {
    color: '#00F5D4',
    fontSize: 12,
    fontWeight: '900',
  },
});
