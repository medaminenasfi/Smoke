import { useSyncExternalStore } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { colorTokens } from './tokens';

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export function useAppColorScheme(): 'dark' | 'light' {
  const systemColorScheme = useColorScheme();
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot,
  );

  if (Platform.OS === 'web' && !isHydrated) {
    return 'light';
  }

  return systemColorScheme === 'dark' ? 'dark' : 'light';
}

export function useAppColors() {
  return colorTokens[useAppColorScheme()];
}
