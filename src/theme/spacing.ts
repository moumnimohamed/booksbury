/** Spacing scale taken from the gaps and paddings measured in Figma. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 20,
  xl: 24,
  xxl: 32,

  /** Horizontal padding of every screen. */
  screen: 20,
  /** Inner padding of cards. */
  card: 12,
  /** Gap between stacked or side-by-side components. */
  component: 20,
  /** Gap between chips in a row. */
  chipGap: 10,
  /** Gap between a section title and its content. */
  section: 28,
} as const;

export type Spacing = typeof spacing;
