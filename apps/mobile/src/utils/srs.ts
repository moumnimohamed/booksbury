import type { ParseKeys, TFunction } from 'i18next';

import type { Flashcard } from '../types/flashcard';

/**
 * Spaced repetition for flashcards: after each review the learner rates the
 * card Again, Hard, Good or Easy, and the card comes back after a delay that
 * grows with every good answer.
 */
export const RATINGS = ['again', 'hard', 'good', 'easy'] as const;
export type Rating = (typeof RATINGS)[number];

/** The key of each rating's label, read with `t` where the button is drawn. */
export const RATING_LABEL_KEYS = {
  again: 'study.ratingAgain',
  hard: 'study.ratingHard',
  good: 'study.ratingGood',
  easy: 'study.ratingEasy',
} as const satisfies Record<Rating, ParseKeys>;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** "Again" brings the card back in the same session, not tomorrow. */
export const AGAIN_DELAY_MIN = 10;

/** First interval of a card that has none yet, in days. */
const FIRST_INTERVAL: Record<Exclude<Rating, 'again'>, number> = { hard: 1, good: 3, easy: 7 };
/** How much an existing interval grows. */
const GROWTH: Record<Exclude<Rating, 'again'>, number> = { hard: 1.2, good: 2.5, easy: 4 };

/** Seconds a review takes on average, for "3 cards · 1 min". */
const SECONDS_PER_CARD = 20;

type Scheduled = Pick<Flashcard, 'intervalDays' | 'dueAt' | 'createdAt'>;

/** Days until the card comes back after a rating. 0 means later today ("Again"). */
export const nextIntervalDays = (currentDays: number, rating: Rating): number => {
  if (rating === 'again') return 0;
  if (currentDays < 1) return FIRST_INTERVAL[rating];
  // "Hard" still moves the card forward, by a day at least.
  return Math.max(currentDays + 1, Math.round(currentDays * GROWTH[rating]));
};

/** The schedule of a card after it was rated at `now` (epoch milliseconds). */
export const schedule = (
  card: Pick<Flashcard, 'intervalDays'>,
  rating: Rating,
  now: number,
): Required<Pick<Flashcard, 'intervalDays' | 'dueAt' | 'reviewedAt'>> => {
  const intervalDays = nextIntervalDays(card.intervalDays ?? 0, rating);
  const dueAt = intervalDays === 0 ? now + AGAIN_DELAY_MIN * MINUTE_MS : now + intervalDays * DAY_MS;
  return { intervalDays, dueAt, reviewedAt: now };
};

/** A card is due when its date has passed. A card never reviewed is due at once. */
export const isDue = (card: Pick<Flashcard, 'dueAt'>, now: number): boolean => (card.dueAt ?? 0) <= now;

/** Ids of the cards to review now: the most overdue first, then new cards, oldest first. */
export const dueCardIds = (cards: (Scheduled & Pick<Flashcard, 'id'>)[], now: number): string[] => {
  return cards
    .filter((card) => isDue(card, now))
    .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || a.createdAt - b.createdAt)
    .map((card) => card.id);
};

/** Ids of every card for a free review when nothing is due: the one reviewed longest ago first. */
export const allCardIdsOldestFirst = (cards: Pick<Flashcard, 'id' | 'reviewedAt' | 'createdAt'>[]): string[] => {
  return [...cards].sort((a, b) => (a.reviewedAt ?? 0) - (b.reviewedAt ?? 0) || a.createdAt - b.createdAt).map((card) => card.id);
};

export const dueCount = (cards: Pick<Flashcard, 'dueAt'>[], now: number): number => {
  return cards.filter((card) => isDue(card, now)).length;
};

/** Whole minutes a session of `count` cards takes, at least 1. */
export const reviewMinutes = (count: number): number => Math.max(1, Math.round((count * SECONDS_PER_CARD) / 60));

/** "10 min", "3 d", "2 wk", "4 mo" or "1 yr": when the card returns, shown on each rating button. */
export const intervalLabel = (t: TFunction, currentDays: number, rating: Rating): string => {
  const days = nextIntervalDays(currentDays, rating);
  if (days === 0) return t('study.intervalMinutes', { count: AGAIN_DELAY_MIN });
  if (days < 14) return t('study.intervalDays', { count: days });
  if (days < 60) return t('study.intervalWeeks', { count: Math.round(days / 7) });
  if (days < 365) return t('study.intervalMonths', { count: Math.round(days / 30) });
  return t('study.intervalYears', { count: Math.round(days / 365) });
};
