import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';
import { darkTheme, lightTheme, type Theme } from '@/theme/tokens';

/**
 * The Dunkey theme in use: the one chosen in Profile, or the phone's when
 * the choice is "Auto". Returns one of two constant objects, so it is safe
 * as a hook dependency.
 */
export const useTheme = (): Theme => {
  const systemScheme = useColorScheme();
  const appTheme = useSettingsStore((state) => state.appTheme);
  const isDark = appTheme === 'dark' || (appTheme === 'system' && systemScheme === 'dark');
  return isDark ? darkTheme : lightTheme;
};
