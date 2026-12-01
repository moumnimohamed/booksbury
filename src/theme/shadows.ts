import type { ViewStyle } from 'react-native';

import type { ThemeColors } from './colors';

/**
 * Shadows written with the cross-platform `boxShadow` style (iOS, Android and
 * web on the New Architecture). Built from the active color set.
 */
export const createShadows = (colors: ThemeColors) =>
  ({
    none: {},
    /** Book covers. */
    cover: { boxShadow: `0px 10px 18px 0px ${colors.shadow}` },
    /** Small raised elements. */
    chip: { boxShadow: `0px 4px 12px 0px ${colors.shadowSoft}` },
    /** Floating bars (tab bar, mini player, transport). */
    floating: { boxShadow: `0px 12px 28px 0px ${colors.shadow}` },
  }) as const satisfies Record<string, ViewStyle>;

export type Shadows = ReturnType<typeof createShadows>;
