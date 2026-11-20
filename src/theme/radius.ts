/** Corner radii used in the Figma screens. */
export const radius = {
  none: 0,
  /** Buttons. */
  xs: 4,
  /** Thumbnails and covers inside cards. */
  sm: 8,
  /** Cards and chips. */
  md: 10,
  /** Hero image, stat boxes, glass buttons. */
  lg: 12,
  pill: 100,
} as const;

export type Radius = typeof radius;
