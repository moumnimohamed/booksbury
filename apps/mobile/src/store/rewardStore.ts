import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { toast } from 'sonner-native';

import { currentLearnerName } from '@/hooks/useLearnerName';
import { i18n } from '@/i18n/i18n';
import { storageKey } from '@/services/storage/keyValueStore';
import { XP, dayKey, levelFor, recordActivity, type RewardKind, type Streak } from '@/utils/rewards';

/** Finished chapters remembered so each one pays once. Old ones drop off the end. */
const MAX_REWARDED_CHAPTERS = 500;

type RewardState = Streak & {
  totalXp: number;
  /** "bookId:chapterIndex" of chapters already rewarded, newest first. */
  rewardedChapters: string[];
};

type RewardActions = {
  /** Adds the XP of an action and counts today in the streak. Returns the XP earned. */
  award: (kind: RewardKind) => number;
  /** Rewards a chapter listened to its end, once per chapter. */
  awardChapter: (bookId: string, chapterIndex: number) => void;
  clear: () => void;
};

const initialState: RewardState = { totalXp: 0, streakDays: 0, lastActiveDay: null, rewardedChapters: [] };

/** XP, level and streak of the learner, persisted with AsyncStorage. */
export const useRewardStore = create<RewardState & RewardActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      award: (kind) => {
        const { totalXp, streakDays, lastActiveDay } = get();
        const nextXp = totalXp + XP[kind];
        set({ totalXp: nextXp, ...recordActivity({ streakDays, lastActiveDay }, dayKey(Date.now())) });

        const reached = levelFor(nextXp);
        if (reached.level > levelFor(totalXp).level) {
          const name = currentLearnerName();
          toast.success(i18n.t('rewards.levelUpTitle', { level: reached.level, title: i18n.t(reached.titleKey) }), {
            description: name ? i18n.t('rewards.levelUpCheerNamed', { name }) : i18n.t('rewards.levelUpCheer'),
          });
        }
        return XP[kind];
      },

      awardChapter: (bookId, chapterIndex) => {
        const key = `${bookId}:${chapterIndex}`;
        const { rewardedChapters } = get();
        if (rewardedChapters.includes(key)) return;
        set({ rewardedChapters: [key, ...rewardedChapters].slice(0, MAX_REWARDED_CHAPTERS) });
        const earned = get().award('chapterFinished');
        toast.success(i18n.t('rewards.chapterFinished'), { description: i18n.t('rewards.xpGained', { amount: earned }) });
      },

      clear: () => set(initialState),
    }),
    {
      name: storageKey('rewards'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ totalXp, streakDays, lastActiveDay, rewardedChapters }) => ({ totalXp, streakDays, lastActiveDay, rewardedChapters }),
    },
  ),
);
