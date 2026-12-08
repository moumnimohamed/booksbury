import type { AppLanguage } from '@/utils/appLanguage';

import type { BookCover } from './audiobook';

/** A chapter of a text book. Its text is stored in a file, not in this record. */
export type TextChapter = {
  id: string;
  index: number;
  /** `null` when the text did not name it: the screens show "Part 3". */
  title: string | null;
  charCount: number;
};

/**
 * A book the app reads aloud with an on-device voice, imported from pasted
 * text, a .txt file or an .epub file. Unlike an `Audiobook` it has no audio
 * file: speech is made a few sentences ahead while listening.
 */
export type TextBook = {
  id: string;
  title: string;
  author: string;
  /** Language of the text, which picks the voice that reads it. */
  language: AppLanguage;
  source: 'paste' | 'txt' | 'epub';
  chapters: TextChapter[];
  cover?: BookCover | null;
  addedAt: number;
};

/** Where reading stopped in a text book. */
export type ReadingPosition = {
  chapterIndex: number;
  sentenceIndex: number;
  /** Sentences in that chapter, to tell how much of the book was read without opening the chapter. */
  sentenceCount: number;
  /** Set once the last sentence of the last chapter was read. */
  isFinished: boolean;
  updatedAt: number;
};
