import { useEffect, useState } from 'react';

import { textBookFiles } from '@/services/storage/textBookFiles';
import { toReadingText, type ReadingText } from '@/utils/readingText';

const EMPTY_READING: ReadingText = { sentences: [], paragraphs: [] };

/**
 * The sentences and paragraphs of one chapter of a text book, cut with
 * `toReadingText` like the read-aloud service does, so sentence indexes match
 * the ones it reports. `null` while the chapter file is read, or when
 * `chapterIndex` is `null`.
 */
export const useChapterReading = (bookId: string | null | undefined, chapterIndex: number | null): ReadingText | null => {
  const key = bookId && chapterIndex !== null ? `${bookId}:${chapterIndex}` : null;
  const [loadedChapter, setLoadedChapter] = useState<{ key: string; reading: ReadingText } | null>(null);

  useEffect(() => {
    if (!bookId || chapterIndex === null) return;
    const chapterKey = `${bookId}:${chapterIndex}`;
    let isCurrent = true;
    textBookFiles
      .readChapter(bookId, chapterIndex)
      .then((text) => {
        if (isCurrent) setLoadedChapter({ key: chapterKey, reading: toReadingText(text) });
      })
      .catch(() => {
        if (isCurrent) setLoadedChapter({ key: chapterKey, reading: EMPTY_READING });
      });
    return () => {
      isCurrent = false;
    };
  }, [bookId, chapterIndex]);

  // A result kept from the previous chapter is never shown for the new one.
  return key !== null && loadedChapter?.key === key ? loadedChapter.reading : null;
};
