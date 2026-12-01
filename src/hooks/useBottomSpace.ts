import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePlayerStore } from '@/store/playerStore';
import { useTheme } from '@/theme';

/** Distance between the bottom of the screen and the floating tab bar. */
export function useTabBarBottom(): number {
  const insets = useSafeAreaInsets();
  const { dimensions } = useTheme();
  return Math.max(insets.bottom, dimensions.tabBar.bottomGap * 2);
}

/**
 * Bottom padding a tab screen needs so its last item can scroll above the
 * floating tab bar and, when a book is loaded, the mini player.
 */
export function useBottomSpace(): number {
  const { dimensions, spacing } = useTheme();
  const bottom = useTabBarBottom();
  const hasMiniPlayer = usePlayerStore((state) => state.bookId !== null);
  const miniPlayer = hasMiniPlayer ? dimensions.miniPlayer.height + dimensions.tabBar.bottomGap : 0;
  return bottom + dimensions.tabBar.height + miniPlayer + spacing.xl;
}
