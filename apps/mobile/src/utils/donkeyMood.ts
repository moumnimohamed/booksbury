/**
 * Which face Dunkey makes, from the learner's study history. Pure functions:
 * the last study day lives in `src/store/learningStore.ts`, the streak in
 * `src/store/rewardStore.ts`.
 */
import { dayKey, daysBetween } from './rewards.ts';

export type HomeDonkeyMood = 'grumpy' | 'sad' | 'sleepy' | 'neutral';

/** Streak lengths, in days, that Dunkey celebrates at the end of a session. */
export const STREAK_MILESTONES: readonly number[] = [7, 30, 100];

/**
 * Dunkey's mood on Home. `lastStudyDate` is the learner's local day of the
 * last card swipe (`YYYY-MM-DD`), or `null` before the first one, when he
 * just says hello. The rules are checked in order and the first match wins.
 */
export const getDonkeyMood = (lastStudyDate: string | null, now: number): HomeDonkeyMood => {
  if (lastStudyDate === null) return 'neutral';
  const daysSinceStudy = daysBetween(lastStudyDate, dayKey(now));
  if (daysSinceStudy >= 3) return 'grumpy';
  // Studied the day before yesterday at the latest: yesterday was missed.
  if (daysSinceStudy >= 2) return 'sad';
  if (daysSinceStudy >= 1) return 'sleepy';
  return 'neutral';
};

/** True when the streak grew during the session and landed on a milestone. */
export const isStreakMilestoneReached = (streakDaysBefore: number, streakDaysNow: number): boolean =>
  streakDaysNow > streakDaysBefore && STREAK_MILESTONES.includes(streakDaysNow);
