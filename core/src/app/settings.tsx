import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
  Platform,
  Pressable,
  Keyboard,
  KeyboardAvoidingView,
} from 'react-native';
import { router } from 'expo-router';
import { 
  ArrowLeft, 
  ChevronRight, 
  User, 
  Dumbbell, 
  Bell, 
  Database, 
  Lock,
  X,
  Scale,
  Calendar,
  Clock,
  ShieldAlert,
  Globe,
  Flame,
  Droplets,
  Footprints,
  Minus,
  Plus,
} from 'lucide-react-native';
import Animated, { 
  FadeIn, 
  SlideInDown, 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  interpolateColor 
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '@/constants/theme';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  getUserProfile,
  updateUserProfile,
  upsertDailyStepsBatch,
} from '@/database/db';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleWorkoutReminder,
  cancelWorkoutReminders,
  scheduleWeeklyReviewNotification,
  refreshStreakGuardNotification,
  scheduleHydrationNotifications,
  scheduleMeasurementReminder,
} from '@/utils/notifications';
import { useLanguage } from '@/context/LanguageContext';
import { ScreenTransition, RulerPicker, EffortSlider } from '@/components/core';
import PrimaryButton from '@/components/core/PrimaryButton';
import { playSFX } from '@/utils/audio';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as DocumentPicker from 'expo-document-picker';
import * as Notifications from 'expo-notifications';
import { LinearGradient } from 'expo-linear-gradient';


const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface PremiumSwitchProps {
  value: boolean;
  onValueChange: (val: boolean) => void;
}

const PremiumSwitch = ({ value, onValueChange }: PremiumSwitchProps) => {
  const animatedValue = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    animatedValue.value = withTiming(value ? 1 : 0, { duration: 200 });
  }, [value]);

  const toggleSwitch = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    playSFX('bop_high').catch(() => {});
    onValueChange(!value);
  };

  const animatedTrackStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      animatedValue.value,
      [0, 1],
      ['#181818', Colors.gold]
    );

    return {
      backgroundColor,
    };
  });

  const animatedKnobStyle = useAnimatedStyle(() => {
    const backgroundColor = interpolateColor(
      animatedValue.value,
      [0, 1],
      ['#6B6B6B', '#050505']
    );

    const translateX = animatedValue.value * 24; 

    return {
      backgroundColor,
      transform: [{ translateX }],
    };
  });

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={toggleSwitch}
      style={styles.switchPressableArea}
    >
      <Animated.View style={[styles.switchTrack, animatedTrackStyle]}>
        <Animated.View style={[styles.switchKnob, animatedKnobStyle]} />
      </Animated.View>
    </TouchableOpacity>
  );
};

interface SettingsRowProps {
  icon: any;
  title: string;
  value?: string;
  onPress?: () => void;
  hasSwitch?: boolean;
  switchValue?: boolean;
  onSwitchChange?: (val: boolean) => void;
  danger?: boolean;
}

const SettingsRow = ({ 
  icon: Icon, 
  title, 
  value, 
  onPress, 
  hasSwitch, 
  switchValue, 
  onSwitchChange, 
  danger 
}: SettingsRowProps) => {
  const handlePress = () => {
    if (onPress) {
      playSFX(danger ? 'dingdoo_skip' : 'bop_high').catch(() => {});
      onPress();
    }
  };

  return (
    <TouchableOpacity
      style={[styles.row, danger && styles.rowDanger]}
      onPress={hasSwitch ? undefined : handlePress}
      disabled={hasSwitch}
      activeOpacity={0.7}
    >
      <View style={styles.rowLeft}>
        <View style={[styles.rowIconWrapper, danger && styles.rowIconWrapperDanger]}>
          <Icon size={14} color={danger ? '#FF3B30' : '#A3A3A3'} strokeWidth={2.2} />
        </View>
        <Text 
          style={[styles.rowTitle, danger && styles.rowTitleDanger]} 
          numberOfLines={1} 
          ellipsizeMode="tail"
        >
          {title}
        </Text>
      </View>
      <View style={styles.rowRight}>
        {hasSwitch ? (
          <PremiumSwitch
            value={switchValue || false}
            onValueChange={onSwitchChange || (() => {})}
          />
        ) : (
          <>
            {value && (
              <Text style={styles.rowValue} numberOfLines={1} ellipsizeMode="tail">
                {value}
              </Text>
            )}
            <ChevronRight size={13} color="#555555" style={{ marginLeft: 6 }} />
          </>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default function SettingsScreen() {
  const { t, language, setLanguage } = useLanguage();
  const [loading, setLoading] = useState(true);
  
  // Profile settings state
  const [profile, setProfile] = useState<any>(null);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goal, setGoal] = useState('muscle');
  const [experience, setExperience] = useState('intermediate');
  const [unit, setUnit] = useState('kg');
  
  // Extra settings state
  const [trainingDays, setTrainingDays] = useState(4);
  const [equipment, setEquipment] = useState<string[]>([]);
  const [duration, setDuration] = useState(60);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [dailyStepGoal, setDailyStepGoal] = useState(8000);
  
  // Reminders state
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('18:00');
  const [pickerHours, setPickerHours] = useState(18);
  const [pickerMinutes, setPickerMinutes] = useState(0);

  const hourScrollRef = useRef<any>(null);
  const minScrollRef = useRef<any>(null);

  const [timerAlertsEnabled, setTimerAlertsEnabled] = useState(true);
  const [weeklyReviewEnabled, setWeeklyReviewEnabled] = useState(true);
  const [streakAlertsEnabled, setStreakAlertsEnabled] = useState(true);
  const [hydrationAlertsEnabled, setHydrationAlertsEnabled] = useState(false);
  const [measurementAlertsEnabled, setMeasurementAlertsEnabled] = useState(false);

  // Bottom Sheet States
  const [sheetType, setSheetType] = useState<
    'goal' | 'experience' | 'unit' | 'duration' | 'language' | 
    'nameEdit' | 'bodyEdit' | 'days' | 'equipment' | 'limitations' | 
    'reminderTime' | 'stepGoal' | null
  >(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [tempValue, setTempValue] = useState<any>(null);
  const [tempStepGoalInput, setTempStepGoalInput] = useState('8000');

  // Form Temp States
  const [tempName, setTempName] = useState('');
  const [tempAge, setTempAge] = useState('');
  const [tempHeight, setTempHeight] = useState(170);
  const [tempWeight, setTempWeight] = useState(70);
  const [tempTime, setTempTime] = useState('18:00');



  const [confirmTextHistory, setConfirmTextHistory] = useState('');
  const [confirmTextAccount, setConfirmTextAccount] = useState('');

  // 2-Step deletion states
  const [clearHistoryStep, setClearHistoryStep] = useState(0);
  const [deleteAccountStep, setDeleteAccountStep] = useState(0);

  const handleExportData = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      playSFX('bading_success').catch(() => {});

      const db = await getDatabase();
      const safeSelectAll = async (tableName: string) => {
        try {
          return await db.getAllAsync(`SELECT * FROM ${tableName}`);
        } catch {
          return [];
        }
      };

      const exportPayload = {
        version: 2,
        exported_at: new Date().toISOString(),
        profile: await safeSelectAll('user_profile'),
        routines: await safeSelectAll('routines'),
        routine_exercises: await safeSelectAll('routine_exercises'),
        workout_sessions: await safeSelectAll('workout_sessions'),
        set_logs: await safeSelectAll('set_logs'),
        personal_records: await safeSelectAll('personal_records'),
        user_milestones: await safeSelectAll('user_milestones'),
        daily_steps: await safeSelectAll('daily_steps'),
        water_logs: await safeSelectAll('water_logs'),
        calorie_logs: await safeSelectAll('calorie_logs'),
        weight_logs: await safeSelectAll('weight_logs'),
        body_measurements: await safeSelectAll('body_measurements'),
        workout_session_unlocks: await safeSelectAll('workout_session_unlocks'),
        preferences: {
          daily_step_goal: dailyStepGoal,
          reminder_time: reminderTime,
        },
      };

      const jsonStr = JSON.stringify(exportPayload, null, 2);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const backupFile = new File(Paths.cache, `core_workout_backup_${dateStamp}.json`);
      backupFile.create({ overwrite: true });
      await backupFile.write(jsonStr);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(backupFile.uri, {
          mimeType: 'application/json',
          dialogTitle: language === 'vi' ? 'Xuất dữ liệu tập luyện' : 'Export Workout Data',
          UTI: 'public.json',
        });
      } else {
        Alert.alert(
          language === 'vi' ? 'Không hỗ trợ' : 'Not Supported',
          language === 'vi'
            ? 'Thiết bị không hỗ trợ tính năng chia sẻ tệp.'
            : 'Sharing is not supported on this device.'
        );
      }
    } catch (e: any) {
      console.error('Failed to export data:', e);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi'
          ? 'Không thể xuất dữ liệu: ' + (e?.message || 'Unknown error')
          : 'Failed to export data: ' + (e?.message || 'Unknown error')
      );
    }
  };

  const handleImportData = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }

      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const fileUri = result.assets[0].uri;
      let fileContent = '';
      try {
        fileContent = await new File(fileUri).text();
      } catch {
        const resp = await fetch(fileUri);
        fileContent = await resp.text();
      }

      const importPayload = JSON.parse(fileContent);

      if (!importPayload.profile || !importPayload.routines) {
        throw new Error(
          language === 'vi'
            ? 'Định dạng file sao lưu không hợp lệ.'
            : 'Invalid backup file format.'
        );
      }

      Alert.alert(
        language === 'vi' ? 'Xác nhận khôi phục' : 'Confirm Restore',
        language === 'vi'
          ? 'Tất cả dữ liệu hiện tại trong app sẽ bị ghi đè hoàn toàn bởi bản sao lưu này. Bạn có chắc chắn muốn tiếp tục?'
          : 'All current data in the app will be completely overwritten by this backup. Are you sure you want to continue?',
        [
          { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
          {
            text: language === 'vi' ? 'Khôi phục ngay' : 'Restore Now',
            style: 'destructive',
            onPress: async () => {
              setLoading(true);
              try {
                const db = await getDatabase();

                const tables = [
                  { name: 'user_profile', data: importPayload.profile },
                  { name: 'routines', data: importPayload.routines },
                  { name: 'routine_exercises', data: importPayload.routine_exercises },
                  { name: 'workout_sessions', data: importPayload.workout_sessions },
                  { name: 'set_logs', data: importPayload.set_logs },
                  { name: 'personal_records', data: importPayload.personal_records },
                  { name: 'user_milestones', data: importPayload.user_milestones },
                  { name: 'daily_steps', data: importPayload.daily_steps },
                  { name: 'water_logs', data: importPayload.water_logs },
                  { name: 'calorie_logs', data: importPayload.calorie_logs },
                  { name: 'weight_logs', data: importPayload.weight_logs },
                  { name: 'body_measurements', data: importPayload.body_measurements },
                  { name: 'workout_session_unlocks', data: importPayload.workout_session_unlocks },
                ];

                await db.withTransactionAsync(async () => {
                  for (const table of tables) {
                    if (table.data && Array.isArray(table.data)) {
                      const colRows = await db
                        .getAllAsync<{ name: string }>(`PRAGMA table_info(${table.name})`)
                        .catch(() => []);
                      if (colRows.length === 0) continue;
                      const validCols = new Set(colRows.map((c) => c.name));

                      await db.runAsync(`DELETE FROM ${table.name}`);
                      for (const row of table.data) {
                        if (!row || typeof row !== 'object') continue;
                        const keys = Object.keys(row).filter((k) => validCols.has(k));
                        if (keys.length === 0) continue;
                        const values = keys.map((k) => row[k]);
                        const placeholders = keys.map(() => '?').join(', ');
                        const sql = `INSERT OR REPLACE INTO ${table.name} (${keys.join(', ')}) VALUES (${placeholders})`;
                        await db.runAsync(sql, values as any[]);
                      }
                    }
                  }
                });

                const restoredStepGoal = Number(importPayload.preferences?.daily_step_goal);
                if (
                  Number.isFinite(restoredStepGoal) &&
                  restoredStepGoal >= 1000 &&
                  restoredStepGoal <= 50000
                ) {
                  const clampedGoal = Math.round(restoredStepGoal);
                  setDailyStepGoal(clampedGoal);
                  await AsyncStorage.setItem('daily_step_goal', String(clampedGoal));
                }

                if (Platform.OS !== 'web') {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                }
                playSFX('badading_celebration').catch(() => {});

                Alert.alert(
                  language === 'vi' ? 'Thành công' : 'Success',
                  language === 'vi'
                    ? 'Dữ liệu của bạn đã được khôi phục thành công. Vui lòng khởi động lại app để áp dụng.'
                    : 'Your data has been successfully restored. Please restart the app to apply changes.',
                  [{ text: 'OK', onPress: () => router.replace('/') }]
                );
              } catch (err: any) {
                console.error(err);
                Alert.alert(
                  language === 'vi' ? 'Lỗi' : 'Error',
                  language === 'vi'
                    ? 'Khôi phục dữ liệu thất bại: ' + (err?.message || 'Unknown error')
                    : 'Restore failed: ' + (err?.message || 'Unknown error')
                );
              } finally {
                setLoading(false);
              }
            },
          },
        ]
      );
    } catch (e: any) {
      console.error('Failed to import data:', e);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi'
          ? 'Không thể mở hoặc phân tích file: ' + (e?.message || 'Unknown error')
          : 'Cannot open or parse file: ' + (e?.message || 'Unknown error')
      );
    }
  };

  const handleExportPhotos = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      playSFX('bading_success').catch(() => {});

      const db = await getDatabase();
      const sessions = await db.getAllAsync<{ photo_uri: string }>(
        'SELECT photo_uri FROM workout_sessions WHERE photo_uri IS NOT NULL AND photo_uri != ""'
      );

      const validPhotos = sessions.filter((s) => s.photo_uri);

      if (validPhotos.length === 0) {
        Alert.alert(
          language === 'vi' ? 'Thông báo' : 'Notice',
          language === 'vi'
            ? 'Bạn chưa lưu ảnh kỷ niệm tập luyện nào để xuất!'
            : 'You have not saved any workout photos to export!'
        );
        return;
      }

      const { status } = await requestPermissionsAsync(true);
      if (status !== 'granted') {
        Alert.alert(
          language === 'vi' ? 'Quyền truy cập' : 'Permission Required',
          language === 'vi'
            ? 'Vui lòng cấp quyền lưu vào Thư viện ảnh để tải ảnh về.'
            : 'Photo library permission is required to save photos.'
        );
        return;
      }

      let savedCount = 0;
      for (const session of validPhotos) {
        try {
          await Asset.create(session.photo_uri);
          savedCount++;
        } catch (e) {
          console.error('Failed to save photo:', session.photo_uri, e);
        }
      }

      if (savedCount > 0) {
        Alert.alert(
          language === 'vi' ? 'Thành công' : 'Success',
          language === 'vi'
            ? `Đã tải thành công ${savedCount} ảnh kỷ niệm vào Album ảnh của bạn.`
            : `Successfully saved ${savedCount} workout photos to your Photo Album.`
        );
      } else {
        Alert.alert(
          language === 'vi' ? 'Thất bại' : 'Failed',
          language === 'vi'
            ? 'Không thể lưu ảnh vào album.'
            : 'Failed to save photos to album.'
        );
      }
    } catch (e: any) {
      console.error('Failed to export photos:', e);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi'
          ? 'Không thể xuất ảnh: ' + (e?.message || 'Unknown error')
          : 'Failed to export photos: ' + (e?.message || 'Unknown error')
      );
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const p = (await getUserProfile()) as any;
      setProfile(p);
      setName(p.name);
      setAge(p.age > 0 ? p.age.toString() : '');
      setHeight(p.height > 0 ? p.height.toString() : '');
      setWeight(p.weight > 0 ? p.weight.toString() : '');
      setGoal(p.goal || 'muscle');
      setExperience(p.experience_level || 'intermediate');
      const savedWeightUnit = await AsyncStorage.getItem('weight_unit');
      setUnit(savedWeightUnit === 'lbs' ? 'lbs' : (p.unit || 'kg'));
      setTrainingDays(p.training_days_per_week || 4);
      setDuration(p.preferred_duration || 60);
      
      const equipArr = p.equipment ? p.equipment.split(',').filter(Boolean) : ['Dumbbell', 'Barbell', 'Bench'];
      setEquipment(equipArr);
      
      const limitArr = p.priority_muscles ? p.priority_muscles.split(',').filter(Boolean) : [];
      setLimitations(limitArr);

      // Load notifications configurations from AsyncStorage
      const savedRemindersEnabled = await AsyncStorage.getItem('reminders_enabled');
      const savedReminderTime = await AsyncStorage.getItem('reminder_time');
      const savedTimerAlertsEnabled = await AsyncStorage.getItem('timer_alerts_enabled');
      const savedWeeklyReviewEnabled = await AsyncStorage.getItem('weekly_review_enabled');
      const savedStreakAlertsEnabled = await AsyncStorage.getItem('streak_alerts_enabled');
      const savedHydrationAlertsEnabled = await AsyncStorage.getItem('hydration_alerts_enabled');
      const savedMeasurementAlertsEnabled = await AsyncStorage.getItem('measurement_alerts_enabled');
      const savedDailyStepGoal = await AsyncStorage.getItem('daily_step_goal');

      if (savedDailyStepGoal) {
        const parsedGoal = parseInt(savedDailyStepGoal, 10);
        if (!isNaN(parsedGoal) && parsedGoal >= 1000 && parsedGoal <= 50000) {
          setDailyStepGoal(parsedGoal);
        }
      }

      if (savedRemindersEnabled !== null) {
        setRemindersEnabled(savedRemindersEnabled === 'true');
      }
      if (savedReminderTime !== null) {
        setReminderTime(savedReminderTime);
      }
      if (savedTimerAlertsEnabled !== null) {
        setTimerAlertsEnabled(savedTimerAlertsEnabled === 'true');
      }
      if (savedWeeklyReviewEnabled !== null) {
        setWeeklyReviewEnabled(savedWeeklyReviewEnabled === 'true');
      }
      if (savedStreakAlertsEnabled !== null) {
        setStreakAlertsEnabled(savedStreakAlertsEnabled === 'true');
      }
      if (savedHydrationAlertsEnabled !== null) {
        setHydrationAlertsEnabled(savedHydrationAlertsEnabled === 'true');
      }
      if (savedMeasurementAlertsEnabled !== null) {
        setMeasurementAlertsEnabled(savedMeasurementAlertsEnabled === 'true');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const rescheduleReminders = async (enabled: boolean, timeStr: string) => {
    try {
      if (!enabled) {
        await cancelWorkoutReminders();
        return;
      }

      const parts = timeStr.split(':');
      const h = parseInt(parts[0], 10) || 18;
      const m = parseInt(parts[1], 10) || 0;

      // Schedule across all 7 days: workout days get routine-specific copy, rest days get recovery nudges
      await scheduleWorkoutReminder(h, m, [0, 1, 2, 3, 4, 5, 6], language);
    } catch (e) {
      console.warn('Failed to reschedule reminders:', e);
    }
  };



  const openOptionSheet = (type: typeof sheetType) => {
    setSheetType(type);
    
    if (type === 'goal') setTempValue(goal);
    else if (type === 'experience') setTempValue(experience);
    else if (type === 'unit') setTempValue(unit);
    else if (type === 'duration') setTempValue(duration);
    else if (type === 'language') setTempValue(language);
    else if (type === 'days') setTempValue(trainingDays);
    else if (type === 'equipment') setTempValue([...equipment]);
    else if (type === 'limitations') setTempValue([...limitations]);
    else if (type === 'nameEdit') {
      setTempName(name);
      setTempAge(age);
    } else if (type === 'bodyEdit') {
      setTempHeight(parseFloat(height) || 170);
      setTempWeight(parseFloat(weight) || 70);
    } else if (type === 'stepGoal') {
      setTempValue(dailyStepGoal);
      setTempStepGoalInput(String(dailyStepGoal));
    } else if (type === 'reminderTime') {
      setTempTime(reminderTime);
      const parts = reminderTime.split(':');
      const h = parseInt(parts[0], 10) || 0;
      const m = parseInt(parts[1], 10) || 0;
      setPickerHours(h);
      setPickerMinutes(m);
      setTimeout(() => {
        hourScrollRef.current?.scrollTo({ y: h * 44, animated: false });
        minScrollRef.current?.scrollTo({ y: m * 44, animated: false });
      }, 120);
    }
    
    setSheetVisible(true);
  };

  const handleApplyOption = async (newValue?: any) => {
    setSheetVisible(false);
    let hasChanged = false;
    let updateFields: any = {};

    const resolveValue = newValue !== undefined ? newValue : tempValue;

    if (sheetType === 'goal' && resolveValue !== goal) {
      setGoal(resolveValue);
      updateFields.goal = resolveValue;
      hasChanged = true;
    } else if (sheetType === 'experience' && resolveValue !== experience) {
      setExperience(resolveValue);
      updateFields.experience_level = resolveValue;
      hasChanged = true;
    } else if (sheetType === 'unit' && resolveValue !== unit) {
      setUnit(resolveValue);
      await AsyncStorage.setItem('weight_unit', resolveValue);
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
    } else if (sheetType === 'duration' && resolveValue !== duration) {
      setDuration(resolveValue);
      updateFields.preferred_duration = resolveValue;
      hasChanged = true;
    } else if (sheetType === 'language' && resolveValue !== language) {
      await setLanguage(resolveValue);
      updateFields.language = resolveValue;
      hasChanged = true;
    } else if (sheetType === 'days' && resolveValue !== trainingDays) {
      setTrainingDays(resolveValue);
      updateFields.training_days_per_week = resolveValue;
      hasChanged = true;
    } else if (sheetType === 'equipment') {
      const equipStr = tempValue.join(',');
      if (equipStr !== equipment.join(',')) {
        setEquipment(tempValue);
        updateFields.equipment = equipStr;
        hasChanged = true;
      }
    } else if (sheetType === 'limitations') {
      const limitStr = tempValue.join(',');
      if (limitStr !== limitations.join(',')) {
        setLimitations(tempValue);
        updateFields.priority_muscles = limitStr;
        hasChanged = true;
      }
    } else if (sheetType === 'nameEdit') {
      if (tempName.trim() !== name || tempAge !== age) {
        setName(tempName.trim());
        setAge(tempAge);
        updateFields.name = tempName.trim();
        updateFields.age = parseInt(tempAge, 10) || 0;
        hasChanged = true;
      }
    } else if (sheetType === 'bodyEdit') {
      const hStr = tempHeight.toString();
      const wStr = tempWeight.toString();
      if (hStr !== height || wStr !== weight) {
        setHeight(hStr);
        setWeight(wStr);
        updateFields.height = tempHeight;
        updateFields.weight = tempWeight;
        hasChanged = true;
      }
    } else if (sheetType === 'reminderTime') {
      const formattedTime = `${pickerHours.toString().padStart(2, '0')}:${pickerMinutes.toString().padStart(2, '0')}`;
      setReminderTime(formattedTime);
      await AsyncStorage.setItem('reminder_time', formattedTime);
      await rescheduleReminders(remindersEnabled, formattedTime);
    } else if (sheetType === 'stepGoal') {
      const parsedRaw =
        newValue !== undefined
          ? Number(newValue)
          : parseInt(tempStepGoalInput.replace(/[^0-9]/g, ''), 10);
      if (!parsedRaw || isNaN(parsedRaw) || parsedRaw < 1000 || parsedRaw > 50000) {
        Alert.alert(
          language === 'vi' ? 'Giá trị không hợp lệ' : 'Invalid Step Goal',
          language === 'vi'
            ? 'Vui lòng nhập mục tiêu từ 1.000 đến 50.000 bước/ngày.'
            : 'Please enter a goal between 1,000 and 50,000 steps/day.'
        );
        return;
      }
      const clamped = Math.round(parsedRaw);
      setDailyStepGoal(clamped);
      await AsyncStorage.setItem('daily_step_goal', String(clamped));
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
      upsertDailyStepsBatch([{ date: todayKey, steps: 0, goal: clamped }]).catch(() => {});
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    }

    if (hasChanged) {
      setLoading(true);
      try {
        await updateUserProfile(updateFields);
        

      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  const triggerTestNotification = async (
    type: 'reminders' | 'timer' | 'weekly' | 'streak' | 'hydration' | 'measurement'
  ) => {
    let title = '';
    let body = '';
    if (type === 'reminders') {
      title = language === 'vi' ? 'Đã bật nhắc lịch tập thông minh' : 'Smart Workout Reminders Active';
      body = language === 'vi'
        ? 'CORE sẽ tự động nhắc đúng tên buổi tập hôm đó và gợi ý phục hồi vào ngày nghỉ nhé.'
        : 'CORE will remind you with your exact daily split and rest-day recovery tips.';
    } else if (type === 'timer') {
      title = language === 'vi' ? 'Hết giờ nghỉ rồi!' : 'Rest Complete!';
      body = language === 'vi'
        ? 'Cơ bắp đã hồi sức — vào set tiếp theo thật tập trung nhé.'
        : 'Time to crush your next working set.';
    } else if (type === 'streak') {
      title = language === 'vi' ? 'Đã bật bảo vệ chuỗi tập' : 'Streak Protection Active';
      body = language === 'vi'
        ? 'Nếu lỡ bận quá 2 ngày chưa tập, CORE sẽ nhắc nhẹ để bạn không bị mất chuỗi nhé.'
        : 'CORE will gently nudge you after 48h of rest so your streak stays safe.';
    } else if (type === 'hydration') {
      title = language === 'vi' ? 'Đã bật nhắc nước & dinh dưỡng' : 'Hydration & Protein Active';
      body = language === 'vi'
        ? 'Mỗi ngày 10:00 và 15:30 sẽ có lời nhắc nhẹ để bạn uống đủ nước và nạp đủ đạm.'
        : 'Daily nudges at 10:00 AM and 3:30 PM to keep hydration & protein on track.';
    } else if (type === 'measurement') {
      title = language === 'vi' ? 'Đã bật nhắc đo cơ thể' : 'Body Check-in Active';
      body = language === 'vi'
        ? 'Sáng Chủ Nhật lúc 08:30, CORE sẽ nhắc bạn cân và cập nhật số đo lúc bụng đói.'
        : 'Every Sunday at 8:30 AM, CORE will remind you to log your body metrics.';
    } else if (type === 'weekly') {
      title = language === 'vi' ? 'Báo cáo hiệu suất' : 'Performance Review';
      try {
        const db = await getDatabase();
        const now = new Date();
        const currentDay = now.getDay();
        const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
        startOfWeek.setHours(0, 0, 0, 0);
        const startOfWeekStr = startOfWeek.toISOString();

        const volumeRes = await db.getFirstAsync<{ total: number }>(
          "SELECT SUM(total_volume) as total FROM workout_sessions WHERE status = 'completed' AND start_time >= ?",
          [startOfWeekStr]
        );
        const weeklyVol = volumeRes?.total || 0;

        const sessionsRes = await db.getFirstAsync<{ total: number }>(
          "SELECT COUNT(*) as total FROM workout_sessions WHERE status = 'completed' AND start_time >= ?",
          [startOfWeekStr]
        );
        const weeklySessions = sessionsRes?.total || 0;

        if (weeklySessions > 0) {
          body = language === 'vi'
            ? `Tuần này: hoàn thành ${weeklySessions} buổi tập, tích lũy ${weeklyVol.toLocaleString()} kg tạ. Nhấp để xem tiến trình.`
            : `This week: ${weeklySessions} sessions, ${weeklyVol.toLocaleString()} kg volume. Tap to view progress.`;
        } else {
          body = language === 'vi'
            ? 'Chưa có buổi tập nào trong tuần này. Hãy bắt đầu ngay hôm nay!'
            : 'No sessions logged this week. Start today to stay on track!';
        }
      } catch (dbErr) {
        console.warn('Failed to query db for weekly review stats:', dbErr);
        body = language === 'vi' 
          ? 'Báo cáo tuần đã sẵn sàng. Mở CORE để xem chi tiết.' 
          : 'Weekly report ready. Open CORE to check details.';
      }
    }

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: null,
      });
    } catch (err) {
      console.warn('Failed to fire test notification:', err);
    }
  };

  const handleToggleEquipment = (equip: string) => {
    setTempValue((prev: string[]) => {
      if (prev.includes(equip)) {
        return prev.filter(e => e !== equip);
      } else {
        return [...prev, equip];
      }
    });
  };

  const handleToggleLimitation = (limit: string) => {
    setTempValue((prev: string[]) => {
      if (prev.includes(limit)) {
        return prev.filter(e => e !== limit);
      } else {
        return [...prev, limit];
      }
    });
  };

  const triggerClearHistory = () => {
    setConfirmTextHistory('');
    setClearHistoryStep(1);
  };

  const confirmClearHistory = async () => {
    if (confirmTextHistory.toLowerCase() !== 'core') {
      Alert.alert(language === 'vi' ? 'Lỗi' : 'Error', language === 'vi' ? 'Vui lòng nhập chính xác "core" để xác nhận.' : 'Please enter "core" to confirm.');
      return;
    }
    setClearHistoryStep(0);
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.execAsync('DELETE FROM set_logs');
      await db.execAsync('DELETE FROM workout_sessions');
      await db.execAsync('DELETE FROM personal_records');
      await db.execAsync('DELETE FROM weight_logs');
      await db.execAsync('DELETE FROM water_logs');
      await db.execAsync('DELETE FROM calorie_logs');
      
      await db.runAsync('UPDATE user_profile SET level = 1, xp = 0, streak = 0, last_workout_date = NULL, avatar_uri = NULL');
      await db.execAsync('UPDATE badges SET unlocked = 0, unlocked_at = NULL');
      
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        t('common.success'),
        language === 'vi' ? 'Toàn bộ lịch sử tập luyện đã được xóa sạch.' : 'All workout history has been cleared.'
      );
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const triggerDeleteAccount = () => {
    setConfirmTextAccount('');
    setDeleteAccountStep(1);
  };

  const confirmDeleteAccount = async () => {
    if (confirmTextAccount.toLowerCase() !== 'core') {
      Alert.alert(language === 'vi' ? 'Lỗi' : 'Error', language === 'vi' ? 'Vui lòng nhập chính xác "core" để xác nhận.' : 'Please enter "core" to confirm.');
      return;
    }
    setDeleteAccountStep(0);
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.execAsync('DELETE FROM set_logs');
      await db.execAsync('DELETE FROM workout_sessions');
      await db.execAsync('DELETE FROM personal_records');
      await db.execAsync('DELETE FROM routine_exercises');
      await db.execAsync('DELETE FROM routines');
      await db.execAsync('DELETE FROM weight_logs');
      await db.execAsync('DELETE FROM water_logs');
      await db.execAsync('DELETE FROM calorie_logs');
      
      await db.runAsync(
        `UPDATE user_profile SET 
          name = 'Athlete', goal = '', experience_level = '', height = 0, weight = 0, age = 0, gender = '', 
          training_days_per_week = 4, equipment = '', preferred_duration = 60, 
          priority_muscles = '', onboarding_completed = 0, level = 1, xp = 0, streak = 0, 
          last_workout_date = NULL, avatar_uri = NULL`
      );
      await db.execAsync('UPDATE badges SET unlocked = 0, unlocked_at = NULL');
      
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/onboarding');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getEquipmentDisplayName = (eq: string) => {
    switch (eq) {
      case 'Barbell': return t('Barbell');
      case 'Dumbbell': return t('Dumbbell');
      case 'Bodyweight': return t('Bodyweight');
      case 'Machine': return t('Machine');
      case 'Cable': return t('Cables');
      case 'Pull-up Bar': return language === 'vi' ? 'Xà đơn' : 'Pull-up Bar';
      case 'Kettlebell': return language === 'vi' ? 'Tạ ấm' : 'Kettlebell';
      case 'Bench': return language === 'vi' ? 'Ghế phẳng' : 'Bench';
      case 'Incline Bench': return language === 'vi' ? 'Ghế dốc' : 'Incline Bench';
      default: return eq;
    }
  };

  const getLimitationDisplayName = (limit: string) => {
    switch (limit) {
      case 'Shoulders': return language === 'vi' ? 'Khớp vai' : 'Shoulders';
      case 'Knees': return language === 'vi' ? 'Khớp gối' : 'Knees';
      case 'Lower Back': return language === 'vi' ? 'Lưng dưới' : 'Lower Back';
      case 'Wrists': return language === 'vi' ? 'Cổ tay' : 'Wrists';
      case 'Ankles': return language === 'vi' ? 'Cổ chân' : 'Ankles';
      default: return limit;
    }
  };

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header bar */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('settings.title')}</Text>
          <View style={{ width: 40 }} />
        </View>

        {loading && (
          <View style={styles.inlineLoader}>
            <ActivityIndicator color={Colors.gold} size="small" />
          </View>
        )}

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* 1. SECTION: ACCOUNT */}
          <Text style={styles.sectionTitle}>{t('settings.section.account')}</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon={User}
              title={t('settings.personal_info')}
              value={name ? `${name}${age ? `, ${age}${language === 'vi' ? 't' : 'y'}` : ''}` : t('settings.setup_val')}
              onPress={() => openOptionSheet('nameEdit')}
            />
            <SettingsRow
              icon={Scale}
              title={t('settings.body_stats')}
              value={height && weight ? t('settings.body_stats_val', { height, weight }) : t('settings.setup_val')}
              onPress={() => openOptionSheet('bodyEdit')}
            />
            <SettingsRow
              icon={Scale}
              title={t('settings.weight_unit')}
              value={unit.toUpperCase()}
              onPress={() => openOptionSheet('unit')}
            />
            <SettingsRow
              icon={Footprints}
              title={language === 'vi' ? 'Mục tiêu bước chân' : 'Daily Step Goal'}
              value={`${dailyStepGoal.toLocaleString()} ${language === 'vi' ? 'bước' : 'steps'}`}
              onPress={() => openOptionSheet('stepGoal')}
            />
            <SettingsRow
              icon={Globe}
              title={t('settings.app_language')}
              value={language === 'vi' ? 'Tiếng Việt' : 'English'}
              onPress={() => openOptionSheet('language')}
            />
          </View>


          {/* 3. SECTION: NOTIFICATIONS */}
          <Text style={styles.sectionTitle}>{t('settings.section.notifications')}</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon={Bell}
              title={t('settings.workout_reminders')}
              hasSwitch
              switchValue={remindersEnabled}
              onSwitchChange={async (val) => {
                setRemindersEnabled(val);
                await AsyncStorage.setItem('reminders_enabled', val ? 'true' : 'false');
                await rescheduleReminders(val, reminderTime);
                if (val) {
                  await triggerTestNotification('reminders');
                }
              }}
            />
            {remindersEnabled && (
              <SettingsRow
                icon={Clock}
                title={t('settings.reminder_time')}
                value={reminderTime}
                onPress={() => openOptionSheet('reminderTime')}
              />
            )}
            <SettingsRow
              icon={Clock}
              title={t('settings.rest_timer_alerts')}
              hasSwitch
              switchValue={timerAlertsEnabled}
              onSwitchChange={async (val) => {
                setTimerAlertsEnabled(val);
                await AsyncStorage.setItem('timer_alerts_enabled', val ? 'true' : 'false');
                if (val) {
                  await triggerTestNotification('timer');
                }
              }}
            />
            <SettingsRow
              icon={Calendar}
              title={t('settings.weekly_review')}
              hasSwitch
              switchValue={weeklyReviewEnabled}
              onSwitchChange={async (val) => {
                setWeeklyReviewEnabled(val);
                await AsyncStorage.setItem('weekly_review_enabled', val ? 'true' : 'false');
                await scheduleWeeklyReviewNotification(val, language);
                if (val) {
                  await triggerTestNotification('weekly');
                }
              }}
            />
            <SettingsRow
              icon={Flame}
              title={language === 'vi' ? 'Nhắc giữ chuỗi tập' : 'Streak Protection'}
              hasSwitch
              switchValue={streakAlertsEnabled}
              onSwitchChange={async (val) => {
                setStreakAlertsEnabled(val);
                await AsyncStorage.setItem('streak_alerts_enabled', val ? 'true' : 'false');
                await refreshStreakGuardNotification(val, undefined, language);
                if (val) {
                  await triggerTestNotification('streak');
                }
              }}
            />
            <SettingsRow
              icon={Droplets}
              title={language === 'vi' ? 'Nhắc uống nước & Đạm' : 'Hydration & Protein'}
              hasSwitch
              switchValue={hydrationAlertsEnabled}
              onSwitchChange={async (val) => {
                setHydrationAlertsEnabled(val);
                await AsyncStorage.setItem('hydration_alerts_enabled', val ? 'true' : 'false');
                await scheduleHydrationNotifications(val, language);
                if (val) {
                  await triggerTestNotification('hydration');
                }
              }}
            />
            <SettingsRow
              icon={Scale}
              title={language === 'vi' ? 'Nhắc đo cơ thể cuối tuần' : 'Weekly Body Check-in'}
              hasSwitch
              switchValue={measurementAlertsEnabled}
              onSwitchChange={async (val) => {
                setMeasurementAlertsEnabled(val);
                await AsyncStorage.setItem('measurement_alerts_enabled', val ? 'true' : 'false');
                await scheduleMeasurementReminder(val, language);
                if (val) {
                  await triggerTestNotification('measurement');
                }
              }}
            />
          </View>

          {/* 5. SECTION: DATA */}
          <Text style={styles.sectionTitle}>{t('settings.section.data')}</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon={Database}
              title={t('settings.export_data')}
              value="JSON / CSV"
              onPress={handleExportData}
            />
            <SettingsRow
              icon={Database}
              title={language === 'vi' ? 'Nhập dữ liệu tập luyện' : 'Import Workout Data'}
              value="JSON"
              onPress={handleImportData}
            />
            <SettingsRow
              icon={Database}
              title={t('settings.export_photos')}
              value={language === 'vi' ? 'Tải về Album' : 'Download to Album'}
              onPress={handleExportPhotos}
            />
            <SettingsRow
              icon={Database}
              title={t('settings.clear_history')}
              danger
              onPress={triggerClearHistory}
            />
            <SettingsRow
              icon={Lock}
              title={t('settings.delete_account')}
              danger
              onPress={triggerDeleteAccount}
            />
          </View>


        </ScrollView>
      </SafeAreaView>

      {/* Cài đặt Bottom Sheet */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          Keyboard.dismiss();
          setSheetVisible(false);
        }}
      >
        <View style={{ flex: 1 }}>
          {/* Fullscreen Backdrop OUTSIDE KeyboardAvoidingView so nothing behind ever peeks through */}
          <Pressable 
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.72)' }]} 
            onPress={() => {
              Keyboard.dismiss();
              setSheetVisible(false);
            }} 
          />

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end', paddingTop: Platform.OS === 'ios' ? 64 : 32 }}
            pointerEvents="box-none"
          >
            {/* [Animation Polish] Bottom Sheet critically damped spring */}
            <Animated.View 
              entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} 
              style={[
                styles.sheetContainer,
                { flexShrink: 1, maxHeight: '100%' },
              ]}
            >
              <View style={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  {sheetType === 'goal' && t('settings.workout_goal')}
                  {sheetType === 'experience' && t('settings.experience_level')}
                  {sheetType === 'unit' && t('settings.weight_unit')}
                  {sheetType === 'duration' && t('settings.session_duration')}
                  {sheetType === 'language' && t('settings.app_language')}
                  {sheetType === 'days' && t('settings.training_frequency')}
                  {sheetType === 'equipment' && t('settings.available_equipment')}
                  {sheetType === 'limitations' && t('settings.physical_limitations')}
                  {sheetType === 'nameEdit' && t('settings.personal_info')}
                  {sheetType === 'bodyEdit' && t('settings.body_stats')}
                  {sheetType === 'reminderTime' && t('settings.reminder_time')}
                  {sheetType === 'stepGoal' && (language === 'vi' ? 'Mục tiêu bước chân' : 'Daily Step Goal')}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    setSheetVisible(false);
                  }}
                >
                  <X size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.sheetInnerContent}>
                
                {/* Goal Option */}
                {sheetType === 'goal' && (
                  <View style={styles.optionList}>
                    {[
                      { value: 'muscle', label: t('goal.muscle') },
                      { value: 'strength', label: t('goal.strength') },
                      { value: 'weight_loss', label: t('goal.weight_loss') },
                      { value: 'stay_fit', label: t('goal.stay_fit') }
                    ].map(opt => (
                      <TouchableOpacity 
                        key={opt.value} 
                        style={[styles.optionItem, tempValue === opt.value && styles.optionItemActive]}
                        onPress={() => handleApplyOption(opt.value)}
                      >
                        <Text style={[styles.optionText, tempValue === opt.value && styles.optionTextActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Experience Option */}
                {sheetType === 'experience' && (
                  <View style={styles.optionList}>
                    {[
                      { value: 'beginner', label: `${t('beginner')} (< 6 ${language === 'vi' ? 'tháng' : 'months'})` },
                      { value: 'intermediate', label: `${t('intermediate')} (6 ${language === 'vi' ? 'tháng' : 'months'} - 2 ${language === 'vi' ? 'năm' : 'years'})` },
                      { value: 'advanced', label: `${t('advanced')} (> 2 ${language === 'vi' ? 'năm' : 'years'})` }
                    ].map(opt => (
                      <TouchableOpacity 
                        key={opt.value} 
                        style={[styles.optionItem, tempValue === opt.value && styles.optionItemActive]}
                        onPress={() => handleApplyOption(opt.value)}
                      >
                        <Text style={[styles.optionText, tempValue === opt.value && styles.optionTextActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Unit Option */}
                {sheetType === 'unit' && (
                  <View style={styles.optionList}>
                    {[
                      { value: 'kg', label: 'Kilograms (kg)' },
                      { value: 'lbs', label: 'Pounds (lbs)' }
                    ].map(opt => (
                      <TouchableOpacity 
                        key={opt.value} 
                        style={[styles.optionItem, tempValue === opt.value && styles.optionItemActive]}
                        onPress={() => handleApplyOption(opt.value)}
                      >
                        <Text style={[styles.optionText, tempValue === opt.value && styles.optionTextActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Duration Option */}
                {sheetType === 'duration' && (
                  <View style={styles.optionList}>
                    {[30, 45, 60, 90].map(mins => (
                      <TouchableOpacity 
                        key={mins} 
                        style={[styles.optionItem, tempValue === mins && styles.optionItemActive]}
                        onPress={() => handleApplyOption(mins)}
                      >
                        <Text style={[styles.optionText, tempValue === mins && styles.optionTextActive]}>{mins} {language === 'vi' ? 'phút / buổi' : 'mins / session'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Language Option */}
                {sheetType === 'language' && (
                  <View style={styles.optionList}>
                    {[
                      { value: 'vi', label: 'Tiếng Việt (Vietnamese)' },
                      { value: 'en', label: 'English' }
                    ].map(opt => (
                      <TouchableOpacity 
                        key={opt.value} 
                        style={[styles.optionItem, tempValue === opt.value && styles.optionItemActive]}
                        onPress={() => handleApplyOption(opt.value)}
                      >
                        <Text style={[styles.optionText, tempValue === opt.value && styles.optionTextActive]}>{opt.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Training Days */}
                {sheetType === 'days' && (
                  <View style={styles.optionList}>
                    {[2, 3, 4, 5, 6].map(d => (
                      <TouchableOpacity 
                        key={d} 
                        style={[styles.optionItem, tempValue === d && styles.optionItemActive]}
                        onPress={() => handleApplyOption(d)}
                      >
                        <Text style={[styles.optionText, tempValue === d && styles.optionTextActive]}>{d} {language === 'vi' ? 'ngày mỗi tuần' : 'days weekly'}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Equipment (Chips Layout) */}
                {sheetType === 'equipment' && (
                  <View style={{ gap: 16 }}>
                    <Text style={styles.multiselectTitle}>
                      {language === 'vi' ? 'Lựa chọn tất cả thiết bị bạn sở hữu:' : 'Select all equipment you have:'}
                    </Text>
                    <View style={styles.chipsContainer}>
                      {['Barbell', 'Dumbbell', 'Bench', 'Incline Bench', 'Cable', 'Pull-up Bar', 'Kettlebell'].map(eq => {
                        const active = tempValue?.includes(eq);
                        return (
                          <TouchableOpacity 
                            key={eq} 
                            style={[styles.chipItem, active && styles.chipItemActive]}
                            onPress={() => handleToggleEquipment(eq)}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {getEquipmentDisplayName(eq)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Limitations (Chips Layout) */}
                {sheetType === 'limitations' && (
                  <View style={{ gap: 16 }}>
                    <Text style={styles.multiselectTitle}>
                      {language === 'vi' ? 'Chọn vùng cơ bị chấn thương / cần tránh:' : 'Select injured / restricted muscle areas:'}
                    </Text>
                    <View style={styles.chipsContainer}>
                      {['Shoulders', 'Knees', 'Lower Back', 'Wrists', 'Ankles'].map(limit => {
                        const active = tempValue?.includes(limit);
                        return (
                          <TouchableOpacity 
                            key={limit} 
                            style={[styles.chipItem, active && styles.chipItemActive]}
                            onPress={() => handleToggleLimitation(limit)}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                              {getLimitationDisplayName(limit)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Name Edit */}
                {sheetType === 'nameEdit' && (
                  <View style={styles.sheetForm}>
                    <Text style={styles.formLabel}>{language === 'vi' ? 'Họ và Tên' : 'Full Name'}</Text>
                    <TextInput 
                      style={styles.formInput} 
                      value={tempName} 
                      onChangeText={setTempName}
                      placeholder={language === 'vi' ? 'Nhập tên' : 'Enter name'}
                      placeholderTextColor="#6B6B6B"
                    />

                    <Text style={styles.formLabel}>{language === 'vi' ? 'Tuổi' : 'Age'}</Text>
                    <TextInput 
                      style={styles.formInput} 
                      value={tempAge} 
                      onChangeText={setTempAge}
                      placeholder={language === 'vi' ? 'Tuổi' : 'Age'}
                      placeholderTextColor="#6B6B6B"
                      keyboardType="numeric"
                    />

                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Body Edit */}
                {sheetType === 'bodyEdit' && (
                  <View style={styles.sheetForm}>
                    {/* Weight Card */}
                    <View style={[styles.sliderCard, { backgroundColor: 'rgba(255, 255, 255, 0.03)', borderColor: 'rgba(255, 255, 255, 0.12)', width: '100%' }]}>
                      <View style={styles.sliderHeader}>
                        <Text style={styles.sliderTitle}>{language === 'vi' ? 'CÂN NẶNG' : 'WEIGHT'}</Text>
                        <Text style={[styles.sliderValue, { color: Colors.gold }]}>
                          {unit === 'kg' ? tempWeight.toFixed(1).replace('.', ',') : Math.round(tempWeight)} <Text style={styles.sliderUnit}>{unit}</Text>
                        </Text>
                      </View>
                      <RulerPicker
                        min={unit === 'kg' ? 30 : 66}
                        max={unit === 'kg' ? 180 : 396}
                        value={tempWeight}
                        onChange={setTempWeight}
                        unit={unit}
                        themeColor={Colors.gold}
                        step={unit === 'kg' ? 0.5 : 1}
                      />
                    </View>

                    {/* Height Card */}
                    <View style={[styles.sliderCard, { backgroundColor: 'rgba(0, 245, 212, 0.03)', borderColor: 'rgba(0, 245, 212, 0.12)', width: '100%' }]}>
                      <View style={styles.sliderHeader}>
                        <Text style={styles.sliderTitle}>{language === 'vi' ? 'CHIỀU CAO' : 'HEIGHT'}</Text>
                        <Text style={[styles.sliderValue, { color: '#00F5D4' }]}>{tempHeight} <Text style={styles.sliderUnit}>cm</Text></Text>
                      </View>
                      <RulerPicker
                        min={100}
                        max={220}
                        value={tempHeight}
                        onChange={setTempHeight}
                        unit="cm"
                        themeColor="#00F5D4"
                      />
                    </View>

                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Reminder Time */}
                {sheetType === 'reminderTime' && (
                  <View style={styles.sheetForm}>
                    <Text style={[styles.formLabel, { marginBottom: 12 }]}>
                      {language === 'vi' ? 'Giờ nhắc nhở hàng ngày' : 'Daily Reminder Time'}
                    </Text>
                    
                    {/* Wheel Selection Area */}
                    <View style={styles.wheelPickerContainer}>
                      {/* Highlight selector overlay bar */}
                      <View style={styles.wheelHighlightBar} pointerEvents="none" />

                      {/* Hours Wheel */}
                      <View style={styles.wheelColumn}>
                        <ScrollView
                          ref={hourScrollRef}
                          nestedScrollEnabled
                          showsVerticalScrollIndicator={false}
                          snapToInterval={44}
                          decelerationRate="fast"
                          contentOffset={{ x: 0, y: pickerHours * 44 }}
                          contentContainerStyle={styles.wheelScrollContent}
                          onScrollEndDrag={(e) => {
                            const idx = Math.max(0, Math.min(23, Math.round(e.nativeEvent.contentOffset.y / 44)));
                            if (idx !== pickerHours && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                            setPickerHours(idx);
                          }}
                          onMomentumScrollEnd={(e) => {
                            const idx = Math.max(0, Math.min(23, Math.round(e.nativeEvent.contentOffset.y / 44)));
                            if (idx !== pickerHours && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                            setPickerHours(idx);
                          }}
                        >
                          <View style={styles.wheelPaddingItem} />
                          <View style={styles.wheelPaddingItem} />
                          {Array.from({ length: 24 }).map((_, i) => (
                            <TouchableOpacity
                              key={`h-${i}`}
                              activeOpacity={0.7}
                              onPress={() => {
                                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                setPickerHours(i);
                                hourScrollRef.current?.scrollTo({ y: i * 44, animated: true });
                              }}
                              style={styles.wheelItem}
                            >
                              <Text style={[styles.wheelItemText, pickerHours === i && styles.wheelItemTextActive]}>
                                {i.toString().padStart(2, '0')}h
                              </Text>
                            </TouchableOpacity>
                          ))}
                          <View style={styles.wheelPaddingItem} />
                          <View style={styles.wheelPaddingItem} />
                        </ScrollView>
                      </View>

                      {/* Minutes Wheel */}
                      <View style={styles.wheelColumn}>
                        <ScrollView
                          ref={minScrollRef}
                          nestedScrollEnabled
                          showsVerticalScrollIndicator={false}
                          snapToInterval={44}
                          decelerationRate="fast"
                          contentOffset={{ x: 0, y: pickerMinutes * 44 }}
                          contentContainerStyle={styles.wheelScrollContent}
                          onScrollEndDrag={(e) => {
                            const idx = Math.max(0, Math.min(59, Math.round(e.nativeEvent.contentOffset.y / 44)));
                            if (idx !== pickerMinutes && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                            setPickerMinutes(idx);
                          }}
                          onMomentumScrollEnd={(e) => {
                            const idx = Math.max(0, Math.min(59, Math.round(e.nativeEvent.contentOffset.y / 44)));
                            if (idx !== pickerMinutes && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                            setPickerMinutes(idx);
                          }}
                        >
                          <View style={styles.wheelPaddingItem} />
                          <View style={styles.wheelPaddingItem} />
                          {Array.from({ length: 60 }).map((_, i) => (
                            <TouchableOpacity
                              key={`m-${i}`}
                              activeOpacity={0.7}
                              onPress={() => {
                                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                                setPickerMinutes(i);
                                minScrollRef.current?.scrollTo({ y: i * 44, animated: true });
                              }}
                              style={styles.wheelItem}
                            >
                              <Text style={[styles.wheelItemText, pickerMinutes === i && styles.wheelItemTextActive]}>
                                {i.toString().padStart(2, '0')}m
                              </Text>
                            </TouchableOpacity>
                          ))}
                          <View style={styles.wheelPaddingItem} />
                          <View style={styles.wheelPaddingItem} />
                        </ScrollView>
                      </View>
                    </View>

                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Step Goal Option (Redesigned Apple Fitness-Style UI) */}
                {sheetType === 'stepGoal' && (() => {
                  const parsedSteps = parseInt(tempStepGoalInput.replace(/[^0-9]/g, ''), 10) || 0;
                  const clampedDisplay = Math.max(0, Math.min(50000, parsedSteps));
                  const heightCm = parseFloat(height) || 0;
                  const weightKg = parseFloat(weight) || 0;
                  const strideM = heightCm > 100 ? (heightCm * 0.415) / 100 : 0.72;
                  const estKm = ((clampedDisplay * strideM) / 1000).toFixed(1);
                  const estKcal = Math.round(
                    clampedDisplay * (weightKg > 30 ? weightKg * 0.00057 : 0.04)
                  );

                  const tier =
                    clampedDisplay < 6000
                      ? {
                          label: language === 'vi' ? 'NHẸ NHÀNG' : 'LIGHT',
                          color: '#38BDF8',
                        }
                      : clampedDisplay < 10000
                        ? {
                            label: language === 'vi' ? 'CÂN BẰNG' : 'BALANCED',
                            color: '#34C759',
                          }
                        : clampedDisplay < 14000
                          ? {
                              label: language === 'vi' ? 'NĂNG ĐỘNG' : 'ACTIVE',
                              color: '#FF9F0A',
                            }
                          : {
                              label: language === 'vi' ? 'VẬN ĐỘNG VIÊN' : 'ATHLETE',
                              color: '#FF6820',
                            };

                  const adjustStepGoal = (delta: number) => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    const base = parsedSteps >= 1000 ? parsedSteps : dailyStepGoal;
                    const next = Math.max(1000, Math.min(50000, Math.round((base + delta) / 500) * 500));
                    setTempStepGoalInput(String(next));
                  };

                  return (
                    <View style={styles.stepSheetWrap}>
                      {/* Glowing Effort Slider for Quick Targets */}
                      <EffortSlider
                        overline={language === 'vi' ? 'MỨC MỤC TIÊU PHỔ BIẾN' : 'POPULAR TARGETS'}
                        value={
                          [5000, 8000, 10000, 12000, 15000].reduce((prev, curr) =>
                            Math.abs(curr - clampedDisplay) < Math.abs(prev - clampedDisplay) ? curr : prev
                          )
                        }
                        onChange={(val) => setTempStepGoalInput(String(val))}
                        steps={[
                          { value: 5000, label: '5k', displayValue: '5.000 bước' },
                          { value: 8000, label: '8k', displayValue: '8.000 bước' },
                          { value: 10000, label: '10k', displayValue: '10.000 bước' },
                          { value: 12000, label: '12k', displayValue: '12.000 bước' },
                          { value: 15000, label: '15k', displayValue: '15.000 bước' },
                        ]}
                      />

                      {/* Custom Numeric Input */}
                      <View style={{ gap: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={styles.formLabel}>
                            {language === 'vi'
                              ? 'NHẬP SỐ BƯỚC TÙY CHỈNH'
                              : 'CUSTOM STEP TARGET'}
                          </Text>
                          <Text style={{ color: '#8E8E93', fontSize: 11, fontWeight: '600' }}>
                            ~{estKm} km · ~{estKcal.toLocaleString()} kcal
                          </Text>
                        </View>
                        <View style={styles.stepInputBox}>
                          <Footprints size={16} color="#38BDF8" />
                          <TextInput
                            style={styles.stepCustomInput}
                            value={tempStepGoalInput}
                            onChangeText={(txt) => setTempStepGoalInput(txt.replace(/[^0-9]/g, ''))}
                            placeholder="8000"
                            placeholderTextColor="#6B6B6B"
                            keyboardType="number-pad"
                            maxLength={5}
                            returnKeyType="done"
                            onSubmitEditing={() => {
                              Keyboard.dismiss();
                              handleApplyOption();
                            }}
                          />
                          <Text style={styles.stepInputUnit}>
                            {language === 'vi' ? 'bước' : 'steps'}
                          </Text>
                        </View>
                      </View>

                      <PrimaryButton
                        title={t('save')}
                        onPress={() => {
                          Keyboard.dismiss();
                          handleApplyOption();
                        }}
                      />
                    </View>
                  );
                })()}

              </View>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Confirmation Modals */}
      <Modal visible={clearHistoryStep === 1} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.dialogOverlay}
        >
          <View style={styles.dialogContainer}>
            <Text style={styles.dialogTitle}>{t('settings.clear_history_confirm_title')}</Text>
            <Text style={styles.dialogMessage}>{t('settings.clear_history_confirm_desc')}</Text>
            
            <View style={styles.dialogVerifyContainer}>
              <Text style={styles.dialogVerifyLabel}>
                {language === 'vi' ? 'Nhập "core" để xác nhận:' : 'Type "core" to confirm:'}
              </Text>
              <TextInput
                style={styles.dialogVerifyInput}
                value={confirmTextHistory}
                onChangeText={setConfirmTextHistory}
                placeholder="core"
                placeholderTextColor="#6B6B6B"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.dialogActionRow}>
              <TouchableOpacity 
                style={[styles.dialogBtn, styles.dialogCancelBtn]}
                onPress={() => setClearHistoryStep(0)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.dialogBtn, 
                  { backgroundColor: '#FF3B30' },
                  confirmTextHistory.toLowerCase() !== 'core' && { opacity: 0.4 }
                ]}
                onPress={confirmClearHistory}
                disabled={confirmTextHistory.toLowerCase() !== 'core'}
                activeOpacity={0.7}
              >
                <Text style={[styles.dialogConfirmText, { color: '#FFFFFF' }]}>{t('delete')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={deleteAccountStep === 1} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.dialogOverlay}
        >
          <View style={styles.dialogContainer}>
            <Text style={styles.dialogTitle}>{t('settings.delete_account_confirm_title')}</Text>
            <Text style={styles.dialogMessage}>{t('settings.delete_account_confirm_desc')}</Text>
            
            <View style={styles.dialogVerifyContainer}>
              <Text style={styles.dialogVerifyLabel}>
                {language === 'vi' ? 'Nhập "core" để xác nhận:' : 'Type "core" to confirm:'}
              </Text>
              <TextInput
                style={styles.dialogVerifyInput}
                value={confirmTextAccount}
                onChangeText={setConfirmTextAccount}
                placeholder="core"
                placeholderTextColor="#6B6B6B"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.dialogActionRow}>
              <TouchableOpacity 
                style={[styles.dialogBtn, styles.dialogCancelBtn]}
                onPress={() => setDeleteAccountStep(0)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.dialogBtn, 
                  { backgroundColor: '#FF3B30' },
                  confirmTextAccount.toLowerCase() !== 'core' && { opacity: 0.4 }
                ]}
                onPress={confirmDeleteAccount}
                disabled={confirmTextAccount.toLowerCase() !== 'core'}
                activeOpacity={0.7}
              >
                <Text style={[styles.dialogConfirmText, { color: '#FFFFFF' }]}>{t('delete')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      

    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
  },
  inlineLoader: {
    position: 'absolute',
    top: 60,
    right: 20,
    zIndex: 99,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  settingsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: Radius.card,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 68,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  rowDanger: {
    borderBottomColor: 'rgba(255, 77, 77, 0.05)',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  rowIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    flexShrink: 0,
  },
  rowIconWrapperDanger: {
    backgroundColor: 'rgba(255, 77, 77, 0.05)',
    borderColor: 'rgba(255, 77, 77, 0.12)',
  },
  rowTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.semibold,
    marginLeft: 12,
    flexShrink: 1,
  },
  rowTitleDanger: {
    color: '#FF3B30',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  rowValue: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    textAlign: 'right',
  },
  switchPressableArea: {
    width: 60,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchTrack: {
    width: 56,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    padding: 2,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  switchKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  aboutPressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  aboutLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
  },
  aboutValue: {
    color: Colors.textTertiary,
    fontSize: FontSize.sm,
  },

  // Bottom Sheet Modal styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    backgroundColor: 'rgba(22, 22, 22, 0.98)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  sheetContent: {
    padding: Spacing.lg,
    paddingTop: Spacing.md,
  },
  sheetDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md + 1,
    fontWeight: FontWeight.bold,
  },
  sheetInnerContent: {
    paddingBottom: Spacing.lg + 10,
  },

  // Option Lists
  optionList: {
    gap: 8,
  },
  optionItem: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  optionItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  optionText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.semibold,
  },
  optionTextActive: {
    color: '#FFFFFF',
    fontWeight: FontWeight.bold,
  },
  multiselectTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs + 1,
    marginBottom: 4,
  },

  // Premium Chips Layout
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  chipItem: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: Radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  chipItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: FontWeight.bold,
  },

  // Sheet Form Inputs
  sheetForm: {
    gap: 12,
  },
  formLabel: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  formInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    color: '#FFFFFF',
    paddingHorizontal: 16,
    height: 52,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },

  // Dialog styles
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  dialogContainer: {
    width: '90%',
    backgroundColor: 'rgba(20, 20, 20, 0.98)',
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: Spacing.lg + 2,
    alignItems: 'center',
  },
  dialogTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md + 1,
    fontWeight: FontWeight.bold,
    textAlign: 'center',
  },
  dialogMessage: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: Spacing.lg,
  },
  dialogVerifyContainer: {
    width: '100%',
    marginBottom: Spacing.md,
    gap: 6,
  },
  dialogVerifyLabel: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs - 1,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dialogVerifyInput: {
    width: '100%',
    height: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    color: '#FF3B30',
    paddingHorizontal: 12,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  dialogActionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  dialogBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogCancelBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dialogCancelText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  dialogConfirmText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  sliderCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
    alignItems: 'baseline',
  },
  sliderTitle: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sliderValue: {
    fontSize: 24,
    fontWeight: '900',
  },
  sliderUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  dialogChoiceBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogChoiceBtnText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  wheelPickerContainer: {
    flexDirection: 'row',
    height: 220,
    position: 'relative',
    marginVertical: 16,
    paddingHorizontal: 24,
  },
  wheelHighlightBar: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 88,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  wheelColumn: {
    flex: 1,
    height: 220,
  },
  wheelScrollContent: {
    alignItems: 'center',
  },
  wheelItem: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  wheelPaddingItem: {
    height: 44,
  },
  wheelItemText: {
    color: '#8E8E93',
    fontSize: 18,
    fontWeight: '500',
  },
  wheelItemTextActive: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  stepSheetWrap: {
    gap: 16,
  },
  stepHeroCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 12,
  },
  stepTierPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  stepTierText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  stepStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  stepAdjustBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  stepAdjustSub: {
    color: '#A1A1AA',
    fontSize: 9.5,
    fontWeight: '800',
  },
  stepCenterValueBox: {
    flex: 1,
    alignItems: 'center',
  },
  stepBigNumber: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  stepBigUnit: {
    color: '#8E8E93',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  stepImpactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepImpactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepImpactDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  stepImpactText: {
    color: '#D4D4D8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  stepPresetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepPresetPill: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPresetPillActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  stepPresetText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '800',
  },
  stepPresetTextActive: {
    color: '#050506',
  },
  stepInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  stepCustomInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 0,
  },
  stepInputUnit: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '700',
  },
});

