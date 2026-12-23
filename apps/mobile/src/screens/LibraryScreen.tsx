import { collectionIdOf } from '@booksbury/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Book from 'lucide-react-native/icons/book';
import Bookmark from 'lucide-react-native/icons/bookmark';
import FileText from 'lucide-react-native/icons/file-text';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import Plus from 'lucide-react-native/icons/plus';
import Type from 'lucide-react-native/icons/type';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { BookListItem } from '@/components/audiobook/BookListItem';
import { SwipeToDelete } from '@/components/audiobook/SwipeToDelete';
import { TextBookListItem } from '@/components/audiobook/TextBookListItem';
import { Box } from '@/components/ui/Box';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Menu } from '@/components/ui/Menu';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { useAudience } from '@/hooks/useAudience';
import { useBottomSpace, useFloatingBottom } from '@/hooks/useBottomSpace';
import { useDeleteBook } from '@/hooks/useDeleteBook';
import { useDeleteTextBook } from '@/hooks/useDeleteTextBook';
import { useGenerateCover } from '@/hooks/useGenerateCover';
import { useBooks } from '@/hooks/useLibrary';
import { useTextBooks } from '@/hooks/useTextBooks';
import { coverService } from '@/services/cover/coverService';
import { requireAccount } from '@/store/authStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { space } from '@/theme/tokens';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';
import { chapterCountLabel } from '@/utils/bookFormat';
import { formatDuration } from '@/utils/time';

import { FlashcardList } from './FlashcardsScreen';

const styles = StyleSheet.create({
  list: { gap: space[3], paddingHorizontal: space[4] },
  // The chips scroll to the edges of the screen, past the side margin of the list.
  filterScroll: { marginHorizontal: -space[4], marginBottom: space[1] },
  filters: { gap: space[2], paddingHorizontal: space[4] },
  emptyIcon: { width: 64, height: 64, marginBottom: space[1] },
  emptyAction: { marginTop: space[3] },
  floating: { position: 'absolute', right: space[4] },
});

const SECTIONS = [
  { key: 'books', label: 'library.sectionBooks' },
  { key: 'flashcards', label: 'library.sectionFlashcards' },
  { key: 'texts', label: 'readAloud.section' },
] as const;
type Section = (typeof SECTIONS)[number]['key'];

const FILTERS = ['all', 'saved', 'inProgress', 'finished'] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_LABELS = {
  all: 'library.filterAll',
  saved: 'library.filterSaved',
  inProgress: 'library.filterInProgress',
  finished: 'library.filterFinished',
} as const;

const BookList = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { touch } = useAudience();
  const books = useBooks();
  const progress = useProgressStore((state) => state.progress);
  const [bookFilter, setBookFilter] = useState<Filter>('all');
  const deleteBook = useDeleteBook();
  const generateCover = useGenerateCover();
  const paintingCovers = useLibraryStore((state) => state.paintingCovers);

  const matchesFilter = (book: Audiobook, bookProgress?: PlaybackProgress): boolean => {
    switch (bookFilter) {
      case 'saved':
        return book.saved;
      case 'inProgress':
        return !!bookProgress && !bookProgress.finished && bookProgress.positionSec > 0;
      case 'finished':
        return !!bookProgress?.finished;
      default:
        return true;
    }
  };

  const lengthLabel = (book: Audiobook): string => {
    if (book.durationSec > 0) return `${chapterCountLabel(book, t)} · ${formatDuration(book.durationSec)}`;
    return chapterCountLabel(book, t);
  };

  /** A state the progress bar cannot show. Listening progress is drawn as a bar instead. */
  const statusLabel = (book: Audiobook, bookProgress?: PlaybackProgress): string | undefined => {
    if (bookProgress?.finished) return t('book.finished');
    if (!book.audioSource) return t('book.noAudioYet');
    return undefined;
  };

  const visibleBooks = books.filter((book) => matchesFilter(book, progress[book.id]));

  return (
    <FlatList
      data={visibleBooks}
      keyExtractor={(book) => book.id}
      showsVerticalScrollIndicator={false}
      // Room for the floating "+" under the last row.
      contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + touch + space[4] }]}
      ListHeaderComponent={
        books.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filters}>
            {FILTERS.map((value) => (
              <Chip key={value} label={t(FILTER_LABELS[value])} active={value === bookFilter} onPress={() => setBookFilter(value)} />
            ))}
          </ScrollView>
        ) : undefined
      }
      ListEmptyComponent={
        <Box center gap={2} py={7}>
          <Box center bg="surface100" radius="pill" style={styles.emptyIcon}>
            <Icon as={Bookmark} size={28} />
          </Box>
          <Text variant="headline" align="center">
            {books.length === 0 ? t('library.emptyTitle') : t('library.emptyFilter', { filter: t(FILTER_LABELS[bookFilter]) })}
          </Text>
          {books.length === 0 && (
            <Text color="inkMuted" align="center">
              {t('library.emptyBody')}
            </Text>
          )}
        </Box>
      }
      renderItem={({ item }) => (
        <SwipeToDelete label={item.title} onDelete={() => deleteBook(item)}>
          <BookListItem
            title={item.title}
            author={item.author}
            coverUri={coverService.resolveUri(item)}
            coverFill={coverService.isThumbnail(item) ? 'blur' : 'crop'}
            onGenerateCover={() => generateCover(item.id)}
            isGeneratingCover={!!paintingCovers[item.id]}
            meta={lengthLabel(item)}
            status={statusLabel(item, progress[item.id])}
            positionSec={progress[item.id]?.positionSec}
            durationSec={progress[item.id]?.durationSec}
            onPress={() => router.navigate({ pathname: '/book/[id]', params: { id: item.id } })}
          />
        </SwipeToDelete>
      )}
    />
  );
};

/** Texts read aloud by the on-device voice. Swipe a row to delete it. */
const TextBookList = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const bottomSpace = useBottomSpace();
  const { touch } = useAudience();
  const textBooks = useTextBooks();
  const deleteTextBook = useDeleteTextBook();

  return (
    <FlatList
      data={textBooks}
      keyExtractor={(book) => book.id}
      showsVerticalScrollIndicator={false}
      // Room for the floating "+" under the last row.
      contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + touch + space[4] }]}
      ListEmptyComponent={
        <Box center gap={2} py={7}>
          <Box center bg="surface100" radius="pill" style={styles.emptyIcon}>
            <Icon as={FileText} size={28} />
          </Box>
          <Text variant="headline" align="center">
            {t('readAloud.emptyTitle')}
          </Text>
          <Text color="inkMuted" align="center">
            {t('readAloud.emptyBody')}
          </Text>
          {/* Ink, so the floating "+" stays the one yellow of the screen. */}
          <View style={styles.emptyAction}>
            <Button variant="ink" icon={FileText} label={t('readAloud.addText')} onPress={() => router.navigate('/import-text')} />
          </View>
        </Box>
      }
      renderItem={({ item }) => (
        <SwipeToDelete label={item.title} onDelete={() => deleteTextBook(item)}>
          <TextBookListItem book={item} onPress={() => router.navigate({ pathname: '/read/[id]', params: { id: item.id } })} />
        </SwipeToDelete>
      )}
    />
  );
};

/** Library: your books, your flashcards and your texts read aloud. Add and study from the floating "+". */
export const LibraryScreen = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const floatingBottom = useFloatingBottom();
  const params = useLocalSearchParams<{ section?: string }>();
  const asSection = (value?: string): Section => SECTIONS.find((section) => section.key === value)?.key ?? 'books';
  const [librarySection, setLibrarySection] = useState<Section>(asSection(params.section));
  const collectionId = useFlashcardStore((state) => state.selectedCollectionId);
  const canStudy = useFlashcardStore((state) => state.cards.some((card) => librarySection !== 'flashcards' || collectionIdOf(card) === collectionId));
  // "See flashcards" in the reader opens this tab on Flashcards. Adjusted during render, as React recommends.
  const [sectionParam, setSectionParam] = useState(params.section);
  if (params.section !== sectionParam) {
    setSectionParam(params.section);
    if (params.section) setLibrarySection(asSection(params.section));
  }

  return (
    <Screen safeBottom={false}>
      <Box gap={4} px={4} pt={2} pb={4}>
        <Text variant="title" accessibilityRole="header">
          {t('library.title')}
        </Text>
        <SegmentedControl
          options={SECTIONS.map((section) => ({ key: section.key, label: t(section.label) }))}
          value={librarySection}
          onChange={setLibrarySection}
        />
      </Box>
      {librarySection === 'books' && <BookList />}
      {librarySection === 'flashcards' && <FlashcardList />}
      {librarySection === 'texts' && <TextBookList />}

      <View style={[styles.floating, { bottom: floatingBottom }]}>
        <Menu
          placement="above"
          items={[
            { key: 'study', label: t('library.studyFlashcards'), icon: GraduationCap, disabled: !canStudy,
              onPress: () => router.navigate(librarySection === 'flashcards' ? { pathname: '/study', params: { collectionId } } : '/study') },
            {
              key: 'card',
              label: t('library.addFlashcard'),
              icon: Type,
              onPress: () => requireAccount(t('library.signInToAddFlashcards'), () => router.navigate('/flashcard')),
            },
            { key: 'book', label: t('library.addBook'), icon: Book, onPress: () => router.navigate('/import') },
            { key: 'text', label: t('readAloud.addText'), icon: FileText, onPress: () => router.navigate('/import-text') },
          ]}
          trigger={(open) => <IconButton icon={Plus} variant="primary" onPress={open} accessibilityLabel={t('library.addMenuLabel')} />}
        />
      </View>
    </Screen>
  );
};
