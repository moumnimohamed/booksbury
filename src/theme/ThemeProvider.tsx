import { createContext, use, type ReactNode } from 'react';

import { themes, type ColorSchemeName, type Theme } from './themes';

const ThemeContext = createContext<Theme | null>(null);

type ThemeProviderProps = {
  scheme?: ColorSchemeName;
  children: ReactNode;
};

export function ThemeProvider({ scheme = 'light', children }: ThemeProviderProps) {
  return <ThemeContext value={themes[scheme]}>{children}</ThemeContext>;
}

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return theme;
}
