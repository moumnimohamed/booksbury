/**
 * Sizes that code needs as numbers (layout maths, animations, gestures).
 * Everything else is a Tailwind class on the gluestack components.
 */
export const layout = {
  /** Floating tab bar: height, distance from the sides, gap above it. */
  tabBarHeight: 72,
  tabBarSide: 16,
  tabBarGap: 8,
  miniPlayerHeight: 64,
  /** Book card on Home: 160 by 235 cover (Figma). */
  bookCardWidth: 148,
  coverAspectRatio: 160 / 235,
  /** Cover over the vinyl record on the player. */
  playerCoverWidth: 176,
  playerCoverAspectRatio: 176 / 259,
  recordSize: 264,
  /** Waveform bars. */
  waveformHeight: 44,
  waveformBarWidth: 2,
  waveformBarGap: 2,
  /** Fade above the player controls on the reader. */
  bottomFade: 96,
  /** Width of the action revealed by swiping a list row. */
  swipeAction: 88,
} as const;
