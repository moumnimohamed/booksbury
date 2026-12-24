/**
 * The shape of the flashcards in Appwrite, shared by the Dunkey app
 * (apps/mobile) and the Chrome extension (apps/extension). Appwrite is the
 * source of truth for flashcards. The phone keeps a copy so cards show offline.
 *
 * TablesDB:  database `dunkey`, table `flashcards`, one row per card (row id = card id)
 * Storage:   bucket `card-images`, one file per card picture
 *
 * Row security is on: each row and file gets read, update and delete
 * permissions for its owner only (`user:{uid}`), and any signed-in user may
 * create. `scripts/setup-appwrite.mjs` creates all of this.
 *
 * Times are epoch milliseconds, so both sides read them the same way.
 * Appwrite has no map column, so the translations are a JSON object in a string.
 */

export const DATABASE_ID = 'dunkey';
export const FLASHCARDS_TABLE_ID = 'flashcards';
export const COLLECTIONS_TABLE_ID = 'flashcard_collections';
export const MAX_COLLECTION_NAME = 80;
export type RemoteCollection = { name: string; createdAt: number };
export type CardCollection = RemoteCollection & { id: string };
export const CARD_IMAGES_BUCKET_ID = 'card-images';

/**
 * Covers of the suggested books, shared by every learner: painted once by a
 * signed-in phone, then read by all. Anyone may read, signed-in users may
 * create, nobody may change or delete from the app. Row id: `v_{videoId}`.
 * The free Appwrite plan allows one bucket, so their files share the card
 * pictures' bucket, each file readable by anyone (the bucket checks
 * permissions file by file, so card pictures stay private).
 */
export const SUGGESTION_COVERS_TABLE_ID = 'suggestion_covers';
export const SUGGESTION_COVERS_BUCKET_ID = CARD_IMAGES_BUCKET_ID;

/** One shared cover row. */
export type SharedSuggestionCover = {
  videoId: string;
  title: string;
  author: string;
  fileId: string;
  /** The AI that painted it. */
  provider: string | null;
  seed: number;
  createdAt: number;
};

/** Where a card came from. */
export type CardOrigin = 'reader' | 'form' | 'extension';
export const CARD_ORIGINS: readonly CardOrigin[] = ['reader', 'form', 'extension'];

/** One flashcard row (without Appwrite's own `$id`, `$permissions`...). */
export type RemoteFlashcard = {
  /** Missing or null is the owner's built-in Default collection, including legacy and extension cards. */
  collectionId?: string | null;
  text: string;
  /** Translations by language code, as JSON: `{"fr":"..."}`. `'{}'` when none. */
  translations: string;
  /** The book it was caught in, or '' for a card made by hand or from the web. */
  bookId: string;
  bookTitle: string;
  startSec: number;
  endSec: number;
  /** The web page it was selected on (cards from the Chrome extension). */
  sourceUrl: string | null;
  sourceTitle: string | null;
  origin: CardOrigin;
  /** The picture's file in the `card-images` bucket, or `null`. */
  imageFileId: string | null;
  /** The AI that painted it, or `null` for a photo picked from the phone. */
  imageProvider: string | null;
  /** Seed of the painting, 0 for a picked photo. */
  imageSeed: number | null;
  /** Review schedule (apps/mobile/src/utils/srs.ts). `null` until the first review. */
  intervalDays: number | null;
  dueAt: number | null;
  reviewedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

/**
 * Learning with swipes. A card without a progress row is `new`. Three right
 * swipes in three sessions in a row make it `known` (apps/mobile/src/utils/learning.ts).
 *
 * card_progress  one row per card (row id = card id), owner only
 * review_events  one row per swipe, append only (row id made on the phone, so a retry cannot duplicate it)
 * daily_stats    one row per user and day (`<userId>_<YYYYMMDD>`), written by the review-stats function only
 * user_settings  one row per user (row id = user id), the weekly reminder
 */
export const CARD_PROGRESS_TABLE_ID = 'card_progress';
export const REVIEW_EVENTS_TABLE_ID = 'review_events';
export const DAILY_STATS_TABLE_ID = 'daily_stats';
export const USER_SETTINGS_TABLE_ID = 'user_settings';
export const WEB_PUSH_SUBSCRIPTIONS_TABLE_ID = 'web_push_subscriptions';

export type RemoteWebPushSubscription = {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  locale: string;
  lastSentOccurrence: string | null;
  updatedAt: number;
};

/** `new` is never stored: it is a card with no progress row yet. */
export type CardStatus = 'new' | 'learning' | 'to_review' | 'known';
export type StoredCardStatus = Exclude<CardStatus, 'new'>;
export const STORED_CARD_STATUSES: readonly StoredCardStatus[] = ['learning', 'to_review', 'known'];

/** right = "I remember", left = "not yet", reset = a known word sent back to learning. */
export type ReviewResult = 'right' | 'left' | 'reset';
export const REVIEW_RESULTS: readonly ReviewResult[] = ['right', 'left', 'reset'];

export type RemoteCardProgress = {
  userId: string;
  cardId: string;
  status: StoredCardStatus;
  /** Right swipes in a row, one per session at most. A left swipe resets it. */
  correctStreak: number;
  rightCount: number;
  wrongCount: number;
  /** The session of the last swipe, so one session counts once. */
  lastSessionId: string | null;
  lastReviewedAt: number | null;
  /** When the card became known, or `null`. */
  knownAt: number | null;
  updatedAt: number;
};

export type RemoteReviewEvent = {
  userId: string;
  cardId: string;
  result: ReviewResult;
  sessionId: string;
  statusAfter: StoredCardStatus;
  becameKnown: boolean;
  /** The learner's local day, `YYYY-MM-DD`, so the stats follow their timezone. */
  day: string;
  createdAt: number;
};

export type RemoteDailyStats = {
  userId: string;
  day: string;
  reviewed: number;
  remembered: number;
  forgotten: number;
  becameKnown: number;
  /** Cards learning or to review after the day's last swipe. */
  toRememberAtEnd: number;
};

export type RemoteUserSettings = {
  reminderEnabled: boolean;
  /** 1 = Monday ... 7 = Sunday. */
  reminderWeekday: number;
  /** `HH:MM`, 24-hour. */
  reminderTime: string;
  /** IANA time zone of the phone, like `Africa/Casablanca`. */
  timezone: string;
  /** The reminder popup was shown once, after the first finished session. */
  reminderPromptShown: boolean;
  updatedAt: number;
};

/** Longest card text accepted, in characters. The `text` column has the same size. */
export const MAX_CARD_TEXT = 2000;
/** Longest title or book title kept. */
export const MAX_TITLE = 300;
/** Longest source link kept. */
export const MAX_URL = 2000;
/** Biggest picture accepted by the bucket. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
