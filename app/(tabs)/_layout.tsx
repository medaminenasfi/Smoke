import { Tabs } from 'expo-router';

import { useCoffeeTimerLifecycle } from '@/features/coffee/use-coffee-notifications';
import { useAppColors } from '@/styles/useAppColors';

export default function TabLayout() {
  const colors = useAppColors();
  useCoffeeTimerLifecycle();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="packs" options={{ title: 'Packs' }} />
      <Tabs.Screen name="stats" options={{ title: 'Stats' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      <Tabs.Screen name="coffee" options={{ href: null }} />
    </Tabs>
  );
}
