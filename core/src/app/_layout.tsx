import { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar, ActivityIndicator, Image, Text } from 'react-native';
import { Stack, router, usePathname, Redirect } from 'expo-router';
import { ThemeProvider, DarkTheme } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '@/constants/theme';
import { RestTimerProvider } from '@/context/RestTimerContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { SystemQuestProvider } from '@/context/SystemQuestContext';
import { getDatabase, getUserProfile } from '@/database/db';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initAudio, playSFX } from '@/utils/audio';
import '@/utils/notifications';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean | null>(null);
  const [isNavigatingToOnboarding, setIsNavigatingToOnboarding] = useState(false);
  const pathname = usePathname();

  // Khởi tạo DB
  useEffect(() => {
    const init = async () => {
      try {
        const db = await getDatabase(); // Khởi tạo DB
        await AsyncStorage.setItem('app_language', 'vi');
        await db.runAsync("UPDATE user_profile SET language = 'vi' WHERE id = 1");
        await initAudio();
        playSFX('badum_welcome').catch(() => {});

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

  // Điều hướng ngầm sang onboarding nếu chưa hoàn thành
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (isReady && pathname !== '/onboarding') {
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
      }
    };
    checkOnboardingStatus();
  }, [isReady, pathname]);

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
      <View style={{ flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <Image
          source={require('../../assets/images/splash-icon.png')}
          style={{ width: 120, height: 120 }}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={DarkTheme}>
        <LanguageProvider>
          <SystemQuestProvider>
            <RestTimerProvider>
              <View style={styles.container}>
          <LinearGradient
            colors={['#1A1A1A', '#050505']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 0.45 }}
            style={StyleSheet.absoluteFillObject}
          />
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
              animation: 'fade',
            }}
          >
            {isOnboardingCompleted === false ? (
              <>
                <Stack.Screen 
                  name="onboarding" 
                  options={{
                    gestureEnabled: false,
                    animation: 'none'
                  }}
                />
                <Stack.Screen name="(tabs)" />
              </>
            ) : (
              <>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen 
                  name="onboarding" 
                  options={{
                    gestureEnabled: false,
                  }}
                />
              </>
            )}
            <Stack.Screen
              name="active-workout"
              options={{
                animation: 'fade',
                gestureEnabled: false,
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
                animation: 'fade',
              }}
            />
            <Stack.Screen
              name="settings"
              options={{
                animation: 'fade',
              }}
            />
            <Stack.Screen
              name="new-plan"
              options={{
                animation: 'fade',
              }}
            />

          </Stack>

          {/* Tấm che phủ để ngăn nháy giao diện khi đang chuyển hướng sang Onboarding */}
          {isNavigatingToOnboarding && (
            <View 
              style={[
                StyleSheet.absoluteFillObject, 
                { 
                  backgroundColor: '#000000', 
                  justifyContent: 'center', 
                  alignItems: 'center',
                  zIndex: 99999
                }
              ]}
            >
              <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
              <Image
                source={require('../../assets/images/splash-icon.png')}
                style={{ width: 120, height: 120 }}
                resizeMode="contain"
              />
            </View>
          )}
        </View>
            </RestTimerProvider>
          </SystemQuestProvider>
        </LanguageProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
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
