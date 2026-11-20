import type { ViewStyle } from 'react-native';

import { lightColors } from './colors';

/**
 * Shadows from Figma, expressed with the cross-platform `boxShadow` style
 * (supported on iOS, Android and web by the New Architecture).
 */
export const shadows = {
  none: {},
  /** Tab bar and other bars docked to the bottom edge. */
  bar: { boxShadow: `0px -4px 14px 0px ${lightColors.shadow}` },
  /** Chips. */
  chip: { boxShadow: `0px 8px 20px 0px ${lightColors.shadowSoft}` },
  /** Floating surfaces such as the mini player. */
  floating: { boxShadow: `0px 8px 20px 0px ${lightColors.shadow}` },
} as const satisfies Record<string, ViewStyle>;

export type Shadows = typeof shadows;
