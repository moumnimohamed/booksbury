import { darkColors, whiteColors, type ThemeColors } from './colors';
import { dimensions } from './dimensions';
import { radius } from './radius';
import { createShadows, type Shadows } from './shadows';
import { spacing } from './spacing';
import { typography } from './typography';

/** The color sets the app can be shown in. */
export type ColorSchemeName = 'white' | 'dark';

export type Theme = {
  scheme: ColorSchemeName;
  /** Light text on dark backgrounds: drives the status bar and a few contrast choices. */
  isDark: boolean;
  colors: ThemeColors;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  shadows: Shadows;
  dimensions: typeof dimensions;
};

const baseTheme = { typography, spacing, radius, dimensions };

const make = (scheme: ColorSchemeName, colors: ThemeColors, isDark: boolean): Theme => ({
  scheme,
  isDark,
  colors,
  shadows: createShadows(colors),
  ...baseTheme,
});

export const themes: Record<ColorSchemeName, Theme> = {
  white: make('white', whiteColors, false),
  dark: make('dark', darkColors, true),
};

export const defaultTheme = themes.white;
