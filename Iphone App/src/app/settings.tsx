import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { router } from 'expo-router';
import { 
  ArrowLeft, 
  ChevronRight, 
  User, 
  Dumbbell, 
  Bell, 
  Sparkles, 
  Database, 
  Lock,
  X,
  Scale,
  Calendar,
  Clock,
  ShieldAlert,
  Globe,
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
} from '@/database/db';
import { generateWorkoutPlan } from '@/database/plan-generator';
import { useLanguage } from '@/context/LanguageContext';
import { ScreenTransition } from '@/components/core';
import PrimaryButton from '@/components/core/PrimaryButton';
import { playSFX } from '@/utils/audio';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';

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
  
  // Reminders state
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('18:00');
  const [timerAlertsEnabled, setTimerAlertsEnabled] = useState(true);
  const [weeklyReviewEnabled, setWeeklyReviewEnabled] = useState(true);

  // Bottom Sheet States
  const [sheetType, setSheetType] = useState<
    'goal' | 'experience' | 'unit' | 'duration' | 'language' | 
    'nameEdit' | 'bodyEdit' | 'days' | 'equipment' | 'limitations' | 
    'reminderTime' | null
  >(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [tempValue, setTempValue] = useState<any>(null);

  // Form Temp States
  const [tempName, setTempName] = useState('');
  const [tempAge, setTempAge] = useState('');
  const [tempHeight, setTempHeight] = useState('');
  const [tempWeight, setTempWeight] = useState('');
  const [tempTime, setTempTime] = useState('18:00');

  // Plan Confirmation Dialog
  const [planConfirmVisible, setPlanConfirmVisible] = useState(false);
  const [pendingPlanData, setPendingPlanData] = useState<any>(null);

  // 2-Step deletion states
  const [clearHistoryStep, setClearHistoryStep] = useState(0);
  const [deleteAccountStep, setDeleteAccountStep] = useState(0);

  const handleExportData = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      playSFX('bading_success').catch(() => {});
      
      const db = await getDatabase();
      const exportPayload = {
        exported_at: new Date().toISOString(),
        profile: await db.getAllAsync('SELECT * FROM user_profile'),
        routines: await db.getAllAsync('SELECT * FROM routines'),
        routine_exercises: await db.getAllAsync('SELECT * FROM routine_exercises'),
        workout_sessions: await db.getAllAsync('SELECT * FROM workout_sessions'),
        set_logs: await db.getAllAsync('SELECT * FROM set_logs'),
        personal_records: await db.getAllAsync('SELECT * FROM personal_records'),
        user_milestones: await db.getAllAsync('SELECT * FROM user_milestones'),
      };
      
      const jsonStr = JSON.stringify(exportPayload, null, 2);
      const fileUri = FileSystem.documentDirectory + 'kinetix_workout_backup.json';
      await FileSystem.writeAsStringAsync(fileUri, jsonStr, { encoding: FileSystem.EncodingType.UTF8 });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: language === 'vi' ? 'Xuất dữ liệu tập luyện' : 'Export Workout Data',
          UTI: 'public.json'
        });
      } else {
        Alert.alert(
          language === 'vi' ? 'Không hỗ trợ' : 'Not Supported',
          language === 'vi' ? 'Thiết bị không hỗ trợ tính năng chia sẻ tệp.' : 'Sharing is not supported on this device.'
        );
      }
    } catch (e: any) {
      console.error('Failed to export data:', e);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi' ? 'Không thể xuất dữ liệu: ' + e.message : 'Failed to export data: ' + e.message
      );
    }
  };

  const handleExportPhotos = async () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      playSFX('bading_success').catch(() => {});
      
      const db = await getDatabase();
      const sessions = await db.getAllAsync<{ photo_uri: string }>(
        'SELECT photo_uri FROM workout_sessions WHERE photo_uri IS NOT NULL AND photo_uri != ""'
      );
      
      const validPhotos = sessions.filter(s => s.photo_uri);
      
      if (validPhotos.length === 0) {
        Alert.alert(
          language === 'vi' ? 'Thông báo' : 'Notice',
          language === 'vi' 
            ? 'Bạn chưa lưu ảnh kỷ niệm tập luyện nào để xuất!' 
            : 'You have not saved any workout photos to export!'
        );
        return;
      }
      
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          language === 'vi' ? 'Quyền truy cập' : 'Permission Required',
          language === 'vi' 
            ? 'Vui lòng cấp quyền truy cập Thư viện ảnh để tải ảnh về.' 
            : 'Photo library permission is required to save photos.'
        );
        return;
      }
      
      let savedCount = 0;
      for (const session of validPhotos) {
        try {
          await MediaLibrary.saveToLibraryAsync(session.photo_uri);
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
          language === 'vi' ? 'Không thể lưu ảnh vào album.' : 'Failed to save photos to album.'
        );
      }
    } catch (e: any) {
      console.error('Failed to export photos:', e);
      Alert.alert(
        language === 'vi' ? 'Lỗi' : 'Error',
        language === 'vi' ? 'Không thể xuất ảnh: ' + e.message : 'Failed to export photos: ' + e.message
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
      setUnit(p.unit || 'kg');
      setTrainingDays(p.training_days_per_week || 4);
      setDuration(p.preferred_duration || 60);
      
      const equipArr = p.equipment ? p.equipment.split(',').filter(Boolean) : ['Dumbbell', 'Barbell', 'Bench'];
      setEquipment(equipArr);
      
      const limitArr = p.priority_muscles ? p.priority_muscles.split(',').filter(Boolean) : [];
      setLimitations(limitArr);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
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
      setTempHeight(height);
      setTempWeight(weight);
    } else if (type === 'reminderTime') {
      setTempTime(reminderTime);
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
      updateFields.unit = resolveValue;
      hasChanged = true;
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
      if (tempHeight !== height || tempWeight !== weight) {
        setHeight(tempHeight);
        setWeight(tempWeight);
        updateFields.height = parseFloat(tempHeight) || 0;
        updateFields.weight = parseFloat(tempWeight) || 0;
        hasChanged = true;
      }
    } else if (sheetType === 'reminderTime') {
      setReminderTime(tempTime);
    }

    if (hasChanged) {
      setLoading(true);
      try {
        await updateUserProfile(updateFields);
        
        if (['goal', 'experience', 'duration', 'days', 'equipment'].includes(sheetType || '')) {
          setPendingPlanData({
            goal: updateFields.goal || goal,
            experience: updateFields.experience_level || experience,
            trainingDays: updateFields.training_days_per_week || trainingDays,
            equipment: updateFields.equipment || equipment.join(','),
            duration: updateFields.preferred_duration || duration,
            priorityMuscles: updateFields.priority_muscles || limitations.join(','),
          });
          setLoading(false);
          setPlanConfirmVisible(true);
          return;
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleUpdatePlanChoice = async (mode: 'next_week' | 'current_week' | 'cancel') => {
    setPlanConfirmVisible(false);
    if (mode === 'cancel' || !pendingPlanData) {
      setPendingPlanData(null);
      return;
    }

    setLoading(true);
    try {
      await generateWorkoutPlan(pendingPlanData);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        t('common.success'),
        mode === 'current_week' 
          ? t('plan_updated')
          : (language === 'vi' ? 'Lịch tập mới sẽ được áp dụng từ thứ Hai tuần sau.' : 'New plan will apply from next week.')
      );
    } catch (e) {
      console.error(e);
      Alert.alert(t('common.error'), 'Failed to update plan');
    } finally {
      setPendingPlanData(null);
      setLoading(false);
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
    setClearHistoryStep(1);
  };

  const confirmClearHistory = async () => {
    setClearHistoryStep(0);
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.execAsync('DELETE FROM set_logs');
      await db.execAsync('DELETE FROM workout_sessions');
      await db.execAsync('DELETE FROM personal_records');
      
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
    setDeleteAccountStep(1);
  };

  const confirmDeleteAccount = async () => {
    setDeleteAccountStep(0);
    setLoading(true);
    try {
      const db = await getDatabase();
      await db.execAsync('DELETE FROM set_logs');
      await db.execAsync('DELETE FROM workout_sessions');
      await db.execAsync('DELETE FROM personal_records');
      await db.execAsync('DELETE FROM routine_exercises');
      await db.execAsync('DELETE FROM routines');
      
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
              icon={Globe}
              title={t('settings.app_language')}
              value={language === 'vi' ? 'Tiếng Việt' : 'English'}
              onPress={() => openOptionSheet('language')}
            />
          </View>

          {/* 2. SECTION: TRAINING */}
          <Text style={styles.sectionTitle}>{t('settings.section.training')}</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon={Sparkles}
              title={t('settings.workout_goal')}
              value={t('goal.' + goal)}
              onPress={() => openOptionSheet('goal')}
            />
            <SettingsRow
              icon={Dumbbell}
              title={t('settings.experience_level')}
              value={t(experience)}
              onPress={() => openOptionSheet('experience')}
            />
            <SettingsRow
              icon={Calendar}
              title={t('settings.training_frequency')}
              value={t('settings.days_per_week_val', { days: trainingDays })}
              onPress={() => openOptionSheet('days')}
            />
            <SettingsRow
              icon={Clock}
              title={t('settings.session_duration')}
              value={t('settings.duration_val', { mins: duration })}
              onPress={() => openOptionSheet('duration')}
            />
            <SettingsRow
              icon={Dumbbell}
              title={t('settings.available_equipment')}
              value={t('settings.equipment_val', { count: equipment.length })}
              onPress={() => openOptionSheet('equipment')}
            />
            <SettingsRow
              icon={ShieldAlert}
              title={t('settings.physical_limitations')}
              value={limitations.length > 0 ? t('settings.limitations_val', { count: limitations.length }) : t('settings.limitations_none')}
              onPress={() => openOptionSheet('limitations')}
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
              onSwitchChange={setRemindersEnabled}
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
              onSwitchChange={setTimerAlertsEnabled}
            />
            <SettingsRow
              icon={Calendar}
              title={t('settings.weekly_review')}
              hasSwitch
              switchValue={weeklyReviewEnabled}
              onSwitchChange={setWeeklyReviewEnabled}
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
        onRequestClose={() => setSheetVisible(false)}
      >
        <TouchableOpacity 
          style={styles.sheetOverlay} 
          activeOpacity={1} 
          onPress={() => setSheetVisible(false)}
        >
          <Animated.View entering={SlideInDown.springify().damping(28).stiffness(300).mass(0.4)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              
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
                </Text>
                <TouchableOpacity onPress={() => setSheetVisible(false)}>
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
                    <Text style={styles.formLabel}>{language === 'vi' ? 'Chiều cao (cm)' : 'Height (cm)'}</Text>
                    <TextInput 
                      style={styles.formInput} 
                      value={tempHeight} 
                      onChangeText={setTempHeight}
                      placeholder="Height"
                      placeholderTextColor="#6B6B6B"
                      keyboardType="numeric"
                    />

                    <Text style={styles.formLabel}>{language === 'vi' ? 'Cân nặng (kg)' : 'Weight (kg)'}</Text>
                    <TextInput 
                      style={styles.formInput} 
                      value={tempWeight} 
                      onChangeText={setTempWeight}
                      placeholder="Weight"
                      placeholderTextColor="#6B6B6B"
                      keyboardType="numeric"
                    />

                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

                {/* Reminder Time */}
                {sheetType === 'reminderTime' && (
                  <View style={styles.sheetForm}>
                    <Text style={styles.formLabel}>{language === 'vi' ? 'Giờ nhắc nhở hàng ngày (HH:MM)' : 'Daily Reminder Time (HH:MM)'}</Text>
                    <TextInput 
                      style={styles.formInput} 
                      value={tempTime} 
                      onChangeText={setTempTime}
                      placeholder="18:00"
                      placeholderTextColor="#6B6B6B"
                    />
                    <PrimaryButton 
                      title={t('save')} 
                      onPress={() => handleApplyOption()}
                    />
                  </View>
                )}

              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Confirmation Modals */}
      <Modal visible={clearHistoryStep === 1} transparent animationType="fade">
        <View style={styles.dialogOverlay}>
          <View style={styles.dialogContainer}>
            <Text style={styles.dialogTitle}>{t('settings.clear_history_confirm_title')}</Text>
            <Text style={styles.dialogMessage}>{t('settings.clear_history_confirm_desc')}</Text>
            
            <View style={styles.dialogActionRow}>
              <TouchableOpacity 
                style={[styles.dialogBtn, styles.dialogCancelBtn]}
                onPress={() => setClearHistoryStep(0)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.dialogBtn, { backgroundColor: '#FF3B30' }]}
                onPress={confirmClearHistory}
                activeOpacity={0.7}
              >
                <Text style={[styles.dialogConfirmText, { color: '#FFFFFF' }]}>{t('delete')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={deleteAccountStep === 1} transparent animationType="fade">
        <View style={styles.dialogOverlay}>
          <View style={styles.dialogContainer}>
            <Text style={styles.dialogTitle}>{t('settings.delete_account_confirm_title')}</Text>
            <Text style={styles.dialogMessage}>{t('settings.delete_account_confirm_desc')}</Text>
            
            <View style={styles.dialogActionRow}>
              <TouchableOpacity 
                style={[styles.dialogBtn, styles.dialogCancelBtn]}
                onPress={() => setDeleteAccountStep(0)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.dialogBtn, { backgroundColor: '#FF3B30' }]}
                onPress={confirmDeleteAccount}
                activeOpacity={0.7}
              >
                <Text style={[styles.dialogConfirmText, { color: '#FFFFFF' }]}>{t('delete')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={planConfirmVisible} transparent animationType="fade">
        <View style={styles.dialogOverlay}>
          <View style={styles.dialogContainer}>
            <Text style={styles.dialogTitle}>{t('settings.update_plan_title')}</Text>
            <Text style={styles.dialogMessage}>{t('settings.update_plan_desc')}</Text>
            
            <View style={{ width: '100%', gap: 10 }}>
              <TouchableOpacity 
                style={styles.dialogChoiceBtn}
                onPress={() => handleUpdatePlanChoice('current_week')}
              >
                <Text style={styles.dialogChoiceBtnText}>{t('settings.update_plan_current')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.dialogChoiceBtn}
                onPress={() => handleUpdatePlanChoice('next_week')}
              >
                <Text style={styles.dialogChoiceBtnText}>{t('settings.update_plan_next')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.dialogChoiceBtn, { backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }]}
                onPress={() => handleUpdatePlanChoice('cancel')}
              >
                <Text style={[styles.dialogChoiceBtnText, { color: Colors.textSecondary }]}>{t('cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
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
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    backgroundColor: 'rgba(22, 22, 22, 0.98)',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  optionText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.semibold,
  },
  optionTextActive: {
    color: '#050505',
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
    backgroundColor: Colors.gold,
    borderColor: Colors.gold,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  chipTextActive: {
    color: '#050505',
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
});
