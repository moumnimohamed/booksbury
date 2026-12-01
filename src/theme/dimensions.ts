/** Fixed component sizes measured in the Figma kit (375pt wide frames). */
export const dimensions = {
  designWidth: 375,

  icon: { sm: 20, md: 24, lg: 32 },
  hitSlop: 10,
  borderWidth: 1,

  /** Round header buttons. */
  roundButton: 48,
  header: { height: 48, topGap: 8, bottomGap: 24 },

  /** Floating tab bar: 81pt pill, 16pt from the sides. */
  tabBar: { height: 72, sideInset: 16, bottomGap: 8 },

  /** Book card on Home: 160 by 235 cover. */
  bookCard: { width: 148, coverAspectRatio: 160 / 235 },
  /** Cover on the player, drawn over a record. */
  playerCover: { width: 176, aspectRatio: 176 / 259, record: 264 },
  thumbnail: 56,

  button: { height: 52, compactHeight: 34 },
  chip: { height: 44, paddingHorizontal: 22 },
  input: { height: 52 },
  segment: { height: 40 },
  listRow: { minHeight: 56 },

  miniPlayer: { height: 64, artwork: 44 },
  /** Width of the action revealed by swiping a list row. */
  swipeAction: 88,
  transport: { height: 72, playButton: 56 },
  waveform: { height: 44, barWidth: 2, barGap: 2 },
  progress: { height: 3 },
  bottomFade: 96,
} as const;

export type Dimensions = typeof dimensions;
