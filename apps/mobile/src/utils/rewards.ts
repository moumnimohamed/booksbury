/**
 * XP, levels and streaks (DESIGN.md, "Gamification"). Pure functions: the
 * state lives in `src/store/rewardStore.ts`.
 */
export const XP = { review: 10, cardCreated: 5, chapterFinished: 25 } as const;
export type RewardKind = keyof typeof XP;

/** Donkey-themed titles and the XP each level starts at. */
const NAMED_LEVELS = [
  { title: 'Foal', startXp: 0 },
  { title: 'Trotter', startXp: 100 },
  { title: 'Scholar donkey', startXp: 300 },
  { title: 'Caravan leader', startXp: 700 },
] as const;

/** XP between two levels once the named ones are passed. */
const XP_PER_EXTRA_LEVEL = 600;

export type LevelInfo = {
  /** 1 for a new learner. */
  level: number;
  title: string;
  /** XP earned inside the level and XP the level takes, for the XP bar. */
  xpInLevel: number;
  xpForLevel: number;
  /** Between 0 and 1. */
  progress: number;
};

export const levelFor = (xp: number): LevelInfo => {
  const total = Math.max(0, Math.floor(xp));
  const last = NAMED_LEVELS.length - 1;
  const lastStart = NAMED_LEVELS[last].startXp;

  if (total >= lastStart) {
    const extra = Math.floor((total - lastStart) / XP_PER_EXTRA_LEVEL);
    const xpInLevel = (total - lastStart) % XP_PER_EXTRA_LEVEL;
    return {
      level: NAMED_LEVELS.length + extra,
      title: NAMED_LEVELS[last].title,
      xpInLevel,
      xpForLevel: XP_PER_EXTRA_LEVEL,
      progress: xpInLevel / XP_PER_EXTRA_LEVEL,
    };
  }

  const index = NAMED_LEVELS.findLastIndex((level) => total >= level.startXp);
  const xpForLevel = NAMED_LEVELS[index + 1].startXp - NAMED_LEVELS[index].startXp;
  const xpInLevel = total - NAMED_LEVELS[index].startXp;
  return { level: index + 1, title: NAMED_LEVELS[index].title, xpInLevel, xpForLevel, progress: xpInLevel / xpForLevel };
};

/** The local calendar day of a moment, as "2026-12-01". Streaks count these. */
export const dayKey = (epochMs: number): string => {
  const date = new Date(epochMs);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

/** Whole days from one day key to another. Negative when `to` is earlier. */
export const daysBetween = (from: string, to: string): number => {
  const utc = (key: string): number => {
    const [year, month, day] = key.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
};

export type Streak = {
  /** Days in a row with some learning, counted up to `lastActiveDay`. */
  streakDays: number;
  /** Day key of the last day with activity, or `null` before the first one. */
  lastActiveDay: string | null;
};

/** The streak after some learning happened on `today`. */
export const recordActivity = (streak: Streak, today: string): Streak => {
  if (streak.lastActiveDay === today) return streak;
  const isNextDay = streak.lastActiveDay !== null && daysBetween(streak.lastActiveDay, today) === 1;
  return { streakDays: isNextDay ? streak.streakDays + 1 : 1, lastActiveDay: today };
};

export type StreakStatus = {
  /** Days to show. 0 once a day was missed. */
  days: number;
  isActiveToday: boolean;
  /** A streak existed and a day was missed: Dunkey is sleepy, never scolding. */
  isBroken: boolean;
};

/** What to show for a streak on `today`. A streak survives until the end of the day after the last activity. */
export const streakStatus = (streak: Streak, today: string): StreakStatus => {
  if (streak.lastActiveDay === null) return { days: 0, isActiveToday: false, isBroken: false };
  const gap = daysBetween(streak.lastActiveDay, today);
  if (gap <= 0) return { days: streak.streakDays, isActiveToday: true, isBroken: false };
  if (gap === 1) return { days: streak.streakDays, isActiveToday: false, isBroken: false };
  return { days: 0, isActiveToday: false, isBroken: true };
};
