import type { CardStatus, RemoteCardProgress, ReviewResult, StoredCardStatus } from '@booksbury/shared';

/**
 * The learning rules of the swipe review, in one place. Pure, so they are
 * tested on their own (tests/learning.test.mjs).
 *
 * A right swipe ("I remember") counts once per session. Three in a row, in
 * three sessions, make a card known: it leaves the swipe deck and joins the
 * words gained. A left swipe ("not yet") resets the count and puts the card
 * in the weekly review deck.
 */

/** Right swipes in a row, one per session, that make a card known. */
export const KNOWN_AFTER = 3;

/** A card's progress on the phone (the row without its owner id). */
export type CardProgress = Omit<RemoteCardProgress, 'userId'>;

export type SwipeResult = Exclude<ReviewResult, 'reset'>;

/** One row of the review history, as the phone writes it. */
export type ReviewEvent = {
  cardId: string;
  result: ReviewResult;
  sessionId: string;
  statusAfter: StoredCardStatus;
  becameKnown: boolean;
  day: string;
  createdAt: number;
};

export type ProgressChange = { progress: CardProgress; event: ReviewEvent };

type SwipeContext = {
  now: number;
  sessionId: string;
  /** The learner's local day, `YYYY-MM-DD`. */
  day: string;
};

/** The card's status: `new` until its first swipe. */
export const statusOf = (progress: CardProgress | null | undefined): CardStatus => progress?.status ?? 'new';

const startProgress = (cardId: string, now: number): CardProgress => ({
  cardId,
  status: 'learning',
  correctStreak: 0,
  rightCount: 0,
  wrongCount: 0,
  lastSessionId: null,
  lastReviewedAt: null,
  knownAt: null,
  updatedAt: now,
});

/**
 * The progress after one swipe, and the event to log. `null` when the card
 * was already swiped in this session: the deck shows a card once per
 * session, this keeps a double tap from counting twice.
 */
export const applySwipe = (
  previous: CardProgress | null | undefined,
  cardId: string,
  result: SwipeResult,
  { now, sessionId, day }: SwipeContext,
): ProgressChange | null => {
  if (previous?.lastSessionId === sessionId) return null;
  const base = previous ?? startProgress(cardId, now);
  const touched = { lastSessionId: sessionId, lastReviewedAt: now, updatedAt: now };

  if (result === 'left') {
    const progress: CardProgress = { ...base, ...touched, status: 'to_review', correctStreak: 0, wrongCount: base.wrongCount + 1, knownAt: null };
    return { progress, event: { cardId, result, sessionId, statusAfter: 'to_review', becameKnown: false, day, createdAt: now } };
  }

  const correctStreak = base.correctStreak + 1;
  const isKnown = correctStreak >= KNOWN_AFTER;
  const status: StoredCardStatus = isKnown ? 'known' : 'learning';
  const progress: CardProgress = {
    ...base,
    ...touched,
    status,
    correctStreak,
    rightCount: base.rightCount + 1,
    knownAt: isKnown ? (base.knownAt ?? now) : null,
  };
  const becameKnown = isKnown && base.status !== 'known';
  return { progress, event: { cardId, result, sessionId, statusAfter: status, becameKnown, day, createdAt: now } };
};

/** A known word sent back to learning from the words gained: its count starts again. */
export const sendBackToLearning = (previous: CardProgress | null | undefined, cardId: string, { now, day }: Omit<SwipeContext, 'sessionId'>): ProgressChange => {
  const base = previous ?? startProgress(cardId, now);
  const progress: CardProgress = { ...base, status: 'learning', correctStreak: 0, knownAt: null, lastSessionId: null, updatedAt: now };
  return { progress, event: { cardId, result: 'reset', sessionId: `reset_${now}`, statusAfter: 'learning', becameKnown: false, day, createdAt: now } };
};

type DeckCard = { id: string; createdAt: number };

/** `all`: every card not known yet. `weekly`: only the cards to review. */
export type DeckMode = 'all' | 'weekly';

const DECK_ORDER: Record<CardStatus, number> = { to_review: 0, learning: 1, new: 2, known: 3 };

/**
 * The card ids of a swipe session: the cards to review first, then the ones
 * being learned, then the new ones, oldest first within each group. Known
 * cards never come back here.
 */
export const buildDeck = (cards: readonly DeckCard[], progressById: Readonly<Record<string, CardProgress>>, mode: DeckMode): string[] =>
  cards
    .filter((card) => {
      const status = statusOf(progressById[card.id]);
      return mode === 'weekly' ? status === 'to_review' : status !== 'known';
    })
    .sort((a, b) => {
      const byStatus = DECK_ORDER[statusOf(progressById[a.id])] - DECK_ORDER[statusOf(progressById[b.id])];
      return byStatus !== 0 ? byStatus : a.createdAt - b.createdAt;
    })
    .map((card) => card.id);

/** The known cards, the most recently learned first. */
export const wordsGained = <T extends DeckCard>(cards: readonly T[], progressById: Readonly<Record<string, CardProgress>>): T[] =>
  cards
    .filter((card) => statusOf(progressById[card.id]) === 'known')
    .sort((a, b) => (progressById[b.id]?.knownAt ?? 0) - (progressById[a.id]?.knownAt ?? 0));

/**
 * The phone's progress after reading the account's, at sign-in. A card with a
 * write still waiting in the queue keeps the phone's value (it is newer and
 * on its way). Otherwise the newer of the two wins. Progress the account no
 * longer has (a card deleted elsewhere) is dropped unless it is waiting.
 * Also returns the cards whose phone value is newer and must be sent.
 */
export const mergeRemoteProgress = (
  local: Readonly<Record<string, CardProgress>>,
  remote: readonly CardProgress[],
  pendingCardIds: ReadonlySet<string>,
): { progress: Record<string, CardProgress>; toSend: string[] } => {
  const progress: Record<string, CardProgress> = {};
  const toSend: string[] = [];
  for (const row of remote) {
    const mine = local[row.cardId];
    if (pendingCardIds.has(row.cardId) && mine) progress[row.cardId] = mine;
    else if (mine && mine.updatedAt > row.updatedAt) {
      progress[row.cardId] = mine;
      toSend.push(row.cardId);
    } else progress[row.cardId] = row;
  }
  for (const cardId of pendingCardIds) {
    if (!progress[cardId] && local[cardId]) progress[cardId] = local[cardId];
  }
  return { progress, toSend };
};

export type LearningCounts ={ total: number; new: number; learning: number; toReview: number; known: number };

/** How many cards are in each status. Progress of deleted cards is not counted. */
export const learningCounts = (cards: readonly DeckCard[], progressById: Readonly<Record<string, CardProgress>>): LearningCounts => {
  const counts: LearningCounts = { total: cards.length, new: 0, learning: 0, toReview: 0, known: 0 };
  for (const card of cards) {
    const status = statusOf(progressById[card.id]);
    if (status === 'to_review') counts.toReview += 1;
    else counts[status] += 1;
  }
  return counts;
};
