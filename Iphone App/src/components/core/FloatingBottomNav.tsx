import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions, Text, Pressable } from 'react-native';
import { Home, Dumbbell, BarChart3, User, Plus, Calendar, X, Folder } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
  runOnJS,
  interpolate,
  SharedValue,
} from 'react-native-reanimated';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { router } from 'expo-router';
import { Colors } from '@/constants/theme';
import { BottomNav, Radius, Spacing, FontSize, FontWeight } from '@/constants/design';
import { useLanguage } from '@/context/LanguageContext';
import { playPrimaryTap } from '@/utils/audio';

const ICONS: Record<string, any> = {
  'index': Home,
  'plan': Calendar,
  'add': Plus,
  'progress': BarChart3,
  'profile': User,
};

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const NAV_WIDTH = SCREEN_WIDTH * BottomNav.widthPercent;

const TabIcon = ({ Icon, isFocused, isAdd }: { Icon: any; isFocused: boolean; isAdd?: boolean }) => {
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
      duration: 200,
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
};

// Quick Action Sheet Option Component
const QuickActionOption = ({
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
};

export default function FloatingBottomNav({ state, descriptors, navigation }: BottomTabBarProps) {
  const { language } = useLanguage ? (useLanguage() || { language: 'vi' }) : { language: 'vi' };
  const translateX = useSharedValue(0);
  const [isQuickActionVisible, setIsQuickActionVisible] = useState(false);
  
  // Animation values for quick action sheet
  const sheetProgress = useSharedValue(0);
  const overlayOpacity = useSharedValue(0);

  const visibleRoutes = state.routes.filter(route => (descriptors[route.key].options as any).href !== null);
  const activeVisibleIndex = Math.max(0, visibleRoutes.findIndex(route => route.key === state.routes[state.index]?.key));

  const INNER_NAV_WIDTH = NAV_WIDTH - 2;
  const TAB_WIDTH = INNER_NAV_WIDTH / visibleRoutes.length;
  const INDICATOR_WIDTH = 40;
  const INDICATOR_OFFSET = 1 + (TAB_WIDTH - INDICATOR_WIDTH) / 2;

  useEffect(() => {
    if (visibleRoutes[activeVisibleIndex]?.name === 'add') return;
    
    const targetX = activeVisibleIndex * TAB_WIDTH + INDICATOR_OFFSET;
    
    translateX.value = withTiming(targetX, {
      duration: 220,
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
  }, [activeVisibleIndex]);

  const indicatorStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: translateX.value }],
      width: INDICATOR_WIDTH,
    };
  });

  const openSheet = () => {
    setIsQuickActionVisible(true);
    overlayOpacity.value = withTiming(1, { duration: 250, easing: Easing.out(Easing.cubic) });
    sheetProgress.value = withSpring(1, { damping: 20, stiffness: 160, mass: 0.8 });
  };

  const closeSheet = () => {
    overlayOpacity.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) });
    sheetProgress.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, () => {
      runOnJS(setIsQuickActionVisible)(false);
    });
  };

  const handleAction = (action: () => void) => {
    closeSheet();
    // Delay navigation until sheet closes
    setTimeout(action, 220);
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
      {visibleRoutes.map((route, index) => {
        const options = descriptors[route.key].options as any;
        const isFocused = activeVisibleIndex === index;
        const isAdd = route.name === 'add';

        const Icon = ICONS[route.name] || Home;

        const onPress = () => {
          playPrimaryTap();
          if (isAdd) {
            openSheet();
            return;
          }
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarTestID}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tabButton}
            activeOpacity={0.7}
          >
            <TabIcon Icon={Icon} isFocused={isFocused && !isAdd} isAdd={isAdd} />
          </TouchableOpacity>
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
                  title={language === 'vi' ? 'Tạo mẫu buổi tập mới' : 'Create Template'}
                  subtitle={language === 'vi' ? 'Tạo một giáo án riêng để lưu vào thư viện' : 'Design a custom routine to save to templates'}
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
                  icon={Calendar}
                  title={language === 'vi' ? 'Tạo lịch tập tuần mới' : 'Create Weekly Plan'}
                  subtitle={language === 'vi' ? 'Sắp xếp phân bổ các mẫu tập cho 7 ngày' : 'Assign routines to the 7-day schedule'}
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
      <View style={styles.outerContainer}>
        <View style={styles.blurContainer}>
          {renderInnerContent()}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    bottom: BottomNav.bottomOffset,
    left: (SCREEN_WIDTH - NAV_WIDTH) / 2,
    width: NAV_WIDTH,
    height: BottomNav.height,
    borderRadius: Radius.nav,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    elevation: 8,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    backgroundColor: 'transparent',
    zIndex: 100,
  },
  blurContainer: {
    flex: 1,
    height: '100%',
    backgroundColor: Colors.glassBg,
  },
  innerContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    height: '100%',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.04)',
  },
  indicator: {
    position: 'absolute',
    height: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    left: 0,
    top: 16,
    zIndex: 0,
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  sheetContentWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  sheetContent: {
    backgroundColor: Colors.panel,
    borderTopLeftRadius: Radius.largeContainer,
    borderTopRightRadius: Radius.largeContainer,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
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
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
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
