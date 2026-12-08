import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';

import { useReadingPosition } from '@/hooks/useTextBooks';
import { useReadAloudStore } from '@/store/readAloudStore';
import type { TextBook } from '@/types/textBook';
import { LANGUAGE_MARKS } from '@/utils/appLanguage';
import { estimatedListeningSec, readingRatio } from '@/utils/textBookFormat';
import { formatDuration } from '@/utils/time';

import { BookListItem } from './BookListItem';

type TextBookListItemProps = {
  book: TextBook;
  onPress: () => void;
};

/**
 * Library row of a text book read aloud: title, author, a language badge,
 * the number of chapters, the estimated listening time and how much was
 * read.
 */
export const TextBookListItem = ({ book, onPress }: TextBookListItemProps) => {
  const { t } = useTranslation();
  const position = useReadingPosition(book.id);
  const live = useReadAloudStore(
    useShallow((state) =>
      state.bookId === book.id ? { chapterIndex: state.chapterIndex, sentenceIndex: state.sentenceIndex, sentenceCount: state.sentenceCount } : null,
    ),
  );

  const readRatio = (): number => {
    if (live) return readingRatio(book, live.chapterIndex, live.sentenceIndex, live.sentenceCount);
    if (!position || position.isFinished) return 0;
    return readingRatio(book, position.chapterIndex, position.sentenceIndex, position.sentenceCount);
  };

  const ratio = readRatio();
  const percent = Math.round(ratio * 100);
  const metaParts = [t('book.chapters', { count: book.chapters.length }), formatDuration(estimatedListeningSec(book))];
  if (percent > 0) metaParts.push(t('ui.percent', { value: percent }));
  const mark = LANGUAGE_MARKS[book.language];

  return (
    <BookListItem
      title={book.title}
      author={book.author}
      coverUri={null}
      meta={metaParts.join(' · ')}
      badge={{ text: mark.badge, spokenLabel: mark.name }}
      progress={ratio}
      status={position?.isFinished ? t('book.finished') : undefined}
      onPress={onPress}
    />
  );
};
