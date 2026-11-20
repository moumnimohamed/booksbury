import { lightColors, type ThemeColors } from './colors';
import { dimensions } from './dimensions';
import { radius } from './radius';
import { shadows } from './shadows';
import { spacing } from './spacing';
import { typography } from './typography';

export type ColorSchemeName = 'light';

export type Theme = {
  scheme: ColorSchemeName;
  colors: ThemeColors;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  shadows: typeof shadows;
  dimensions: typeof dimensions;
};

const baseTheme = { typography, spacing, radius, shadows, dimensions };

/**
 * Figma only defines a light appearance. A dark scheme can be added here by
 * supplying a second color set. Nothing else in the app needs to change.
 */
export const themes: Record<ColorSchemeName, Theme> = {
  light: { scheme: 'light', colors: lightColors, ...baseTheme },
};

export const defaultTheme = themes.light;
