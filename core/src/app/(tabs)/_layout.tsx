import { Tabs } from 'expo-router';
import FloatingBottomNav from '@/components/core/FloatingBottomNav';

import { Colors } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingBottomNav {...props} />}
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        lazy: false,
        animation: 'fade',
        transitionSpec: {
          animation: 'timing',
          config: {
            duration: 150,
          },
        },
        sceneStyle: { backgroundColor: '#050506' },
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="add" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
