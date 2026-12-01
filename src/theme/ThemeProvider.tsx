import { createContext, use, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';

import { themes, type ColorSchemeName, type Theme } from './themes';

const ThemeContext = createContext<Theme | null>(null);

type ThemeProviderProps = {
  /** Forces a color set. Without it, the theme chosen in Profile is used. */
  scheme?: ColorSchemeName;
  children: ReactNode;
};

/**
 * Provides the active theme. "System" follows the phone's light or dark
 * mode: white by day, dark at night.
 */
export function ThemeProvider({ scheme, children }: ThemeProviderProps) {
  const chosen = useSettingsStore((state) => state.appTheme);
  const system = useColorScheme();
  const resolved: ColorSchemeName = scheme ?? (chosen === 'system' ? (system === 'dark' ? 'dark' : 'white') : chosen);
  return <ThemeContext value={themes[resolved]}>{children}</ThemeContext>;
}

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return theme;
}
