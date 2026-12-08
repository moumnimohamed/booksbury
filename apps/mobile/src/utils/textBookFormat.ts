import type { TFunction } from 'i18next';

import type { TextBook, TextChapter } from '../types/textBook';

/** The chapter's own title, or "Part 3" when the text did not name it. */
export const textChapterTitle = (chapter: Pick<TextChapter, 'title' | 'index'>, t: TFunction): string => chapter.title ?? t('readAloud.part', { number: chapter.index + 1 });

/** Characters read per minute by the voices at 1x, used to tell how long a book lasts. About 150 words a minute. */
const CHARS_PER_MINUTE = 900;

/** Approximate listening time of a text book in seconds, at normal speed. */
export const estimatedListeningSec = (book: Pick<TextBook, 'chapters'>): number => Math.round((book.chapters.reduce((total, chapter) => total + chapter.charCount, 0) / CHARS_PER_MINUTE) * 60);

/**
 * Share of a text book already read, from 0 to 1, counting characters of the
 * chapters before the current one and the sentence position inside it.
 */
export const readingRatio = (book: Pick<TextBook, 'chapters'>, chapterIndex: number, sentenceIndex: number, sentenceCount: number): number => {
  const total = book.chapters.reduce((sum, chapter) => sum + chapter.charCount, 0);
  if (total <= 0) return 0;
  const before = book.chapters.slice(0, chapterIndex).reduce((sum, chapter) => sum + chapter.charCount, 0);
  const current = book.chapters[chapterIndex]?.charCount ?? 0;
  const inside = sentenceCount > 0 ? (current * Math.min(sentenceIndex, sentenceCount)) / sentenceCount : 0;
  return Math.min(1, Math.max(0, (before + inside) / total));
};
