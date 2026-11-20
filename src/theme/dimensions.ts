/** Fixed component sizes measured in the Figma screens (414pt wide artboard). */
export const dimensions = {
  designWidth: 414,

  icon: { sm: 20, md: 24, lg: 32 },
  hitSlop: 10,
  borderWidth: 1,

  header: { height: 30, topGap: 12, bottomGap: 30 },
  /** Bar content is 62pt (24 top gap, 24 icon, 8 gap, 6 dot). With the 34pt home indicator inset minus the 3pt overlap, the bar is 93pt as in Figma. */
  tabBar: { iconTop: 24, dot: 6, dotGap: 8, insetOverlap: 3, minBottomPadding: 12 },

  hero: { aspectRatio: 374 / 342, overlayHeight: 74, glassButton: 46 },
  thumbnail: 60,
  avatar: 20,

  /** The right column of the Explore grid starts 10pt lower than the left. */
  gridCard: { coverAspectRatio: 153 / 176, stagger: 10 },
  cover: { aspectRatio: 374 / 220 },
  statBox: { height: 69 },

  button: { height: 46, compactHeight: 28, compactWidth: 74 },
  chip: { height: 38, paddingHorizontal: 24 },
  input: { height: 46 },
  tabs: { underline: 2 },

  miniPlayer: { height: 64, artwork: 44 },
  player: { playButton: 68, artworkMaxWidth: 374 },
  progress: { height: 3 },
  bottomFade: 120,
} as const;

export type Dimensions = typeof dimensions;
