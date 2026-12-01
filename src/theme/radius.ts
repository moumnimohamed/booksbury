/** Corner radii of the Figma kit. */
export const radius = {
  none: 0,
  xs: 4,
  /** Book covers. */
  sm: 8,
  md: 12,
  /** Cards and sheets. */
  lg: 20,
  /** Floating bars. */
  xl: 32,
  pill: 999,
} as const;

export type Radius = typeof radius;
