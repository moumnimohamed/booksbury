/** Spacing scale of the Figma kit. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,

  /** Horizontal padding of every screen. */
  screen: 16,
  /** Inner padding of cards. */
  card: 16,
  /** Gap between stacked or side-by-side components. */
  component: 16,
  /** Gap between chips in a row. */
  chipGap: 8,
  /** Gap between sections of a screen. */
  section: 28,
} as const;

export type Spacing = typeof spacing;
