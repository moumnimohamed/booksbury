import { useRewardStore } from '@/store/rewardStore';
import { dayKey, levelFor, streakStatus, type LevelInfo, type StreakStatus } from '@/utils/rewards';

import { useNow } from './useNow';

type Rewards = {
  totalXp: number;
  level: LevelInfo;
  streak: StreakStatus;
};

/** The learner's XP, level and streak as they stand today. */
export const useRewards = (): Rewards => {
  const totalXp = useRewardStore((state) => state.totalXp);
  const streakDays = useRewardStore((state) => state.streakDays);
  const lastActiveDay = useRewardStore((state) => state.lastActiveDay);
  const now = useNow();
  return {
    totalXp,
    level: levelFor(totalXp),
    streak: streakStatus({ streakDays, lastActiveDay }, dayKey(now)),
  };
};
