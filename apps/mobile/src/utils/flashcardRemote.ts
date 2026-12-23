import type { CardOrigin, RemoteFlashcard } from '@booksbury/shared';
import type { Flashcard } from '../types/flashcard';

/**
 * Converting a flashcard between the phone (`Flashcard`) and its Appwrite row
 * (`RemoteFlashcard`). Pure, so it is tested on its own. Type-only imports:
 * the tests load this file directly with Node.
 */

/** Same values as `CARD_ORIGINS` and `MAX_TITLE` in schema.ts. */
const CARD_ORIGINS: readonly CardOrigin[] = ['reader', 'form', 'extension'];
const MAX_TITLE = 300;

/** Translations stored as a JSON string. Anything that is not an object of strings is dropped. */
export const parseTranslations = (json: string | null | undefined): Record<string, string> => {
  if (!json) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    return {};
  }
};

const originOf = (value: unknown, fallback: CardOrigin): CardOrigin =>
  CARD_ORIGINS.includes(value as CardOrigin) ? (value as CardOrigin) : fallback;

/** The Appwrite row of a card. A picture not uploaded yet is left out (`imageFileId: null`) until it is. */
export const toRemote = (card: Flashcard, now: number): RemoteFlashcard => {
  const fileId = card.image?.remoteFileId ?? null;
  return {
    ...(card.collectionId !== undefined && { collectionId: card.collectionId }),
    text: card.text,
    translations: JSON.stringify(card.translations ?? {}),
    bookId: card.bookId,
    bookTitle: card.bookTitle.slice(0, MAX_TITLE),
    startSec: card.startSec,
    endSec: card.endSec,
    sourceUrl: card.sourceUrl ?? null,
    sourceTitle: card.sourceTitle ?? null,
    origin: originOf(card.origin, card.bookId ? 'reader' : 'form'),
    imageFileId: fileId,
    imageProvider: fileId ? (card.image?.provider ?? null) : null,
    imageSeed: fileId ? (card.image?.seed ?? 0) : null,
    intervalDays: card.intervalDays ?? null,
    dueAt: card.dueAt ?? null,
    reviewedAt: card.reviewedAt ?? null,
    createdAt: card.createdAt,
    updatedAt: now,
  };
};

/**
 * The phone card for an Appwrite row. `previous` is the card the phone
 * already had: when the picture did not change, its local file is kept, so
 * the picture shows without downloading it again. A new picture has no local
 * file yet (`fileName: null`): the sync downloads it (see `cardsMissingImage`).
 */
export const fromRemote = (id: string, data: Partial<RemoteFlashcard>, previous?: Flashcard): Flashcard => {
  const fileId = data.imageFileId ?? null;
  const keepsLocalFile = !!fileId && previous?.image?.remoteFileId === fileId;
  return {
    id,
    ...(data.collectionId && { collectionId: data.collectionId }),
    text: data.text ?? '',
    translations: parseTranslations(data.translations),
    bookId: data.bookId ?? '',
    // Cards from the web have no book: the page title stands in for it.
    bookTitle: data.bookTitle || data.sourceTitle || '',
    startSec: data.startSec ?? 0,
    endSec: data.endSec ?? 0,
    sourceUrl: data.sourceUrl ?? null,
    sourceTitle: data.sourceTitle ?? null,
    origin: originOf(data.origin, 'form'),
    image: fileId
      ? {
          url: keepsLocalFile ? (previous?.image?.url ?? '') : '',
          fileName: keepsLocalFile ? (previous?.image?.fileName ?? null) : null,
          seed: data.imageSeed ?? 0,
          provider: data.imageProvider ?? undefined,
          remoteFileId: fileId,
        }
      : null,
    intervalDays: data.intervalDays ?? undefined,
    dueAt: data.dueAt ?? undefined,
    reviewedAt: data.reviewedAt ?? undefined,
    createdAt: data.createdAt ?? Date.now(),
    updatedAt: data.updatedAt ?? undefined,
  };
};

/** Cards of the phone that the account does not have yet: uploaded once, at the first sign-in on this phone. */
export const cardsToUpload = (localCards: readonly Flashcard[], remoteIds: ReadonlySet<string>): Flashcard[] =>
  localCards.filter((card) => !remoteIds.has(card.id) && card.text.trim().length > 0);

/** Cards whose picture is in the account but not on this phone yet. */
export const cardsMissingImage = (cards: readonly Flashcard[]): Flashcard[] =>
  cards.filter((card) => !!card.image?.remoteFileId && !card.image.fileName);

/** The list after one live change: a new or changed row replaces the card with its id, a deleted one goes. Newest first. */
export const applyRemoteChange = (cards: readonly Flashcard[], changed: Flashcard, isDeleted: boolean): Flashcard[] => {
  const others = cards.filter((card) => card.id !== changed.id);
  if (isDeleted) return others;
  return [...others, changed].sort((a, b) => b.createdAt - a.createdAt);
};
