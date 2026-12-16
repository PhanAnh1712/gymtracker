import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
} from 'react-native';
import { X, Check, Flame, Plus, Minus, Award } from 'lucide-react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import { getDatabase, awardXP, updateStreak, getUserProfile } from '@/database/db';
import { useLanguage } from '@/context/LanguageContext';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { SlideInDown, FadeIn, Easing } from 'react-native-reanimated';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AlternativeWorkoutSheetProps {
  visible: boolean;
  onClose: () => void;
  onLogSuccess: () => void;
  language: string;
}

const ACTIVITIES = [
  {
    id: 'running',
    iconName: 'run' as const,
    color: '#FF6B6B',
    bgGradient: ['#2D1919', '#140C0C'],
    glowColor: 'rgba(255, 107, 107, 0.15)',
    met: 8.0,
    kcalPerMin: 10,
  },
  {
    id: 'swimming',
    iconName: 'swim' as const,
    color: '#5883F4',
    bgGradient: ['#141E33', '#0B101C'],
    glowColor: 'rgba(88, 131, 244, 0.15)',
    met: 7.0,
    kcalPerMin: 8,
  },
  {
    id: 'badminton',
    iconName: 'badminton' as const,
    color: '#38BDF8',
    bgGradient: ['#142533', '#0B131C'],
    glowColor: 'rgba(56, 189, 248, 0.15)',
    met: 5.5,
    kcalPerMin: 7,
  },
  {
    id: 'cycling',
    iconName: 'bike' as const,
    color: '#00F5D4',
    bgGradient: ['#102E2B', '#081715'],
    glowColor: 'rgba(0, 245, 212, 0.12)',
    met: 6.0,
    kcalPerMin: 8,
  },
  {
    id: 'walking',
    iconName: 'walk' as const,
    color: '#A3A3A3',
    bgGradient: ['#1E1E22', '#0A0A0C'],
    glowColor: 'rgba(255, 255, 255, 0.08)',
    met: 3.5,
    kcalPerMin: 4.5,
  }
];

const DURATIONS = [15, 30, 45, 60, 90];

export default function AlternativeWorkoutSheet({
  visible,
  onClose,
  onLogSuccess,
  language
}: AlternativeWorkoutSheetProps) {
  const { t } = useLanguage();
  const [selectedSport, setSelectedSport] = useState(ACTIVITIES[0]);
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(false);
  const [userWeight, setUserWeight] = useState(70);
  const [manualKcal, setManualKcal] = useState<string | null>(null);

  React.useEffect(() => {
    const loadWeight = async () => {
      try {
        const profile = await getUserProfile();
        if (profile && profile.weight > 0) {
          setUserWeight(profile.weight);
        }
      } catch (e) {
        console.log(e);
      }
    };
    if (visible) {
      loadWeight();
      setManualKcal(null);
    }
  }, [visible]);

  const proposedKcal = Math.round((selectedSport.met * 3.5 * userWeight / 200) * duration);
  const calculatedKcal = manualKcal !== null ? (parseInt(manualKcal, 10) || 0) : proposedKcal;
  const xpReward = Math.round(duration * 1.67);

  const handleSelectSport = (sport: typeof ACTIVITIES[0]) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setSelectedSport(sport);
  };

  const handleSelectDuration = (dur: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    setDuration(dur);
  };

  const handleAdjustDuration = (amount: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setDuration(prev => Math.max(5, Math.min(300, prev + amount)));
  };

  const handleConfirmLog = async () => {
    setLoading(true);
    try {
      const db = await getDatabase();
      const now = new Date();
      const startStr = now.toISOString();
      // Calculate end time
      const end = new Date(now.getTime() + duration * 60000);
      const endStr = end.toISOString();
      const localDateStr = now.toLocaleDateString('en-CA'); // YYYY-MM-DD
      const timezoneStr = Intl.DateTimeFormat().resolvedOptions().timeZone || '';

      const sportName = t(`workout.activity.${selectedSport.id}.name`);

      const notesText = t('workout.log_notes', {
        sport: sportName,
        duration,
        kcal: calculatedKcal
      });

      // 1. Insert session record to database
      await db.runAsync(
        `INSERT INTO workout_sessions (routine_id, name, start_time, end_time, status, total_volume, total_sets, total_reps, xp_earned, notes, local_date, timezone)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [null, sportName, startStr, endStr, 'completed', 0, 0, 0, xpReward, notesText, localDateStr, timezoneStr]
      );

      // 2. Award XP to user profile
      const xpResult = await awardXP(xpReward);

      // 3. Update active streak
      const newStreak = await updateStreak();

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      const alertTitle = t('workout.log_success_title');
      let alertMsg = t('workout.log_success_msg', {
        sport: sportName,
        duration,
        xp: xpReward,
        streak: newStreak
      });

      if (xpResult.leveledUp) {
        alertMsg += t('workout.log_levelup_msg', {
          level: xpResult.newLevel
        });
      }

      Alert.alert(alertTitle, alertMsg, [
        {
          text: 'OK',
          onPress: () => {
            onLogSuccess();
            onClose();
          }
        }
      ]);
    } catch (e) {
      console.error('Failed to log alternative workout:', e);
      Alert.alert(t('common.error'), t('workout.log_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* [Animation Polish] Backdrop dimming overlay 0 -> 0.6 */}
        <Animated.View 
          entering={FadeIn.duration(280).easing(Easing.out(Easing.quad))}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]} 
        />
        <TouchableOpacity
          style={styles.dismissArea}
          activeOpacity={1}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        />
        
        {/* [Animation Polish] Critically damped spring */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ width: '100%' }}
        >
        <Animated.View 
          entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} 
          style={styles.sheetContainer}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                {t('workout.alternative_title')}
              </Text>
              <Text style={styles.subtitle}>
                {t('workout.alternative_subtitle')}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <X size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* List of Alternative Sports */}
            <Text style={styles.sectionTitle}>
              {t('workout.select_activity')}
            </Text>

            {ACTIVITIES.map((sport) => {
              const isSelected = selectedSport.id === sport.id;
              return (
                <TouchableOpacity
                  key={sport.id}
                  style={[styles.sportCard, isSelected && { borderColor: sport.color }]}
                  onPress={() => handleSelectSport(sport)}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={sport.bgGradient as any}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  {isSelected && (
                    <LinearGradient
                      colors={[sport.glowColor, 'rgba(0,0,0,0)']}
                      style={StyleSheet.absoluteFill}
                      start={{ x: 1, y: 0 }}
                      end={{ x: 0, y: 1 }}
                    />
                  )}
                  
                  <View style={[styles.sportIconBubble, { backgroundColor: isSelected ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)', borderColor: isSelected ? sport.color : 'rgba(255,255,255,0.05)' }]}>
                    <MaterialCommunityIcons name={sport.iconName} size={18} color={isSelected ? sport.color : Colors.textSecondary} />
                  </View>

                  <View style={styles.sportInfo}>
                    <Text style={[styles.sportName, isSelected && { color: '#FFFFFF', fontWeight: '800' }]}>
                      {t(`workout.activity.${sport.id}.name`)}
                    </Text>
                    <Text style={styles.sportDesc} numberOfLines={1} ellipsizeMode="tail">
                      {t(`workout.activity.${sport.id}.desc`)}
                    </Text>
                  </View>

                  {isSelected && (
                    <View style={[styles.selectedCheckBubble, { backgroundColor: sport.color }]}>
                      <Check size={10} color="#050505" strokeWidth={3.5} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            {/* Duration Selector */}
            <Text style={[styles.sectionTitle, { marginTop: Spacing.xl }]}>
              {t('workout.training_duration')}
            </Text>
            
            {/* Custom adjustment stepper */}
            <View style={styles.customDurationContainer}>
              <TouchableOpacity
                onPress={() => handleAdjustDuration(-5)}
                style={styles.stepperBtn}
                activeOpacity={0.7}
              >
                <Minus size={18} color="#FFFFFF" strokeWidth={3} />
              </TouchableOpacity>

              <View style={styles.durationDisplayBox}>
                <Text style={styles.durationBigNumber}>{duration}</Text>
                <Text style={styles.durationUnitText}>
                  {t('workout.minutes')}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => handleAdjustDuration(5)}
                style={styles.stepperBtn}
                activeOpacity={0.7}
              >
                <Plus size={18} color="#FFFFFF" strokeWidth={3} />
              </TouchableOpacity>
            </View>

            {/* Quick Presets Row */}
            <View style={styles.durationRow}>
              {DURATIONS.map((dur) => {
                const isDurSelected = duration === dur;
                return (
                  <TouchableOpacity
                    key={dur}
                    style={[styles.durationChip, isDurSelected && styles.durationChipActive]}
                    onPress={() => handleSelectDuration(dur)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.durationChipText, isDurSelected && styles.durationChipTextActive]}>
                      {dur}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Summary Box */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryItem}>
                <Flame size={16} color="#FF6820" fill="#FF6820" style={{ marginRight: 6 }} />
                <Text style={styles.summaryLabel}>
                  {t('workout.est_calories')}
                </Text>
                <View style={styles.kcalInputContainer}>
                  <TextInput
                    style={styles.kcalInput}
                    keyboardType="numeric"
                    value={manualKcal !== null ? manualKcal : proposedKcal.toString()}
                    onChangeText={(text) => setManualKcal(text.replace(/[^0-9]/g, ''))}
                    placeholder={proposedKcal.toString()}
                    placeholderTextColor="#6B6B6B"
                  />
                  <Text style={styles.kcalInputUnit}>kcal</Text>
                </View>
              </View>
              <View style={[styles.summaryItem, { marginTop: 10 }]}>
                <Award size={16} color={Colors.gold} style={{ marginRight: 6 }} />
                <Text style={styles.summaryLabel}>
                  {t('workout.xp_reward')}
                </Text>
                <Text style={[styles.summaryValue, { color: Colors.gold }]}>
                  +{xpReward} XP
                </Text>
              </View>
            </View>

            {/* Log Button */}
            <TouchableOpacity
              style={[styles.logBtn, loading && { opacity: 0.7 }]}
              onPress={handleConfirmLog}
              disabled={loading}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#FFFFFF', '#E6E6E6']}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
              />
              <Text style={styles.logBtnText}>
                {loading
                  ? t('workout.saving')
                  : t('workout.log_activity')}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheetContainer: {
    height: SCREEN_HEIGHT * 0.82,
    backgroundColor: Colors.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderMuted,
  },
  title: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    backgroundColor: Colors.elevatedControl,
    borderRadius: 99,
  },
  scrollList: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl + 40,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs - 1,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
    marginBottom: Spacing.md,
  },
  sportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  cornerGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 90,
    height: 90,
  },
  sportIconBubble: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  sportInfo: {
    flex: 1,
  },
  sportName: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  sportDesc: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    marginTop: 3,
  },
  selectedCheckBubble: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.md,
  },
  customDurationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginBottom: Spacing.md,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationDisplayBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationBigNumber: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1,
  },
  durationUnitText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: -2,
    letterSpacing: 0.5,
  },
  durationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  durationChip: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
  },
  durationChipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  durationChipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  durationChipTextActive: {
    color: '#050505',
  },
  summaryCard: {
    backgroundColor: 'rgba(255,255,255,0.01)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    padding: 16,
    marginTop: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    flex: 1,
  },
  summaryValue: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  logBtn: {
    width: '100%',
    height: 52,
    borderRadius: Radius.button,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    marginTop: Spacing.sm,
  },
  logBtnText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.heavy,
    letterSpacing: 0.5,
  },
  kcalInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 32,
    marginLeft: 'auto',
  },
  kcalInput: {
    color: '#FF6820',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    textAlign: 'right',
    padding: 0,
    width: 60,
  },
  kcalInputUnit: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginLeft: 4,
    fontWeight: FontWeight.semibold,
  },
});
