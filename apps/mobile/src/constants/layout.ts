import { space } from '@/theme/tokens';

/**
 * Sizes that code needs as numbers (layout maths, gestures) and that are not
 * design tokens. Tokens (spacing, radius, type, touch sizes) are in
 * src/theme/tokens.ts.
 */
export const layout = {
  /** Floating glass tab bar: height, distance from the sides, gap above it. */
  tabBarHeight: 64,
  tabBarSide: space[4],
  tabBarGap: space[2],
  miniPlayerHeight: 64,
  /** Book card on Home and Search: a tall cover (160 by 235). */
  bookCardWidth: 148,
  coverAspectRatio: 160 / 235,
  /** Scrubber of the audio player: track height and thumb diameter. */
  scrubberTrack: 4,
  scrubberThumb: 14,
  /** Width of the action revealed by swiping a list row. */
  swipeAction: 88,
} as const;
