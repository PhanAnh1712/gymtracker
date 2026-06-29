import { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar, ActivityIndicator, Image, Text } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { ThemeProvider, DarkTheme } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '@/constants/theme';
import { RestTimerProvider } from '@/context/RestTimerContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { getDatabase, getUserProfile } from '@/database/db';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initAudio, playSFX } from '@/utils/audio';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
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
      } catch (e) {
        console.error('Init error:', e);
      } finally {
        setIsReady(true);
      }
    };
    init();
  }, []);

  // Kiểm tra onboarding status
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      if (isReady && pathname !== '/onboarding') {
        try {
          const profile = await getUserProfile();
          if (profile.onboarding_completed === 0) {
            router.replace('/onboarding');
          }
        } catch (error) {
          console.error('Failed to fetch user profile:', error);
        }
      }
    };
    checkOnboardingStatus();
  }, [isReady, pathname]);

  if (!isReady) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={DarkTheme}>
        <LanguageProvider>
          <RestTimerProvider>
            <View style={styles.container}>
          <LinearGradient
            colors={['#2E2E2E', '#000000']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 0.4 }}
            style={StyleSheet.absoluteFillObject}
          />
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
              animation: 'none',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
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
        </View>
          </RestTimerProvider>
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
