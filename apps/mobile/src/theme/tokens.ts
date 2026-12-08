import type { TextStyle } from 'react-native';

/**
 * Dunkey design tokens (DESIGN.md is the source of truth). One hue, a hard
 * yellow, on neutrals: 60% white and warm greys, 30% ink, 10% yellow.
 * Names are the spec's in camelCase: `surface-0` is `surface0`.
 */
export const lightColors = {
  surface0: '#ffffff',
  surface100: '#f5f4f1',
  surface200: '#e9e7e2',
  line: '#e6e3dc',
  lineStrong: '#8c8270',
  ink: '#1f1b14',
  inkMuted: '#5b5345',
  inkSubtle: '#746a59',
  sun100: '#fff8d9',
  sun200: '#ffec99',
  sun300: '#ffd21f',
  sun400: '#ffcc00',
  onSun: '#2a2000',
  sunText: '#1f1b14',
  accentStrong: '#e6b800',
  accentText: '#1f1b14',
  success: '#1d7048',
  danger: '#b53d27',
  glassFill: 'rgba(255, 253, 248, 0.62)',
  glassFillStrong: 'rgba(255, 253, 248, 0.82)',
  glassStroke: 'rgba(255, 255, 255, 0.75)',
  glassTintSun: 'rgba(255, 204, 0, 0.18)',
  scrim: 'rgba(31, 27, 20, 0.4)',
  /** Text and icons on an `ink` fill (the ink button). Not in the spec table: it is `surface0`. */
  onInk: '#ffffff',
  transparent: 'transparent',
};

export type ColorName = keyof typeof lightColors;
export type Colors = Record<ColorName, string>;

export const darkColors: Colors = {
  surface0: '#121110',
  surface100: '#1c1b19',
  surface200: '#2a2825',
  line: '#34312c',
  lineStrong: '#857b69',
  ink: '#f6f1e6',
  inkMuted: '#c7bead',
  inkSubtle: '#a69d8b',
  sun100: '#2b2510',
  sun200: '#4a3d0f',
  sun300: '#ffd21f',
  sun400: '#ffcc00',
  onSun: '#2a2000',
  sunText: '#ffcc00',
  accentStrong: '#e6b800',
  accentText: '#ffcc00',
  success: '#5fd39a',
  danger: '#ff9a85',
  glassFill: 'rgba(31, 27, 20, 0.58)',
  glassFillStrong: 'rgba(31, 27, 20, 0.8)',
  glassStroke: 'rgba(255, 255, 255, 0.12)',
  glassTintSun: 'rgba(255, 204, 0, 0.14)',
  scrim: 'rgba(0, 0, 0, 0.6)',
  onInk: '#121110',
  transparent: 'transparent',
};

/** `space-1` to `space-7`, by step. */
export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;
export type Space = keyof typeof space;

export const radius = { none: 0, sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;
export type Radius = keyof typeof radius;

/** Font families, by the names they are loaded with in the root layout. */
export const fonts = {
  medium: 'Nunito_500Medium',
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
  arabicMedium: 'BalooBhaijaan2_500Medium',
  arabicBold: 'BalooBhaijaan2_700Bold',
  arabicExtraBold: 'BalooBhaijaan2_800ExtraBold',
  /** Reader choices, next to Nunito. */
  readingSerif: 'Literata_400Regular',
  readingLegible: 'AtkinsonHyperlegible_400Regular',
} as const;

type FontWeightName = 'medium' | 'bold' | 'extraBold';

type TypeStyle = Required<Pick<TextStyle, 'fontSize' | 'lineHeight'>> & { weight: FontWeightName };

export const typography = {
  display: { fontSize: 34, lineHeight: 40, weight: 'extraBold' },
  cardTerm: { fontSize: 28, lineHeight: 34, weight: 'extraBold' },
  title: { fontSize: 22, lineHeight: 28, weight: 'bold' },
  headline: { fontSize: 18, lineHeight: 24, weight: 'bold' },
  reading: { fontSize: 18, lineHeight: 30, weight: 'medium' },
  body: { fontSize: 16, lineHeight: 24, weight: 'medium' },
  label: { fontSize: 14, lineHeight: 20, weight: 'bold' },
  caption: { fontSize: 12, lineHeight: 16, weight: 'bold' },
} as const satisfies Record<string, TypeStyle>;
export type TextVariant = keyof typeof typography;

/** The Nunito family of a weight, or the Baloo Bhaijaan 2 one for Arabic text. */
export const fontFor = (weight: FontWeightName, isArabic = false): string => {
  if (!isArabic) return fonts[weight];
  return { medium: fonts.arabicMedium, bold: fonts.arabicBold, extraBold: fonts.arabicExtraBold }[weight];
};

/**
 * Baloo Bhaijaan 2 is taller than Nunito: its letters with their dots above and
 * below need about 1.6 times the font size. In a Latin line height the dots are
 * cut off, so Arabic text gets a taller line.
 */
export const ARABIC_LINE_RATIO = 1.6;

export const lineHeightFor = (variant: TextVariant, isArabic = false): number => {
  const { fontSize, lineHeight } = typography[variant];
  return isArabic ? Math.max(lineHeight, Math.ceil(fontSize * ARABIC_LINE_RATIO)) : lineHeight;
};

export const sizes = {
  touchMin: 48,
  touchKids: 56,
  playSize: 64,
  icon: 24,
  iconStroke: 2.2,
  mascotAdults: 96,
  mascotKids: 136,
} as const;

/** expo-blur intensities (1 to 100) standing for `blur-glass` 20px and `blur-glass-strong` 32px. */
export const blur = { glass: 40, glassStrong: 64 } as const;

const shadows = {
  light: { card: '0 1px 2px rgba(20, 18, 14, 0.06)', glass: '0 8px 24px rgba(20, 18, 14, 0.10)' },
  dark: { card: '0 1px 2px rgba(0, 0, 0, 0.4)', glass: '0 8px 24px rgba(0, 0, 0, 0.5)' },
} as const;
export type ShadowName = 'card' | 'glass';

export type Theme = {
  isDark: boolean;
  colors: Colors;
  /** `boxShadow` values. */
  shadows: Record<ShadowName, string>;
};

// Module constants, so components that take the theme as a dependency keep their memoisation.
export const lightTheme: Theme = { isDark: false, colors: lightColors, shadows: shadows.light };
export const darkTheme: Theme = { isDark: true, colors: darkColors, shadows: shadows.dark };

/**
 * The official Chrome logo (2022), to show where the extension runs. Fixed in
 * both themes: a brand mark keeps its own colours (DESIGN.md, "Brand marks").
 * Source: commons.wikimedia.org/wiki/File:Google_Chrome_icon_(February_2022).svg
 */
export const chromeLogoColors = {
  redStart: '#d93025',
  redEnd: '#ea4335',
  yellowStart: '#fcc934',
  yellowEnd: '#fbbc04',
  greenStart: '#1e8e3e',
  greenEnd: '#34a853',
  blue: '#1a73e8',
  ring: '#ffffff',
} as const;

/** Reader pages that keep their own colours whatever the app theme. */
export const readerPages = {
  white: { background: '#ffffff', text: '#1f1b14', muted: '#746a59', isDark: false },
  beige: { background: '#f1e9d6', text: '#1f1b14', muted: '#6b6252', isDark: false },
  dark: { background: '#121110', text: '#f6f1e6', muted: '#a69d8b', isDark: true },
  /** True black: an OLED screen turns those pixels off, for reading in the dark. */
  black: { background: '#000000', text: '#f6f1e6', muted: '#a69d8b', isDark: true },
} as const;

/**
 * The reader's red night filter, multiplied over the page (`RedFilter`). On the
 * black page the spoken sentence turns about #d82419 and the rest about #911710.
 * Fixed in both themes.
 */
export const redFilter = '#e0261c';

/**
 * Gradients of the covers the app draws for books without a picture
 * (DESIGN.md, "Drawn covers"): light and warm, around the sun yellow, with a
 * few soft mint, sky and lilac ends. Each goes from the top-left to the
 * bottom-right corner. Fixed in both themes, so the text keeps the same
 * contrast: ink at least 7:1 and the author at least 5:1 on every stop
 * (tests/coverGradient.test.mjs).
 */
export const coverGradients = [
  { from: '#FFE259', to: '#FFA751' },
  { from: '#FFF6B7', to: '#F6D365' },
  { from: '#FDE2B4', to: '#F9A87A' },
  { from: '#FFD194', to: '#F5A65B' },
  { from: '#FCEFB4', to: '#B7E4C7' },
  { from: '#FFF1C1', to: '#A8D8EA' },
  { from: '#FFE3D8', to: '#F4A9A8' },
  { from: '#FFF4D6', to: '#CDB4DB' },
  { from: '#F1F7B5', to: '#A8D5BA' },
  { from: '#FFD86F', to: '#FC8A62' },
  { from: '#FFEFBA', to: '#E7C6A0' },
  { from: '#FBE7A1', to: '#9FD3C7' },
] as const;

/** Text and mark colours on a drawn cover. Fixed, like the gradients. */
export const coverText = { title: '#1f1b14', author: '#3d372c' } as const;

/** iPhone-style text selection handles and caret in the reader. */
export const selectionColors = { handle: '#1f1b14', handleOnDark: '#ffcc00' } as const;
