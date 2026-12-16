import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Home, Dumbbell, BarChart3, User, Plus, Calendar, X, Folder, Sparkles } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  interpolate,
  SharedValue,
  useReducedMotion,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Colors } from '@/constants/theme';
import { BottomNav, Radius, Spacing, FontSize, FontWeight } from '@/constants/design';
import { useLanguage } from '@/context/LanguageContext';
import { playTabPip, playSheetOpen, playSheetClose, playPrimaryTap } from '@/utils/audio';

const ICONS: Record<string, any> = {
  'index': Home,
  'plan': Calendar,
  'add': Plus,
  'progress': BarChart3,
  'profile': User,
};

const SHEET_EASE = Easing.bezier(0.32, 0.72, 0, 1);

const TabIcon = React.memo(({ Icon, isFocused, isAdd }: { Icon: any; isFocused: boolean; isAdd?: boolean }) => {
  if (isAdd) {
    return (
      <View style={styles.premiumAddButton}>
        <Icon size={24} color="#FFFFFF" strokeWidth={3} />
      </View>
    );
  }

  const opacity = useSharedValue(isFocused ? 1 : 0.5);

  useEffect(() => {
    opacity.value = withTiming(isFocused ? 1.0 : 0.5, {
      duration: 120,
    });
  }, [isFocused]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    alignItems: 'center',
    justifyContent: 'center',
  }));

  return (
    <Animated.View style={style}>
      <Icon size={24} color={isFocused ? '#050505' : '#888888'} strokeWidth={isFocused ? 2.5 : 2} />
    </Animated.View>
  );
});

// Quick Action Sheet Option Component
const QuickActionOption = React.memo(({
  icon: IconComp,
  title,
  subtitle,
  onPress,
  delay,
  sheetProgress,
}: {
  icon: any;
  title: string;
  subtitle: string;
  onPress: () => void;
  delay: number;
  sheetProgress: SharedValue<number>;
}) => {
  const animStyle = useAnimatedStyle(() => {
    const itemOpacity = interpolate(sheetProgress.value, [0.3, 0.8], [0, 1]);
    const translateY = interpolate(sheetProgress.value, [0.2, 0.8], [20, 0]);
    return {
      opacity: Math.max(0, itemOpacity),
      transform: [{ translateY }],
    };
  });

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        style={styles.sheetOptionBtn}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.sheetOptionIconWrapperSecondary}>
          <IconComp size={20} color="#FFFFFF" />
        </View>
        <View style={styles.sheetOptionDetails}>
          <Text style={styles.sheetOptionText}>{title}</Text>
          <Text style={styles.sheetOptionSub}>{subtitle}</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

export default function FloatingBottomNav({ state, descriptors, navigation, navigateToTab }: any) {
  const { language } = useLanguage ? (useLanguage() || { language: 'vi' }) : { language: 'vi' };
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const navWidth = Math.min(420, Math.round(screenWidth * BottomNav.widthPercent));
  const navLeft = Math.round((screenWidth - navWidth) / 2);
  const navBottom = Math.max(BottomNav.bottomOffset, insets.bottom > 0 ? insets.bottom : 16);

  const translateX = useSharedValue(0);
  const [isQuickActionVisible, setIsQuickActionVisible] = useState(false);

  // Animation values for quick action sheet
  const sheetProgress = useSharedValue(0);
  const overlayOpacity = useSharedValue(0);

  const visibleRoutes = state.routes.filter((route: any) => (descriptors[route.key].options as any).href !== null);
  const activeVisibleIndex = Math.max(0, visibleRoutes.findIndex((route: any) => route.key === state.routes[state.index]?.key));

  const INNER_NAV_WIDTH = navWidth - 2;
  const TAB_WIDTH = INNER_NAV_WIDTH / visibleRoutes.length;
  const INDICATOR_WIDTH = 40;
  const INDICATOR_OFFSET = 1 + (TAB_WIDTH - INDICATOR_WIDTH) / 2;

  useEffect(() => {
    if (visibleRoutes[activeVisibleIndex]?.name === 'add') return;

    const targetX = activeVisibleIndex * TAB_WIDTH + INDICATOR_OFFSET;

    if (reducedMotion) {
      translateX.value = targetX;
      return;
    }

    translateX.value = withTiming(targetX, {
      duration: 190,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
    });
  }, [activeVisibleIndex, TAB_WIDTH, INDICATOR_OFFSET, reducedMotion]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    width: INDICATOR_WIDTH,
  }));

  const openSheet = () => {
    playSheetOpen().catch(() => {});
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setIsQuickActionVisible(true);
    if (reducedMotion) {
      overlayOpacity.value = 0.6;
      sheetProgress.value = 1;
      return;
    }
    overlayOpacity.value = withTiming(0.6, { duration: 240, easing: SHEET_EASE });
    sheetProgress.value = withSpring(1, { duration: 300, dampingRatio: 0.88 });
  };

  const closeSheet = () => {
    playSheetClose().catch(() => {});
    if (reducedMotion) {
      overlayOpacity.value = 0;
      sheetProgress.value = 0;
      setIsQuickActionVisible(false);
      return;
    }
    overlayOpacity.value = withTiming(0, { duration: 200, easing: SHEET_EASE });
    sheetProgress.value = withTiming(0, { duration: 220, easing: SHEET_EASE }, () => {
      scheduleOnRN(setIsQuickActionVisible, false);
    });
  };

  const handleAction = (action: () => void) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    closeSheet();
    setTimeout(action, reducedMotion ? 0 : 210);
  };

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => {
    const translateY = interpolate(sheetProgress.value, [0, 1], [300, 0]);
    const scale = interpolate(sheetProgress.value, [0, 1], [0.95, 1]);
    return {
      transform: [{ translateY }, { scale }],
      opacity: interpolate(sheetProgress.value, [0, 0.3], [0, 1]),
    };
  });

  const renderInnerContent = () => (
    <View style={styles.innerContainer}>
      {/* Animated Indicator Capsule */}
      <Animated.View style={[styles.indicator, indicatorStyle]} />

      {/* Tab Buttons */}
      {visibleRoutes.map((route: any, index: number) => {
        const options = descriptors[route.key].options as any;
        const isFocused = activeVisibleIndex === index;
        const isAdd = route.name === 'add';

        const Icon = ICONS[route.name] || Home;

        const onPressIn = () => {
          if (isAdd) return;
          if (!isFocused) {
            playTabPip().catch(() => {});
            if (Platform.OS !== 'web') {
              Haptics.selectionAsync().catch(() => {});
            }
          }
        };

        const onPress = () => {
          if (isAdd) {
            openSheet();
            return;
          }
          if (navigation?.emit) {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event?.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          } else if (navigateToTab) {
            if (!isFocused) {
              navigateToTab(route.key);
            }
          } else {
            if (!isFocused) {
              if (route.name === 'index') {
                router.navigate('/(tabs)');
              } else {
                router.navigate(`/(tabs)/${route.name}` as any);
              }
            }
          }
        };

        const onLongPress = () => {
          navigation?.emit?.({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarTestID}
            onPressIn={onPressIn}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tabButton}
            hitSlop={6}
          >
            <TabIcon Icon={Icon} isFocused={isFocused && !isAdd} isAdd={isAdd} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <>
      {/* Quick Action Sheet - rendered as absolute overlay, no Modal */}
      {isQuickActionVisible && (
        <View style={styles.sheetFullscreen} pointerEvents="box-none">
          <Animated.View style={[styles.sheetOverlayBg, overlayStyle]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} />
          </Animated.View>

          <Animated.View style={[styles.sheetContentWrapper, sheetStyle]}>
            <View style={styles.sheetContent}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  {language === 'vi' ? 'Thao tác nhanh' : 'Quick Actions'}
                </Text>
                <TouchableOpacity
                  onPress={closeSheet}
                  style={styles.sheetCloseBtn}
                >
                  <X size={20} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.sheetOptions}>
                <QuickActionOption
                  icon={Dumbbell}
                  title={language === 'vi' ? 'Tập tự do ngay' : 'Start Empty Workout'}
                  subtitle={language === 'vi' ? 'Ghi chép buổi tập ngẫu hứng không theo mẫu' : 'Start workout without a predefined template'}
                  delay={0}
                  sheetProgress={sheetProgress}
                  onPress={() => handleAction(() => {
                    router.push({
                      pathname: '/active-workout',
                      params: { isEmptyWorkout: 'true' },
                    });
                  })}
                />

                <QuickActionOption
                  icon={Folder}
                  title={language === 'vi' ? 'Tạo mẫu buổi tập mới' : 'Create Routine Template'}
                  subtitle={language === 'vi' ? 'Thiết kế giáo án riêng để lưu vào thư viện mẫu' : 'Design custom workout to save to template library'}
                  delay={40}
                  sheetProgress={sheetProgress}
                  onPress={() => handleAction(() => {
                    router.push({
                      pathname: '/add-routine',
                      params: { dayOfWeek: '-1' },
                    });
                  })}
                />

                <QuickActionOption
                  icon={Sparkles}
                  title={language === 'vi' ? 'Tạo bài tập thông minh' : 'Smart Workout Generator'}
                  subtitle={language === 'vi' ? 'Sinh bài tập tối ưu theo thể trạng, nhóm cơ & thiết bị' : 'Intelligently tailor a workout to your body & equipment'}
                  delay={80}
                  sheetProgress={sheetProgress}
                  onPress={() => handleAction(() => {
                    router.push('/new-plan');
                  })}
                />
              </View>
            </View>
          </Animated.View>
        </View>
      )}

      {/* Bottom Navigation Bar */}
      <View style={[styles.outerContainer, { left: navLeft, width: navWidth, bottom: navBottom }]}>
        {renderInnerContent()}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    height: BottomNav.height,
    borderRadius: Radius.nav,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    elevation: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 28,
    backgroundColor: '#111216',
    zIndex: 100,
  },
  innerContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    height: '100%',
  },
  indicator: {
    position: 'absolute',
    height: 38,
    backgroundColor: '#FFFFFF',
    borderRadius: 19,
    left: 0,
    top: 17,
    zIndex: 0,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  premiumAddButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  // Quick Action Sheet Styles
  sheetFullscreen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  sheetOverlayBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  sheetContentWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  sheetContent: {
    backgroundColor: Colors.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderBottomWidth: 0,
    padding: Spacing.xl,
    paddingBottom: Spacing.xxl + 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  sheetTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    letterSpacing: 0.5,
  },
  sheetCloseBtn: {
    padding: 4,
  },
  sheetOptions: {
    gap: Spacing.md,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.innerCard,
    padding: Spacing.md,
    borderRadius: Radius.row,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetOptionIconWrapperSecondary: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.elevatedControl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  sheetOptionDetails: {
    flex: 1,
  },
  sheetOptionText: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  sheetOptionSub: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
});
