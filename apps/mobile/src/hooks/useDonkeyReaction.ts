import { useEffect, useState } from 'react';

import type { SwipeResult } from '@/utils/learning';

/** How long Dunkey reacts to a marked card before going back to his previous mood. */
const REACTION_MS = 1500;

export type DonkeyReaction = 'happy' | 'oops';

/**
 * Dunkey's short reaction to a marked card: `happy` for a right swipe, `oops`
 * for a left one, for 1.5 s. One timer serves both: marking the next card
 * replaces the running reaction and restarts it, and leaving the screen
 * clears it.
 */
export const useDonkeyReaction = () => {
  // A new object per reaction, so two right swipes in a row restart the timer.
  const [cardReaction, setCardReaction] = useState<{ mood: DonkeyReaction } | null>(null);

  useEffect(() => {
    if (!cardReaction) return;
    const timer = setTimeout(() => setCardReaction(null), REACTION_MS);
    return () => clearTimeout(timer);
  }, [cardReaction]);

  const reactTo = (result: SwipeResult): void => setCardReaction({ mood: result === 'right' ? 'happy' : 'oops' });

  return { donkeyReaction: cardReaction?.mood ?? null, reactTo };
};
