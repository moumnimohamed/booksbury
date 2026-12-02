import { useSettingsStore } from '@/store/settingsStore';
import { sizes } from '@/theme/tokens';

type Audience = {
  isKids: boolean;
  /** Minimum height of anything tappable: `touch-kids` or `touch-min`. */
  touch: number;
  mascotSize: number;
};

const KIDS: Audience = { isKids: true, touch: sizes.touchKids, mascotSize: sizes.mascotKids };
const ADULTS: Audience = { isKids: false, touch: sizes.touchMin, mascotSize: sizes.mascotAdults };

/** The mascot dial of DESIGN.md: kids or adults, switched by Kids mode in Profile. */
export const useAudience = (): Audience => {
  const isKidsMode = useSettingsStore((state) => state.kidsMode);
  return isKidsMode ? KIDS : ADULTS;
};
