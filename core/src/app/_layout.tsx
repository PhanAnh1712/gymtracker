import { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Image, Text, Platform, Appearance } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Stack, router, usePathname, Redirect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SystemUI from 'expo-system-ui';
import { Colors } from '@/constants/theme';
import { RestTimerProvider } from '@/context/RestTimerContext';
import { LiveActivityProvider } from '@/context/LiveActivityContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { getDatabase, getUserProfile } from '@/database/db';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CoreLogo } from '@/components/core';
import { initAudio } from '@/utils/audio';
import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import '@/utils/notifications';

Appearance.setColorScheme('dark');
SystemUI.setBackgroundColorAsync('#050506').catch(() => {});

const CoreDarkTheme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    background: '#050506',
    card: '#050506',
    text: '#FFFFFF',
    border: '#181A20',
    primary: '#FFFFFF',
    notification: '#050506',
  },
};

export const unstable_settings = {
  anchor: '(tabs)',
  initialRouteName: '(tabs)',
};

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean | null>(null);
  const [isNavigatingToOnboarding, setIsNavigatingToOnboarding] = useState(false);
  const pathname = usePathname();

  // Khởi tạo DB
  useEffect(() => {
    Appearance.setColorScheme('dark');
    SystemUI.setBackgroundColorAsync('#050506').catch(() => {});
    initAudio().catch(() => {});
    const init = async () => {
      try {
        const db = await getDatabase(); // Khởi tạo DB
        await AsyncStorage.setItem('app_language', 'vi');
        await db.runAsync("UPDATE user_profile SET language = 'vi' WHERE id = 1");

        const profile = await getUserProfile();
        const completed = profile?.onboarding_completed === 1;
        setIsOnboardingCompleted(completed);

        if (!completed) {
          setIsNavigatingToOnboarding(true);
        }
      } catch (e) {
        console.error('Init error:', e);
      } finally {
        setIsReady(true);
      }
    };
    init();
  }, []);

  // Điều hướng ngầm sang onboarding nếu chưa hoàn thành (chỉ check khi chưa hoàn thành để tránh query SQLite thừa mỗi lần chuyển tab)
  useEffect(() => {
    if (!isReady || isOnboardingCompleted === true || pathname === '/onboarding') return;
    const checkOnboardingStatus = async () => {
      try {
        const profile = await getUserProfile();
        const completed = profile?.onboarding_completed === 1;
        setIsOnboardingCompleted(completed);
        if (!completed) {
          router.replace('/onboarding');
        }
      } catch (e) {
        console.error(e);
      }
    };
    checkOnboardingStatus();
  }, [isReady, pathname, isOnboardingCompleted]);

  // Giải phóng tấm che phủ sau khi đã chuyển màn thành công
  useEffect(() => {
    if (pathname === '/onboarding' && isNavigatingToOnboarding) {
      const timer = setTimeout(() => {
        setIsNavigatingToOnboarding(false);
      }, 500); // Tăng lên 500ms để đảm bảo hình nền welcome kịp load xong
      return () => clearTimeout(timer);
    }
  }, [pathname, isNavigatingToOnboarding]);

  if (!isReady) {
    return (
      <View style={{ flex: 1, backgroundColor: '#050506', justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar style="light" />
        <CoreLogo size={110} color="#FFFFFF" backgroundColor="#050506" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#050506' }}>
      <ThemeProvider value={CoreDarkTheme}>
        <LanguageProvider>
          <RestTimerProvider>
            <LiveActivityProvider>
            <View style={styles.container}>
            <LinearGradient
              colors={['#0D0E12', '#050506']}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 0.45 }}
              style={StyleSheet.absoluteFill}
            />
            <StatusBar style="light" />
            
            <Stack
              {...({
                unstable_nativeProps: {
                  style: { backgroundColor: '#050506', flex: 1 },
                  nativeContainerStyle: { backgroundColor: '#050506' },
                },
              } as any)}
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: '#050506' },
                animation: 'simple_push',
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
                fullScreenGestureShadowEnabled: true,
              }}
            >
            <Stack.Screen 
              name="(tabs)" 
              options={{ 
                gestureEnabled: false,
                contentStyle: { backgroundColor: '#050506' } 
              }} 
            />
            <Stack.Screen 
              name="onboarding" 
              options={{
                gestureEnabled: false,
                animation: 'fade',
                contentStyle: { backgroundColor: '#050506' },
              }}
            />
            <Stack.Screen
              name="active-workout"
              options={{
                animation: 'simple_push',
                gestureEnabled: false,
                contentStyle: { backgroundColor: '#050506' },
              }}
            />
            <Stack.Screen
              name="exercise-detail"
              options={{
                presentation: 'transparentModal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen
              name="add-routine"
              options={{
                animation: 'simple_push',
                gestureEnabled: true,
                contentStyle: { backgroundColor: '#050506' },
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                animation: 'simple_push',
                gestureEnabled: true,
                contentStyle: { backgroundColor: '#050506' },
              }}
            />
            <Stack.Screen
              name="workout-detail"
              options={{
                animation: 'simple_push',
                gestureEnabled: true,
                contentStyle: { backgroundColor: '#050506' },
              }}
            />
            <Stack.Screen
              name="new-plan"
              options={{
                animation: 'simple_push',
                gestureEnabled: true,
                contentStyle: { backgroundColor: '#050506' },
              }}
            />

          </Stack>

          {/* Tấm che phủ để ngăn nháy giao diện khi đang chuyển hướng sang Onboarding */}
          {isNavigatingToOnboarding && (
            <View 
              style={[
                StyleSheet.absoluteFill, 
                { 
                  backgroundColor: '#050506', 
                  justifyContent: 'center', 
                  alignItems: 'center',
                  zIndex: 99999
                }
              ]}
            >
              <StatusBar style="light" />
              <CoreLogo size={110} color="#FFFFFF" backgroundColor="#050506" />
            </View>
          )}
        </View>
            </LiveActivityProvider>
            </RestTimerProvider>
        </LanguageProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050506',
  },
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050506',
  },
  splashContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 100,
    height: 100,
    marginBottom: 20,
  },
  splashTitle: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    marginLeft: 10,
  },
  splashSubtitle: {
    color: '#6B6B6B',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    marginTop: 10,
    textAlign: 'center',
  },
  splashFooter: {
    position: 'absolute',
    bottom: 60,
  },
});
