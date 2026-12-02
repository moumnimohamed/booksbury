import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usesLiquidGlass } from '@/constants/glass';
import { layout } from '@/constants/layout';
import { usePlayerStore } from '@/store/playerStore';

/** Distance between the bottom of the screen and the floating tab bar. */
export const useTabBarBottom = (): number => {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, layout.tabBarGap * 2);
};

/**
 * Bottom padding a tab screen needs so its last item can scroll above the
 * tab bar and, when a book is loaded, the mini player. With the glass tab
 * bar, iOS already insets scroll views by that height, so a margin is enough.
 */
export const useBottomSpace = (): number => {
  const bottom = useTabBarBottom();
  const hasMiniPlayer = usePlayerStore((state) => state.bookId !== null);
  if (usesLiquidGlass) return 24;
  const miniPlayer = hasMiniPlayer ? layout.miniPlayerHeight + layout.tabBarGap : 0;
  return bottom + layout.tabBarHeight + miniPlayer + 24;
};

/**
 * Distance from the bottom of the screen for a floating button, so it sits
 * above the tab bar and the mini player.
 */
export const useFloatingBottom = (): number => {
  const insets = useSafeAreaInsets();
  const bottomSpace = useBottomSpace();
  // Inside the native tabs, the safe area already ends above the glass tab bar
  // and the mini player (expo-router gives each tab its own SafeAreaProvider).
  if (usesLiquidGlass) return insets.bottom + 16;
  return bottomSpace - 12;
};
