import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout } from '@/constants/layout';
import { usePlayerStore } from '@/store/playerStore';

/** Distance between the bottom of the screen and the floating tab bar. */
export function useTabBarBottom(): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, layout.tabBarGap * 2);
}

/**
 * Bottom padding a tab screen needs so its last item can scroll above the
 * floating tab bar and, when a book is loaded, the mini player.
 */
export function useBottomSpace(): number {
  const bottom = useTabBarBottom();
  const hasMiniPlayer = usePlayerStore((state) => state.bookId !== null);
  const miniPlayer = hasMiniPlayer ? layout.miniPlayerHeight + layout.tabBarGap : 0;
  return bottom + layout.tabBarHeight + miniPlayer + 24;
}
