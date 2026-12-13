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
  TextInput,
  Pressable,
  Keyboard,
  KeyboardAvoidingView,
  ActionSheetIOS,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { playSFX } from '@/utils/audio';
import { 
  Flame, 
  Camera, 
  Trophy, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown,
  ChevronUp,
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
  Check,
  PencilRuler,
  Footprints,
  Scale,
  Trash2,
  Plus,
  PencilLine,
} from 'lucide-react-native';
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
  withSpring,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { InteractionManager } from '@/utils/interaction';
import { Colors } from '@/constants/theme';
import Svg, { Path } from 'react-native-svg';
import { Spacing, Radius, FontSize, FontWeight } from '@/constants/design';
import {
  getDatabase,
  getUserProfile,
  updateUserProfile,
  getCompletedWorkouts,
  updateWorkoutSessionPhoto,
  getRollingConsistencyScore,
  getLatestBodyMeasurement,
  getBodyMeasurementHistory,
  saveBodyMeasurement,
  deleteBodyMeasurement,
  type UserProfile,
  type CompletedWorkout,
  type BodyMeasurement,
} from '@/database/db';
import { analyzeBodyMetrics, type BodyAnalysisResult } from '@/utils/bodyAnalysis';
import { persistWorkoutPhoto } from '@/utils/photoStorage';
import { CoreCard, ScreenTransition, PhotoViewerModal, SegmentedControl } from '@/components/core';
import XPBar from '@/components/core/XPBar';
import { getLevelProgress } from '@/utils/levelSystem';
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

const ATHLETE_TITLES = [
  { id: 'Tập Thể Hình', label: 'Tập Thể Hình', enLabel: 'Bodybuilder', desc: 'Phát triển cơ bắp, độ nét & tỷ lệ cân đối', enDesc: 'Hypertrophy, aesthetics & muscular balance' },
  { id: 'Tập Sức Mạnh', label: 'Tập Sức Mạnh', enLabel: 'Powerlifter', desc: 'Tập trung tăng tiến sức nâng & đòn tạ chính', enDesc: 'Strength progression & compound lifts' },
  { id: 'Tập Thể Lực', label: 'Tập Thể Lực', enLabel: 'Functional Athlete', desc: 'Toàn diện sức bền, độ dẻo dai & tim mạch', enDesc: 'Cardio conditioning, stamina & athleticism' },
  { id: 'Tập Tự Do', label: 'Tập Tự Do', enLabel: 'Calisthenics', desc: 'Làm chủ trọng lượng cơ thể & thanh xà', enDesc: 'Bodyweight control & bar movement mastery' },
  { id: 'Duy Trì Vóc Dáng', label: 'Duy Trì Vóc Dáng', enLabel: 'Fitness Enthusiast', desc: 'Rèn luyện sức khỏe & lối sống năng động', enDesc: 'Healthy lifestyle & staying in shape' },
  { id: 'Huấn Luyện Viên', label: 'Huấn Luyện Viên', enLabel: 'Fitness Coach', desc: 'Dẫn dắt, huấn luyện & chuyên môn thể chất', enDesc: 'Professional coaching & technique guidance' },
  { id: 'Người Mới Bắt Đầu', label: 'Người Mới Bắt Đầu', enLabel: 'Beginner', desc: 'Xây dựng nền tảng kỹ thuật & thói quen', enDesc: 'Building solid form & exercise habits' },
];

const DEFAULT_PROFILE: UserProfile = {
  name: 'Athlete',
  athlete_title: 'Tập Thể Hình',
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
  const [dataReady, setDataReady] = useState(true);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [totalWorkouts, setTotalWorkouts] = useState(0);
  const [history, setHistory] = useState<CompletedWorkout[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Modals Visibility
  const [isStreakModalVisible, setIsStreakModalVisible] = useState(false);
  const [isAvatarModalVisible, setIsAvatarModalVisible] = useState(false);
  const [isDetailSheetVisible, setIsDetailSheetVisible] = useState(false);
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(false);
  const [isTitleModalVisible, setIsTitleModalVisible] = useState(false);
  const [customTitleInput, setCustomTitleInput] = useState('');
  const [titleInputFocused, setTitleInputFocused] = useState(false);

  const titleBackdropOpacity = useSharedValue(0);
  const titleSheetTranslateY = useSharedValue(SCREEN_HEIGHT);

  const animatedTitleBackdropStyle = useAnimatedStyle(() => ({
    opacity: titleBackdropOpacity.value,
  }));

  const animatedTitleSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: titleSheetTranslateY.value }],
  }));

  const openTitleModal = () => {
    const rawTitle =
      profile.athlete_title && profile.athlete_title !== 'Hybrid Athlete'
        ? profile.athlete_title
        : 'Tập Thể Hình';
    const isPreset = ATHLETE_TITLES.some(
      (item) => item.id === rawTitle || item.label === rawTitle || item.enLabel === rawTitle
    );
    setCustomTitleInput(isPreset ? '' : rawTitle);
    setTitleInputFocused(false);
    setIsTitleModalVisible(true);
    titleBackdropOpacity.value = 0;
    titleSheetTranslateY.value = SCREEN_HEIGHT;
    titleBackdropOpacity.value = withTiming(1, {
      duration: 240,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
    titleSheetTranslateY.value = withTiming(0, {
      duration: 300,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
  };

  const closeTitleModal = () => {
    Keyboard.dismiss();
    setTitleInputFocused(false);
    titleBackdropOpacity.value = withTiming(0, {
      duration: 180,
      easing: Easing.bezier(0.32, 0, 0.67, 0),
    });
    titleSheetTranslateY.value = withTiming(
      SCREEN_HEIGHT,
      {
        duration: 210,
        easing: Easing.bezier(0.32, 0, 0.67, 0),
      },
      (finished) => {
        if (finished) {
          runOnJS(setIsTitleModalVisible)(false);
        }
      }
    );
  };
  
  const contentOpacity = useSharedValue(1);
  const contentTranslateY = useSharedValue(0);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const triggerContentAnimation = () => {
    contentOpacity.value = 1;
    contentTranslateY.value = 0;
  };

  const handleSelectTitle = async (rawTitle: string) => {
    const cleaned = rawTitle.trim();
    if (!cleaned) return;
    Keyboard.dismiss();
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      setProfile((prev) => ({ ...prev, athlete_title: cleaned }));
      await updateUserProfile({ athlete_title: cleaned });
      closeTitleModal();
    } catch (e) {
      console.error('Failed to save athlete title:', e);
    }
  };

  // Detail sheet state
  const [selectedWorkout, setSelectedWorkout] = useState<CompletedWorkout | null>(null);
  const [selectedDayWorkouts, setSelectedDayWorkouts] = useState<CompletedWorkout[]>([]);
  const [selectedSessionDetails, setSelectedSessionDetails] = useState<{ name: string; sets: any[] }[]>([]);
  const [viewerPhoto, setViewerPhoto] = useState<{
    uri: string;
    title: string;
    subtitle: string;
    sessionId: number;
  } | null>(null);
  const [allPRs, setAllPRs] = useState<any[]>([]);
  const [consistencyScore, setConsistencyScore] = useState(100);
  const levelProgress = getLevelProgress(profile.xp || 0);

  // Body Measurements State
  const [latestMeasurement, setLatestMeasurement] = useState<BodyMeasurement | null>(null);
  const [measurementHistory, setMeasurementHistory] = useState<BodyMeasurement[]>([]);
  const [isMeasurementModalVisible, setIsMeasurementModalVisible] = useState(false);
  const [measurementActiveTab, setMeasurementActiveTab] = useState<'input' | 'analysis' | 'history'>('input');

  // Segmented control pill animation for Body Measurement modal (spring physics identical to plan.tsx)
  const [modalTabLayouts, setModalTabLayouts] = useState<{ x: number; width: number }[]>([
    { x: 3, width: 0 },
    { x: 0, width: 0 },
    { x: 0, width: 0 },
  ]);
  const modalPillTranslateX = useSharedValue(3);
  const modalPillWidthValue = useSharedValue(0);
  const modalContentOpacity = useSharedValue(1);
  const modalContentTranslateY = useSharedValue(0);

  const modalAnimatedContentStyle = useAnimatedStyle(() => ({
    opacity: modalContentOpacity.value,
    transform: [{ translateY: modalContentTranslateY.value }],
  }));

  useEffect(() => {
    const activeIdx = measurementActiveTab === 'input' ? 0 : measurementActiveTab === 'analysis' ? 1 : 2;
    const target = modalTabLayouts[activeIdx];
    if (target && target.width > 0) {
      if (modalPillWidthValue.value === 0) {
        modalPillTranslateX.value = target.x;
        modalPillWidthValue.value = target.width;
      } else {
        modalPillTranslateX.value = withSpring(target.x, { damping: 32, stiffness: 350, mass: 0.8 });
        modalPillWidthValue.value = withSpring(target.width, { damping: 32, stiffness: 350, mass: 0.8 });
      }
    }
    modalContentOpacity.value = 0;
    modalContentTranslateY.value = 4;
    modalContentOpacity.value = withTiming(1, { duration: 220, easing: Easing.bezier(0.16, 1, 0.3, 1) });
    modalContentTranslateY.value = withTiming(0, { duration: 220, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  }, [measurementActiveTab, modalTabLayouts]);

  const modalSlidingPillStyle = useAnimatedStyle(() => ({
    width: modalPillWidthValue.value > 0 ? modalPillWidthValue.value : '33.333%',
    transform: [{ translateX: modalPillTranslateX.value }],
  }));

  // Measurement input fields
  const [measChest, setMeasChest] = useState('');
  const [measWaist, setMeasWaist] = useState('');
  const [measHips, setMeasHips] = useState('');
  const [measBiceps, setMeasBiceps] = useState('');
  const [measThigh, setMeasThigh] = useState('');
  const [measFootLength, setMeasFootLength] = useState('');
  const [measFootWidth, setMeasFootWidth] = useState('');
  const [measCalf, setMeasCalf] = useState('');
  const [measShoulders, setMeasShoulders] = useState('');
  const [measNotes, setMeasNotes] = useState('');
  const [showSecondaryMeas, setShowSecondaryMeas] = useState(false);
  const [isSavingMeasurement, setIsSavingMeasurement] = useState(false);

  // Compute scientific body analysis
  const bodyAnalysis = React.useMemo(() => {
    return analyzeBodyMetrics({
      height: profile?.height,
      weight: latestMeasurement?.weight || profile?.weight,
      gender: profile?.gender,
      chest: latestMeasurement?.chest,
      waist: latestMeasurement?.waist,
      hips: latestMeasurement?.hips,
      biceps: latestMeasurement?.biceps,
      thigh: latestMeasurement?.thigh,
      foot_length: latestMeasurement?.foot_length,
      foot_width: latestMeasurement?.foot_width,
      calf: latestMeasurement?.calf,
      shoulders: latestMeasurement?.shoulders,
      lang: language,
    });
  }, [profile?.height, profile?.weight, profile?.gender, latestMeasurement, language]);

  const populateMeasurementForm = (data: BodyMeasurement | null) => {
    if (data) {
      setMeasChest(data.chest ? data.chest.toString() : '');
      setMeasWaist(data.waist ? data.waist.toString() : '');
      setMeasHips(data.hips ? data.hips.toString() : '');
      setMeasBiceps(data.biceps ? data.biceps.toString() : '');
      setMeasThigh(data.thigh ? data.thigh.toString() : '');
      setMeasFootLength(data.foot_length ? data.foot_length.toString() : '');
      setMeasFootWidth(data.foot_width ? data.foot_width.toString() : '');
      setMeasCalf(data.calf ? data.calf.toString() : '');
      setMeasShoulders(data.shoulders ? data.shoulders.toString() : '');
      setMeasNotes(data.notes || '');
    } else {
      setMeasChest('');
      setMeasWaist('');
      setMeasHips('');
      setMeasBiceps('');
      setMeasThigh('');
      setMeasFootLength('');
      setMeasFootWidth('');
      setMeasCalf('');
      setMeasShoulders('');
      setMeasNotes('');
    }
  };

  const handleOpenMeasurementModal = (initialTab: 'input' | 'analysis' | 'history' = 'input') => {
    populateMeasurementForm(latestMeasurement);
    modalPillWidthValue.value = 0;
    setShowSecondaryMeas(false);
    setMeasurementActiveTab(initialTab);
    setIsMeasurementModalVisible(true);
  };

  const handleSaveMeasurement = async () => {
    try {
      const c = parseFloat(measChest) || null;
      const w = parseFloat(measWaist) || null;
      const h = parseFloat(measHips) || null;
      const b = parseFloat(measBiceps) || null;
      const t = parseFloat(measThigh) || null;
      const fl = parseFloat(measFootLength) || null;
      const fw = parseFloat(measFootWidth) || null;
      const cal = parseFloat(measCalf) || null;
      const s = parseFloat(measShoulders) || null;

      if (!s && !c && !w && !h && !b && !t && !cal && !fl && !fw) {
        Alert.alert(
          language === 'vi' ? 'Chưa có thông số' : 'No Measurements Entered',
          language === 'vi'
            ? 'Vui lòng nhập ít nhất một số đo cơ thể.'
            : 'Please enter at least one measurement.'
        );
        return;
      }

      setIsSavingMeasurement(true);
      const newEntry: Omit<BodyMeasurement, 'id'> = {
        chest: c,
        waist: w,
        hips: h,
        biceps: b,
        thigh: t,
        foot_length: fl,
        foot_width: fw,
        calf: cal,
        shoulders: s,
        weight: profile?.weight || null,
        logged_at: new Date().toISOString(),
        notes: measNotes.trim() || null,
      };

      await saveBodyMeasurement(newEntry);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Reload measurement data
      const latest = await getLatestBodyMeasurement();
      setLatestMeasurement(latest);
      const hist = await getBodyMeasurementHistory(20);
      setMeasurementHistory(hist);

      setMeasurementActiveTab('analysis');
    } catch (e: any) {
      Alert.alert(
        language === 'vi' ? 'Lỗi lưu số đo' : 'Error Saving',
        e?.message || 'Có lỗi xảy ra khi lưu số đo.'
      );
    } finally {
      setIsSavingMeasurement(false);
    }
  };

  const handleDeleteMeasurement = async (id: number) => {
    Alert.alert(
      language === 'vi' ? 'Xác nhận xóa' : 'Confirm Delete',
      language === 'vi' ? 'Bạn có chắc chắn muốn xóa bản ghi số đo này?' : 'Delete this measurement entry?',
      [
        { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
        {
          text: language === 'vi' ? 'Xóa' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteBodyMeasurement(id);
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            }
            const latest = await getLatestBodyMeasurement();
            setLatestMeasurement(latest);
            const hist = await getBodyMeasurementHistory(20);
            setMeasurementHistory(hist);
          },
        },
      ]
    );
  };

  // Load profile and workout history data in parallel (react-best-practices: Eliminating Waterfalls)
  const loadProfileData = async () => {
    try {
      const db = await getDatabase();
      const [
        userProfile,
        completedList,
        prs,
        consistencyRes,
        latestMeas,
        measHist,
      ] = await Promise.all([
        getUserProfile(),
        getCompletedWorkouts(),
        db.getAllAsync<any>('SELECT * FROM personal_records'),
        getRollingConsistencyScore(),
        getLatestBodyMeasurement(),
        getBodyMeasurementHistory(20),
      ]);

      setProfile(userProfile);
      setHistory(completedList);
      setTotalWorkouts(completedList.length);
      setSelectedWorkout((prev) => {
        if (!prev?.id) return prev;
        return completedList.find((w) => w.id === prev.id) || prev;
      });
      setSelectedDayWorkouts((prev) => {
        if (!prev.length) return prev;
        return prev.map((item) => completedList.find((w) => w.id === item.id) || item);
      });
      setAllPRs(prs);
      setConsistencyScore(consistencyRes.score);
      setLatestMeasurement(latestMeas);
      setMeasurementHistory(measHist);
    } catch (e) {
      console.error(e);
    } finally {
      setDataReady(true);
      triggerContentAnimation();
    }
  };

  const lastFetchTimeRef = useRef(0);

  useFocusEffect(
    React.useCallback(() => {
      const now = Date.now();
      const isInitial = lastFetchTimeRef.current === 0;
      if (!isInitial && now - lastFetchTimeRef.current < 3000) {
        return;
      }
      const delay = isInitial ? 0 : 220;
      const timer = setTimeout(() => {
        lastFetchTimeRef.current = Date.now();
        loadProfileData();
      }, delay);
      return () => clearTimeout(timer);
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
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (result && !result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        if (uri) {
          const permanentUri = await persistWorkoutPhoto(uri, 'avatar');
          await updateUserProfile({ avatar_uri: permanentUri });
          setProfile(prev => ({ ...prev, avatar_uri: permanentUri }));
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

  const attachPhotoToSession = async (
    targetSessionId: number,
    source: 'camera' | 'library'
  ) => {
    try {
      if (Platform.OS !== 'web') {
        if (source === 'camera') {
          let perm = await ImagePicker.getCameraPermissionsAsync();
          if (!perm.granted) {
            perm = await ImagePicker.requestCameraPermissionsAsync();
          }
          if (!perm.granted) {
            Alert.alert(
              language === 'vi' ? 'Quyền truy cập máy ảnh' : 'Camera Permission',
              language === 'vi'
                ? 'Vui lòng cấp quyền truy cập máy ảnh trong Cài đặt thiết bị.'
                : 'Please enable camera access in device settings.',
              [
                { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
                { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() },
              ]
            );
            return;
          }
        } else {
          let perm = await ImagePicker.getMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          }
          if (!perm.granted) {
            Alert.alert(
              language === 'vi' ? 'Quyền truy cập thư viện' : 'Library Permission',
              language === 'vi'
                ? 'Vui lòng cấp quyền truy cập thư viện ảnh trong Cài đặt thiết bị.'
                : 'Please enable photo library access in device settings.',
              [
                { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
                { text: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', onPress: () => Linking.openSettings() },
              ]
            );
            return;
          }
        }
      }

      const pickerOptions: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(pickerOptions)
          : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const permanentUri = await persistWorkoutPhoto(result.assets[0].uri, targetSessionId);
        await updateWorkoutSessionPhoto(targetSessionId, permanentUri);

        setHistory((prev) =>
          prev.map((w) => (w.id === targetSessionId ? { ...w, photo_uri: permanentUri } : w))
        );
        setSelectedWorkout((prev) =>
          prev && prev.id === targetSessionId ? { ...prev, photo_uri: permanentUri } : prev
        );
        setSelectedDayWorkouts((prev) =>
          prev.map((w) => (w.id === targetSessionId ? { ...w, photo_uri: permanentUri } : w))
        );
        setViewerPhoto((prev) =>
          prev && prev.sessionId === targetSessionId ? { ...prev, uri: permanentUri } : prev
        );

        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    } catch (err: any) {
      Alert.alert(
        language === 'vi' ? 'Lỗi thêm ảnh' : 'Photo Error',
        err?.message || (language === 'vi' ? 'Không thể chọn hoặc chụp ảnh.' : 'Could not attach photo.')
      );
    }
  };

  const promptAttachPhotoToSession = (targetSessionId: number) => {
    const runSource = async (source: 'camera' | 'library') => {
      const wasSheetOpen = isDetailSheetVisible;
      if (wasSheetOpen && Platform.OS === 'ios') {
        setIsDetailSheetVisible(false);
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
      await attachPhotoToSession(targetSessionId, source);
      if (wasSheetOpen && Platform.OS === 'ios') {
        setIsDetailSheetVisible(true);
      }
    };

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: language === 'vi' ? 'Ảnh kỷ niệm buổi tập' : 'Workout Memory Photo',
          options: [
            language === 'vi' ? 'Hủy' : 'Cancel',
            language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo',
            language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library',
          ],
          cancelButtonIndex: 0,
          userInterfaceStyle: 'dark',
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            runSource('camera');
          } else if (buttonIndex === 2) {
            runSource('library');
          }
        }
      );
      return;
    }

    Alert.alert(
      language === 'vi' ? 'Ảnh kỷ niệm buổi tập' : 'Workout Memory Photo',
      language === 'vi' ? 'Chọn nguồn ảnh để lưu vào buổi tập này' : 'Choose a source for this workout photo',
      [
        { text: language === 'vi' ? 'Chụp ảnh mới' : 'Take Photo', onPress: () => runSource('camera') },
        { text: language === 'vi' ? 'Chọn từ thư viện' : 'Choose from Library', onPress: () => runSource('library') },
        { text: language === 'vi' ? 'Hủy' : 'Cancel', style: 'cancel' },
      ]
    );
  };

  const loadSessionDetailsForWorkout = async (workout: CompletedWorkout) => {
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
  };

  const handleDayPress = async (dateString: string | null, preferredSessionId?: number) => {
    if (!dateString) return;
    const dayWorkouts = workoutMap[dateString];
    if (dayWorkouts && dayWorkouts.length > 0) {
      setSelectedDayWorkouts(dayWorkouts);
      const workout =
        (preferredSessionId ? dayWorkouts.find((w) => w.id === preferredSessionId) : null) ||
        dayWorkouts.find((w) => !!w.photo_uri) ||
        dayWorkouts[0];
      await loadSessionDetailsForWorkout(workout);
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

  return (
    <ScreenTransition style={styles.container}>
      <SafeAreaView style={styles.container}>
        {/* Header - Fade In */}
        <AnimatedReanimated.View entering={FadeIn.duration(300)} style={styles.header}>
          <Text style={styles.headerTitle}>{t('profile')}</Text>
          <TouchableOpacity
            style={styles.settingsHeaderBtn}
            onPress={() => router.push('/settings')}
            activeOpacity={0.7}
          >
            <Settings size={20} color="#A1A1AA" strokeWidth={1.5} />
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
                    colors={['#3A3A3C', '#242426']}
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
                </TouchableOpacity>
                
                <View style={styles.profileDetails}>
                  <Text style={styles.profileName} numberOfLines={1}>{profile.name || 'Athlete'}</Text>
                  <TouchableOpacity
                    style={styles.profileRoleBadge}
                    onPress={openTitleModal}
                    activeOpacity={0.7}
                  >
                    <View style={styles.profileRoleDot} />
                    <Text style={styles.profileRoleText} numberOfLines={1}>
                      {(() => {
                        const rawTitle = profile.athlete_title && profile.athlete_title !== 'Hybrid Athlete' ? profile.athlete_title : 'Tập Thể Hình';
                        if (language === 'vi') return rawTitle;
                        const match = ATHLETE_TITLES.find(item => item.id === rawTitle || item.label === rawTitle);
                        return match?.enLabel || rawTitle;
                      })()}
                    </Text>
                    <ChevronRight size={13} color="#71717A" style={{ marginLeft: 2 }} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Level & XP Progress System */}
              <View style={{ marginTop: 12 }}>
                <XPBar
                  level={levelProgress.currentLevel || profile.level || 1}
                  currentXP={levelProgress.currentXPInLevel}
                  requiredXP={levelProgress.xpNeededForNext}
                  language={language}
                />
              </View>

              {/* Body Stats Quick Bar */}
              <View style={styles.bodyStatsQuickBar}>
                <View style={styles.bodyStatItem}>
                  <Text style={styles.bodyStatLabel} numberOfLines={1}>{language === 'vi' ? 'CHIỀU CAO' : 'HEIGHT'}</Text>
                  <Text style={styles.bodyStatValue} numberOfLines={1}>{profile?.height ? `${profile.height} cm` : '--'}</Text>
                </View>
                <View style={styles.bodyStatDivider} />
                <View style={styles.bodyStatItem}>
                  <Text style={styles.bodyStatLabel} numberOfLines={1}>{language === 'vi' ? 'CÂN NẶNG' : 'WEIGHT'}</Text>
                  <Text style={styles.bodyStatValue} numberOfLines={1}>{profile?.weight ? `${profile.weight} kg` : '--'}</Text>
                </View>
                <View style={styles.bodyStatDivider} />
                <View style={styles.bodyStatItem}>
                  <Text style={styles.bodyStatLabel} numberOfLines={1}>{language === 'vi' ? 'MỤC TIÊU' : 'GOAL'}</Text>
                  <Text style={styles.bodyStatValue} numberOfLines={1}>{profile?.training_days_per_week || 3} {language === 'vi' ? 'buổi' : 'days'}</Text>
                </View>
              </View>
            </CoreCard>
          </AnimatedReanimated.View>

          {/* 1.5. Body Anthropometrics & Proportions Card */}
          <AnimatedReanimated.View entering={FadeInDown.duration(300).delay(130)}>
            <CoreCard style={styles.bodyAnthropometricsCard}>
              <View style={styles.anthropometricsHeader}>
                <View style={styles.anthropometricsHeaderLeft}>
                  <View style={styles.anthropometricsIconBadge}>
                    <PencilRuler size={13} color="#38BDF8" />
                  </View>
                  <Text style={styles.anthropometricsTitle} numberOfLines={1}>
                    {language === 'vi' ? 'SỐ ĐO CƠ THỂ' : 'BODY METRICS'}
                  </Text>
                </View>

                <TouchableOpacity
                  style={latestMeasurement ? styles.anthropometricsActionBtn : styles.anthroSingleLogBtn}
                  onPress={() => handleOpenMeasurementModal('input')}
                  activeOpacity={0.75}
                >
                  <Plus size={13} color={latestMeasurement ? '#38BDF8' : '#050506'} style={{ marginRight: 4 }} />
                  <Text style={latestMeasurement ? styles.anthropometricsActionText : styles.anthroSingleLogBtnText}>
                    {latestMeasurement ? (language === 'vi' ? 'Cập nhật' : 'Edit') : (language === 'vi' ? 'Ghi số đo' : 'Log')}
                  </Text>
                </TouchableOpacity>
              </View>

              {latestMeasurement && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => handleOpenMeasurementModal('analysis')}
                  style={{ marginTop: 12 }}
                >
                  {/* Clean 2-Column Physique Ratio Summary Bar */}
                  {(bodyAnalysis.vTaper || bodyAnalysis.whtr) && (
                    <View style={styles.anthroRatioStrip}>
                      <View style={styles.anthroRatioCol}>
                        <Text style={styles.anthroRatioLabel} numberOfLines={1}>
                          {bodyAnalysis.vTaper?.formulaUsed?.toUpperCase() || 'V-TAPER'}
                        </Text>
                        <Text style={[styles.anthroRatioVal, { color: '#38BDF8' }]} numberOfLines={1}>
                          {bodyAnalysis.vTaper ? bodyAnalysis.vTaper.ratio : '--'}
                        </Text>
                      </View>

                      <View style={styles.anthroRatioDivider} />

                      <View style={styles.anthroRatioCol}>
                        <Text style={styles.anthroRatioLabel} numberOfLines={1}>
                          {language === 'vi' ? 'EO / CAO' : 'WHtR'}
                        </Text>
                        <Text style={[styles.anthroRatioVal, { color: '#34C759' }]} numberOfLines={1}>
                          {bodyAnalysis.whtr ? bodyAnalysis.whtr.value : '--'}
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Minimalist 3x2 Core Measurements Grid */}
                  <View style={styles.anthroCleanGrid}>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'VAI' : 'SHOULDERS'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.shoulders ? `${latestMeasurement.shoulders} cm` : '--'}</Text>
                    </View>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'NGỰC' : 'CHEST'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.chest ? `${latestMeasurement.chest} cm` : '--'}</Text>
                    </View>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'EO' : 'WAIST'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.waist ? `${latestMeasurement.waist} cm` : '--'}</Text>
                    </View>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'MÔNG' : 'HIPS'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.hips ? `${latestMeasurement.hips} cm` : '--'}</Text>
                    </View>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'BẮP TAY' : 'BICEPS'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.biceps ? `${latestMeasurement.biceps} cm` : '--'}</Text>
                    </View>
                    <View style={styles.anthroCleanCell}>
                      <Text style={styles.anthroCellLabel}>{language === 'vi' ? 'ĐÙI' : 'THIGH'}</Text>
                      <Text style={styles.anthroCellValue} numberOfLines={1}>{latestMeasurement.thigh ? `${latestMeasurement.thigh} cm` : '--'}</Text>
                    </View>
                  </View>

                  {/* Subtle Footer Link to Analysis */}
                  <View style={styles.anthroFooterLink}>
                    <Text style={styles.anthroFooterText}>
                      {language === 'vi' ? 'Xem phân tích chi tiết' : 'View detailed analysis'}
                    </Text>
                    <ChevronRight size={13} color="#71717A" />
                  </View>
                </TouchableOpacity>
              )}
            </CoreCard>
          </AnimatedReanimated.View>

          {/* 2. Stats Overview Cards - Unified Performance Hub */}
          {isAllStatsZero ? (
            <AnimatedReanimated.View 
              entering={FadeInDown.duration(300).delay(150)}
              style={styles.emptyStatsCard}
            >
              <View style={styles.emptyStatsIconContainer}>
                <Dumbbell size={24} color="#FFFFFF" />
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
                  onPress={() => router.navigate('/(tabs)/progress' as any)}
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
                  onPress={() => router.navigate('/(tabs)/progress' as any)}
                >
                  <View style={styles.perfValueRow}>
                    <CountUpText value={allPRs.length} style={[styles.perfValue, { color: '#38BDF8' }]} />
                    <Trophy size={12} color="#38BDF8" style={{ marginLeft: 3 }} />
                  </View>
                  <Text style={styles.perfLabel}>{t('profile.pr_records')}</Text>
                  <Text style={styles.perfSub}>{t('profile.prs_label')}</Text>
                </TouchableOpacity>

                <View style={styles.perfDivider} />

                {/* Col 4: Volume */}
                <TouchableOpacity 
                  style={styles.perfColumn} 
                  activeOpacity={0.7}
                  onPress={() => router.navigate('/(tabs)/progress' as any)}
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
                        setViewerPhoto({
                          uri: w.photo_uri!,
                          title: w.name,
                          subtitle: `${getFormattedDate(w.start_time)} · ${getFormattedTime(w.start_time)}`,
                          sessionId: w.id!,
                        });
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
              <View style={styles.compactEmptyPhotoBar}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Camera size={18} color="#71717A" />
                  <Text style={{ color: '#71717A', fontSize: 13, fontWeight: '500' }}>
                    {language === 'vi' ? 'Chưa có ảnh kỷ niệm nào' : 'No workout photos yet'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 8,
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  }}
                  onPress={() => {
                    if (history.length > 0 && history[0].id) {
                      promptAttachPhotoToSession(history[0].id);
                    } else {
                      router.push('/(tabs)/plan');
                    }
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                    {history.length > 0
                      ? (language === 'vi' ? 'Thêm ảnh' : 'Add Photo')
                      : (language === 'vi' ? 'Bắt đầu tập' : 'Start Workout')}
                  </Text>
                </TouchableOpacity>
              </View>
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
                            {hasPR && <View style={[styles.indicatorDot, { backgroundColor: '#38BDF8' }]} />}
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
                  <TrendingUp size={16} color="#38BDF8" style={{ marginRight: 8 }} />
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
          <AnimatedReanimated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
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
                    {selectedDayWorkouts.length > 1 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, marginBottom: 12 }}
                      >
                        {selectedDayWorkouts.map((item) => {
                          const isCurrent = item.id === selectedWorkout.id;
                          return (
                            <TouchableOpacity
                              key={item.id}
                              activeOpacity={0.8}
                              onPress={() => loadSessionDetailsForWorkout(item)}
                              style={{
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                                borderRadius: 9999,
                                backgroundColor: isCurrent ? '#FFFFFF' : 'rgba(255, 255, 255, 0.06)',
                                borderWidth: 1,
                                borderColor: isCurrent ? '#FFFFFF' : 'rgba(255, 255, 255, 0.1)',
                              }}
                            >
                              <Text
                                style={{
                                  color: isCurrent ? '#050506' : '#E4E4E7',
                                  fontSize: 11.5,
                                  fontWeight: '700',
                                }}
                                numberOfLines={1}
                              >
                                {item.name} · {getFormattedTime(item.start_time)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}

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

                    {/* Photo Preview or Quick Add from Camera / Library */}
                    {selectedWorkout.photo_uri ? (
                      <AnimatedReanimated.View entering={FadeIn.delay(100).duration(300)} style={styles.sheetPhotoWrapper}>
                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => {
                            const target = selectedWorkout;
                            setIsDetailSheetVisible(false);
                            setTimeout(() => {
                              setViewerPhoto({
                                uri: target.photo_uri!,
                                title: target.name,
                                subtitle: `${getFormattedDate(target.start_time)} · ${getFormattedTime(target.start_time)}`,
                                sessionId: target.id!,
                              });
                            }, 220);
                          }}
                          style={{ width: '100%', height: '100%' }}
                        >
                          <Image source={{ uri: selectedWorkout.photo_uri }} style={styles.sheetPhoto} />
                        </TouchableOpacity>
                      </AnimatedReanimated.View>
                    ) : (
                      <TouchableOpacity
                        activeOpacity={0.78}
                        onPress={() => {
                          if (selectedWorkout?.id) {
                            promptAttachPhotoToSession(selectedWorkout.id);
                          }
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          backgroundColor: 'rgba(255, 255, 255, 0.04)',
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.1)',
                          borderStyle: 'dashed',
                          borderRadius: 14,
                          paddingVertical: 12,
                          marginBottom: 14,
                        }}
                      >
                        <ImageIcon size={15} color="#38BDF8" />
                        <Text style={{ color: '#E4E4E7', fontSize: 12.5, fontWeight: '700' }}>
                          {language === 'vi' ? 'Thêm ảnh kỷ niệm buổi tập' : 'Add workout memory photo'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* PR highlights in this day */}
                    {allPRs.filter(pr => pr.date === selectedWorkout.local_date).length > 0 && (
                      <View style={styles.prBox}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                          <Trophy size={14} color="#38BDF8" style={{ marginRight: 6 }} />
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
      {/* 7.5. Athlete Title Selection Sheet (60fps GPU + Keyboard Safe) */}
      {/* ============================================================ */}
      <Modal
        visible={isTitleModalVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeTitleModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.titleModalRoot}
        >
          <AnimatedReanimated.View
            style={[StyleSheet.absoluteFill, styles.titleModalBackdrop, animatedTitleBackdropStyle]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={closeTitleModal} />
          </AnimatedReanimated.View>

          <AnimatedReanimated.View
            style={[
              styles.sheetContainer,
              styles.titleSheetContainer,
              animatedTitleSheetStyle,
            ]}
          >
            <View style={styles.sheetDragHandle} />

            <View style={styles.sheetHeader}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.sheetTitle}>
                  {language === 'vi' ? 'Danh Hiệu Rèn Luyện' : 'Training Title'}
                </Text>
                <Text style={styles.sheetSub}>
                  {language === 'vi'
                    ? 'Tự nhập danh hiệu riêng hoặc chọn nhanh bên dưới'
                    : 'Enter a custom title or pick a preset below'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeTitleModal}
                style={styles.sheetCloseBtn}
                activeOpacity={0.7}
              >
                <X size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Pinned Custom Title Input Section */}
            <View style={styles.customTitleSection}>
              <View style={styles.customTitleLabelRow}>
                <Text style={styles.customTitleSectionLabel}>
                  {language === 'vi' ? 'DANH HIỆU TỰ NHẬP' : 'CUSTOM TITLE'}
                </Text>
                <Text style={styles.customTitleCharCount}>
                  {customTitleInput.length}/28
                </Text>
              </View>
              <View
                style={[
                  styles.customTitleInputBox,
                  titleInputFocused && styles.customTitleInputBoxFocused,
                ]}
              >
                <TextInput
                  style={styles.customTitleInput}
                  placeholder={
                    language === 'vi'
                      ? 'VD: Chiến binh phòng tập, Hybrid...'
                      : 'e.g. Iron Athlete, Hybrid...'
                  }
                  placeholderTextColor="rgba(255, 255, 255, 0.32)"
                  value={customTitleInput}
                  onChangeText={setCustomTitleInput}
                  onFocus={() => setTitleInputFocused(true)}
                  onBlur={() => setTitleInputFocused(false)}
                  maxLength={28}
                  returnKeyType="done"
                  blurOnSubmit
                  onSubmitEditing={() => {
                    if (customTitleInput.trim().length > 0) {
                      handleSelectTitle(customTitleInput);
                    }
                  }}
                />
                <TouchableOpacity
                  style={[
                    styles.customTitleSaveBtn,
                    customTitleInput.trim().length === 0 && styles.customTitleSaveBtnDisabled,
                  ]}
                  disabled={customTitleInput.trim().length === 0}
                  onPress={() => handleSelectTitle(customTitleInput)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.customTitleSaveText,
                      customTitleInput.trim().length === 0 && styles.customTitleSaveTextDisabled,
                    ]}
                  >
                    {language === 'vi' ? 'Lưu' : 'Save'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.presetSectionLabel}>
                {language === 'vi' ? 'GỢI Ý PHỔ BIẾN' : 'POPULAR PRESETS'}
              </Text>

              {ATHLETE_TITLES.map((item) => {
                const currentTitle =
                  profile.athlete_title && profile.athlete_title !== 'Hybrid Athlete'
                    ? profile.athlete_title
                    : 'Tập Thể Hình';
                const isCurrent =
                  currentTitle === item.id ||
                  currentTitle === item.label ||
                  currentTitle === item.enLabel;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.titleOptionRow,
                      isCurrent && styles.titleOptionRowActive,
                    ]}
                    onPress={() => handleSelectTitle(language === 'vi' ? item.id : item.enLabel)}
                    activeOpacity={0.75}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text
                        style={[
                          styles.titleOptionName,
                          isCurrent && styles.titleOptionNameActive,
                        ]}
                      >
                        {language === 'vi' ? item.label : item.enLabel || item.label}
                      </Text>
                      <Text style={styles.titleOptionDesc}>
                        {language === 'vi' ? item.desc : item.enDesc || item.desc}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.titleRadioCircle,
                        isCurrent && styles.titleRadioCircleActive,
                      ]}
                    >
                      {isCurrent && <Check size={12} color="#050506" strokeWidth={3.5} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </AnimatedReanimated.View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================ */}
      {/* 8. Streak Info Modal */}
      {/* ============================================================ */}
      <Modal visible={isStreakModalVisible} transparent animationType="fade" onRequestClose={() => setIsStreakModalVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlayCenter}
          activeOpacity={1}
          onPress={() => setIsStreakModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.streakModalContent}>
            <View style={styles.streakModalHeader}>
              <View style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: 'rgba(255, 104, 32, 0.14)',
                borderWidth: 1,
                borderColor: 'rgba(255, 159, 10, 0.28)',
                justifyContent: 'center',
                alignItems: 'center',
                marginBottom: 8,
              }}>
                <Flame size={34} color="#FF9F0A" fill="#FF6820" />
              </View>
              <Text style={styles.streakModalTitle}>
                {language === 'vi' ? 'Chuỗi Tập Luyện' : 'Training Streak'}
              </Text>
              <Text style={styles.streakModalNumber}>
                {language === 'vi'
                  ? `${profile.streak} ngày tập luyện liên tiếp`
                  : `${profile.streak} consecutive training days`}
              </Text>
            </View>
            <Text style={styles.streakModalText}>
              {language === 'vi'
                ? 'Chuỗi tập ghi nhận số ngày bạn kiên trì rèn luyện liên tục. Hãy hoàn thành ít nhất 1 buổi tập trong vòng 72 giờ để giữ vững ngọn lửa kỷ luật.'
                : 'Your streak tracks consecutive training discipline. Complete at least 1 workout within 72 hours to keep the flame alive.'}
            </Text>
            <TouchableOpacity style={styles.modalCloseButton} onPress={() => setIsStreakModalVisible(false)} activeOpacity={0.85}>
              <Text style={styles.modalCloseButtonText}>
                {language === 'vi' ? 'Đã hiểu' : 'Got it'}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ============================================================ */}
      {/* 10. Avatar Update Sheet */}
      {/* ============================================================ */}
      <Modal visible={isAvatarModalVisible} transparent animationType="fade" onRequestClose={() => setIsAvatarModalVisible(false)}>
        <TouchableOpacity style={styles.sheetOverlay} activeOpacity={1} onPress={() => setIsAvatarModalVisible(false)}>
          <AnimatedReanimated.View entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)} style={styles.sheetContainer}>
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

      {/* ============================================================ */}
      {/* 11. Body Measurement & Anthropometrics Bottom Sheet Modal */}
      {/* ============================================================ */}
      <Modal
        visible={isMeasurementModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          Keyboard.dismiss();
          setIsMeasurementModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetOverlay}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              Keyboard.dismiss();
              setIsMeasurementModalVisible(false);
            }}
          />

          <AnimatedReanimated.View
            entering={SlideInDown.springify().damping(32).stiffness(350).mass(0.8)}
            style={[styles.sheetContainer, { maxHeight: '92%', height: '88%' }]}
          >
            <View style={[styles.sheetContent, { flex: 1, paddingBottom: Platform.OS === 'ios' ? 34 : 20 }]}>
              {/* Drag Handle */}
              <View style={styles.sheetDragHandle} />

              {/* Header Row */}
              <View style={styles.sheetHeaderRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.sheetWorkoutName} numberOfLines={1}>
                    {language === 'vi' ? 'Số Đo Cơ Thể' : 'Body Measurements'}
                  </Text>
                  <Text style={styles.sheetWorkoutDate}>
                    {language === 'vi' ? 'Theo dõi chỉ số & tỷ lệ hình thể' : 'Track metrics & physique ratios'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    style={styles.sheetCloseIcon}
                    onPress={() => {
                      Keyboard.dismiss();
                      setIsMeasurementModalVisible(false);
                    }}
                  >
                    <X size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Unified 60fps Sliding Pill Navigation */}
              <SegmentedControl
                style={{ marginBottom: 14 }}
                value={measurementActiveTab}
                onChange={(nextTab) => {
                  Keyboard.dismiss();
                  setMeasurementActiveTab(nextTab);
                }}
                options={[
                  { id: 'input', label: language === 'vi' ? 'Cập Nhật' : 'Input' },
                  { id: 'analysis', label: language === 'vi' ? 'Phân Tích' : 'Analysis' },
                  { id: 'history', label: language === 'vi' ? 'Lịch Sử' : 'History' },
                ]}
              />

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 50, paddingHorizontal: 2 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled={true}
                bounces={true}
              >
                <AnimatedReanimated.View style={modalAnimatedContentStyle}>
                {/* ----------------- TAB 1: INPUT FORM ----------------- */}
                {measurementActiveTab === 'input' && (
                  <View style={{ gap: 14, paddingTop: 4 }}>
                    {/* Core Measurements */}
                    <View>
                      <Text style={styles.measSectionTitle}>
                        {language === 'vi' ? 'SỐ ĐO CHÍNH (CM)' : 'CORE MEASUREMENTS (CM)'}
                      </Text>
                      <View style={styles.measInputGrid}>
                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Chiều Rộng Vai' : 'Shoulders'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measShoulders}
                              onChangeText={setMeasShoulders}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>

                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Vòng Ngực' : 'Chest'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measChest}
                              onChangeText={setMeasChest}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>

                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Vòng Eo' : 'Waist'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measWaist}
                              onChangeText={setMeasWaist}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>

                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Vòng Mông' : 'Hips'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measHips}
                              onChangeText={setMeasHips}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>

                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Bắp Tay' : 'Biceps'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measBiceps}
                              onChangeText={setMeasBiceps}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>

                        <View style={styles.measInputGroup}>
                          <Text style={styles.measInputLabel}>{language === 'vi' ? 'Vòng Đùi' : 'Thigh'}</Text>
                          <View style={styles.measInputBox}>
                            <TextInput
                              style={styles.measInput}
                              value={measThigh}
                              onChangeText={setMeasThigh}
                              placeholder="0"
                              placeholderTextColor="#52525B"
                              keyboardType="decimal-pad"
                            />
                            <Text style={styles.measUnitText}>cm</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Collapsible Secondary Measurements: Calf & Foot dimensions */}
                    <View style={{ marginTop: 6 }}>
                      <TouchableOpacity
                        onPress={() => {
                          if (Platform.OS !== 'web') {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          }
                          setShowSecondaryMeas((prev) => !prev);
                        }}
                        activeOpacity={0.75}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: '#121318',
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.08)',
                          borderRadius: 12,
                          paddingHorizontal: 14,
                          paddingVertical: 11,
                        }}
                      >
                        <Text style={{ color: '#D4D4D8', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }}>
                          {language === 'vi' ? 'Số đo phụ' : 'Secondary Metrics'}
                        </Text>
                        {showSecondaryMeas ? (
                          <ChevronUp size={16} color="#A1A1AA" />
                        ) : (
                          <ChevronDown size={16} color="#A1A1AA" />
                        )}
                      </TouchableOpacity>

                      {showSecondaryMeas && (
                        <AnimatedReanimated.View
                          entering={FadeIn.duration(180)}
                          style={[styles.measInputGrid, { marginTop: 12 }]}
                        >
                          <View style={styles.measInputGroup}>
                            <Text style={styles.measInputLabel}>{language === 'vi' ? 'Bắp Chuối' : 'Calf'}</Text>
                            <View style={styles.measInputBox}>
                              <TextInput
                                style={styles.measInput}
                                value={measCalf}
                                onChangeText={setMeasCalf}
                                placeholder="0"
                                placeholderTextColor="#52525B"
                                keyboardType="decimal-pad"
                              />
                              <Text style={styles.measUnitText}>cm</Text>
                            </View>
                          </View>

                          <View style={styles.measInputGroup}>
                            <Text style={styles.measInputLabel}>{language === 'vi' ? 'Dài Bàn Chân' : 'Foot Length'}</Text>
                            <View style={styles.measInputBox}>
                              <TextInput
                                style={styles.measInput}
                                value={measFootLength}
                                onChangeText={setMeasFootLength}
                                placeholder="26.0"
                                placeholderTextColor="#52525B"
                                keyboardType="decimal-pad"
                              />
                              <Text style={styles.measUnitText}>cm</Text>
                            </View>
                          </View>

                          <View style={styles.measInputGroup}>
                            <Text style={styles.measInputLabel}>{language === 'vi' ? 'Rộng Bàn Chân' : 'Foot Width'}</Text>
                            <View style={styles.measInputBox}>
                              <TextInput
                                style={styles.measInput}
                                value={measFootWidth}
                                onChangeText={setMeasFootWidth}
                                placeholder="9.8"
                                placeholderTextColor="#52525B"
                                keyboardType="decimal-pad"
                              />
                              <Text style={styles.measUnitText}>cm</Text>
                            </View>
                          </View>
                        </AnimatedReanimated.View>
                      )}
                    </View>

                    {/* Notes */}
                    <View style={{ marginTop: 4 }}>
                      <Text style={styles.measInputLabel}>{language === 'vi' ? 'Ghi Chú' : 'Notes'}</Text>
                      <View style={[styles.measInputBox, { height: 44 }]}>
                        <TextInput
                          style={[styles.measInput, { height: 40 }]}
                          value={measNotes}
                          onChangeText={setMeasNotes}
                          placeholder={language === 'vi' ? 'Ví dụ: Đo sáng sớm bụng đói' : 'e.g. Measured fasting in morning'}
                          placeholderTextColor="#52525B"
                        />
                      </View>
                    </View>

                    {/* Save Button */}
                    <TouchableOpacity
                      style={styles.measSaveBtn}
                      onPress={handleSaveMeasurement}
                      disabled={isSavingMeasurement}
                      activeOpacity={0.85}
                    >
                      {isSavingMeasurement ? (
                        <ActivityIndicator color="#050506" />
                      ) : (
                        <>
                          <Check size={16} color="#050506" strokeWidth={2.5} style={{ marginRight: 6 }} />
                          <Text style={styles.measSaveBtnText}>
                            {language === 'vi' ? 'Lưu & Phân Tích Thể Trạng' : 'Save & Analyze Metrics'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {/* ----------------- TAB 2: ANALYSIS BREAKDOWN ----------------- */}
                {measurementActiveTab === 'analysis' && (
                  <View style={{ gap: 10, paddingTop: 4 }}>
                    {!bodyAnalysis.hasSufficientData ? (
                      <View style={styles.anthroEmptyBox}>
                        <Text style={styles.anthroEmptyDesc}>
                          {language === 'vi'
                            ? 'Chưa có đủ số đo để tính toán. Hãy nhập ít nhất vòng Vai, Ngực hoặc Eo.'
                            : 'Please enter measurements in the Input tab to view detailed proportions.'}
                        </Text>
                      </View>
                    ) : (
                      <>
                        {/* 1. V-Taper / Hourglass Card */}
                        {bodyAnalysis.vTaper && (
                          <View style={styles.anthroAnalysisCard}>
                            <View style={styles.anthroCardHeader}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.anthroCardTitle}>
                                  {language === 'vi' ? 'TỶ LỆ V-TAPER / KHUNG THÂN' : 'V-TAPER / PHYSIQUE RATIO'}
                                </Text>
                                <Text style={styles.anthroCardValue}>
                                  {bodyAnalysis.vTaper.ratio}{' '}
                                  <Text style={{ fontSize: 12.5, color: '#71717A', fontWeight: '600' }}>
                                    ({bodyAnalysis.vTaper.formulaUsed})
                                  </Text>
                                </Text>
                              </View>
                              <View style={styles.anthroCardBadge}>
                                <Text style={styles.anthroCardBadgeText} numberOfLines={1}>
                                  {bodyAnalysis.vTaper.label}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.anthroCardDesc}>{bodyAnalysis.vTaper.desc}</Text>
                          </View>
                        )}

                        {/* 2. Waist to Height Ratio (WHtR) */}
                        {bodyAnalysis.whtr && (
                          <View style={styles.anthroAnalysisCard}>
                            <View style={styles.anthroCardHeader}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.anthroCardTitle}>
                                  {language === 'vi' ? 'CHỈ SỐ EO / CHIỀU CAO (WHtR)' : 'WAIST-TO-HEIGHT RATIO'}
                                </Text>
                                <Text style={styles.anthroCardValue}>{bodyAnalysis.whtr.value}</Text>
                              </View>
                              <View style={[styles.anthroCardBadge, { backgroundColor: 'rgba(52, 199, 89, 0.15)', borderColor: 'rgba(52, 199, 89, 0.3)' }]}>
                                <Text style={[styles.anthroCardBadgeText, { color: '#34C759' }]}>
                                  {bodyAnalysis.whtr.label}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.anthroCardDesc}>{bodyAnalysis.whtr.desc}</Text>
                          </View>
                        )}

                        {/* 3. Upper / Lower Symmetry */}
                        {bodyAnalysis.upperLowerBalance && (
                          <View style={styles.anthroAnalysisCard}>
                            <View style={styles.anthroCardHeader}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.anthroCardTitle}>
                                  {language === 'vi' ? 'CÂN ĐỐI THÂN TRÊN / DƯỚI' : 'UPPER/LOWER BALANCE'}
                                </Text>
                                <Text style={styles.anthroCardValue}>{bodyAnalysis.upperLowerBalance.ratio}</Text>
                              </View>
                              <View style={styles.anthroCardBadge}>
                                <Text style={styles.anthroCardBadgeText} numberOfLines={1}>
                                  {bodyAnalysis.upperLowerBalance.label}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.anthroCardDesc}>{bodyAnalysis.upperLowerBalance.desc}</Text>
                          </View>
                        )}
                      </>
                    )}
                  </View>
                )}

                {/* ----------------- TAB 3: HISTORY ----------------- */}
                {measurementActiveTab === 'history' && (
                  <View style={{ gap: 10, paddingTop: 4 }}>
                    {measurementHistory.length === 0 ? (
                      <View style={styles.anthroEmptyBox}>
                        <Text style={styles.anthroEmptyDesc}>
                          {language === 'vi' ? 'Chưa có nhật ký số đo nào.' : 'No measurement logs yet.'}
                        </Text>
                      </View>
                    ) : (
                      measurementHistory.map((item) => (
                        <View key={item.id} style={styles.measHistoryRow}>
                          <View style={styles.measHistoryHeader}>
                            <Text style={styles.measHistoryDate}>{getFormattedDate(item.logged_at)}</Text>
                            <TouchableOpacity
                              onPress={() => item.id && handleDeleteMeasurement(item.id)}
                              style={{ padding: 4 }}
                            >
                              <Trash2 size={15} color="#FF453A" />
                            </TouchableOpacity>
                          </View>

                          <View style={styles.measHistoryChips}>
                            {item.chest ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>Ngực: {item.chest}cm</Text>
                              </View>
                            ) : null}
                            {item.waist ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>Eo: {item.waist}cm</Text>
                              </View>
                            ) : null}
                            {item.hips ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>Mông: {item.hips}cm</Text>
                              </View>
                            ) : null}
                            {item.biceps ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>Tay: {item.biceps}cm</Text>
                              </View>
                            ) : null}
                            {item.thigh ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>Đùi: {item.thigh}cm</Text>
                              </View>
                            ) : null}
                            {item.foot_length ? (
                              <View style={[styles.measHistoryChip, { borderColor: 'rgba(255, 159, 10, 0.3)' }]}>
                                <Text style={[styles.measHistoryChipText, { color: '#FF9F0A' }]}>
                                  Chân: {item.foot_length}{item.foot_width ? `×${item.foot_width}` : ''}cm
                                </Text>
                              </View>
                            ) : null}
                            {item.weight ? (
                              <View style={styles.measHistoryChip}>
                                <Text style={styles.measHistoryChipText}>{item.weight}kg</Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                )}
                </AnimatedReanimated.View>
              </ScrollView>
            </View>
          </AnimatedReanimated.View>
        </KeyboardAvoidingView>
      </Modal>

      <PhotoViewerModal
        visible={!!viewerPhoto}
        uri={viewerPhoto?.uri || null}
        title={viewerPhoto?.title}
        subtitle={viewerPhoto?.subtitle}
        onClose={() => setViewerPhoto(null)}
        onChangePhoto={() => {
          const targetId = viewerPhoto?.sessionId;
          setViewerPhoto(null);
          if (targetId) {
            setTimeout(() => promptAttachPhotoToSession(targetId), 260);
          }
        }}
        onViewWorkout={() => {
          const targetId = viewerPhoto?.sessionId;
          setViewerPhoto(null);
          if (targetId) {
            setTimeout(() => {
              router.push({ pathname: '/workout-detail', params: { id: targetId } });
            }, 180);
          }
        }}
        language={language}
      />

    </ScreenTransition>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050506',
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 132, // room for floating bottom nav
  },

  // Athlete Hero Card styles
  profileHeroCard: {
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: '#121215',
    marginBottom: Spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarCircleContainer: {
    position: 'relative',
  },
  avatarOuterRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInnerRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
    marginLeft: Spacing.md,
    flex: 1,
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: FontWeight.heavy,
  },
  profileRoleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  profileRoleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38BDF8',
  },
  profileRoleText: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  athleteIdentityText: {
    color: '#A3A3A3',
    fontSize: 14,
    marginTop: 4,
  },
  athleteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 0.8,
    borderColor: 'rgba(255, 255, 255, 0.25)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 0.8,
    borderColor: 'rgba(255, 255, 255, 0.25)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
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
  bodyStatsQuickBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#16171B',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  bodyStatItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyStatLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  bodyStatValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  bodyStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  compactEmptyPhotoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121215',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    color: Colors.textTertiary,
    fontSize: 12,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.3,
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
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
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
    borderColor: 'rgba(255, 255, 255, 0.35)', // ring gold muted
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
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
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
    marginTop: 12,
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
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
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
    width: '86%',
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: Spacing.lg + 4,
    alignItems: 'center',
  },
  streakModalHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  streakModalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
    letterSpacing: -0.2,
  },
  streakModalNumber: {
    color: '#FF9F0A',
    fontSize: 13,
    fontWeight: '700',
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
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.md,
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontSize: FontSize.md + 1,
    fontWeight: FontWeight.bold,
  },
  sheetSub: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleModalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingTop: Platform.OS === 'ios' ? 68 : 36,
  },
  titleSheetContainer: {
    flexShrink: 1,
    maxHeight: '100%',
  },
  titleModalBackdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
  customTitleSection: {
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  customTitleLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  customTitleSectionLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  customTitleCharCount: {
    color: '#636366',
    fontSize: 10.5,
    fontWeight: '600',
  },
  customTitleInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingLeft: 14,
    paddingRight: 6,
    height: 48,
    gap: 8,
  },
  customTitleInputBoxFocused: {
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  customTitleInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  customTitleSaveBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customTitleSaveBtnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  customTitleSaveText: {
    color: '#050506',
    fontSize: 12.5,
    fontWeight: '800',
  },
  customTitleSaveTextDisabled: {
    color: 'rgba(255, 255, 255, 0.3)',
  },
  presetSectionLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 8,
  },
  titleOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  titleOptionRowActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  titleOptionName: {
    color: '#E4E4E7',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  titleOptionNameActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  titleOptionDesc: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '500',
  },
  titleRadioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRadioCircleActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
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
    color: '#38BDF8',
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
    color: 'rgba(255, 255, 255, 0.8)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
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
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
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

  // Body Anthropometrics Card Styles
  bodyAnthropometricsCard: {
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 16,
    marginBottom: Spacing.md,
  },
  anthropometricsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  anthropometricsHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 8,
  },
  anthropometricsIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  anthropometricsTitle: {
    color: '#A1A1AA',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  anthropometricsActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  anthropometricsActionText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  anthroSingleLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  anthroSingleLogBtnText: {
    color: '#050506',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  anthroCleanGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 4,
  },
  anthroCleanCell: {
    width: '33.33%',
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anthroFooterLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 10,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  anthroFooterText: {
    color: '#71717A',
    fontSize: 11.5,
    fontWeight: '700',
  },
  anthropometricsBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  anthroRatioStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  anthroRatioCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  anthroRatioDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  anthroRatioLabel: {
    color: '#71717A',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
    textAlign: 'center',
  },
  anthroRatioVal: {
    fontSize: 15.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  anthroRatioSub: {
    color: '#A1A1AA',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  anthroPillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
  },
  anthroPillText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  anthropometricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  anthroGridCell: {
    flexBasis: '31%',
    flexGrow: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  anthroCellLabel: {
    color: '#71717A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
    textAlign: 'center',
  },
  anthroCellValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  anthroInsightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(56, 189, 248, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.15)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  anthroInsightText: {
    color: '#E4E4E7',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  anthroEmptyBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anthroEmptyDesc: {
    color: '#8E8E93',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 0,
  },
  anthroEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  anthroEmptyBtnText: {
    color: '#050506',
    fontSize: 12.5,
    fontWeight: '800',
  },

  // Modal Specific Styles
  modalSegmentContainer: {
    flexDirection: 'row',
    marginTop: 4,
    marginBottom: 12,
    backgroundColor: '#121215',
    borderRadius: 14,
    padding: 3,
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  modalSlidingPill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  modalSegmentBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  modalSegmentBtnText: {
    color: '#8E8E93',
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalSegmentBtnTextActive: {
    color: '#050506',
    fontWeight: '800',
  },
  keyboardDismissPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  keyboardDismissText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  tabSegmentContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
    marginTop: 4,
  },
  tabSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  tabSegmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabSegmentText: {
    color: '#A1A1AA',
    fontSize: 12.5,
    fontWeight: '700',
  },
  tabSegmentTextActive: {
    color: '#050506',
    fontWeight: '800',
  },
  measSectionTitle: {
    color: '#71717A',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  measInputGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  measInputGroup: {
    width: '48.5%',
  },
  measInputLabel: {
    color: '#D4D4D8',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  measInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 11,
    paddingHorizontal: 10,
    height: 40,
  },
  measInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    padding: 0,
    textAlign: 'center',
  },
  measUnitText: {
    color: '#71717A',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  measHelperText: {
    color: '#71717A',
    fontSize: 11,
    marginTop: 3,
    lineHeight: 14,
  },
  measSaveBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  measSaveBtnText: {
    color: '#050506',
    fontSize: 14.5,
    fontWeight: '800',
  },

  // Analysis Cards in Modal
  anthroAnalysisCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 14,
  },
  anthroCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  anthroCardTitle: {
    color: '#A1A1AA',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  anthroCardValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  anthroCardBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'center',
  },
  anthroCardBadgeText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  anthroCardDesc: {
    color: '#D4D4D8',
    fontSize: 12,
    lineHeight: 16.5,
  },
  anthroTipBox: {
    backgroundColor: 'rgba(255, 159, 10, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 159, 10, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
  },
  anthroTipText: {
    color: '#FF9F0A',
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
  },

  // History Row
  measHistoryRow: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 12,
  },
  measHistoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  measHistoryDate: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  measHistoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  measHistoryChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  measHistoryChipText: {
    color: '#D4D4D8',
    fontSize: 11,
    fontWeight: '600',
  },
});

