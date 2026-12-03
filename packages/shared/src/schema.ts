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

/** Longest card text accepted, in characters. The `text` column has the same size. */
export const MAX_CARD_TEXT = 2000;
/** Longest title or book title kept. */
export const MAX_TITLE = 300;
/** Longest source link kept. */
export const MAX_URL = 2000;
/** Biggest picture accepted by the bucket. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
