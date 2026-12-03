import type { TitlePart } from './audiobookTitle';

/** Shorter uploads are trailers, poems or clips, not books. */
export const MIN_BOOK_SEC = 20 * 60;

/**
 * Whether a video of a public-domain channel is worth suggesting: long enough
 * when its length is known (`0` means unknown), and a whole book or the first
 * part of one (`part` from `findTitlePart`). Later parts ("Part 2/4") would fill a shelf with one book.
 */
export const isSuggestibleBook = (part: TitlePart | null, durationSec: number): boolean =>
  (durationSec === 0 || durationSec >= MIN_BOOK_SEC) && (part?.index ?? 1) === 1;

/** The first result of each list, then the second of each, and so on, without repeating a key. */
export const interleaveUnique = <T>(lists: readonly (readonly T[])[], keyOf: (item: T) => string): T[] => {
  const seen = new Set<string>();
  const merged: T[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest; index += 1) {
    lists.forEach((list) => {
      const item = list[index];
      if (item === undefined || seen.has(keyOf(item))) return;
      seen.add(keyOf(item));
      merged.push(item);
    });
  }
  return merged;
};
