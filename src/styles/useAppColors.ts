import { useColorScheme } from 'react-native';

import { colorTokens } from './tokens';

export function useAppColors() {
  const colorScheme = useColorScheme();
  return colorTokens[colorScheme === 'dark' ? 'dark' : 'light'];
}
