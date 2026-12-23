import type { CardOrigin } from '@booksbury/shared';

import type { BookCover } from './audiobook';

/**
 * A card to review later: a passage saved from a book's text, or a word or
 * sentence added by hand from the Library (then `bookId` and `bookTitle` are
 * empty and the times are 0).
 */
export type Flashcard = {
  id: string;
  collectionId?: string | null;
  bookId: string;
  /** Kept on the card so it still reads well after the book is deleted. */
  bookTitle: string;
  text: string;
  startSec: number;
  endSec: number;
  /** Painting generated for the passage, `null` until one is requested. */
  image: BookCover | null;
  /** Epoch milliseconds. */
  createdAt: number;
  /** Epoch milliseconds of the last review. Absent until the card was reviewed once. */
  reviewedAt?: number;
  /** Days between the last review and the next one (see src/utils/srs.ts). 0 after "Again". */
  intervalDays?: number;
  /** Epoch milliseconds from which the card is due again. Absent on a new card, which is due at once. */
  dueAt?: number;
  /** Translations of `text`, by language code, saved so they work offline. */
  translations?: Record<string, string>;
  /** Where the card came from. Absent on cards made before accounts existed. */
  origin?: CardOrigin;
  /** The web page a card from the Chrome extension was selected on. */
  sourceUrl?: string | null;
  sourceTitle?: string | null;
  /** Epoch milliseconds of the last change, kept in Appwrite. */
  updatedAt?: number;
};
