import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Modal,
  Dimensions,
  Platform,
  Animated,
  Alert,
  Linking,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { playSFX } from '@/utils/audio';
import { 
  Flame, 
  Camera, 
  Trophy, 
  ChevronRight, 
  ChevronLeft, 
  Settings, 
  X, 
  Calendar as CalendarIcon, 
  Sparkles, 
  Clock, 
  Award, 
  Dumbbell,
  TrendingUp,
  Image as ImageIcon,
  Info,
  } from 'lucide-react-native';
import { getLevelProgress, getRankTitle } from '@/utils/levelSystem';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import AnimatedReanimated, { 
  FadeIn, 
  FadeInDown, 
  SlideInDown,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { InteractionManager } from 'react-native';
import { Colors } from '@/constants/theme';
import Svg, { Path } from 'react-native-svg';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  getUserProfile,
  updateUserProfile,
  getCompletedWorkouts,
  getRollingConsistencyScore,
  type UserProfile,
  type CompletedWorkout,
} from '@/database/db';
import { CoreCard, XPBar, ScreenTransition } from '@/components/core';
import { useLanguage } from '@/context/LanguageContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Premium Count Up Text Component using requestAnimationFrame (smooth 120Hz Promotion support)
const CountUpText = ({ value, suffix = '', formatter, style }: { value: number; suffix?: string; formatter?: (v: number) => string; style?: any }) => {
  const [displayVal, setDisplayVal] = useState(0);
  
  useEffect(() => {
    let startTime: number | null = null;
    const duration = 450; // ms
    let animationFrameId: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setDisplayVal(progress * value);
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };
    
    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [value]);

  const formatted = formatter ? formatter(displayVal) : Math.round(displayVal).toLocaleString();
  return <Text style={style}>{formatted}{suffix}</Text>;
};

// Custom Component for Press Scale Effect
const PressableScale = ({ children, onPress, style, ...props }: any) => {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.94,
      useNativeDriver: true,
      tension: 100,
      friction: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 6,
    }).start();
  };

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (onPress) onPress();
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={triggerHaptic}
      style={[style, { transform: [{ scale }] }]}
      {...props}
    >
      {children}
    </TouchableOpacity>
  );
};

const DEFAULT_PROFILE: UserProfile = {
  name: 'Athlete',
  goal: 'Build Muscle',
  experience_level: 'beginner',
  height: 170,
  weight: 70,
  age: 25,
  gender: 'other',
  training_days_per_week: 3,
  training_environment: 'gym',
  equipment: 'gym',
  preferred_duration: 45,
  priority_muscles: '',
  onboarding_completed: 1,
  level: 1,
  xp: 0,
  streak: 0,
  last_workout_date: null,
  created_at: '',
  avatar_uri: null,
  language: 'vi',
};

export default function Profile() {
  const { t, language } = useLanguage();
  const [dataReady, setDataReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [history, setHistory] = useState<CompletedWorkout[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Modals Visibility
  const [isStreakModalVisible, setIsStreakModalVisible] = useState(false);
  const [isLevelModalVisible, setIsLevelModalVisible] = useState(false);
  const [isAvatarModalVisible, setIsAvatarModalVisible] = useState(false);
  const [isDetailSheetVisible, setIsDetailSheetVisible] = useState(false);
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);
  
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(12);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const triggerContentAnimation = () => {
    contentOpacity.value = withTiming(1, { duration: 450, easing: Easing.bezier(0.25, 1, 0.5, 1) });
    contentTranslateY.value = withTiming(0, { duration: 450, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  };

  // Detail sheet state
  const [selectedWorkout, setSelectedWorkout] = useState<CompletedWorkout | null>(null);
  const [selectedSessionDetails, setSelectedSessionDetails] = useState<{ name: string; sets: any[] }[]>([]);
  const [allPRs, setAllPRs] = useState<any[]>([]);
  const [consistencyScore, setConsistencyScore] = useState(100);

  // Load profile and workout history data
  const loadProfileData = async () => {
    try {
      const userProfile = await getUserProfile();
      setProfile(userProfile);

      const completedList = await getCompletedWorkouts();
      setHistory(completedList);
      setTotalWorkouts(completedList.length);

      // Lấy toàn bộ PR để phục vụ đếm tổng PR & thống kê
      const db = await getDatabase();
      const prs = await db.getAllAsync<any>('SELECT * FROM personal_records');
      setAllPRs(prs);

      // Fetch rolling consistency
      const consistencyRes = await getRollingConsistencyScore();
      setConsistencyScore(consistencyRes.score);
    } catch (e) {
      console.error(e);
    } finally {
      setDataReady(true);
      triggerContentAnimation();
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      // Reset animations
      contentOpacity.value = 0;
      contentTranslateY.value = 12;
      setDataReady(false);
      
      const task = InteractionManager.runAfterInteractions(() => {
        loadProfileData();
      });
      return () => task.cancel();
    }, [language])
  );

  const handlePickAvatar = async () => {
    try {
      if (Platform.OS !== 'web') {
        let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        }
        if (!permission.granted) {
          setIsAvatarModalVisible(false);
          Alert.alert(
            language === 'vi' ? 'Quyền truy cập thư viện' : 'Library Permission',
            language === 'vi' 
              ? 'Vui lòng cấp quyền truy cập thư viện ảnh trong Cài đặt thiết bị để chọn ảnh đại diện.' 
              : 'Please enable photo library access in device settings to choose a profile picture.',
            [
              { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
              { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() }
            ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result && !result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        if (uri) {
          await updateUserProfile({ avatar_uri: uri });
          setProfile(prev => ({ ...prev, avatar_uri: uri }));
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setIsAvatarModalVisible(false);
        }
      }
    } catch (error: any) {
      setIsAvatarModalVisible(false);
      console.error("Error picking image:", error);
      Alert.alert(
        language === 'vi' ? 'Lỗi tải ảnh' : 'Image Upload Error',
        language === 'vi' ? 'Không thể mở thư viện ảnh: ' + error.message : 'Could not open photo library: ' + error.message
      );
    }
  };

  const handleCameraAvatar = async () => {
    try {
      if (Platform.OS !== 'web') {
        let permission = await ImagePicker.getCameraPermissionsAsync();
        if (!permission.granted) {
          permission = await ImagePicker.requestCameraPermissionsAsync();
        }
        if (!permission.granted) {
          setIsAvatarModalVisible(false);
          Alert.alert(
            language === 'vi' ? 'Quyền truy cập máy ảnh' : 'Camera Permission',
            language === 'vi' 
              ? 'Vui lòng cho phép truy cập máy ảnh trong Cài đặt thiết bị để chụp ảnh đại diện.' 
              : 'Please enable camera access in device settings to capture a profile picture.',
            [
              { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
              { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() }
            ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result && !result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        if (uri) {
          await updateUserProfile({ avatar_uri: uri });
          setProfile(prev => ({ ...prev, avatar_uri: uri }));
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setIsAvatarModalVisible(false);
        }
      }
    } catch (error: any) {
      setIsAvatarModalVisible(false);
      console.error("Error taking camera image:", error);
      Alert.alert(
        language === 'vi' ? 'Lỗi máy ảnh' : 'Camera Error',
        language === 'vi' ? 'Không thể mở máy ảnh: ' + error.message : 'Could not open camera: ' + error.message
      );
    }
  };

  const handleRemoveAvatar = async () => {
    setIsAvatarModalVisible(false);
    try {
      await updateUserProfile({ avatar_uri: '' });
      setProfile(prev => ({ ...prev, avatar_uri: '' }));
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error: any) {
      console.error("Error removing avatar:", error);
      Alert.alert(
        language === 'vi' ? 'Lỗi xóa ảnh' : 'Remove Avatar Error',
        language === 'vi' ? 'Không thể xóa ảnh đại diện: ' + error.message : 'Could not remove avatar: ' + error.message
      );
    }
  };

  const getInitials = (n: string) => {
    return n.split(' ').map(part => part[0]).join('').substring(0, 2).toUpperCase() || 'A';
  };

  const formatVolume = (v: number) => {
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
    if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return Math.round(v).toString();
  };

  const getFormattedDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getFormattedTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const handlePrevMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Map workouts by date string
  const workoutMap = React.useMemo(() => {
    const map: Record<string, CompletedWorkout[]> = {};
    history.forEach(workout => {
      const dateKey = workout.local_date || (workout.start_time ? workout.start_time.substring(0, 10) : null);
      if (dateKey) {
        if (!map[dateKey]) {
          map[dateKey] = [];
        }
        map[dateKey].push(workout);
      }
    });
    return map;
  }, [history]);

  // Generate calendar days for the current selected month
  const daysInMonth = React.useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0=Sun, 1=Mon
    const startDayOffset = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // start Mon
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const days: { dayNum: number | null; dateString: string | null }[] = [];
    
    for (let i = 0; i < startDayOffset; i++) {
      days.push({ dayNum: null, dateString: null });
    }
    
    for (let day = 1; day <= totalDays; day++) {
      const dateString = `${year}-${(month + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      days.push({ dayNum: day, dateString });
    }
    
    return days;
  }, [currentDate]);

  const totalVolumeAllTime = React.useMemo(() => {
    return history.reduce((sum, w) => sum + (w.total_volume || 0), 0);
  }, [history]);

  const currentWeekActivity = React.useMemo(() => {
    const activity = Array(7).fill(false);
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    
    const startOfWeek = new Date(now.setDate(diff));
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    history.forEach(w => {
      if (!w.start_time) return;
      const d = new Date(w.start_time);
      if (d >= startOfWeek && d <= endOfWeek) {
        const dDay = d.getDay();
        const mappedIdx = dDay === 0 ? 6 : dDay - 1;
        if (mappedIdx >= 0 && mappedIdx < 7) {
          activity[mappedIdx] = true;
        }
      }
    });
    return activity;
  }, [history]);

  const currentWeekDays = React.useMemo(() => {
    const days = [];
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
    
    const vnDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const enDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), diff + i);
      const year = d.getFullYear();
      const month = (d.getMonth() + 1).toString().padStart(2, '0');
      const dateNum = d.getDate().toString().padStart(2, '0');
      const dateString = `${year}-${month}-${dateNum}`;
      
      const dayName = language === 'vi' ? vnDays[i] : enDays[i];
      days.push({
        dayNum: d.getDate(),
        dateString,
        dayName,
      });
    }
    return days;
  }, [language]);

  const isAllStatsZero = React.useMemo(() => {
    return totalWorkouts === 0 && totalVolumeAllTime === 0 && allPRs.length === 0 && (profile?.streak || 0) === 0;
  }, [totalWorkouts, totalVolumeAllTime, allPRs.length, profile?.streak]);

  // Monthly stats summary for calendar header and month review
  const monthStats = React.useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Filter workouts in this month
    const monthWorkouts = history.filter(w => {
      if (!w.start_time) return false;
      const d = new Date(w.start_time);
      return d.getFullYear() === year && d.getMonth() === month;
    });

    const totalVol = monthWorkouts.reduce((sum, w) => sum + w.total_volume, 0);
    const totalSets = monthWorkouts.reduce((sum, w) => sum + w.total_sets, 0);
    const datePrefix = `${year}-${(month + 1).toString().padStart(2, '0')}`;
    const prCount = allPRs.filter(pr => pr.date && pr.date.substring(0, 7) === datePrefix).length;

    // Find Best Session (max volume)
    let bestSessionName = '';
    let maxVol = 0;
    monthWorkouts.forEach(w => {
      if (w.total_volume > maxVol) {
        maxVol = w.total_volume;
        bestSessionName = w.name;
      }
    });

    // Find most trained muscle group
    const muscleCounts: Record<string, number> = {};
    monthWorkouts.forEach(w => {
      const lowerName = w.name.toLowerCase();
      if (lowerName.includes('ngực') || lowerName.includes('chest') || lowerName.includes('upper')) {
        muscleCounts['Chest'] = (muscleCounts['Chest'] || 0) + 1;
      }
      if (lowerName.includes('lưng') || lowerName.includes('back') || lowerName.includes('pull')) {
        muscleCounts['Back'] = (muscleCounts['Back'] || 0) + 1;
      }
      if (lowerName.includes('chân') || lowerName.includes('legs') || lowerName.includes('lower')) {
        muscleCounts['Legs'] = (muscleCounts['Legs'] || 0) + 1;
      }
      if (lowerName.includes('vai') || lowerName.includes('shoulder')) {
        muscleCounts['Shoulders'] = (muscleCounts['Shoulders'] || 0) + 1;
      }
      if (lowerName.includes('bụng') || lowerName.includes('core')) {
        muscleCounts['Core'] = (muscleCounts['Core'] || 0) + 1;
      }
    });

    let mostTrainedMuscle = '-';
    let maxCount = 0;
    Object.entries(muscleCounts).forEach(([muscle, count]) => {
      if (count > maxCount) {
        maxCount = count;
        mostTrainedMuscle = muscle;
      }
    });

    return {
      count: monthWorkouts.length,
      volume: totalVol,
      sets: totalSets,
      prs: prCount,
      bestSession: bestSessionName || '-',
      mostTrained: mostTrainedMuscle,
    };
  }, [history, currentDate, allPRs]);

  const handleDayPress = async (dateString: string | null) => {
    if (!dateString) return;
    const dayWorkouts = workoutMap[dateString];
    if (dayWorkouts && dayWorkouts.length > 0) {
      const workout = dayWorkouts[0];
      setSelectedWorkout(workout);
      
      try {
        const db = await getDatabase();
        const logs = await db.getAllAsync<any>(
          `SELECT sl.set_number, sl.weight, sl.reps, e.name as exercise_name
           FROM set_logs sl
           JOIN exercises e ON sl.exercise_id = e.id
           WHERE sl.session_id = ? AND sl.completed = 1
           ORDER BY sl.exercise_id ASC, sl.set_number ASC`,
          [workout.id!]
        );
        
        const grouped: Record<string, any[]> = {};
        logs.forEach(log => {
          if (!grouped[log.exercise_name]) {
            grouped[log.exercise_name] = [];
          }
          grouped[log.exercise_name].push(log);
        });
        
        setSelectedSessionDetails(Object.entries(grouped).map(([name, sets]) => ({ name, sets })));
      } catch (e) {
        console.error("Failed to load session details:", e);
      }
      setIsDetailSheetVisible(true);
    } else {
      const isFuture = new Date(dateString).getTime() > new Date().getTime();
      Alert.alert(
        language === 'vi' ? 'Không có buổi tập' : 'No workout logged',
        isFuture 
          ? (language === 'vi' ? 'Chưa đến ngày tập này.' : 'No workout yet')
          : (language === 'vi' ? 'Không có dữ liệu tập luyện cho ngày này.' : 'No training session was recorded on this day.'),
        isFuture 
          ? [{ text: language === 'vi' ? 'Đóng' : 'Close', style: 'cancel' }]
          : [
              { text: language === 'vi' ? 'Đóng' : 'Close', style: 'cancel' },
              { 
                text: language === 'vi' ? 'Bắt đầu tập tự do' : 'Start Empty Workout', 
                onPress: () => router.push({ pathname: '/active-workout', params: { isEmptyWorkout: 'true' } }) 
              }
            ]
      );
    }
  };

  // 3 ảnh kỷ niệm gần nhất
  const photoMemories = React.useMemo(() => {
    return history.filter(w => !!w.photo_uri).slice(0, 5);
  }, [history]);



  const levelProgressInfo = getLevelProgress(profile.xp);
  const rankTitle = getRankTitle(levelProgressInfo.currentLevel);

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header - Fade In */}
        <AnimatedReanimated.View entering={FadeIn.duration(300)} style={styles.header}>
          <Text style={styles.headerTitle}>{t('profile')}</Text>
          <TouchableOpacity
            style={styles.settingsHeaderBtn}
            onPress={() => { playSFX('beew_expand').catch(() => {}); router.push('/settings'); }}
            activeOpacity={0.7}
          >
            <Settings size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </AnimatedReanimated.View>

        {/* Animated main scroll content */}
        <AnimatedReanimated.View style={[{ flex: 1 }, animatedContentStyle]}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* 1. Athlete Hero Card - Slide Up */}
          <AnimatedReanimated.View entering={FadeInDown.duration(350).delay(100)}>
            <CoreCard style={styles.profileHeroCard}>
              <View style={styles.avatarRow}>
                <TouchableOpacity style={styles.avatarCircleContainer} onPress={() => setIsAvatarModalVisible(true)} activeOpacity={0.85}>
                  <LinearGradient
                    colors={
                      levelProgressInfo.currentLevel >= 10
                        ? [Colors.gold, '#F3E5AB', '#B8860B']
                        : ['#E2E8F0', '#A0AEC0', '#4A5568']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.avatarOuterRing}
                  >
                    <View style={styles.avatarInnerRing}>
                      {profile.avatar_uri ? (
                        <Image source={{ uri: profile.avatar_uri }} style={styles.avatarImage} />
                      ) : (
                        <Text style={styles.avatarText}>{getInitials(profile.name)}</Text>
                      )}
                    </View>
                  </LinearGradient>
                  
                  {/* Level Badge at bottom-right */}
                  <View style={styles.avatarLevelBadge}>
                    <Text style={styles.avatarLevelBadgeText}>Lvl {levelProgressInfo.currentLevel}</Text>
                  </View>
                </TouchableOpacity>
                
                <View style={styles.profileDetails}>
                  <Text style={styles.profileName} numberOfLines={1}>{profile.name}</Text>
                  
                  <View style={styles.chipsContainer}>
                    <View style={styles.rankChip}>
                      <Award size={10} color={Colors.gold} style={{ marginRight: 4 }} />
                      <Text style={styles.rankChipText}>{rankTitle}</Text>
                    </View>
                    <View style={styles.goalChip}>
                      <Text style={styles.goalChipText}>
                        {t(`goal.${profile.goal}`)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <TouchableOpacity style={styles.xpBarWrapper} onPress={() => setIsLevelModalVisible(true)} activeOpacity={0.9}>
                <XPBar 
                  level={levelProgressInfo.currentLevel} 
                  currentXP={levelProgressInfo.currentXPInLevel} 
                  requiredXP={levelProgressInfo.xpNeededForNext} 
                />
              </TouchableOpacity>

            </CoreCard>
          </AnimatedReanimated.View>

          {/* 2. Stats Overview Cards - Unified Performance Hub */}
          {isAllStatsZero ? (
            <AnimatedReanimated.View 
              entering={FadeInDown.duration(300).delay(150)}
              style={styles.emptyStatsCard}
            >
              <View style={styles.emptyStatsIconContainer}>
                <Dumbbell size={24} color={Colors.gold} />
              </View>
              <Text style={styles.emptyStatsTitle}>
                {t('profile.ready_to_start')}
              </Text>
              <Text style={styles.emptyStatsSubtitle}>
                {t('profile.ready_to_start_sub')}
              </Text>
            </AnimatedReanimated.View>
          ) : (
            <AnimatedReanimated.View entering={FadeInDown.duration(300).delay(150)} style={styles.performanceHubCard}>
              <View style={styles.performanceGrid}>
                {/* Col 1: Consistency Score */}
                <TouchableOpacity 
                  style={styles.perfColumn} 
                  activeOpacity={0.7}
                  onPress={() => router.push('/progress')}
                >
                  <View style={styles.perfValueRow}>
                    <CountUpText value={consistencyScore} style={[styles.perfValue, { color: '#5E92F3' }]} suffix="%" />
                  </View>
                  <Text style={styles.perfLabel}>{t('profile.consistency')}</Text>
                  <Text style={styles.perfSub}>{t('profile.consistency_sub')}</Text>
                </TouchableOpacity>

                <View style={styles.perfDivider} />

                {/* Col 2: Streak */}
                <TouchableOpacity 
                  style={styles.perfColumn} 
                  activeOpacity={0.7}
                  onPress={() => setIsStreakModalVisible(true)}
                >
                  <View style={styles.perfValueRow}>
                    <CountUpText value={profile?.streak || 0} style={[styles.perfValue, { color: '#FF8040' }]} />
                    <Flame size={14} color="#FF6820" fill="#FF6820" style={{ marginLeft: 3 }} />
                  </View>
                  <Text style={styles.perfLabel}>STREAK</Text>
                  <Text style={styles.perfSub}>{t('profile.days_count')}</Text>
                </TouchableOpacity>

                <View style={styles.perfDivider} />

                {/* Col 3: Records */}
                <TouchableOpacity 
                  style={styles.perfColumn} 
                  activeOpacity={0.7}
                  onPress={() => router.push('/progress')}
                >
                  <View style={styles.perfValueRow}>
                    <CountUpText value={allPRs.length} style={[styles.perfValue, { color: '#D4AF37' }]} />
                    <Trophy size={12} color="#D4AF37" style={{ marginLeft: 3 }} />
                  </View>
                  <Text style={styles.perfLabel}>{t('profile.pr_records')}</Text>
                  <Text style={styles.perfSub}>{t('profile.prs_label')}</Text>
                </TouchableOpacity>

                <View style={styles.perfDivider} />

                {/* Col 4: Volume */}
                <TouchableOpacity 
                  style={styles.perfColumn} 
                  activeOpacity={0.7}
                  onPress={() => router.push('/progress')}
                >
                  <CountUpText value={totalVolumeAllTime} formatter={formatVolume} style={styles.perfValue} />
                  <Text style={styles.perfLabel}>{t('profile.total_volume')}</Text>
                  <Text style={styles.perfSub}>kg</Text>
                </TouchableOpacity>
              </View>
            </AnimatedReanimated.View>
          )}
          <AnimatedReanimated.View entering={FadeIn.duration(400).delay(380)}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('profile.photo_memories')}</Text>
            </View>

            {photoMemories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryScroll}>
                {photoMemories.map((w) => {
                  const prInDay = allPRs.some(pr => pr.date === w.local_date);
                  return (
                    <PressableScale 
                      key={w.id} 
                      style={styles.galleryCard}
                      onPress={() => {
                        handleDayPress(w.local_date || w.start_time.substring(0, 10));
                      }}
                    >
                      <Image source={{ uri: w.photo_uri! }} style={styles.galleryImage} resizeMode="cover" />
                      <View style={styles.galleryOverlay}>
                        <View style={styles.galleryHeaderRow}>
                          <Text style={styles.galleryDateText}>{getFormattedDate(w.start_time)}</Text>
                          {prInDay && (
                            <View style={styles.prBadgeMini}>
                              <Text style={styles.prBadgeTextMini}>PR</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.galleryNameText} numberOfLines={1}>{w.name}</Text>
                      </View>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            ) : (
              <AnimatedReanimated.View 
                entering={FadeInDown.duration(300).delay(150)}
                style={styles.emptyPhotoCard}
              >
                <View style={styles.emptyPhotoIconContainer}>
                  <Camera size={24} color="#6B6B6B" />
                </View>
                <Text style={styles.emptyPhotoText}>
                  {t('profile.no_photo_memories')}
                </Text>
                <Text style={styles.emptyPhotoSubText}>
                  {t('profile.add_photos_sub')}
                </Text>
              </AnimatedReanimated.View>
            )}
          </AnimatedReanimated.View>

          {/* 4. Training Calendar - Collapsible */}
          <AnimatedReanimated.View entering={FadeInDown.duration(400).delay(450)}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{t('profile.training_calendar')}</Text>
              <TouchableOpacity 
                style={styles.calendarToggleBtn}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsCalendarExpanded(!isCalendarExpanded);
                }}
              >
                <Text style={styles.calendarToggleBtnText}>
                  {isCalendarExpanded 
                    ? t('profile.show_less')
                    : t('profile.show_more')}
                </Text>
              </TouchableOpacity>
            </View>

            <CoreCard style={styles.calendarCard}>
              {!isCalendarExpanded ? (
                /* Compact Weekly Strip View */
                <View style={styles.weeklyStripContainer}>
                  <Text style={styles.weeklyStripSubtitle}>
                    {t('profile.weekly_activity')}
                  </Text>
                  <View style={styles.weeklyStripRow}>
                    {currentWeekDays.map((day, idx) => {
                      const dayWorkouts = workoutMap[day.dateString];
                      const hasWorkout = dayWorkouts && dayWorkouts.length > 0;
                      const hasPR = allPRs.some(pr => pr.date === day.dateString);
                      const hasPhoto = dayWorkouts?.some(w => !!w.photo_uri);
                      const isToday = day.dateString === new Date().toISOString().split('T')[0];
                      const isSelected = selectedWorkout && (selectedWorkout.local_date === day.dateString || (selectedWorkout.start_time && selectedWorkout.start_time.substring(0, 10) === day.dateString)) && isDetailSheetVisible;

                      return (
                        <TouchableOpacity
                          key={idx}
                          style={[
                            styles.weeklyStripDayBtn,
                            hasWorkout && styles.workoutDayInner,
                            isToday && styles.todayInner,
                            isToday && hasWorkout && styles.todayWorkoutInner,
                            isSelected && styles.selectedDayInner
                          ]}
                          onPress={() => handleDayPress(day.dateString)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.weeklyStripDayName}>{day.dayName}</Text>
                          <Text style={[
                            styles.weeklyStripDayNum,
                            isToday && styles.todayText,
                            hasWorkout && styles.workoutDayText,
                          ]}>
                            {day.dayNum}
                          </Text>
                          {/* Dot indicator under day number */}
                          <View style={styles.weeklyStripDotRow}>
                            {hasPR && <View style={[styles.indicatorDot, { backgroundColor: Colors.gold }]} />}
                            {hasPhoto && <View style={[styles.indicatorDot, { backgroundColor: '#FFFFFF' }]} />}
                            {hasWorkout && !hasPhoto && !hasPR && <View style={[styles.indicatorDot, { backgroundColor: '#8E8E93' }]} />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                /* Full Monthly Calendar View */
                <>
                  {/* Calendar Header Month Navigator */}
                  <View style={styles.calendarHeader}>
                    <PressableScale onPress={handlePrevMonth} style={styles.monthNavBtn}>
                      <ChevronLeft size={14} color="#FFFFFF" />
                    </PressableScale>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.calendarTitle}>
                        {currentDate.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', { month: 'long', year: 'numeric' }).toUpperCase()}
                      </Text>
                      <Text style={styles.calendarHeaderSummary}>
                        {t('profile.month_summary', { prs: monthStats.prs, volume: monthStats.volume >= 1000 ? `${(monthStats.volume / 1000).toFixed(1)}k` : Math.round(monthStats.volume).toString() })}
                      </Text>
                    </View>
                    <PressableScale onPress={handleNextMonth} style={styles.monthNavBtn}>
                      <ChevronRight size={14} color="#FFFFFF" />
                    </PressableScale>
                  </View>

                  {/* Weekdays Row */}
                  <View style={styles.weekdaysRow}>
                    {(language === 'vi' ? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']).map((d, index) => (
                      <Text key={`${d}-${index}`} style={styles.weekdayText}>{d}</Text>
                    ))}
                  </View>

                  {/* Days Grid */}
                  <View style={styles.daysGrid}>
                    {daysInMonth.map((day, idx) => {
                      const dayWorkouts = day.dateString ? workoutMap[day.dateString] : null;
                      const hasWorkout = dayWorkouts && dayWorkouts.length > 0;
                      const firstWorkoutWithPhoto = dayWorkouts?.find(w => !!w.photo_uri);
                      const hasPhoto = !!firstWorkoutWithPhoto;
                      const hasPR = allPRs.some(pr => pr.date === day.dateString);
                      const isToday = day.dateString === new Date().toISOString().split('T')[0];
                      const isSelected = selectedWorkout && (selectedWorkout.local_date === day.dateString || (selectedWorkout.start_time && selectedWorkout.start_time.substring(0, 10) === day.dateString)) && isDetailSheetVisible;

                      return (
                        <TouchableOpacity
                          key={idx}
                          style={styles.dayCell}
                          onPress={() => handleDayPress(day.dateString)}
                          disabled={!day.dayNum}
                          activeOpacity={0.6}
                        >
                          <View style={[
                            styles.dayInner,
                            hasWorkout && styles.workoutDayInner,
                            isToday && styles.todayInner,
                            isToday && hasWorkout && styles.todayWorkoutInner,
                            isSelected && styles.selectedDayInner
                          ]}>
                            <Text style={[
                              styles.dayText,
                              !day.dayNum && styles.emptyDayText,
                              isToday && styles.todayText,
                              hasWorkout && styles.workoutDayText,
                              isSelected && styles.selectedDayText
                            ]}>
                              {day.dayNum || ''}
                            </Text>

                            {/* Indicators (Photo, PR) */}
                            {day.dayNum && (
                              <View style={styles.indicatorContainer}>
                                {hasPR && <View style={styles.prDot} />}
                                {hasPhoto && <View style={styles.photoDot} />}
                                {hasWorkout && !hasPhoto && !hasPR && <View style={styles.workoutDot} />}
                              </View>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </CoreCard>
          </AnimatedReanimated.View>

          {/* 5. Month Review Card - Slide Up */}
          <AnimatedReanimated.View entering={FadeInDown.duration(400).delay(520)}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {t('profile.review_title', { month: currentDate.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', { month: 'long' }).toUpperCase() })}
              </Text>
            </View>

            {monthStats.count > 0 ? (
              <CoreCard style={styles.monthReviewCard}>
                <View style={styles.reviewHeaderRow}>
                  <TrendingUp size={16} color={Colors.gold} style={{ marginRight: 8 }} />
                  <Text style={styles.reviewHeaderTitle}>{t('profile.review_card_title')}</Text>
                </View>

                <View style={styles.reviewGrid}>
                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>{t('profile.total_workouts')}</Text>
                    <Text style={styles.reviewValue}>{t('profile.workouts_count', { count: monthStats.count })}</Text>
                  </View>

                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>{t('workout.volume')}</Text>
                    <Text style={styles.reviewValue}>
                      {monthStats.volume >= 1000 
                        ? `${(monthStats.volume / 1000).toFixed(1)}k kg` 
                        : `${Math.round(monthStats.volume)} kg`}
                    </Text>
                  </View>

                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>{t('personal_records')}</Text>
                    <Text style={styles.reviewValue}>{t('profile.prs_count', { count: monthStats.prs })}</Text>
                  </View>

                  <View style={styles.reviewItem}>
                    <Text style={styles.reviewLabel}>{t('profile.most_trained')}</Text>
                    <Text style={styles.reviewValue} numberOfLines={1}>{t(monthStats.mostTrained)}</Text>
                  </View>
                </View>

                <View style={styles.bestSessionRow}>
                  <Text style={styles.bestSessionLabel}>{t('profile.best_session')}</Text>
                  <Text style={styles.bestSessionVal} numberOfLines={1}>{monthStats.bestSession}</Text>
                </View>
              </CoreCard>
            ) : (
              <View style={styles.emptyReviewCard}>
                <Info size={14} color="rgba(255,255,255,0.2)" style={{ marginRight: 8 }} />
                <Text style={styles.emptyReviewText}>{t('profile.no_data_this_month')}</Text>
              </View>
            )}
          </AnimatedReanimated.View>

        </ScrollView>
        </AnimatedReanimated.View>
      </SafeAreaView>

      {/* ============================================================ */}
      {/* 7. Workout Quick Detail Bottom Sheet */}
      {/* ============================================================ */}
      <Modal
        visible={isDetailSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsDetailSheetVisible(false)}
      >
        <TouchableOpacity 
          style={styles.sheetOverlay} 
          activeOpacity={1} 
          onPress={() => setIsDetailSheetVisible(false)}
        >
          <AnimatedReanimated.View entering={SlideInDown.springify().damping(28).stiffness(300).mass(0.4)} style={styles.sheetContainer}>
            <TouchableOpacity activeOpacity={1} style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />

              {selectedWorkout && (
                <>
                  <View style={styles.sheetHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sheetWorkoutName} numberOfLines={1}>{selectedWorkout.name}</Text>
                      <Text style={styles.sheetWorkoutDate}>
                        {getFormattedDate(selectedWorkout.start_time)} · {getFormattedTime(selectedWorkout.start_time)}
                      </Text>
                    </View>
                    <TouchableOpacity 
                      style={styles.sheetCloseIcon} 
                      onPress={() => setIsDetailSheetVisible(false)}
                    >
                      <X size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>

                  <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: SCREEN_HEIGHT * 0.45 }}>
                    {/* Stats Grid inside Bottom Sheet with Count Up Animation */}
                    <View style={styles.sheetStatsGrid}>
                      <View style={styles.sheetStatCol}>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                          <CountUpText 
                            value={selectedWorkout.total_volume} 
                            formatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toString()} 
                            style={styles.sheetStatVal}
                          />
                          <Text style={styles.sheetStatUnit}>kg</Text>
                        </View>
                        <Text style={styles.sheetStatLabel}>{t('workout.volume')}</Text>
                      </View>

                      <View style={styles.sheetStatCol}>
                        <CountUpText value={selectedWorkout.total_sets} style={styles.sheetStatVal} />
                        <Text style={styles.sheetStatLabel}>{t('workout.sets_count')}</Text>
                      </View>

                      <View style={styles.sheetStatCol}>
                        <CountUpText value={selectedWorkout.total_reps} style={styles.sheetStatVal} />
                        <Text style={styles.sheetStatLabel}>{t('workout.reps_count')}</Text>
                      </View>
                    </View>

                    {/* Photo Preview if exists - Fade In after 100ms */}
                    {selectedWorkout.photo_uri && (
                      <AnimatedReanimated.View entering={FadeIn.delay(100).duration(300)} style={styles.sheetPhotoWrapper}>
                        <Image source={{ uri: selectedWorkout.photo_uri }} style={styles.sheetPhoto} />
                      </AnimatedReanimated.View>
                    )}

                    {/* PR highlights in this day */}
                    {allPRs.filter(pr => pr.date === selectedWorkout.local_date).length > 0 && (
                      <View style={styles.prBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                          <Trophy size={14} color={Colors.gold} style={{ marginRight: 6 }} />
                          <Text style={styles.prBoxTitle}>{t('workout.pr_achieved')}</Text>
                        </View>
                        {allPRs.filter(pr => pr.date === selectedWorkout.local_date).map((pr, i) => (
                          <Text key={i} style={styles.prBoxText}>
                            {t('workout.pr_achieved_pattern', { exercise: pr.exercise_name, weight: pr.weight, reps: pr.reps })}
                          </Text>
                        ))}
                      </View>
                    )}

                    {/* Summary Exercise Breakdown or Alternative Workout Notes */}
                    <Text style={styles.sheetBreakdownTitle}>
                      {selectedSessionDetails.length > 0 
                        ? t('workout.summary')
                        : t('workout.activity_details')}
                    </Text>

                    {selectedSessionDetails.length > 0 ? (
                      selectedSessionDetails.map((ex, idx) => (
                        <View key={idx} style={styles.sheetExRow}>
                          <View style={styles.sheetExIndexCircle}>
                            <Text style={styles.sheetExIndex}>{idx + 1}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.sheetExName} numberOfLines={1}>{ex.name}</Text>
                            <Text style={styles.sheetExSub}>
                              {t('workout.sets_completed', { count: ex.sets.length })}
                            </Text>
                          </View>
                        </View>
                      ))
                    ) : (
                      <View style={styles.altWorkoutNotesCard}>
                        <Text style={styles.altWorkoutNotesText}>
                          {selectedWorkout.notes || t('workout.alt_workout_default_notes')}
                        </Text>
                      </View>
                    )}
                  </ScrollView>

                  {/* View Full Report Button */}
                  <TouchableOpacity
                    style={styles.viewFullReportBtn}
                    onPress={() => {
                      setIsDetailSheetVisible(false);
                      router.push({ pathname: '/workout-detail', params: { id: selectedWorkout.id } });
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.viewFullReportText}>{t('workout.view_detailed_report')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </TouchableOpacity>
          </AnimatedReanimated.View>
        </TouchableOpacity>
      </Modal>

      {/* ============================================================ */}
      {/* 8. Streak Info Modal */}
      {/* ============================================================ */}
      <Modal visible={isStreakModalVisible} transparent animationType="fade" onRequestClose={() => setIsStreakModalVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.streakModalContent}>
            <View style={styles.streakModalHeader}>
              <Flame size={44} color={Colors.gold} fill={Colors.gold} />
              <Text style={styles.streakModalTitle}>Hành Trình Streak</Text>
              <Text style={styles.streakModalNumber}>{profile.streak} ngày tập luyện liên tục</Text>
            </View>
            <Text style={styles.streakModalText}>
              Chuỗi Streak ghi nhận số ngày bạn kiên trì rèn luyện liên tục. Để duy trì chuỗi, hãy hoàn thành ít nhất 1 buổi tập cách nhau không quá 72 giờ!
            </Text>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => setIsStreakModalVisible(false)}>
              <Text style={styles.modalCloseButtonText}>Đồng Ý</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* 9. XP / Level Info Modal */}
      {/* ============================================================ */}
      <Modal visible={isLevelModalVisible} transparent animationType="fade" onRequestClose={() => setIsLevelModalVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.streakModalContent}>
            <View style={styles.streakModalHeader}>
              <Trophy size={44} color={Colors.gold} />
              <Text style={styles.streakModalTitle}>Thành Tích Cấp Độ</Text>
              <Text style={styles.streakModalNumber}>Cấp Độ hiện tại: {levelProgressInfo.currentLevel}</Text>
            </View>
            <View style={styles.levelProgressInfo}>
              <Text style={styles.levelProgressText}>XP hiện tại: {levelProgressInfo.currentXPInLevel} / {levelProgressInfo.xpNeededForNext} XP</Text>
              <XPBar 
                level={levelProgressInfo.currentLevel} 
                currentXP={levelProgressInfo.currentXPInLevel} 
                requiredXP={levelProgressInfo.xpNeededForNext} 
              />
            </View>
            <Text style={styles.streakModalText}>
              Hoàn thành các buổi tập luyện và nhiệm vụ hàng ngày để tích lũy XP. Vượt qua cột mốc XP yêu cầu sẽ giúp bạn thăng cấp thành công!
            </Text>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => setIsLevelModalVisible(false)}>
              <Text style={styles.modalCloseButtonText}>Tuyệt vời</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* 10. Avatar Update Sheet */}
      {/* ============================================================ */}
      <Modal visible={isAvatarModalVisible} transparent animationType="fade" onRequestClose={() => setIsAvatarModalVisible(false)}>
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setIsAvatarModalVisible(false)}>
          <AnimatedReanimated.View entering={SlideInDown.springify().damping(28).stiffness(300).mass(0.4)} style={styles.sheetContainer}>
            <View style={styles.sheetContent}>
              <View style={styles.sheetDragHandle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Cập Nhật Ảnh Đại Diện</Text>
                <TouchableOpacity onPress={() => setIsAvatarModalVisible(false)}>
                  <X size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
              <View style={{ gap: 8, paddingBottom: 24 }}>
                <TouchableOpacity style={styles.sheetOptionRow} onPress={handleCameraAvatar}>
                  <Camera size={18} color="#FFFFFF" style={{ marginRight: 12 }} />
                  <Text style={styles.sheetOptionText}>Chụp ảnh mới</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.sheetOptionRow} onPress={handlePickAvatar}>
                  <ImageIcon size={18} color="#FFFFFF" style={{ marginRight: 12 }} />
                  <Text style={styles.sheetOptionText}>Chọn từ thư viện</Text>
                </TouchableOpacity>
                {profile.avatar_uri ? (
                  <TouchableOpacity style={styles.sheetOptionRow} onPress={handleRemoveAvatar}>
                    <X size={18} color="#FF4D4D" style={{ marginRight: 12 }} />
                    <Text style={[styles.sheetOptionText, { color: '#FF4D4D' }]}>Xóa ảnh đại diện</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </AnimatedReanimated.View>
        </TouchableOpacity>
      </Modal>

    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.heavy,
  },
  settingsHeaderBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: 110, // bar padding
  },

  // Athlete Hero Card styles
  profileHeroCard: {
    padding: Spacing.lg,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    marginBottom: Spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  avatarCircleContainer: {
    position: 'relative',
  },
  avatarOuterRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInnerRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#18181B',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  cameraIconContainer: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.gold,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#050505',
  },
  profileDetails: {
    marginLeft: Spacing.md + 2,
    flex: 1,
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: FontWeight.heavy,
  },
  athleteIdentityText: {
    color: '#A3A3A3',
    fontSize: 14,
    marginTop: 4,
  },
  athleteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 0.8,
    borderColor: 'rgba(212, 175, 55, 0.25)',
  },
  athleteBadgeText: {
    color: Colors.gold,
    fontSize: 12,
    fontWeight: FontWeight.bold,
  },
  avatarLevelBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: Colors.gold,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  avatarLevelBadgeText: {
    color: Colors.gold,
    fontSize: 9,
    fontWeight: FontWeight.bold,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  rankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    borderWidth: 0.8,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  rankChipText: {
    color: Colors.gold,
    fontSize: 10,
    fontWeight: FontWeight.bold,
  },
  goalChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 0.8,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  goalChipText: {
    color: '#A3A3A3',
    fontSize: 10,
    fontWeight: FontWeight.semibold,
  },
  xpBarWrapper: {
    width: '100%',
    marginVertical: Spacing.sm,
  },
  heroStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: Spacing.md,
  },
  heroStatCol: {
    width: '32%',
    alignItems: 'center',
  },
  heroStatVal: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: FontWeight.heavy,
  },
  heroStatUnit: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: 'normal',
  },
  heroStatLabel: {
    color: Colors.textTertiary,
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 4,
    textTransform: 'uppercase',
  },

  // Performance Hub styles
  performanceHubCard: {
    width: '100%',
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: Spacing.md,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 26,
  },
  performanceGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  perfColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perfValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  perfValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: FontWeight.heavy,
  },
  perfLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 6,
    letterSpacing: 0.5,
  },
  perfSub: {
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 9,
    marginTop: 1,
  },
  perfDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  calendarToggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  calendarToggleBtnText: {
    color: Colors.gold,
    fontSize: 12,
    fontWeight: FontWeight.semibold,
  },
  weeklyStripContainer: {
    paddingVertical: 4,
  },
  weeklyStripSubtitle: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: FontSize.xs,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  weeklyStripRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  weeklyStripDayBtn: {
    flex: 1,
    height: 66,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  weeklyStripDayName: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: FontSize.xs - 2,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  weeklyStripDayNum: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  weeklyStripDotRow: {
    flexDirection: 'row',
    height: 4,
    gap: 2,
    marginTop: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  indicatorDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 1.75,
  },
  // Keep legacy empty state styling
  emptyStatsCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.sm,
  },
  emptyStatsIconContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyStatsTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 6,
  },
  emptyStatsSubtitle: {
    color: '#A3A3A3',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 20,
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.5,
  },
  logCountText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },

  // Photo gallery styles
  galleryScroll: {
    paddingBottom: Spacing.xs,
    gap: 12,
  },
  galleryCard: {
    width: 130,
    height: 170,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: '#111111',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  galleryOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  galleryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  galleryDateText: {
    color: '#6B6B6B',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  prBadgeMini: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderWidth: 0.8,
    borderColor: Colors.gold,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  prBadgeTextMini: {
    color: Colors.gold,
    fontSize: 8,
    fontWeight: 'bold',
  },
  galleryNameText: {
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    marginTop: 2,
  },
  emptyPhotoCard: {
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPhotoIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#181818',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  emptyPhotoText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  emptyPhotoSubText: {
    color: '#A3A3A3',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Calendar styles
  calendarCard: {
    padding: Spacing.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  monthNavBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  calendarTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.2,
  },
  calendarHeaderSummary: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs - 1,
    marginTop: 2,
    fontWeight: FontWeight.semibold,
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  weekdayText: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 4,
  },
  dayInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'transparent',
    position: 'relative',
  },
  todayInner: {
    borderColor: 'rgba(212, 175, 55, 0.35)', // ring gold muted
  },
  todayWorkoutInner: {
    borderColor: Colors.gold, // ring gold cho today có tập
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  workoutDayInner: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
  },
  selectedDayInner: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: '#FFFFFF',
    borderWidth: 1.5,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  dayText: {
    color: 'rgba(255,255,255,0.25)', // ngày bình thường
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  emptyDayText: {
    color: 'transparent',
  },
  todayText: {
    color: Colors.gold,
    fontWeight: FontWeight.bold,
  },
  workoutDayText: {
    color: '#FFFFFF',
    fontWeight: FontWeight.bold,
  },
  selectedDayText: {
    color: '#FFFFFF',
    fontWeight: FontWeight.bold,
  },
  indicatorContainer: {
    position: 'absolute',
    bottom: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  workoutDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#8E8E93',
  },
  photoDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 1.75,
    backgroundColor: '#FFFFFF',
  },
  prDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 1.75,
    backgroundColor: Colors.gold,
  },

  // Month Review Card styles
  monthReviewCard: {
    padding: Spacing.lg,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  reviewHeaderTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.bold,
  },
  reviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  reviewItem: {
    width: '47%',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  reviewLabel: {
    color: Colors.textTertiary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  reviewValue: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    marginTop: 4,
  },
  bestSessionRow: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.04)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bestSessionLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  bestSessionVal: {
    color: Colors.gold,
    fontSize: FontSize.xs,
    fontWeight: 'bold',
    maxWidth: '55%',
  },
  emptyReviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    padding: 14,
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyReviewText: {
    color: Colors.textTertiary,
    fontSize: FontSize.xs,
  },

  // Recent Workouts styles
  recentList: {
    gap: 8,
  },
  recentRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 18,
    padding: 12,
  },
  recentThumbnail: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  recentPlaceholderIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentWorkoutName: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.bold,
  },
  prBadgeMiniText: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderWidth: 0.8,
    borderColor: Colors.gold,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    marginLeft: 6,
  },
  prBadgeTextMiniText: {
    color: Colors.gold,
    fontSize: 8,
    fontWeight: 'bold',
  },
  recentWorkoutMeta: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 4,
  },

  // Bottom Sheet Modal styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    backgroundColor: 'rgba(20, 20, 20, 0.98)',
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
  sheetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  sheetWorkoutName: {
    color: '#FFFFFF',
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
  },
  sheetWorkoutDate: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 3,
  },
  sheetCloseIcon: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  sheetStatsGrid: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    padding: Spacing.md,
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
  },
  sheetStatCol: {
    alignItems: 'center',
  },
  sheetStatVal: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: FontWeight.heavy,
  },
  sheetStatUnit: {
    fontSize: 13,
    fontWeight: 'normal',
    color: Colors.textSecondary,
    marginLeft: 2,
  },
  sheetStatLabel: {
    color: Colors.textTertiary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  sheetPhotoWrapper: {
    width: '100%',
    height: 160,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  sheetPhoto: {
    width: '100%',
    height: '100%',
  },
  prBox: {
    backgroundColor: 'rgba(212, 175, 55, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.15)',
    borderRadius: 14,
    padding: 12,
    marginBottom: Spacing.md,
  },
  prBoxTitle: {
    color: Colors.gold,
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  prBoxText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
  },
  sheetBreakdownTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  sheetExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 6,
  },
  sheetExIndexCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  sheetExIndex: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sheetExName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: FontWeight.bold,
  },
  sheetExSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  viewFullReportBtn: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  viewFullReportText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },

  // Centered Modals
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  streakModalContent: {
    width: '85%',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: Spacing.lg + 4,
    alignItems: 'center',
  },
  streakModalHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  streakModalTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md + 1,
    fontWeight: FontWeight.bold,
    marginTop: 8,
  },
  streakModalNumber: {
    color: Colors.gold,
    fontSize: FontSize.sm,
    fontWeight: 'bold',
    marginTop: 4,
    textAlign: 'center',
  },
  levelProgressInfo: {
    width: '100%',
    marginVertical: 12,
  },
  levelProgressText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginBottom: 6,
    textAlign: 'center',
  },
  streakModalText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs + 1,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalCloseButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  modalCloseButtonText: {
    color: '#050505',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },

  // Avatar Options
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
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  sheetOptionText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.semibold,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  viewAllBtnText: {
    color: '#D4AF37',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    marginRight: 4,
  },
  milestonesPreviewCard: {
    backgroundColor: '#111111',
    borderRadius: 22,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 0,
  },
  previewSubTitle: {
    color: 'rgba(212, 175, 55, 0.8)',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.2,
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  previewMilestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  previewBadgeUnlocked: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderWidth: 1.2,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  previewBadgeLocked: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  previewMilestoneTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.sm + 1,
    fontWeight: FontWeight.semibold,
  },
  previewMilestoneDesc: {
    color: '#A3A3A3',
    fontSize: FontSize.xs,
    marginTop: 1,
  },
  previewXpReward: {
    color: '#A3A3A3',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.chip,
    overflow: 'hidden',
  },
  previewXpRewardLocked: {
    color: '#D4AF37',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.chip,
    overflow: 'hidden',
  },
  previewProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  previewProgressBarTrack: {
    height: 4,
    backgroundColor: '#262626',
    borderRadius: 2,
    flex: 1,
    overflow: 'hidden',
  },
  previewProgressText: {
    color: '#A3A3A3',
    fontSize: 10,
    marginLeft: 8,
    fontWeight: FontWeight.bold,
  },
  emptyPreviewState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  emptyPreviewTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    marginTop: Spacing.sm,
    marginBottom: 2,
  },
  emptyPreviewSubtitle: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  altWorkoutNotesCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 16,
    marginBottom: Spacing.md,
    marginTop: Spacing.xs,
  },
  altWorkoutNotesText: {
    color: '#A3A3A3',
    fontSize: FontSize.sm,
    lineHeight: 20,
    fontWeight: '500',
  },
});
