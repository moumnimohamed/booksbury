/**
 * Color tokens. Two color sets share the same tokens:
 *  - white: the default, a white app with beige chips and cards and the
 *    ink and coral of the "Audio Books" Figma kit (file RYmQ231FKrW6yXRqTgwj20),
 *  - dark: for night listening.
 * Components only use tokens, so switching the set restyles the whole app.
 */
const palette = {
  white: '#FFFFFF',
  /** Beige, the color of the Figma chips. */
  sand: '#E7E0CB',
  ink: '#191815',
  coral: '#E06065',
  ash: '#8C8A83',
  stone: '#6F6B62',
  line: '#D9D3C2',
  moss: '#5E8C61',
  amber: '#C98A2B',
  night: '#24221E',
  parchment: '#E6E0D0',
} as const;

/**
 * Tokens that keep their value in every theme: the reading pages chosen in
 * the reader, the record behind the cover and the system selection color.
 */
const fixed = {
  /** Reading page colors, chosen in the reader's text settings. */
  readerWhite: palette.white,
  readerBeige: palette.sand,
  readerDark: palette.night,
  readerDarkText: palette.parchment,
  /** Text and highlight on a light reading page, whatever the app theme. */
  readerInk: palette.ink,
  readerMuted: palette.stone,
  readerMutedOnDark: palette.ash,
  /** Darker than the beige page, so a selection shows on white and beige. */
  readerSelection: '#D5C9A8',
  readerSelectionOnDark: '#4A463E',
  /** The vinyl record behind the cover on the player. */
  vinyl: palette.ink,
  vinylGroove: 'rgba(241, 238, 227, 0.08)',
  vinylShine: 'rgba(241, 238, 227, 0.07)',
  /** Text selection in the system blue, as on iPhone: handles and caret. */
  selectionHandle: '#007AFF',
  /** Selected text background on Android, where the color is not made see-through for us. */
  selectionHighlight: 'rgba(0, 122, 255, 0.3)',
} as const;

export const whiteColors = {
  primary: palette.ink,
  secondary: palette.stone,
  accent: palette.coral,

  background: palette.white,
  surface: palette.sand,
  card: palette.sand,
  /** Raised surfaces on top of the background, such as study cards. */
  elevated: palette.white,
  /** Floating dark bars (tab bar, mini player, transport). */
  bar: palette.ink,
  imagePlaceholder: '#EFEADB',

  textPrimary: palette.ink,
  textSecondary: palette.stone,
  textMuted: palette.ash,
  textOnPrimary: palette.white,
  textOnAccent: palette.white,
  textOnImage: palette.white,
  textOnBar: palette.white,

  border: palette.line,
  borderActive: palette.ink,

  icon: palette.ink,
  iconOnPrimary: palette.white,
  iconOnImage: palette.white,
  iconOnBar: palette.white,
  iconOnBarMuted: palette.ash,

  glass: 'rgba(255, 255, 255, 0.2)',
  glassFallback: 'rgba(25, 24, 21, 0.45)',
  backgroundTransparent: 'rgba(255, 255, 255, 0)',
  scrim: 'rgba(25, 24, 21, 0.4)',
  shadow: 'rgba(25, 24, 21, 0.14)',
  shadowSoft: 'rgba(25, 24, 21, 0.05)',

  ...fixed,

  success: palette.moss,
  warning: palette.amber,
  error: palette.coral,
} as const;

export type ThemeColors = { readonly [K in keyof typeof whiteColors]: string };
export type ColorToken = keyof ThemeColors;

export const darkColors: ThemeColors = {
  ...whiteColors,
  // Light "primary" on dark: selected chips and round buttons become light with dark text.
  primary: '#F2F2F0',
  secondary: '#A3A3A3',
  accent: '#E8696E',
  background: '#121212',
  surface: '#232323',
  card: '#232323',
  elevated: '#262626',
  bar: '#262626',
  imagePlaceholder: '#2A2A2A',
  textPrimary: '#F2F2F0',
  textSecondary: '#A3A3A3',
  textMuted: '#7A7A7A',
  textOnPrimary: '#121212',
  textOnBar: '#F2F2F0',
  border: '#333333',
  borderActive: '#F2F2F0',
  icon: '#F2F2F0',
  iconOnPrimary: '#121212',
  iconOnBar: '#F2F2F0',
  iconOnBarMuted: '#8C8C8C',
  glass: 'rgba(255, 255, 255, 0.08)',
  glassFallback: 'rgba(0, 0, 0, 0.5)',
  backgroundTransparent: 'rgba(18, 18, 18, 0)',
  scrim: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.5)',
  shadowSoft: 'rgba(0, 0, 0, 0.3)',
  success: '#6FA372',
  error: '#E8696E',
};

/** Kept for code that reads the default color set directly. */
export const lightColors = whiteColors;
