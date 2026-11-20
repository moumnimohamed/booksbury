/**
 * Color tokens extracted from the Booksbury Figma style guide (node 1:406)
 * and from the three designed screens (Home, Explore, Book info).
 */
const palette = {
  charcoal: '#2F2F2F',
  gold: '#BFA054',
  grey: '#858585',
  sand: '#F5EFE1',
  ivory: '#FBF8F2',
  sandBorder: '#E3D4B5',
  mutedInk: '#787486',
  placeholder: '#D9D9D9',
  white: '#FFFFFF',
  // The three tones below are not in the Figma file. They exist only for
  // feedback states and were picked to sit quietly next to the palette above.
  moss: '#5E8C61',
  amber: '#C98A2B',
  brick: '#B4483A',
} as const;

export const lightColors = {
  primary: palette.charcoal,
  secondary: palette.grey,
  accent: palette.gold,

  background: palette.ivory,
  surface: palette.sand,
  card: palette.sand,
  imagePlaceholder: palette.placeholder,

  textPrimary: palette.charcoal,
  textSecondary: palette.grey,
  textMuted: palette.mutedInk,
  textOnPrimary: palette.white,
  textOnAccent: palette.charcoal,
  textOnImage: palette.white,

  border: palette.sandBorder,
  borderActive: palette.gold,

  icon: palette.charcoal,
  iconOnPrimary: palette.white,
  iconOnImage: palette.white,

  /** Frosted overlay used on top of cover images (Figma: white at 20%). */
  glass: 'rgba(255, 255, 255, 0.2)',
  /** Fallback for platforms that cannot blur what sits behind a view. */
  glassFallback: 'rgba(47, 47, 47, 0.45)',
  backgroundTransparent: 'rgba(251, 248, 242, 0)',
  scrim: 'rgba(47, 47, 47, 0.4)',
  shadow: 'rgba(0, 0, 0, 0.1)',
  shadowSoft: 'rgba(0, 0, 0, 0.04)',

  success: palette.moss,
  warning: palette.amber,
  error: palette.brick,
} as const;

export type ThemeColors = { readonly [K in keyof typeof lightColors]: string };
export type ColorToken = keyof ThemeColors;
